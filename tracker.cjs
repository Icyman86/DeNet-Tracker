
const chainId = 3338;
const tby = '0xfa99c5a41eb33521cba06d5de0f9fd93837e5c99';
const pool26 = '0xfef4d0071e5f0077fe6ef0c4bfc02be13d758b45';
const pool26Implementation = '0xeccc025b10e11ebb8f6147faa780581aad981610';
const implementationSlot = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const minimalProxy = /^0x363d3d373d3d3d363d73([0-9a-f]{40})5af43d82803e903d91602b57fd5bf3$/i;
const runtimeCode = /^0x(?:[0-9a-f]{2})+$/i;
const manager = '0x591e97ec28476762bc376000258715682a14ff04';
const referenceSnapshot = '0x3588e423586ee89cae414a05731554a56222a5f95e5142e442986d04b7025ab7';
const transfer = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const isAddress = /^0x[0-9a-f]{40}$/i;
const isHash = /^0x[0-9a-f]{64}$/i;
const word = /^[0-9a-f]{64}$/i;
const hex = number => '0x' + number.toString(16);
const encode = number => BigInt(number).toString(16).padStart(64, '0');
async function sha256(code) {
  const bytes = Uint8Array.from(code.slice(2).match(/../g) || [], pair => parseInt(pair, 16));
  const digest = await crypto.subtle.digest('SHA-256', bytes);
  return Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
}

function uint(data, bits = 256) {
  if (typeof data !== 'string' || !word.test(data.slice(2)) || !data.startsWith('0x')) {
    throw new Error('Ongeldig ABI-woord.');
  }
  const value = BigInt(data);
  if (value >= 1n << BigInt(bits)) throw new Error('ABI-waarde valt buiten bereik.');
  return value;
}

function decodeMembers(data) {
  if (typeof data !== 'string' || !/^0x(?:[a-f0-9]{64}){2,}$/i.test(data)) throw new Error('Ongeldige ledenlijst.');
  const [offset, length, ...members] = data.slice(2).match(/.{64}/g);
  if (uint('0x' + offset) !== 32n || uint('0x' + length) !== BigInt(members.length)) throw new Error('Ongeldige ledenlijst.');
  const ids = members.map(value => uint('0x' + value, 32).toString());
  if (new Set(ids).size !== ids.length) throw new Error('Dubbele licenties in de ledenlijst.');
  return ids.sort((a, b) => Number(a) - Number(b));
}

function decodeStorageMembers(words, metadata) {
  const count = Number((uint(metadata) >> 72n) & 0xffn);
  if (count > 32) throw new Error('Meer actieve licenties dan posities in de poolopslag.');
  const packed = words.map(value => uint(value));
  const ids = Array.from({length: count}, (_, index) =>
    ((packed[Math.floor(index / 8)] >> BigInt(32 * (index % 8))) & 0xffffffffn).toString());
  if (new Set(ids).size !== count) throw new Error('Dubbele actieve licenties in de poolopslag.');
  return ids.sort((a, b) => Number(a) - Number(b));
}

function decodeSnapshot(transaction, receipt) {
  const target = transaction?.to?.toLowerCase();
  if (target !== pool26 || receipt?.status !== '0x1' ||
      receipt.transactionHash?.toLowerCase() !== transaction.hash?.toLowerCase() ||
      receipt.blockNumber !== transaction.blockNumber ||
      !/^0x8929ed2f[0-9a-f]{192}$/i.test(transaction.input)) return null;
  try {
    return {licenseId: uint('0x' + transaction.input.slice(10, 74), 32).toString(), poolAddress: target};
  } catch {
    return null;
  }
}

function verifiedProfiles(config = {}) {
  const profiles = new Map([[pool26, {id: '26', implementation: pool26Implementation}]]);
  for (const [address, profile] of Object.entries(config.pools ?? {})) {
    const pool = address.toLowerCase();
    const id = String(profile.id);
    if (!isAddress.test(pool) || !/^(?:0|[1-9][0-9]*)$/.test(id)) {
      throw new Error('Ongeldig geverifieerd poolprofiel.');
    }
    const pins = {};
    for (const field of ['poolCodeSha256', 'managerCodeSha256']) {
      if (pool === pool26 && profile[field] === undefined) continue;
      if (!/^[0-9a-f]{64}$/i.test(profile[field])) throw new Error('Ongeldige bytecodehash in poolprofiel.');
      pins[field] = profile[field].toLowerCase();
    }
    if (pool === pool26 && id === '26') {
      profiles.set(pool, {id, implementation: pool26Implementation, ...pins});
    } else if (pool !== pool26 && /^0x[0-9a-f]{8}$/i.test(profile.membersSelector)) {
      profiles.set(pool, {id, membersSelector: profile.membersSelector.toLowerCase(), ...pins});
    } else {
      throw new Error('Ongeldig geverifieerd poolprofiel.');
    }
  }
  return profiles;
}

