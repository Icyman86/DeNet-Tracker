const {poolDay, blockFinder} = require('./history.cjs');
const {scan, verifiedProfiles, pool26Implementation} = require('./tracker.cjs');
const {readLicenses, managerHash} = require('./licenses.cjs');
const {readRankings, readPoolTransactions} = require('./rankings.cjs');
const {withRpcFallback} = require('./rpc.cjs');
const {poolEconomics} = require('./economics.cjs');
const quickNodes = ['https://quicknode1.peaq.xyz', 'https://quicknode2.peaq.xyz', 'https://quicknode3.peaq.xyz'];
const denetRpc = 'https://rpc.denetwork.xyz';
function createApi({extraRpcs = [], apiKey, loadProfiles = verifiedProfiles,
  probeNodes = async () => ({probes: {}, endpointConfigError: false}),
  logAmounts = () => {}} = {}) {
  const rpcUrls = [
    ...extraRpcs,
    ...quickNodes, 'https://peaq.api.onfinality.io/public', 'https://evm.peaq.network', denetRpc
  ].filter(Boolean);
  const cycleCache = new Map();
  const scanCheckpoints = new Map();
  const address = /^0x[0-9a-f]{40}$/i;
  function decodePoolCandidates(input) {
    // The supplied batch call has one ABI array argument. The exact ABI and
    // its relation to individual Transfer logs still need confirmation.
    if (!/^0x7177db87(?:[0-9a-f]{64}){2,}$/i.test(input)) return null;
    const [offset, count, ...entries] = input.slice(10).match(/.{64}/g);
    if (BigInt('0x' + offset) !== 32n || BigInt('0x' + count) !== BigInt(entries.length)) return null;
    return entries.map(word => BigInt('0x' + word).toString());
  }

  const inventories = new Map();
  const incompletePools = inventory => inventory.warnings.some(warning => warning.startsWith('Pool-'));

  async function walletInventory(wallet, signal) {
    const saved = inventories.get(wallet);
    if (saved && Date.now() - Date.parse(saved.scannedAt) < 60000) return saved;
    let partial;
    let data;
    try {
      data = await withRpcFallback(rpcUrls, async (rpc, provider) => {
        const inventory = {
          ...await readLicenses(rpc, wallet, {apiKey, signal}),
          provider, scannedAt: new Date().toISOString()
        };
        if (rpc.outage && incompletePools(inventory)) {
          partial ??= inventory;
          throw rpc.outage;
        }
        return inventory;
      }, {signal});
    } catch (error) {
      signal.throwIfAborted();
      if (!partial) throw error;
      data = partial;
    }
    if (!incompletePools(data)) {
      inventories.delete(wallet);
      inventories.set(wallet, data);
      if (inventories.size > 20) inventories.delete(inventories.keys().next().value);
    }
    return data;
  }

  const rankingRpcs = [
    ...extraRpcs,
    'https://peaq.api.onfinality.io/public', ...rpcUrls
  ].filter(Boolean);
  const before = blockFinder();
  let rankingSnapshot;
  const poolSamples = new Map();

  async function loadRanking(signal) {
    if (rankingSnapshot && rankingSnapshot.scannedAt.slice(0, 10) === new Date().toISOString().slice(0, 10)) return rankingSnapshot;
    const data = await withRpcFallback(rankingRpcs, async (rpc, provider) => ({
      ...await readRankings(rpc), provider
    }), {signal});
    const {probes, endpointConfigError} = await probeNodes(data, signal);
    signal.throwIfAborted();
    rankingSnapshot = {...data, probes, endpointConfigError, scannedAt: new Date().toISOString()};
    return rankingSnapshot;
  }

  return async function handleApi(url, signal, historyApiKey = apiKey) {
    const rpcOptions = {signal};
    const send = (status, data) => ({status, data});
    if (url.pathname === '/api/ranking-index-status') return send(200, {hasKey: Boolean(historyApiKey)});
    if (url.pathname === '/api/ranking-history' || url.pathname === '/api/ranking-index') {
      const indexOnly = url.pathname === '/api/ranking-index';
      if (indexOnly && !historyApiKey) return send(200, {hasKey:false});
      const day = url.searchParams.get('date'), pool = url.searchParams.get('pool');
      const through = url.searchParams.get('through');
      if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(Date.parse(day)) ||
          !/^[1-9]\d{0,2}$/.test(pool) || !/^0x[0-9a-f]{1,10}$/i.test(through)) return send(400, {error:'Invalid history range'});
      try {
        return send(200, await withRpcFallback(rankingRpcs, rpc =>
          poolDay(rpc, pool, day, Number(through), before, historyApiKey, signal, indexOnly), rpcOptions));
      } catch (error) { return send(502, {error:error.message}); }
    }
    if (url.pathname === '/api/rankings') {
      try {
        const day = url.searchParams.get('date');
        if (day) {
          const end = Date.parse(day + 'T00:00:00Z') / 1000 + 86400;
          if (!/^\d{4}-\d{2}-\d{2}$/.test(day) || !Number.isFinite(end) || end > Date.now()/1000)
            return send(400, {error: 'Invalid archive date'});
          const result = await withRpcFallback(rankingRpcs, async (rpc, provider) => {
            if (await rpc('eth_chainId') !== '0xd0a') throw new Error('Unexpected chain');
            const head = await rpc('eth_getBlockByNumber', ['finalized', false]);
            if (Number(head.timestamp) < end) throw new Error('RPC behind');
            const block = await before(rpc, end, Number(head.number));
            const snapshot = await readRankings(rpc, '0x' + block.toString(16));
            if (snapshot.asOf.slice(0,10) !== day || snapshot.missingPools.length) throw new Error('Incomplete archive');
            return {...snapshot, provider, reconstructed: true, probes: {}, scannedAt: new Date().toISOString()};
          }, rpcOptions);
          return send(200, result);
        }
        return send(200, await loadRanking(signal));
      } catch (error) {
        return send(502, {error: error.message});
      }
    }
    if (url.pathname === '/api/pool-transactions') {
      const id = url.searchParams.get('pool');
      let pool = rankingSnapshot?.pools.find(pool => String(pool.id) === id);
      if (!pool && !rankingSnapshot && /^[1-9]\d{0,2}$/.test(id)) {
        const {manager, encode} = require('./tracker.cjs');
        try {
          const raw = await withRpcFallback(rankingRpcs, async rpc => {
            if (await rpc('eth_chainId') !== '0xd0a') throw new Error('Unexpected chain');
            return rpc('eth_call', [{to: manager, data: '0xed3c62f5' + encode(id)}, 'finalized']);
          }, rpcOptions);
          if (/^0x0{24}[0-9a-f]{40}$/i.test(raw) && BigInt(raw)) pool = {address: '0x' + raw.slice(-40).toLowerCase()};
        } catch (error) { return send(502, {error: error.message}); }
      }
      if (!pool) return send(404, {error: 'Pool unavailable'});
      if (!historyApiKey) return send(200, {state:'noKey'});
      const saved = poolSamples.get(pool.address);
      if (saved && Date.now() - saved.time < 120000) return send(200, saved.data);
      try {
        const data = await readPoolTransactions(pool.address, historyApiKey, signal);
        poolSamples.set(pool.address, {data, time: Date.now()});
        if (poolSamples.size > 50) poolSamples.delete(poolSamples.keys().next().value);
        return send(200, data);
      } catch (error) {
        return send(502, {error: error.message});
      }
    }
    if (url.pathname === '/api/transaction') {
      const hash = url.searchParams.get('hash');
      if (!/^0x[0-9a-f]{64}$/i.test(hash)) return send(400, {error: 'Ongeldige transactiehash.'});
      try {
        const transaction = await withRpcFallback(rpcUrls, async rpc => {
          if (Number(await rpc('eth_chainId')) !== 3338) throw new Error('RPC is geen peaq mainnet.');
          return rpc('eth_getTransactionByHash', [hash]);
        }, rpcOptions);
        return send(200, {
          to: transaction.to, input: transaction.input,
          poolCandidates: decodePoolCandidates(transaction.input)
        });
      } catch (error) {
        return send(502, {error: error.message});
      }
    }
    if (url.pathname === '/api/licenses') {
      const wallet = url.searchParams.get('wallet')?.toLowerCase();
      if (!address.test(wallet)) return send(400, {error: 'Gebruik een geldig walletadres.'});
      try {
        return send(200, await walletInventory(wallet, signal));
      } catch (error) {
        return send(502, {error: error.message});
      }
    }
    if (url.pathname === '/api/scan') {
      const wallets = [...new Set(url.searchParams.getAll('wallet').map(value => value.toLowerCase()))];
      const days = Number(url.searchParams.get('days'));
      if (!wallets.length || wallets.length > 10 || wallets.some(wallet => !address.test(wallet)) || ![7, 30].includes(days)) {
        return send(400, {error: 'Gebruik één tot tien wallets en een periode van 7 of 30 dagen.'});
      }
      try {
        const profiles = await loadProfiles();
        const inventoryWarnings = [];
        const storageInventories = [];
        for (const wallet of wallets) {
          try {
            const inventory = await walletInventory(wallet, signal);
            storageInventories.push(inventory);
            if (incompletePools(inventory)) inventoryWarnings.push('Actuele poolgegevens zijn onvolledig voor ' + wallet + '.');
            for (const {poolAddress, currentPool} of inventory.licenses) {
              if (poolAddress && !profiles.has(poolAddress)) {
                profiles.set(poolAddress, {id: currentPool, implementation: pool26Implementation, managerCodeSha256: managerHash});
              }
            }
          } catch {
            signal.throwIfAborted();
            inventoryWarnings.push('Actuele pools konden niet worden opgehaald voor ' + wallet + '.');
          }
        }
        const key = JSON.stringify([wallets.toSorted(), days, [...profiles].sort()]);
        const data = await withRpcFallback(rpcUrls, async (rpc, provider, url) => {
          const cacheKey = JSON.stringify([key, url]);
          const checkpoint = scanCheckpoints.get(cacheKey);
          const result = await scan(rpc, wallets, days, {
            profiles, checkpoint, includeCurrentLicenses: false, blockTag: 'finalized',
            maxLogRange: quickNodes.includes(url) ? 10000n : 2000n
          });
          if (rpc.outage && result.warnings.length) throw rpc.outage;
          if (checkpoint && BigInt(result.through) < BigInt(checkpoint.through)) {
            throw new Error('RPC loopt achter op de vorige scan.');
          }
          scanCheckpoints.delete(cacheKey);
          scanCheckpoints.set(cacheKey, result);
          if (scanCheckpoints.size > 8) scanCheckpoints.delete(scanCheckpoints.keys().next().value);
          const economics = {};
          const activePools = new Set(result.rows.filter(row => row.kind === 'pool').map(row => row.from));
          for (const inventory of storageInventories) for (const license of inventory.licenses) {
            if (license.poolAddress) activePools.add(license.poolAddress);
          }
          const first = BigInt(await before(rpc, Date.parse(result.startDate)/1000, Number(result.through))) + 1n;
          for (const pool of activePools) {
            try {
              economics[pool] = await poolEconomics(rpc, pool, profiles.get(pool)?.id,
                result.rows.filter(row => row.from === pool), result.through, {wallets,first,cache:cycleCache});
            } catch { signal.throwIfAborted(); }
          }
          return {...result, economics, provider};
        }, rpcOptions);
        logAmounts(data);
        return send(200, {...data, warnings: [...inventoryWarnings, ...data.warnings],
          storageInventories: storageInventories.length === wallets.length ? storageInventories : null,
          rewardCoverageIncomplete: inventoryWarnings.length > 0, scannedAt: new Date().toISOString()});
      }
      catch (error) { return send(502, {error: error.message}); }
    }
    return send(404, {error: 'Unknown API route'});
  };
}
module.exports = {createApi};
