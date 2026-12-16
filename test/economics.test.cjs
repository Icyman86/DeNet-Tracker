const test = require('node:test');
const assert = require('node:assert/strict');
const {customerCredit, depositCustomer} = require('../economics.cjs');
const {dashboardVersion} = require('../scripts/dashboard-version.cjs');
const {missedReward} = require('../history.cjs');
const {encode, tby, transfer} = require('../tracker.cjs');
const {readFileSync} = require('node:fs');
const fixture = require('./fixtures/pool26.json');

test('pool 26 preceding-block storage share reproduces three observed wallet transfers', () => {
  const states = [[2459149430428950n,45943n,1454079n], [2449034564289113n,46055n,1456943n],
    [2439999708934829n,46158n,1459256n]];
  for (const [index, state] of states.entries()) {
    assert.equal(missedReward(...state).toString(), fixture.payments[index].raw);
  }
});

test('credit matches the pool 26 customer debit in block 0xc310d3', () => {
  const credit = customerCredit(44679490552464385n,52603n,1797359454n,1797360876n);
  assert.equal(credit.remaining,'44675087102835390');
  assert.ok(Date.parse(credit.refill) > 1797360876000);
  assert.equal(customerCredit(1n,0n,0n,123n).refill,null);
  assert.equal(customerCredit(1n,200000n,1n,9999999n).remaining,'0');
  assert.equal(customerCredit(10n**18n,1048576n,1n,3000000n).remaining,
    (10n**18n - 2592000n * 10n**18n / 31536000n).toString());
});

test('depositFor credits the receiver even when the person funding the deposit differs', () => {
  const {pool, wallet} = fixture;
  const from = '0x' + 'ab'.repeat(20);
  const tx = {from, to:pool, input:'0x36efd16f'+encode(12)+encode(wallet), blockNumber:'0x12', hash:fixture.payments[0].hash};
  const log = {address:tby, blockNumber:tx.blockNumber, transactionHash:tx.hash, data:'0x'+encode(12),
    topics:[transfer, '0x'+encode(from), '0x'+encode(pool)]};
  assert.equal(depositCustomer(tx, log, pool), wallet);
  assert.equal(depositCustomer({...tx, input:'0xb6b55f25'+encode(12)}, log, pool), from);
  assert.equal(depositCustomer(tx, {...log,data:'0x'+encode(13)}, pool), null);
});

test('dashboard renders the Android package version', () => {
  const manifest = readFileSync('android/AndroidManifest.xml','utf8');
  assert.ok(dashboardVersion(readFileSync('public/index.html')).includes('v'+manifest.match(/versionName="([^"]+)"/)[1]));
});

test('block 12578653 prices a successful proof, a confirmed miss and unknown coverage separately', () => {
  const {proofReward} = require('../reward-cycles.cjs');
  const words = Array.from({length:9}, () => '0x'+encode(0));
  words[0] = '0x'+encode(42885);
  words[3] = '0x'+encode(12578100);
  const run = (after,proof) => proofReward(2388431878904608n,1508936n,words,after,proof);
  assert.deepEqual(run(words,12578100n),{expected:2262695946610n,earned:2262695946610n,missed:0n});
  assert.equal(run(words,12578101n).earned,null);
  const missed = [...words];
  missed[6] = '0x'+encode(1);
  assert.equal(run(missed,12578101n).missed,2262695946610n);
});

test('historical log range failure is reported separately from a checked zero reward', async () => {
  const {auditCycles} = require('../reward-cycles.cjs');
  const data = await auditCycles(async () => { throw Error('archive unavailable'); },
    fixture.pool,'26',[fixture.wallet],1n,2n,async () => {},new Map());
  assert.equal(data.gaps,1);
  assert.equal(data.wallets[fixture.wallet].checked,0);
});
