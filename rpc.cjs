const {setTimeout: delay} = require('node:timers/promises');

function temporary(message) {
  return Object.assign(new Error(message), {retryable: true});
}

function createRpc(url, {fetcher = fetch, wait = delay, signal} = {}) {
  const queue = [];
  let active = 0;
  function schedule() {
    while (active < 3 && queue.length) {
      const job = queue.shift();
      active++;
      job().finally(() => { active--; schedule(); });
    }
  }

  async function request(method, params) {
    signal?.throwIfAborted();
    const timeout = AbortSignal.timeout(12000);
    let response;
    try {
      response = await fetcher(url, {
        method: 'POST', headers: {'Content-Type': 'application/json'},
        body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params}),
        signal: signal ? AbortSignal.any([signal, timeout]) : timeout
      });
    } catch {
      signal?.throwIfAborted();
      throw temporary('De peaq-RPC is onbereikbaar.');
    }
    if (!response.ok) {
      await response.body?.cancel().catch(() => {});
      const message = 'peaq-RPC HTTP ' + response.status;
      if ([408, 429, 500, 502, 503, 504].includes(response.status)) throw temporary(message);
      throw new Error(message);
    }
    let data;
    try {
      data = await response.json();
    } catch (error) {
      signal?.throwIfAborted();
      if (timeout.aborted || error instanceof TypeError) throw temporary('Het peaq-RPC-antwoord werd afgebroken.');
      throw new Error('De peaq-RPC gaf ongeldige JSON terug.');
    }
    if (data.error) {
      const detail = typeof data.error.message === 'string' ? data.error.message.slice(0, 160) : '';
      const message = 'peaq-RPC weigerde het verzoek (' + data.error.code + '). ' + detail;
      if ([429, 503, -32005].includes(data.error.code) && !/range|result|response size/i.test(detail)) throw temporary(message);
      throw new Error(message);
    }
    if (data.result == null) throw new Error('peaq-RPC gaf geen resultaat terug.');
    return data.result;
  }

  const rpc = (method, params = []) => new Promise((resolve, reject) => {
    queue.push(async () => {
      try {
        try {
          resolve(await request(method, params));
        } catch (error) {
          if (!error.retryable) throw error;
          await wait(350, undefined, {signal});
          resolve(await request(method, params));
        }
      } catch (error) {
        if (error.retryable) rpc.outage = error;
        reject(error);
      }
    });
    schedule();
  });
  return rpc;
}

async function withRpcFallback(urls, operation, options) {
  const failures = [];
  for (const url of new Set(urls)) {
    options?.signal?.throwIfAborted();
    const hostname = new URL(url).hostname;
    const controller = new AbortController();
    const signal = options?.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal;
    try {
      return await operation(createRpc(url, {...options, signal}), hostname);
    } catch (error) {
      options?.signal?.throwIfAborted();
      failures.push(hostname + ': ' + error.message);
    } finally {
      controller.abort();
    }
  }
  throw new Error(failures.join(' · '));
}

module.exports = {createRpc, withRpcFallback};
