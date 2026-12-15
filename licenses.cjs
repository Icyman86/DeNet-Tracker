const {manager, pool26Implementation, uint, encode, decodeMembers, sha256} = require('./tracker.cjs');

const contract = '0x5c95cdc030b74f014e991064d50a2fd923eeb815';
const subscan = 'https://peaq.api.subscan.io/api/scan/evm/erc721/collectibles';
const nftHash = 'a11ff0fef4ae4dc2d949ed707011dfc1f53e4c906d82d12b32b3b52da95a9d6a';
const managerHash = '8cedb1c4dc442c171f4e769da9be1edf819768ebcca5c1b3fe3ccfbaf1c5cab2';
const implementationHash = 'b001403dcdc3475816b4190c731c1c201b229c78adf288b10eba48022f0e2b8e';
const poolCode = '0x363d3d373d3d3d363d73' + pool26Implementation.slice(2) + '5af43d82803e903d91602b57fd5bf3';
const zero = '0x' + '0'.repeat(40);
const order = (a, b) => Number(a) - Number(b);
const activityWindow = 6n * 60n * 60n;
const joinedPool = '0xac14757c9379409cb9631676c416b94ae426269f1bd75ef6961a1af7a8346465';
const quantity = value => '0x' + value.toString(16);


function address(word) {
  if (!/^0x0{24}[0-9a-f]{40}$/i.test(word)) throw new Error('Ongeldig contractadres.');
  return '0x' + word.slice(-40).toLowerCase();
}

function tuple(raw, length) {
  if (typeof raw !== 'string' || raw.length !== 2 + 64 * length || !/^0x[0-9a-f]+$/i.test(raw)) {
    throw new Error('Onbekend formaat van licentiegegevens.');
  }
  return raw.slice(2).match(/.{64}/g).map(word => '0x' + word);
}

function timestamp(word) {
  const seconds = Number(uint(word, 40));
  return seconds ? new Date(seconds * 1000).toISOString() : null;
}

async function indexedIds(wallet, apiKey, signal, fetcher) {
  const row = 100;
  const ids = new Set();
  for (let page = 0; page < 30; page++) {
    const timeout = AbortSignal.timeout(8000);
    const response = await fetcher(subscan, {
      method: 'POST',
      headers: {'Content-Type': 'application/json', 'X-API-Key': apiKey},
      body: JSON.stringify({address: wallet, contract, row, page}),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout
    });
    if (!response.ok) throw new Error('Subscan HTTP ' + response.status);
    const {code, data} = await response.json();
    if (code !== 0 || !Number.isSafeInteger(data?.count) || data.count < 0 || !Array.isArray(data.list)) {
      throw new Error('Ongeldige NFT-pagina van Subscan.');
    }
    for (const item of data.list) {
      if (item.contract?.toLowerCase() !== contract || item.holder?.toLowerCase() !== wallet ||
          typeof item.token_id !== 'string' || !/^(?:0|[1-9][0-9]{0,9})$/.test(item.token_id) ||
          BigInt(item.token_id) > 0xffffffffn || ids.has(item.token_id)) {
        throw new Error('Onverwachte NFT in Subscan-resultaat.');
      }
      ids.add(item.token_id);
    }
    if (ids.size === data.count) return [...ids].sort(order);
    if (ids.size > data.count || data.list.length !== row) break;
  }
  throw new Error('Onvolledige NFT-lijst van Subscan.');
}

async function recentPoolJoins(rpc, head, cutoff, licenses) {
  let first = 0n;
  let last = BigInt(head.number);
  while (first < last) {
    const middle = (first + last) / 2n;
    const block = await rpc('eth_getBlockByNumber', [quantity(middle), false]);
    if (BigInt(block.timestamp) < cutoff) first = middle + 1n;
    else last = middle;
  }
  const expectedPools = new Map(licenses.map(license => ['0x' + encode(license.id), '0x' + encode(license.currentPool)]));
  const recent = new Set();
  for (let from = first; from <= BigInt(head.number); from += 1000n) {
    const to = from + 999n < BigInt(head.number) ? from + 999n : BigInt(head.number);
    const logs = await rpc('eth_getLogs', [{
      address: manager, fromBlock: quantity(from), toBlock: quantity(to),
      topics: [joinedPool, null, [...expectedPools.keys()]]
    }]);
    if (!Array.isArray(logs)) throw new Error('Ongeldige poolgebeurtenissen.');
    for (const log of logs) {
      const [event, pool, id] = log.topics;
      const height = BigInt(log.blockNumber);
      if (log.removed || log.address.toLowerCase() !== manager || event !== joinedPool ||
          !expectedPools.has(id) || height < from || height > to) throw new Error('Ongeldige poolgebeurtenis.');
      if (expectedPools.get(id) === pool) recent.add(BigInt(id).toString());
    }
  }
  return recent;
}

