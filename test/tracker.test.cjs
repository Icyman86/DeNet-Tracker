const assert = require('node:assert/strict');
const {test} = require('node:test');
const {createHash} = require('node:crypto');
const {scan, verifiedProfiles, decodeSnapshot} = require('../tracker.cjs');
const f = require('./fixtures/pool26.json');
const storageFixture = require('./fixtures/pool26-storage.json');
const slot1967 = '0x360894a13ba1a3210667c828492db98dca3e2076cc3735a920a3ca505d382bbc';
const clone = implementation => '0x363d3d373d3d3d363d73' + implementation.slice(2) + '5af43d82803e903d91602b57fd5bf3';

const tby = '0xfa99c5a41eb33521cba06d5de0f9fd93837e5c99';
const manager = '0x591e97ec28476762bc376000258715682a14ff04';
const nextPool = '0x' + '4'.repeat(40);
const otherWallet = '0x' + '2'.repeat(40);
const regularSender = '0x' + '3'.repeat(40);
const code = '0x6000';
const codeHash = createHash('sha256').update(Buffer.from(code.slice(2), 'hex')).digest('hex');
// Test-only getter, mock heights and clock. The supplied hashes and TBY amounts are exact.
const getter = '0xdec0de01';
const hour = 3600000;
const now = Date.parse('2026-12-05T18:00:00Z');
const hex = n => '0x' + n.toString(16);
const word = n => BigInt(n).toString(16).padStart(64, '0');
const hash = n => '0x' + word(n);
const roster = [f.license, ...Array.from({length: 27}, (_, i) => String(2200 + i))];
const profiles = verifiedProfiles({pools: {
  [nextPool]: {id: '27', membersSelector: getter, poolCodeSha256: codeHash, managerCodeSha256: codeHash}
}});
const snapshot = {
  hash: f.snapshot, to: f.pool, blockNumber: '0x15',
  input: '0x8929ed2f' + word(f.license) + word(f.secondSnapshotWord) + word(123)
};
const receipt = {status: '0x1', transactionHash: f.snapshot, blockNumber: snapshot.blockNumber};

function log(payment, height, from = f.pool, to = f.wallet) {
  return {address: tby, transactionHash: payment.hash, logIndex: payment.index, blockNumber: hex(height),
    topics: ['0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef', hash(from), hash(to)],
    data: hash(payment.raw)};
}
const incoming = f.payments.map((payment, index) => log(payment, 22 + index));
const negative = log({hash: f.otherWalletBatch, index: '0x91', raw: '90000'}, 24, f.pool, otherWallet);
const ordinary = log({hash: hash(310), index: '0x1', raw: '123'}, 24, regularSender);
const secondInBatch = log({...f.payments[2], index: '0x94', raw: '1'}, 24);

