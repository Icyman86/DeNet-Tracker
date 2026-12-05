const assert = require('node:assert/strict');
const {test} = require('node:test');
const {createRpc, withRpcFallback} = require('../rpc.cjs');
const fixture = require('./fixtures/pool26.json');

test('offline TBY formatter uses 18 decimals for log 0x92 and wallet balance', async () => {
  const {formatUnits} = await import('../public/units.js');
  assert.equal(fixture.payments[0].raw, '2589971665505');
  const label = formatUnits(2589971665505n, 18) + ' TBY';
  assert.equal(label, '0,000002589971665505 TBY');
  assert.equal(formatUnits(43300000000000000n, 18), '0,0433');
  assert.equal(formatUnits(1n, 18, 30), '< 0,000000000000000001');
});

test('RPC retries a 503 once, then restarts the operation on fallback', async () => {
  const requests = [];
  const result = await withRpcFallback(['https://first.example', 'https://second.example'],
    async (rpc, provider) => {
      assert.equal(await rpc('eth_chainId'), '0xd0a');
      return {head: await rpc('eth_blockNumber'), provider};
    }, {
      wait: async () => {},
      fetcher: async (url, {method, body}) => {
        assert.equal(method, 'POST');
        const request = JSON.parse(body);
        requests.push([url, request.method]);
        return url.includes('first') && request.method === 'eth_blockNumber'
          ? new Response(null, {status: 503})
          : Response.json({result: request.method === 'eth_chainId' ? '0xd0a' : '0x1234'});
      }
    });
  assert.deepEqual(result, {head: '0x1234', provider: 'second.example'});
  assert.deepEqual(requests.map(([url, method]) => [new URL(url).hostname, method]), [
    ['first.example', 'eth_chainId'], ['first.example', 'eth_blockNumber'],
    ['first.example', 'eth_blockNumber'], ['second.example', 'eth_chainId'], ['second.example', 'eth_blockNumber']
  ]);
});

test('RPC limits parallel requests to three', async () => {
  let active = 0;
  let peak = 0;
  const rpc = createRpc('https://first.example', {fetcher: async () => {
    peak = Math.max(peak, ++active);
    await new Promise(resolve => setImmediate(resolve));
    active--;
    return Response.json({result: '0xd0a'});
  }});
  await Promise.all(Array.from({length: 10}, () => rpc('eth_chainId')));
  assert.equal(peak, 3);
});

test('RPC retries an interrupted response body once', async () => {
  let attempts = 0;
  const rpc = createRpc('https://first.example', {
    wait: async () => {},
    fetcher: async () => {
      if (++attempts === 1) {
        return new Response(new ReadableStream({
          start(controller) { controller.error(new TypeError('terminated')); }
        }));
      }
      return Response.json({result: '0xd0a'});
    }
  });
  assert.equal(await rpc('eth_chainId'), '0xd0a');
  assert.equal(attempts, 2);
});

test('RPC aborts work on the failed provider and reports both failures', async () => {
  let firstSignal;
  await assert.rejects(withRpcFallback(['https://first.example', 'https://second.example'],
    rpc => rpc('eth_blockNumber'), {
      fetcher: async (url, {signal}) => {
        if (url.includes('first')) firstSignal = signal;
        else assert.equal(firstSignal.aborted, true);
        return new Response(null, {status: url.includes('first') ? 403 : 400});
      }
    }), /first\.example: peaq-RPC HTTP 403 · second\.example: peaq-RPC HTTP 400/);
});
