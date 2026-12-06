const {createConnection, isIP} = require('node:net');
const {manager, encode, uint, decodeMembers, sha256} = require('./tracker.cjs');
const {managerHash} = require('./licenses.cjs');

const helper = '0x9c9b267b2c73c2d96a26f18dea0d86cac4f11cb5';
const helperHash = '6ce0c2d2917ff901b069a9e4534725cc8010adeb4c034adf018aa40487a0df37';
const noAddress = '0x' + '0'.repeat(40);
const day = 86400;

function decodeChallenge(raw, members) {
  if (!/^0x[0-9a-f]+$/i.test(raw) || raw.length !== 2 + 64 * (2 + 8 * members.length)) {
    throw new Error('Invalid challenge result length');
  }
  const words = raw.slice(2).match(/.{64}/g).map(word => '0x' + word);
  if (uint(words[0]) !== 32n || uint(words[1]) !== BigInt(members.length)) throw new Error('Invalid challenge array');
  return members.map((id, index) => {
    const offset = 2 + 8 * index;
    return {
      id, provedMiB: uint(words[offset]).toString(),
      proofBlock: '0x' + uint(words[offset + 3]).toString(16),
      penalty: Number(uint(words[offset + 6], 8))
    };
  });
}

function qualityScore(age, penalty) {
  if (!Number.isSafeInteger(age) || age < 0 || !Number.isInteger(penalty) || penalty < 0) return null;
  return Math.round(60 * Math.max(0, 1 - age / day) + 40 * (1 - Math.min(penalty, 10) / 10));
}

function rankNodes(nodes) {
  const ranked = nodes.toSorted((a, b) => (b.score ?? -1) - (a.score ?? -1) || a.pool - b.pool || Number(a.id) - Number(b.id));
  const pools = new Map();
  let global = {count: 0, score: null, rank: null};
  function next(previous, score) {
    if (score === null) return previous;
    const count = previous.count + 1;
    return {count, score, rank: previous.score === score ? previous.rank : count};
  }
  return ranked.map(node => {
    global = next(global, node.score);
    const pool = next(pools.get(node.pool) ?? {count: 0, score: null, rank: null}, node.score);
    pools.set(node.pool, pool);
    return {...node, overallRank: node.score == null ? null : global.rank, poolRank: node.score == null ? null : pool.rank};
  });
}

async function readRankings(rpc) {
  if (await rpc('eth_chainId') !== '0xd0a') throw new Error('Unexpected chain');
  const head = await rpc('eth_getBlockByNumber', ['finalized', false]);
  const tag = head.number;
  const time = Number(head.timestamp);
  const call = (to, data) => rpc('eth_call', [{to, data: '0x' + data}, tag]);
  const versions = await Promise.all([manager, helper].map(target => rpc('eth_getCode', [target, tag]).then(sha256)));
  if (versions[0] !== managerHash || versions[1] !== helperHash) throw new Error('Unknown DeNet contract versions');
  // The manager stores the next pool ID, including gaps for unregistered IDs.
  const nextId = Number(uint(await call(manager, '18e56131'), 32));
  if (nextId < 1 || nextId > 1000) throw new Error('Unexpected pool range');
  const ids = Array.from({length: nextId - 1}, (_, index) => index + 1);
  const pools = [];
  const nodes = [];
  const missingPools = [];
  const proofTimes = new Map();
  async function getPool(id) {
    const raw = await call(manager, 'ed3c62f5' + encode(id));
    if (!/^0x0{24}[0-9a-f]{40}$/i.test(raw)) throw new Error('Invalid pool address');
    const address = '0x' + raw.slice(-40).toLowerCase();
    if (address === noAddress) return;
    if (uint(await call(address, 'e0d7d0e9')) !== BigInt(id)) throw new Error('Unexpected pool ID');
    const registered = {id, address, count: null};
    pools.push(registered);
    const members = decodeMembers(await call(helper, 'ae6a1ee0' + encode(address)));
    if (members.length > 32) throw new Error('Unexpected active pool size');
    if (!members.length) {
      registered.count = 0;
      return;
    }
    const challenge = await call(helper, 'cb2e40fa' + encode(address) + encode(64) + encode(members.length) + members.map(encode).join(''));
    const roster = decodeChallenge(challenge, members);
    registered.count = roster.length;
    nodes.push(...roster.map(row => ({...row, pool: id})));
  }
  await Promise.all(ids.map(async id => {
    try { await getPool(id); }
    catch { missingPools.push(id); }
  }));
  if (ids.length && !pools.some(pool => pool.count !== null)) throw new Error('Pool data unavailable');

  const rows = await Promise.all(nodes.map(async node => {
    let lastProof = null;
    let score = null;
    if (node.proofBlock !== '0x0' && BigInt(node.proofBlock) <= BigInt(tag)) {
      if (!proofTimes.has(node.proofBlock)) proofTimes.set(node.proofBlock,
        rpc('eth_getBlockByNumber', [node.proofBlock, false]).then(block => Number(block.timestamp)));
      try {
        const timestamp = await proofTimes.get(node.proofBlock);
        score = qualityScore(time - timestamp, node.penalty);
        if (score !== null) lastProof = new Date(timestamp * 1000).toISOString();
      } catch {
        // An unavailable timestamp has no score.
      }
    }
    return {...node, score, lastProof};
  }));
  if ((await rpc('eth_getBlockByNumber', [tag, false])).hash !== head.hash) throw new Error('Block changed during ranking');
  return {
    through: tag, asOf: new Date(time * 1000).toISOString(),
    pools: pools.sort((a, b) => a.id - b.id),
    missingPools: missingPools.sort((a, b) => a - b),
    rows: rankNodes(rows)
  };
}