function mock({logs = incoming, members = (pool) => pool === f.pool ? roster : [],
  address = id => id === f.license ? f.wallet : otherWallet, trace = () => ({pre: {}, post: {}}),
  execution = () => ({structLogs: [{op: 'STOP', depth: 1}]}), codeAt = address => address === f.pool ? clone(storageFixture.implementation) : code,
  head = 30, storageAt, logPageLimit, logPageError, failLogs = false, snapshotReceipt = receipt} = {}) {
  const calls = new Map();
  const rpc = async (method, params = []) => {
    const key = JSON.stringify([method, params]);
    calls.set(key, (calls.get(key) ?? 0) + 1);
    const heightOf = tag => tag === 'latest' ? head : Number(tag);
    if (method === 'eth_chainId') return '0xd0a';
    if (method === 'eth_getBlockByNumber') {
      const height = heightOf(params[0]);
      const timestamp = Math.floor((now - Math.min(head - height, 400000) * (logPageLimit ? hour / 4 : hour / 2)) / 1000);
      return {number: hex(height), hash: hash(height), timestamp: hex(timestamp), transactions: [hash(1000 + height)]};
    }
    if (method === 'eth_getLogs') {
      if (failLogs) throw new Error('RPC timeout');
      const {fromBlock, toBlock} = params[0];
      if (logPageLimit && Number(toBlock) - Number(fromBlock) + 1 > logPageLimit) {
        throw logPageError;
      }
      return logs.filter(log => Number(log.blockNumber) >= Number(fromBlock) && Number(log.blockNumber) <= Number(toBlock));
    }
    if (method === 'eth_getCode') return codeAt(...params);
    if (method === 'eth_getStorageAt') {
      const [pool, slot, block] = params;
      assert.equal(pool, f.pool);
      if (storageAt) return storageAt(slot, block);
      const ids = members(pool, heightOf(block));
      if (slot === '0x8') return hash(BigInt(ids.length) << 72n);
      assert.ok(['0x1', '0x2', '0x3', '0x4'].includes(slot));
      const first = (Number(slot) - 1) * 8;
      return hash(ids.slice(first, first + 8).reduce((packed, id, index) => packed | (BigInt(id) << BigInt(32 * index)), 0n));
    }
    if (method === 'eth_getTransactionByHash') {
      if (params[0] === snapshot.hash) return snapshot;
      const payment = logs.find(log => log.transactionHash === params[0]);
      return {hash: params[0], to: '0x' + payment.topics[1].slice(-40), blockNumber: payment.blockNumber};
    }
    if (method === 'debug_traceTransaction') return execution();
    if (method === 'eth_getTransactionReceipt') return snapshotReceipt;
    if (method === 'debug_traceBlockByNumber') {
      const height = heightOf(params[0]);
      return [{txHash: hash(1000 + height), result: trace(height)}];
    }
    if (method === 'eth_call') {
      const [{to, data}, tag] = params;
      const height = heightOf(tag);
      if (to === tby && data === '0x313ce567') return hash(18);
      if (to === tby && data.startsWith('0x70a08231')) return hash(43300000000000000n);
      if (to === manager && data.startsWith('0xd0018234')) return hash(address(BigInt('0x' + data.slice(10)).toString(), height));
      if (data === '0xe0d7d0e9') return hash(to === f.pool ? 26 : 27);
      if (data === getter) {
        const ids = members(to, height);
        return '0x' + [32, ids.length, ...ids].map(word).join('');
      }
    }
    throw new Error('Unexpected RPC: ' + method);
  };
  return {rpc, calls};
}
const run = (rpc, wallets = [f.wallet], configured = profiles) => scan(rpc, wallets, 7, {now, profiles: configured});
const sum = rows => rows.reduce((total, row) => total + BigInt(row.raw), 0n).toString();

test('fixture: drie betalingen aan 2135, andere begunstigde uit batch valt buiten selectie', async () => {
  const result = await run(mock({logs: [...incoming, negative]}).rpc);
  assert.equal(result.balances[0].raw, '43300000000000000');
  assert.equal(result.averageUntil, '2026-12-05T00:00:00.000Z');
  assert.deepEqual(result.rows.map(row => [row.hash, row.logIndex, row.poolId, row.status, row.licenseIds]), f.payments.map(payment =>
    [payment.hash, payment.index, f.poolId, 'assigned', [f.license]]));
  assert.equal(sum(result.rows), f.expectedTotal);
  assert.equal(result.licenses.find(row => row.id === f.license).currentPool, f.poolId);
  assert.deepEqual(result.warnings, []);
});

test('batchbetaling aan een andere geselecteerde wallet blijft buiten licentie 2135', async () => {
  const result = await run(mock({logs: [...incoming, negative]}).rpc, [f.wallet, otherWallet]);
  const row = result.rows.find(row => row.hash === f.otherWalletBatch);
  assert.equal(row.status, 'shared');
  assert.ok(!row.licenseIds.includes(f.license));
  assert.equal(sum(result.rows.filter(row => row.status === 'assigned')), f.expectedTotal);
});

test('gedeeld adres levert kandidaten op, plus bekende licentie zonder betalingen', async () => {
  const result = await run(mock({address: (id, height) =>
    id === f.license || id === '2200' || (id === '2201' && height === 30) ? f.wallet : otherWallet}).rpc);
  assert.ok(result.rows.every(row => row.status === 'shared' && row.licenseIds.join(',') === '2135,2200'));
  assert.equal(sum(result.rows), f.expectedTotal);
  assert.ok(result.licenses.some(row => row.id === '2201'));
});