function parseTransfers(logs, wallets) {
  const selected = new Set(wallets);
  const transfers = new Map();
  for (const log of logs) {
    if (log.removed) throw new Error('De RPC retourneerde een verwijderde log. Scan opnieuw.');
    if (log.address?.toLowerCase() !== tby || log.topics?.[0]?.toLowerCase() !== transfer ||
        log.topics.length !== 3 || !log.topics.slice(1).every(topic => /^0x0{24}[0-9a-f]{40}$/i.test(topic)) ||
        !isHash.test(log.transactionHash) || !/^0x[0-9a-f]+$/i.test(log.logIndex) ||
        !/^0x[0-9a-f]+$/i.test(log.blockNumber)) throw new Error('Ongeldige TBY-transferlog van de RPC.');
    const wallet = '0x' + log.topics[2].slice(-40).toLowerCase();
    if (!selected.has(wallet)) continue;
    const hash = log.transactionHash.toLowerCase();
    const logIndex = hex(BigInt(log.logIndex));
    const id = chainId + ':' + hash + ':' + logIndex;
    const raw = uint(log.data).toString();
    const row = {id, hash, logIndex, wallet, raw, block: hex(BigInt(log.blockNumber)),
      from: '0x' + log.topics[1].slice(-40).toLowerCase()};
    const previous = transfers.get(id);
    if (previous && JSON.stringify(previous) !== JSON.stringify(row)) throw new Error('Dubbele log met conflicterende gegevens.');
    transfers.set(id, row);
  }
  return [...transfers.values()];
}

function hasRelevantWrite(trace, target, watched) {
  const logs = trace?.structLogs;
  if (!Array.isArray(logs) || !logs.length || !isAddress.test(target)) return true;
  const initialDepth = logs[0].depth;
  if (initialDepth !== 1) return true;
  const contexts = new Map([[initialDepth, target.toLowerCase()]]);
  for (let index = 0; index < logs.length; index++) {
    const {op, depth, stack} = logs[index];
    const context = contexts.get(depth);
    if (!context) return true;
    if (['SSTORE', 'TSTORE', 'SELFDESTRUCT'].includes(op) && watched.has(context)) return true;
    const next = logs[index + 1];
    if (!next || next.depth <= depth) continue;
    if (next.depth !== depth + 1) return true;
    if (['DELEGATECALL', 'CALLCODE'].includes(op)) {
      contexts.set(next.depth, context);
    } else if (['CALL', 'STATICCALL'].includes(op) && /^[0-9a-f]{1,64}$/i.test(stack?.at(-2)?.replace(/^0x/i, ''))) {
      contexts.set(next.depth, '0x' + stack.at(-2).replace(/^0x/i, '').slice(-40).padStart(40, '0').toLowerCase());
    } else {
      // Creation and unfamiliar call frames cannot be attributed safely.
      return true;
    }
  }
  return false;
}

