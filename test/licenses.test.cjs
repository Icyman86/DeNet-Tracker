const assert = require('node:assert/strict');
const {test} = require('node:test');
const {indexedIds} = require('../licenses.cjs');

const wallet = '0x476ccb25d890a3bb936c1c6299a4382aaa13b24f';
const contract = '0x5c95cdc030b74f014e991064d50a2fd923eeb815';
const item = id => ({token_id: String(id), holder: wallet, contract});

test('Subscan requests all NFT pages for the selected wallet and DeNet contract', async () => {
  const calls = [];
  const fetcher = async (url, options) => {
    assert.equal(url, 'https://peaq.api.subscan.io/api/scan/evm/erc721/collectibles');
    assert.equal(options.headers['X-API-Key'], 'test');
    const body = JSON.parse(options.body);
    calls.push(body.page);
    assert.deepEqual(body, {address: wallet, contract, row: 100, page: calls.length - 1});
    const list = body.page === 0 ? Array.from({length: 100}, (_, i) => item(i + 1)) : [item(101)];
    return Response.json({code: 0, data: {list, count: 101}});
  };
  assert.deepEqual(await indexedIds(wallet, 'test', undefined, fetcher), Array.from({length: 101}, (_, i) => String(i + 1)));
  assert.deepEqual(calls, [0, 1]);
});

test('Subscan refuses incomplete, duplicate, foreign, or unauthenticated results', async () => {
  for (const [response, expected] of [
    [Response.json({code: 0, data: {count: 8, list: [item(2135)]}}), /Onvolledige NFT-lijst/],
    [Response.json({code: 0, data: {count: 2, list: [item(2135), item(2135)]}}), /Onverwachte NFT/],
    [Response.json({code: 0, data: {count: 1, list: [{...item(2135), holder: contract}]}}), /Onverwachte NFT/],
    [new Response(null, {status: 403}), /Subscan HTTP 403/]
  ]) {
    await assert.rejects(indexedIds(wallet, 'test', undefined, async () => response), expected);
  }
});