test('poolwissel bewaart historische pool en behandelt wijziging in betalingsblok als onbekend', async () => {
  const after = log({hash: hash(312), index: '0x2', raw: '100'}, 29, nextPool);
  const transition = log({hash: hash(313), index: '0x2', raw: '101'}, 27);
  const {rpc} = mock({logs: [...incoming, transition, after], members: (pool, height) =>
    pool === f.pool && height < 27 || pool === nextPool && height >= 27 ? roster : []});
  const result = await run(rpc);
  assert.equal(result.licenses.find(row => row.id === f.license).currentPool, '27');
  assert.deepEqual(result.rows.map(row => [row.poolId, row.status]), [
    ['26', 'assigned'], ['26', 'assigned'], ['26', 'assigned'], ['26', 'unknown'], ['27', 'assigned']
  ]);
});

test('trace met wijziging in hetzelfde blok verhindert koppeling ondanks gelijke eindsnapshots', async () => {
  const {rpc} = mock({trace: () => ({pre: {[manager]: {storage: {slot: '0x1'}}}, post: {}})});
  const result = await run(rpc);
  assert.ok(result.rows.every(row => row.status === 'unknown'));
  assert.equal(sum(result.rows), f.expectedTotal);
  assert.ok(result.warnings.length);
});

test('tijdelijke contractwrites in de betaaltransactie blijven onzeker', async () => {
  const {rpc} = mock({execution: () => ({structLogs: [{op: 'SSTORE', depth: 1}, {op: 'STOP', depth: 1}]})});
  const result = await run(rpc);
  assert.ok(result.rows.every(row => row.status === 'unknown'));
  assert.ok(result.warnings.length);
});

test('dubbele log telt eenmaal, tweede logindex in dezelfde batch blijft behouden en lookups zijn gecachet', async () => {
  const {rpc, calls} = mock({logs: [...incoming, incoming[0], secondInBatch, ordinary]});
  const result = await run(rpc);
  assert.equal(result.rows.length, 5);
  assert.equal(result.rows.find(row => row.hash === ordinary.transactionHash).status, 'other');
  assert.equal(sum(result.rows.filter(row => row.kind === 'pool')), '7743165164489');
  assert.equal(calls.get(JSON.stringify(['debug_traceBlockByNumber', ['0x18', {
    tracer: 'prestateTracer', tracerConfig: {diffMode: true}
  }]])), 1);
});

test('historische RPC-data, trace of bekende implementatie ontbreekt', async () => {
  for (const options of [
    {members: () => { throw new Error('missing trie node'); }},
    {trace: () => { throw new Error('method not supported (-32601)'); }},
    {codeAt: () => '0x6001'}
  ]) {
    const result = await run(mock(options).rpc);
    assert.ok(result.rows.every(row => row.kind === 'pool' && row.status === 'unknown'));
    assert.equal(sum(result.rows), f.expectedTotal);
    assert.ok(result.warnings.length);
  }
  await assert.rejects(run(mock({failLogs: true}).rpc), /TBY-logscan onvolledig/);
});

test('pool 26 op 0xc101d3 leest 28 actieve licenties inclusief 2135 uit proxyopslag', async () => {
  const logged = log(f.payments[0], Number(storageFixture.block));
  const {rpc, calls} = mock({
    head: Number(storageFixture.block), logs: [logged], address: () => f.wallet,
    storageAt: slot => storageFixture.storage[slot]
  });
  const result = await run(rpc, [f.wallet], verifiedProfiles());
  assert.equal(result.rows[0].status, 'shared');
  assert.deepEqual(result.rows[0].licenseIds, storageFixture.activeLicenses);
  assert.equal(result.licenses.length, 28);
  assert.ok(result.rows[0].licenseIds.includes('2135'));
  for (const slot of Object.keys(storageFixture.storage)) {
    assert.equal(calls.get(JSON.stringify(['eth_getStorageAt', [f.pool, slot, storageFixture.block]])), 1);
  }
  assert.ok(![...calls.keys()].some(call => call.includes(getter)));
});