async function scan(rpc, wallets, days, {now = Date.now(), profiles = verifiedProfiles(), checkpoint, maxLogRange = 2000n, includeCurrentLicenses = true, blockTag = 'latest'} = {}) {
  if (Number(await rpc('eth_chainId')) !== chainId) throw new Error('Het RPC-adres verwijst niet naar peaq mainnet.');
  const cache = new Map();
  function cached(method, params) {
    const key = JSON.stringify([method, params]);
    if (!cache.has(key)) cache.set(key, Promise.resolve().then(() => rpc(method, params)));
    return cache.get(key);
  }
  const block = tag => cached('eth_getBlockByNumber', [tag, false]);
  const call = (to, data, tag) => cached('eth_call', [{to, data}, tag]);
  const latest = await block(blockTag);
  const head = BigInt(latest.number);
  const headTime = Number(latest.timestamp) * 1000;
  if (!isHash.test(latest.hash) || !Number.isSafeInteger(headTime)) throw new Error('Ongeldig peaq-blok.');
  const dayMs = 86400000;
  const today = Math.floor(now / dayMs) * dayMs;
  const start = today - (days - 1) * dayMs;
  if (headTime < start) throw new Error('Het laatste peaq-blok valt buiten de gekozen periode.');
  const decimals = Number(uint(await call(tby, '0x313ce567', latest.number), 8));
  if (decimals !== 18) throw new Error('Het TBY-contract gaf geen 18 decimalen terug.');
  let first = 0n;
  let last = head;
  let previousRows = [];
  if (checkpoint && Date.parse(checkpoint.startDate) <= start && BigInt(checkpoint.through) <= head &&
      (await block(checkpoint.through)).hash === checkpoint.hash) {
    first = BigInt(checkpoint.through) + 1n;
    if (Date.parse(checkpoint.throughDate) >= start) last = first;
    previousRows = checkpoint.rows.filter(row => Date.parse(row.date) >= start);
  }
  while (first < last) {
    const middle = (first + last) / 2n;
    if (Number((await block(hex(middle))).timestamp) * 1000 < start) first = middle + 1n;
    else last = middle;
  }

  const warnings = new Set();
  const balances = await Promise.all(wallets.map(async wallet => {
    try {
      return {wallet, raw: uint(await call(tby, '0x70a08231' + encode(wallet), latest.number)).toString()};
    } catch {
      warnings.add('Saldo kon niet voor alle wallets worden opgehaald.');
      return {wallet, raw: null};
    }
  }));
  const recipients = wallets.map(wallet => '0x' + encode(wallet));
  async function logRange(start, end) {
    const logs = [];
    let pageSize = maxLogRange;
    for (let from = start; from <= end;) {
      const to = from + pageSize - 1n < end ? from + pageSize - 1n : end;
      try {
        const page = await rpc('eth_getLogs', [{
          address: tby, fromBlock: hex(from), toBlock: hex(to), topics: [transfer, null, recipients]
        }]);
        if (!Array.isArray(page)) throw new Error('Ongeldig RPC-resultaat voor logs.');
        for (const log of page) {
          const height = BigInt(log.blockNumber);
          if (height < from || height > to) throw new Error('De RPC retourneerde een log buiten het opgevraagde bereik.');
          logs.push(log);
        }
        from = to + 1n;
      } catch (error) {
        if (error.rateLimited) throw error;
        if ((!error.retryable && !/limit|range|too many|response size|query timeout/i.test(error.message)) || to - from + 1n <= 125n) {
          throw new Error('TBY-logscan onvolledig. ' + error.message);
        }
        const smaller = (to - from + 1n) / 2n;
        pageSize = smaller > 125n ? smaller : 125n;
      }
    }
    return logs;
  }
  const span = head - first + 1n;
  const chunks = span > maxLogRange * 2n ? 3n : 1n;
  const chunkSize = (span + chunks - 1n) / chunks;
  const ranges = [];
  for (let from = first; from <= head; from += chunkSize) {
    const end = from + chunkSize - 1n;
    ranges.push(logRange(from, end < head ? end : head));
  }
  const logs = (await Promise.all(ranges)).flat();

  const freshRows = parseTransfers(logs, wallets);
  const rows = [...previousRows, ...freshRows];
  const licenses = new Map();
  function remember(id, wallet, currentPool = null) {
    const key = id + ':' + wallet;
    const entry = licenses.get(key) ?? {id, wallet, currentPool: null};
    if (currentPool !== null) entry.currentPool = currentPool;
    licenses.set(key, entry);
  }

  const poolStates = new Map();
  function poolState(pool, tag) {
    const key = pool + ':' + tag;
    if (!poolStates.has(key)) poolStates.set(key, (async () => {
      const code = await cached('eth_getCode', [pool, tag]);
      if (!runtimeCode.test(code)) throw new Error('Geen poolcode op dit blok.');
      const profile = profiles.get(pool);
      if (profile.poolCodeSha256 && await sha256(code) !== profile.poolCodeSha256) throw new Error('Onbekende poolimplementatie.');
      const id = uint(await call(pool, '0xe0d7d0e9', tag)).toString();
      if (id !== profile.id) throw new Error('Onverwacht pool-ID.');
      return {id, code};
    })());
    return poolStates.get(key);
  }

  const rosters = new Map();
  function roster(pool, tag) {
    const key = pool + ':' + tag;
    if (!rosters.has(key)) rosters.set(key, (async () => {
      const profile = profiles.get(pool);
      const {code} = await poolState(pool, tag);
      const managerCode = await cached('eth_getCode', [manager, tag]);
      if (!runtimeCode.test(managerCode) ||
          (profile.managerCodeSha256 && await sha256(managerCode) !== profile.managerCodeSha256)) {
        throw new Error('Onbekende managerimplementatie.');
      }
      if (!profile.implementation) {
        return {ids: decodeMembers(await call(pool, profile.membersSelector, tag)), managerCode};
      }

      const storage = slot => cached('eth_getStorageAt', [pool, slot, tag]);
      const minimalTarget = minimalProxy.exec(code)?.[1];
      let target = minimalTarget ? '0x' + minimalTarget.toLowerCase() : null;
      if (!target && code.toLowerCase().includes(implementationSlot.slice(2))) {
        const slot = await storage(implementationSlot);
        if (/^0x0{24}[0-9a-f]{40}$/i.test(slot)) target = '0x' + slot.slice(-40).toLowerCase();
      }
      if (target !== profile.implementation) throw new Error('Onbekende poolimplementatie of storage-layout.');
      const implementationCode = await cached('eth_getCode', [target, tag]);
      if (!runtimeCode.test(implementationCode)) throw new Error('Implementatiecode ontbreekt op dit blok.');
      const [metadata, ...words] = await Promise.all(['0x8', '0x1', '0x2', '0x3', '0x4'].map(storage));
      return {ids: decodeStorageMembers(words, metadata), managerCode, implementationCode};
    })());
    return rosters.get(key);
  }

  async function beneficiary(id, tag) {
    const raw = await call(manager, '0xd0018234' + encode(id), tag);
    if (!/^0x0{24}[0-9a-f]{40}$/i.test(raw)) throw new Error('Ongeldig beloningsadres.');
    return '0x' + raw.slice(-40).toLowerCase();
  }
  async function matches(ids, wallet, tag) {
    const matching = [];
    // Bound RPC concurrency while allowing per-block calls to be reused.
    for (let offset = 0; offset < ids.length; offset += 8) {
      const batch = ids.slice(offset, offset + 8);
      const accounts = await Promise.all(batch.map(id => beneficiary(id, tag)));
      matching.push(...batch.filter((_, index) => accounts[index] === wallet));
    }
    return matching;
  }

  let traceUnsupported = false;
  async function blockTrace(tag) {
    try {
      return await cached('debug_traceBlockByNumber', [tag, {
        tracer: 'prestateTracer', tracerConfig: {diffMode: true}
      }]);
    } catch (error) {
      if (/-32601|-32602|not supported|not available/i.test(error.message)) traceUnsupported = true;
      throw error;
    }
  }
  async function stableBlock(tag, pool, hash) {
    if (traceUnsupported) return false;
    const {transactions} = await block(tag);
    const traces = await blockTrace(tag);
    if (!Array.isArray(transactions) || !Array.isArray(traces) || traces.length !== transactions.length) return false;
    const stable = traces.every(({txHash, result}, i) => {
      if (txHash?.toLowerCase() !== transactions[i]?.toLowerCase() || !result?.pre || !result?.post) return false;
      return [result.pre, result.post].every(state => Object.entries(state).every(([address, diff]) => {
        if (![pool, manager].includes(address.toLowerCase())) return true;
        return !Object.keys(diff.storage ?? {}).length && !Object.hasOwn(diff, 'code') && !Object.hasOwn(diff, 'nonce');
      }));
    });
    if (!stable) return false;
    const transaction = await cached('eth_getTransactionByHash', [hash]);
    if (transaction.hash?.toLowerCase() !== hash || transaction.blockNumber !== tag) return false;
    const execution = await cached('debug_traceTransaction', [hash, {disableMemory: true, disableStorage: true}]);
    return !hasRelevantWrite(execution, transaction.to, new Set([pool, manager]));
  }

  if (includeCurrentLicenses) for (const pool of profiles.keys()) {
    try {
      const {ids} = await roster(pool, latest.number);
      const {id: currentPool} = await poolState(pool, latest.number);
      for (const wallet of wallets) {
        for (const id of await matches(ids, wallet, latest.number)) remember(id, wallet, currentPool);
      }
    } catch {
      warnings.add('Actuele poolleden of beloningsadressen ontbreken.');
    }
  }
  // The supplied snapshot is a discovery hint, never a reward or current membership proof.
  if (includeCurrentLicenses) try {
    const [tx, receipt] = await Promise.all([
      cached('eth_getTransactionByHash', [referenceSnapshot]), cached('eth_getTransactionReceipt', [referenceSnapshot])
    ]);
    const snapshot = decodeSnapshot(tx, receipt);
    if (snapshot && tx.hash.toLowerCase() === referenceSnapshot && BigInt(tx.blockNumber) <= head) {
      const historicalPool = await poolState(snapshot.poolAddress, tx.blockNumber);
      const wallet = await beneficiary(snapshot.licenseId, tx.blockNumber);
      if (wallets.includes(wallet)) {
        remember(snapshot.licenseId, wallet);
        licenses.get(snapshot.licenseId + ':' + wallet).snapshotPool = historicalPool.id;
      }
    }
  } catch {
    warnings.add('Het bekende snapshot kon niet worden gecontroleerd.');
  }

  for (const row of previousRows) {
    if (row.attributionWarning) warnings.add(row.attributionWarning);
    for (const id of row.licenseIds) remember(id, row.wallet);
  }
  await Promise.all(freshRows.map(async row => {
    row.date = new Date(Number((await block(row.block)).timestamp) * 1000).toISOString();
  }));
  const firstPool = !includeCurrentLicenses && freshRows.find(row => profiles.has(row.from));
  if (firstPool) await blockTrace(firstPool.block).catch(() => {});
  if (traceUnsupported) {
    await Promise.allSettled(freshRows.filter(row => profiles.has(row.from)).map(row => poolState(row.from, row.block)));
  }
  for (const row of freshRows) {
    row.kind = profiles.has(row.from) ? 'pool' : 'other';
    row.status = row.kind === 'pool' ? 'unknown' : 'other';
    row.poolId = null;
    row.licenseIds = [];
    if (row.kind !== 'pool') continue;
    try {
      const current = await poolState(row.from, row.block);
      row.poolId = current.id;
      if (traceUnsupported) {
        row.reason = 'Deze RPC ondersteunt de vereiste historische trace niet.';
        row.attributionWarning = 'Historische pool- of licentiegegevens zijn onvolledig.';
        warnings.add(row.attributionWarning);
        continue;
      }
      const previousBlock = hex(BigInt(row.block) - 1n);
      const previous = await poolState(row.from, previousBlock);
      const before = await roster(row.from, previousBlock);
      const after = await roster(row.from, row.block);
      if (previous.code !== current.code || previous.id !== current.id ||
          before.managerCode !== after.managerCode || before.implementationCode !== after.implementationCode ||
          before.ids.join(',') !== after.ids.join(',')) {
        row.reason = 'Pooltoestand gewijzigd in het uitbetalingsblok.';
        continue;
      }
      const candidates = await matches(after.ids, row.wallet, row.block);
      const earlier = await matches(before.ids, row.wallet, previousBlock);
      if (candidates.join(',') !== earlier.join(',') || (candidates.length && !await stableBlock(row.block, row.from, row.hash))) {
        row.reason = 'Begunstigde of pooltoestand binnen het blok onzeker.';
        row.attributionWarning = 'Niet alle koppelingen konden binnen het uitbetalingsblok worden geverifieerd.';
        warnings.add(row.attributionWarning);
        continue;
      }
      row.licenseIds = candidates;
      row.status = candidates.length === 1 ? 'assigned' : candidates.length > 1 ? 'shared' : 'unknown';
      for (const id of candidates) remember(id, row.wallet);
    } catch (error) {
      row.reason = /storage-layout/.test(error.message) ? error.message :
        'Historische RPC-data, trace of ondersteunde contracttoestand ontbreekt.';
      row.attributionWarning = 'Historische pool- of licentiegegevens zijn onvolledig.';
      warnings.add(row.attributionWarning);
    }
  }

  if ((await rpc('eth_getBlockByNumber', [latest.number, false])).hash !== latest.hash) {
    throw new Error('De chain veranderde tijdens de scan. Scan opnieuw.');
  }
  return {tokenContract: tby, decimals, balances, rows, licenses: [...licenses.values()], warnings: [...warnings], through: latest.number, hash: latest.hash,
    startDate: new Date(start).toISOString(), throughDate: new Date(headTime).toISOString(),
    averageUntil: new Date(Math.min(today, Math.floor(headTime / dayMs) * dayMs)).toISOString()};
}

module.exports = {
  scan, verifiedProfiles, decodeSnapshot,
  manager, tby, transfer, pool26Implementation, uint, encode, decodeMembers, sha256
};
