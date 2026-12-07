const assert = require('node:assert/strict');
const {test} = require('node:test');
const {createServer} = require('node:net');
const {parseEndpoints, tcpReachable} = require('../endpoints.cjs');
const {decodeChallenge, qualityScore, rankNodes, readPoolTransactions} = require('../rankings.cjs');

const word = n => BigInt(n).toString(16).padStart(64, '0');

test('decodes proof block, storage and penalty from the DeNet challenge tuple', () => {
  const response = '0x' + [32, 1, 46993, 47096, 123, 12666000, 456, 1, 3, 1796529618].map(word).join('');
  assert.deepEqual(decodeChallenge(response, ['2135']), [{
    id: '2135', provedMiB: '46993', proofBlock: '0xc14490', penalty: 3
  }]);
  assert.throws(() => decodeChallenge(response, ['2135', '20']), /length/);
});

test('scores proof age and penalty; ties share pool and overall ranks', () => {
  assert.equal(qualityScore(0, 0), 100);
  assert.equal(qualityScore(43200, 3), 58);
  assert.equal(qualityScore(86400, 10), 0);
  assert.equal(qualityScore(-1, 0), null);
  const rows = rankNodes([
    {id: '8', pool: 2, score: 100}, {id: '15', pool: 2, score: 90},
    {id: '6', pool: 3, score: 90}, {id: '10', pool: 3, score: 40},
    {id: '12', pool: 3, score: null}
  ]);
  assert.deepEqual(rows.map(row => [row.id, row.overallRank, row.poolRank]), [
    ['8', 1, 1], ['15', 2, 2], ['6', 2, 1], ['10', 4, 2], ['12', null, null]
  ]);
});

test('probes only configured literal addresses and reports TCP reachability', async () => {
  const server = createServer(socket => socket.end());
  await new Promise(resolve => server.listen(0, '127.0.0.1', resolve));
  const port = server.address().port;
  const endpoints = parseEndpoints({'2135': {ip: '127.0.0.1', port}});
  assert.throws(() => parseEndpoints({'2135': {ip: 'example.com', port}}), /Invalid/);
  const signal = new AbortController().signal;
  assert.equal(await tcpReachable(endpoints.get('2135'), signal), true);
  await new Promise(resolve => server.close(resolve));
  assert.equal(await tcpReachable(endpoints.get('2135'), signal), false);
});

test('counts distinct direct pool transactions and treats absent credentials separately', async () => {
  const address = '0x' + 'a'.repeat(40);
  const hash = n => '0x' + word(n);
  const signal = new AbortController().signal;
  const fail = {method_id: '0x8929ed2f', hash: hash(2), to: address, success: false};
  const fetcher = async (_url, options) => {
    assert.deepEqual(JSON.parse(options.body), {contract: address, page: 0, row: 100});
    return Response.json({code: 0, data: {count: 4, list: [
      {hash: hash(1), to: address, success: true}, fail, fail,
      {hash: hash(3), to: '0x' + 'b'.repeat(40), success: false}
    ]}});
  };
  assert.deepEqual(await readPoolTransactions(address, 'fixture', signal, fetcher), {state: 'sample', methodCounts: {'0x8929ed2f': 1}, total: 2, failed: 1});
  assert.deepEqual(await readPoolTransactions(address, undefined, signal), {state: 'noKey'});
});