test('EIP-1967 controleert de implementatie per blok en weigert een gewijzigde layout', async () => {
  const proxy = '0x7f' + slot1967.slice(2) + '545af4';
  const {rpc, calls} = mock({
    codeAt: address => address === f.pool ? proxy : code,
    storageAt: (slot, block) => slot === slot1967
      ? hash(Number(block) === 23 ? otherWallet : storageFixture.implementation)
      : storageFixture.storage[slot]
  });
  const result = await run(rpc, [f.wallet], verifiedProfiles());
  assert.deepEqual(result.rows.map(row => row.status), ['assigned', 'unknown', 'unknown']);
  assert.ok(!calls.has(JSON.stringify(['eth_getStorageAt', [f.pool, '0x8', '0x17']])));
});

test('onbekende layout behoudt de pool maar doet geen ledenreads', async () => {
  const {rpc, calls} = mock({codeAt: address => address === f.pool ? clone(otherWallet) : code});
  const result = await run(rpc, [f.wallet], verifiedProfiles());
  assert.ok(result.rows.every(row => row.poolId === '26' && row.status === 'unknown'));
  assert.ok(![...calls.keys()].some(call => call.includes('eth_getStorageAt')));
  assert.deepEqual(result.licenses, [{id: '2135', wallet: f.wallet, currentPool: null, snapshotPool: '26'}]);
});

test('storage-layout verwerpt een actieve telling die groter is dan 32', async () => {
  const {rpc} = mock({storageAt: slot => slot === '0x8' ? hash(33n << 72n) : storageFixture.storage[slot]});
  const result = await run(rpc, [f.wallet], verifiedProfiles());
  assert.ok(result.rows.every(row => row.status === 'unknown'));
});

test('enkel geslaagd snapshot naar bekend contract levert licentie-ID op', () => {
  assert.deepEqual(decodeSnapshot(snapshot, receipt), {licenseId: '2135', poolAddress: f.pool});
  assert.equal(decodeSnapshot(snapshot, {...receipt, status: '0x0'}), null);
  assert.equal(decodeSnapshot({...snapshot, to: regularSender}, receipt), null);
});

for (const logPageError of [
  Object.assign(new Error('HTTP 503'), {retryable: true}),
  new Error('query timeout of 10 seconds exceeded')
]) {
  test(logPageError.message + ' verkleint logbereiken zonder betalingen over te slaan', async () => {
    const logs = [log(f.payments[0], 250), log(f.payments[1], 300)];
    const {rpc, calls} = mock({head: 300, logs, logPageLimit: 125, logPageError});
    const result = await run(rpc);
    assert.deepEqual(result.rows.map(row => row.hash), f.payments.slice(0, 2).map(payment => payment.hash));
    assert.ok([...calls.keys()].filter(call => call.includes('eth_getLogs')).length >= 3);
  });
}

test('vervolgscan verifieert het vorige blok en haalt alleen nieuwe logs op', async () => {
  const options = {now, profiles, includeCurrentLicenses: false};
  const checkpoint = await scan(mock().rpc, [f.wallet], 7, options);
  const added = log({hash: hash(317), index: '0x1', raw: '123'}, 31, regularSender);
  const {rpc, calls} = mock({head: 31, logs: [...incoming, added]});
  const result = await scan(rpc, [f.wallet], 7, {...options, checkpoint});
  assert.equal(sum(result.rows), (BigInt(f.expectedTotal) + 123n).toString());
  assert.equal(result.rows.length, 4);
  const pages = [...calls.keys()].map(JSON.parse).filter(([method]) => method === 'eth_getLogs');
  assert.deepEqual(pages.map(([, [range]]) => [range.fromBlock, range.toBlock]), [[hex(31), hex(31)]]);
  const afterReorg = await scan(mock({head: 31, logs: [added]}).rpc, [f.wallet], 7, {
    ...options, checkpoint: {...checkpoint, hash: hash(900)}
  });
  assert.deepEqual(afterReorg.rows.map(row => row.hash), [added.transactionHash]);
});
