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