function parseEndpoints(config) {
  if (!config || Array.isArray(config) || typeof config !== 'object') throw new Error('Invalid endpoint configuration');
  const entries = Object.entries(config);
  if (entries.length > 50) throw new Error('Too many endpoints');
  return new Map(entries.map(([id, value]) => {
    if (!/^(0|[1-9]\d{0,9})$/.test(id) || BigInt(id) > 0xffffffffn || !value || !isIP(value.ip) ||
        !Number.isInteger(value.port) || value.port < 1 || value.port > 65535) throw new Error('Invalid node endpoint');
    return [id, {ip: value.ip, port: value.port}];
  }));
}

function tcpReachable({ip, port}, signal) {
  return new Promise(resolve => {
    const socket = createConnection({host: ip, port, signal});
    function finish(ok) {
      socket.destroy();
      resolve(ok);
    }
    socket.setTimeout(2500, () => finish(false));
    socket.once('connect', () => finish(true));
    socket.once('error', () => finish(false));
  });
}

async function readPoolTransactions(pool, apiKey, signal, fetcher = fetch) {
  if (!apiKey) return {state: 'noKey'};
  const response = await fetcher('https://peaq.api.subscan.io/api/scan/evm/transactions', {
    method: 'POST', headers: {'Content-Type': 'application/json', 'X-API-Key': apiKey},
    body: JSON.stringify({contract: pool, page: 0, row: 100}),
    signal: AbortSignal.any([signal, AbortSignal.timeout(8000)]),
    redirect: 'error'
  });
  if (!response.ok) throw new Error('Subscan HTTP ' + response.status);
  const {code, data} = await response.json();
  if (code !== 0 || !Number.isSafeInteger(data?.count) || data.count < 0 ||
      (!Array.isArray(data.list) && !(data.count === 0 && data.list == null))) {
    throw new Error('Invalid Subscan transaction response');
  }
  const transactions = new Map();
  for (const tx of data.list ?? []) {
    if (!/^0x[0-9a-f]{64}$/i.test(tx.hash) || typeof tx.success !== 'boolean' || typeof tx.to !== 'string') {
      throw new Error('Invalid Subscan transaction');
    }
    if (tx.to.toLowerCase() !== pool) continue;
    const hash = tx.hash.toLowerCase();
    if (transactions.has(hash) && transactions.get(hash) !== tx.success) throw new Error('Conflicting transaction status');
    transactions.set(hash, tx.success);
  }
  return {state: 'sample', total: transactions.size, failed: [...transactions.values()].filter(success => !success).length};
}

module.exports = {readRankings, rankNodes, qualityScore, decodeChallenge, parseEndpoints, tcpReachable, readPoolTransactions};
