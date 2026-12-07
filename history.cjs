const {manager, encode, decodeMembers, sha256} = require('./tracker.cjs');
const {managerHash} = require('./licenses.cjs');
const {helper, helperHash, decodeChallenge} = require('./rankings.cjs');

const quantity = n => '0x' + n.toString(16);
const secondsPerDay = 86400;

// Last block strictly before a UTC boundary. Share completed searches across
// pools, but never cache a failed request or a caller's cancellation.
function blockFinder() {
  const cache = new Map();
  return async function before(rpc, timestamp, head) {
    if (cache.has(timestamp)) return cache.get(timestamp);
    let lo = 0, hi = head;
    while (lo < hi) {
      const mid = Math.ceil((lo + hi) / 2);
      const block = await rpc('eth_getBlockByNumber', [quantity(mid), false]);
      if (Number(block.timestamp) < timestamp) lo = mid;
      else hi = mid - 1;
    }
    cache.set(timestamp, lo);
    if (cache.size > 500) cache.delete(cache.keys().next().value);
    return lo;
  };
}

function transitions(states) {
  const counts = {};
  for (let index = 1; index < states.length; index++) {
    const earlier = new Map(states[index - 1].map(node => [node.id, node]));
    for (const node of states[index]) {
      const previous = earlier.get(node.id);
      if (!previous) continue;
      const item = counts[node.id] ??= {proofs: 0, penalties: 0, intervals: 0};
      item.intervals++;
      if (BigInt(node.proofBlock) > BigInt(previous.proofBlock)) item.proofs++;
      item.penalties += Math.max(0, node.penalty - previous.penalty);
    }
  }
  return counts;
}

async function indexedSnapshots(rpc, pool, from, to, apiKey, signal, fetcher = fetch, counts = {}) {
  const seen = new Set();
  let expected;
  for (let page = 0; ; page++) {
    const response = await fetcher('https://peaq.api.subscan.io/api/scan/evm/transactions', {
      method: 'POST', redirect: 'error', headers: {'Content-Type':'application/json','X-API-Key':apiKey},
      body: JSON.stringify({contract: pool, block_range: from + '-' + to, row: 100, page}),
      signal: AbortSignal.any([signal, AbortSignal.timeout(12000)])
    });
    if (!response.ok) throw new Error('Subscan HTTP ' + response.status);
    const {code, data} = await response.json();
    if (code !== 0 || !Number.isSafeInteger(data?.count) || data.count < 0 ||
        (expected !== undefined && expected !== data.count)) throw new Error('Invalid Subscan count');
    expected = data.count;
    const list = data.list ?? [];
    const size = seen.size;
    for (const tx of list) {
      if (!/^0x[0-9a-f]{64}$/i.test(tx.hash)) throw new Error('Invalid transaction');
      const hash = tx.hash.toLowerCase();
      if (seen.has(hash)) continue;
      seen.add(hash);
      if (tx.to?.toLowerCase() !== pool) continue;
      if (typeof tx.success !== 'boolean') throw new Error('Missing receipt status');
      const detail = await rpc('eth_getTransactionByHash', [hash]);
      if (detail.hash?.toLowerCase() !== hash || detail.to?.toLowerCase() !== pool ||
          Number(detail.blockNumber) < from || Number(detail.blockNumber) > to) throw new Error('Transaction range mismatch');
      if (!/^0x8929ed2f[0-9a-f]{192}$/i.test(detail.input)) continue;
      const id = BigInt('0x' + detail.input.slice(10,74));
      if (id > 0xffffffffn) continue;
      const item = counts[id] ??= {attempts: 0, failed: 0};
      item.attempts++;
      if (!tx.success) item.failed++;
    }
    if (seen.size === expected) return counts;
    if (seen.size > expected || seen.size === size || list.length < 100) throw new Error('Incomplete Subscan pages');
  }
}

async function poolDay(rpc, poolId, day, through, before, apiKey, signal) {
  if (await rpc('eth_chainId') !== '0xd0a') throw new Error('Unexpected chain');
  const head = await rpc('eth_getBlockByNumber', [quantity(through), false]);
  const start = Date.parse(day + 'T00:00:00Z') / 1000;
  const end = Math.min(start + secondsPerDay, Number(head.timestamp) + 1);
  if (!(start < end)) throw new Error('Date outside ranking');
  const first = await before(rpc, start, through);
  const last = end > Number(head.timestamp) ? through : await before(rpc, end, through);
  const tag = quantity(last);
  for (const [address, hash] of [[manager, managerHash], [helper, helperHash]]) {
    if (await sha256(await rpc('eth_getCode', [address, tag])) !== hash) throw new Error('Unknown contract version');
  }
  const call = (to, input, block) => rpc('eth_call', [{to, data:'0x' + input}, quantity(block)]);
  const raw = await call(manager, 'ed3c62f5' + encode(poolId), last);
  if (!/^0x0{24}[0-9a-f]{40}$/i.test(raw)) throw new Error('Invalid pool');
  if (BigInt(raw) === 0n) return {counts:{}, tx:null, intervals:0, absent:true};
  const pool = '0x' + raw.slice(-40).toLowerCase();
  const blocks = [first];
  for (let time = start + 14400; time < end; time += 14400) blocks.push(await before(rpc, time, through));
  blocks.push(last);
  const states = [];
  for (const block of blocks) {
    if (BigInt(await call(manager, 'ed3c62f5' + encode(poolId), block)) !== BigInt(pool)) {
      states.push([]); continue;
    }
    const ids = decodeMembers(await call(helper, 'ae6a1ee0' + encode(pool), block));
    if (ids.length > 32) throw new Error('Invalid pool size');
    states.push(ids.length ? decodeChallenge(await call(helper, 'cb2e40fa' + encode(pool) + encode(64) +
      encode(ids.length) + ids.map(encode).join(''), block), ids) : []);
  }
  let tx = null, txPartial = false;
  if (apiKey) {
    const found = {};
    try {
      tx = first === last ? {} : await indexedSnapshots(rpc, pool, first + 1, last, apiKey, signal, fetch, found);
    } catch {
      signal.throwIfAborted();
      txPartial = true;
      if (Object.keys(found).length) tx = found;
    }
  }
  return {counts: transitions(states), intervals: states.length - 1, tx, txPartial, hasKey: Boolean(apiKey)};
}

module.exports = {poolDay, blockFinder, transitions, indexedSnapshots};