async function readLicenses(rpc, wallet, {apiKey, signal, fetcher = fetch} = {}) {
  if (await rpc('eth_chainId') !== '0xd0a') throw new Error('RPC is geen peaq mainnet.');
  const head = await rpc('eth_getBlockByNumber', ['finalized', false]);
  const tag = head.number;
  const headTime = BigInt(head.timestamp);
  const cutoff = headTime - activityWindow;
  const code = target => rpc('eth_getCode', [target, tag]);
  const call = (to, selector, arg) => rpc('eth_call', [{to, data: '0x' + selector + (arg === undefined ? '' : encode(arg))}, tag]);
  if (await sha256(await code(contract)) !== nftHash) throw new Error('Onbekende versie van het DeNet-licentiecontract.');
  const idsOnChain = async () => {
    const ids = decodeMembers(await call(contract, '2873c8cb', wallet));
    if (BigInt(ids.length) !== uint(await call(contract, '70a08231', wallet))) {
      throw new Error('Onvolledige licentielijst op peaq.');
    }
    return ids;
  };

  let source = 'peaq';
  let sourceWarning;
  let ids;
  if (apiKey) {
    try {
      ids = await indexedIds(wallet, apiKey, signal, fetcher);
      const balance = uint(await call(contract, '70a08231', wallet));
      if (BigInt(ids.length) !== balance) throw new Error('Subscan loopt niet gelijk met peaq.');
      for (const id of ids) {
        if (address(await call(contract, '6352211e', id)) !== wallet) throw new Error('NFT-eigendom is veranderd.');
      }
      source = 'Subscan + peaq';
    } catch {
      signal?.throwIfAborted();
      ids = undefined;
      sourceWarning = 'Subscan kon niet worden bevestigd. Licenties rechtstreeks op peaq gecontroleerd.';
    }
  }
  ids ??= await idsOnChain();

  const pools = new Map();
  const proofBlocks = new Map();
  const joining = [];
  let managerVersion;
  let implementationVersion;
  const warnings = new Set();
  const licenses = [];
  for (const id of ids) {
    const license = {id, wallet, currentPool: null, poolAddress: null, beneficiary: null,
      activatedAt: null, active: null, provedMiB: null, penalty: null};
    try {
      const details = tuple(await call(contract, 'b2dd1212', id), 6);
      if (address(details[0]) !== wallet) throw new Error('NFT-eigenaar is veranderd.');
      license.activatedAt = timestamp(details[3]);
    } catch {
      warnings.add('Activatiegegevens ontbreken voor een of meer licenties.');
    }
    try {
      managerVersion ??= code(manager).then(sha256);
      if (await managerVersion !== managerHash) throw new Error('Onbekende poolmanager.');
      license.beneficiary = address(await call(manager, 'd0018234', id));
      if (license.beneficiary === zero) license.beneficiary = null;
      const poolId = uint(await call(manager, '5b6ea3ff', id)).toString();
      if (poolId !== '0') {
        if (!pools.has(poolId)) pools.set(poolId, (async () => {
          const pool = address(await call(manager, 'ed3c62f5', poolId));
          implementationVersion ??= code(pool26Implementation).then(sha256);
          const [runtime, implementation] = await Promise.all([code(pool), implementationVersion]);
          if (runtime.toLowerCase() !== poolCode || implementation !== implementationHash ||
              uint(await call(pool, 'e0d7d0e9')).toString() !== poolId) {
            throw new Error('Onbekend poolcontract.');
          }
          const members = new Set(decodeMembers(await call(pool, '3b703bbf')));
          return {pool, members};
        })());
        const {pool, members} = await pools.get(poolId);
        license.currentPool = poolId;
        license.poolAddress = pool;
        if (members.has(id)) {
          const state = tuple(await call(pool, 'a093c9f8', id), 9);
          license.provedMiB = uint(state[0]).toString();
          license.penalty = Number(uint(state[6], 8));
          const lastProof = uint(state[3]);
          if (lastProof > 0n) {
            if (lastProof > BigInt(tag)) throw new Error('Bewijsblok ligt na het licentieblok.');
            const key = quantity(lastProof);
            if (!proofBlocks.has(key)) proofBlocks.set(key, rpc('eth_getBlockByNumber', [key, false]));
            const proofTime = BigInt((await proofBlocks.get(key)).timestamp);
            license.active = proofTime >= cutoff && proofTime <= headTime;
          } else {
            joining.push(license);
          }
        } else {
          license.active = false;
        }
      } else {
        license.active = false;
      }
    } catch {
      warnings.add(license.provedMiB == null
        ? 'Pool- of opslaggegevens ontbreken voor een of meer licenties.'
        : 'Activiteitsstatus kon niet voor alle licenties worden gecontroleerd.');
    }
    licenses.push(license);
  }
  if (joining.length) {
    try {
      const recent = await recentPoolJoins(rpc, head, cutoff, joining);
      for (const license of joining) license.active = recent.has(license.id);
    } catch {
      warnings.add('Recente pooltoetredingen konden niet worden gecontroleerd.');
    }
  }
  if ((await rpc('eth_getBlockByNumber', [tag, false])).hash !== head.hash) throw new Error('Het peaq-blok is gewijzigd.');
  return {licenses, source, sourceWarning, warnings: [...warnings], through: tag};
}

module.exports = {readLicenses, indexedIds, managerHash, implementationHash, poolCode, tuple};
