const {test} = require('node:test');
const assert = require('node:assert/strict');
const {blockFinder, transitions, indexedSnapshots} = require('../history.cjs');

test('strict UTC boundary excludes the first block at midnight', async () => {
  const before = blockFinder();
  const rpc = async (_, [tag]) => ({timestamp: Number(tag) * 10});
  assert.equal(await before(rpc, 100, 20), 9);
  assert.equal(await before(rpc, 105, 20), 10);
});
test('count observed proof advances and positive penalty changes without inventing missed rounds', () => {
  const node = (proofBlock, penalty) => [{id:'2135', proofBlock, penalty}];
  const value = transitions([node(100, 2),node(100, 2),node(180, 0),node(200, 1),[],node(300, 3)]);
  assert.deepEqual(value['2135'], {proofs:2, penalties:1, intervals:3});
});
test('paginate indexed snapshots and count distinct failed attempts per decoded license', async () => {
  const pool = '0x' + 'a'.repeat(40);
  const transactions = Array.from({length:120}, (_, i) => ({
    hash:'0x' + i.toString(16).padStart(64,'0'), to:pool, success:i >= 7
  }));
  const pages = [];
  const fetcher = async (_, options) => {
    const {page,block_range} = JSON.parse(options.body);
    assert.equal(block_range,'10-50');
    pages.push(page);
    return Response.json({code:0,data:{count:120,list:transactions.slice(page*100,(page+1)*100)}});
  };
  const rpc = async (_, [hash]) => ({hash,to:pool,blockNumber:'0x15',
    input:'0x8929ed2f' + (2135).toString(16).padStart(64,'0') + '0'.repeat(128)});
  assert.deepEqual(await indexedSnapshots(rpc,pool,10,50,'test',new AbortController().signal,fetcher),
    {'2135':{attempts:120,failed:7}});
  assert.deepEqual(pages,[0,1]);
});

test('estimate a missed payout using only pre-payout raw amounts', () => {
  const {missedReward} = require('../history.cjs');
  assert.equal(missedReward(2388431878904608n,42885n,1508936n),2262695946610n);
  assert.equal(missedReward(2431698670282032n,47096n,1531692n) +
    missedReward(2489807553154666n,47403n,1538107n),5050088019372n);
  assert.equal(missedReward(1n,10n,0n),null);
});

test('one missed cycle per pool batch, even with repeated transfer logs', async () => {
  const {cycleLosses} = require('../history.cjs');
  const {tby,transfer,encode} = require('../tracker.cjs');
  const pool = '0x' + '1'.repeat(40);
  const hash = '0x'+'a'.repeat(64);
  const log = {address:tby, topics:[transfer,'0x'+encode(pool)],blockNumber:'0x10',transactionHash:hash};
  const rpc = async method => method === 'eth_getLogs' ? [log,log] : {
    hash,blockNumber:'0x10',to:'0xc992df3948bde3dd401019b15dc9fcd27f0a3435',
    input:'0x7177db87'+encode(32)+encode(1)+encode(26)
  };
  const stateAt = async block => [
    {id:'2135', penalty:block === 16 ? 1 : 0, proofBlock:'0xc',provedMiB:'47096'},
    {id:'20', penalty:0, proofBlock:'0xc',provedMiB:'100'}
  ];
  const call = async (_,selector,block) => {
    assert.equal(block,15);
    return '0x'+encode(selector==='96f1a1cc'?2431698670282032n:1531692n);
  };
  const data = await cycleLosses(rpc,pool,26,10,20,stateAt,call);
  assert.equal(data.cycles,1);
  assert.deepEqual(data.losses['2135'],{misses:1,priced:1,raw:String(2431698670282032n/30n*47096n/1531692n)});
  assert.equal(data.losses['20'].misses,0);
});
