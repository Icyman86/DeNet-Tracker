const {manager, tby, transfer, uint, encode, decodeMembers, sha256} = require('./tracker.cjs');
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
    const {code, data} = await response.json();
    if (!response.ok || code !== 0) throw new Error('Subscan HTTP ' + response.status + ' code ' + code);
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

function missedReward(fund, stored, total) {
  if (total <= 0n || stored > total) return null;
  return (fund / 30n) * stored / total;
}

async function cycleLosses(rpc, pool, poolId, first, last, stateAt, call) {
  const receiptBlocks = new Map();
  for (let from = first + 1; from <= last; from += 1000) {
    const logs = await rpc('eth_getLogs', [{address: tby, topics: [transfer, '0x' + encode(pool)],
      fromBlock: quantity(from), toBlock: quantity(Math.min(last, from + 999))}]);
    for (const log of logs) {
      if (log.removed || log.address.toLowerCase() !== tby || log.topics[0] !== transfer ||
          log.topics[1] !== '0x' + encode(pool)) throw new Error('Invalid pool transfer');
      const block = Number(log.blockNumber);
      if (block < from || block > Math.min(last, from + 999)) throw new Error('Invalid payout block');
      if (!receiptBlocks.has(block)) receiptBlocks.set(block, new Set());
      receiptBlocks.get(block).add(log.transactionHash);
    }
  }
  const losses = {};
  let cycles = 0;
  for (const [block, hashes] of receiptBlocks) {
    if (hashes.size !== 1) continue;
    const [hash] = hashes;
    const tx = await rpc('eth_getTransactionByHash', [hash]);
    if (tx.hash !== hash || Number(tx.blockNumber) !== block || tx.to?.toLowerCase() !== '0xc992df3948bde3dd401019b15dc9fcd27f0a3435' ||
        !tx.input.startsWith('0x7177db87') || !decodeMembers('0x' + tx.input.slice(10)).includes(String(poolId))) continue;
    const [before, after] = await Promise.all([stateAt(block - 1), stateAt(block)]);
    const post = new Map(after.map(row => [row.id, row]));
    const missed = before.filter(row => post.get(row.id)?.penalty === row.penalty + 1 &&
      post.get(row.id).proofBlock === row.proofBlock);
    cycles++;
    let fund, total;
    if (missed.length) {
      [fund, total] = await Promise.all(['96f1a1cc', '98eb92f8'].map(selector =>
        call(pool, selector, block - 1).then(raw => uint(raw))));
    }
    const ids = new Set(missed.map(row => row.id));
    for (const row of before) {
      if (!post.has(row.id)) continue;
      const item = losses[row.id] ??= {misses:0, priced:0, raw:'0'};
      if (!ids.has(row.id)) continue;
      item.misses++;
      const amount = missedReward(fund, BigInt(row.provedMiB), total);
      if (amount !== null) {
        item.priced++;
        item.raw = (BigInt(item.raw) + amount).toString();
      }
    }
  }
  return {losses, cycles};
}

async function poolDay(rpc, poolId, day, through, before, apiKey, signal, indexOnly = false) {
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
  if (!indexOnly) {
    const blocks = [first];
    for (let time = start + 14400; time < end; time += 14400) blocks.push(await before(rpc, time, through));
    blocks.push(last);
    const snapshots = new Map();
    async function readState(block) {
      if (BigInt(await call(manager, 'ed3c62f5' + encode(poolId), block)) !== BigInt(pool)) return [];
      const ids = decodeMembers(await call(helper, 'ae6a1ee0' + encode(pool), block));
      if (ids.length > 32) throw new Error('Invalid pool size');
      return ids.length ? decodeChallenge(await call(helper, 'cb2e40fa' + encode(pool) + encode(64) +
        encode(ids.length) + ids.map(encode).join(''), block), ids) : [];
    }
    function stateAt(block) {
      if (!snapshots.has(block)) snapshots.set(block, readState(block));
      return snapshots.get(block);
    }
    const states = await Promise.all(blocks.map(stateAt));
    let losses = null, cycles = 0;
    try {
      ({losses, cycles} = await cycleLosses(rpc, pool, poolId, first, last, stateAt, call));
    } catch { signal.throwIfAborted(); }
    return {counts: transitions(states), intervals: states.length - 1, losses, cycles};
  }
  let tx = null, txPartial = false, issue = null;
  if (apiKey) {
    const found = {};
    try {
      tx = first === last ? {} : await indexedSnapshots(rpc, pool, first + 1, last, apiKey, signal, fetch, found);
    } catch (error) {
      signal.throwIfAborted();
      issue = /401|403|API key/i.test(error.message) ? 'auth' : /429/.test(error.message) ? 'limit' : 'error';
      txPartial = true;
      if (Object.keys(found).length) tx = found;
    }
  }
  return {tx, txPartial, issue, hasKey: Boolean(apiKey)};
}

module.exports = {missedReward, cycleLosses, poolDay, blockFinder, transitions, indexedSnapshots};
