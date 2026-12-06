function delay(ms, _, {signal} = {}) {
  return new Promise((resolve, reject) => {
    signal?.throwIfAborted();
    function abort() {
      clearTimeout(timer);
      reject(signal.reason);
    }
    const timer = setTimeout(() => {
      signal?.removeEventListener('abort', abort);
      resolve();
    }, ms);
    signal?.addEventListener('abort', abort, {once: true});
  });
}

const cooldowns = new Map();

function rateLimit(message, header) {
  const numeric = /^\d+$/.test(header ?? '') ? Number(header) * 1000 : NaN;
  const retryMs = Number.isFinite(numeric) ? numeric : Date.parse(header) - Date.now();
  return Object.assign(temporary(message), {rateLimited: true, retryMs: Number.isFinite(retryMs) ? Math.max(350, retryMs) : 350});
}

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
      if (response.status === 429) throw rateLimit(message, response.headers.get('Retry-After'));
      if ([408, 500, 502, 503, 504].includes(response.status)) throw temporary(message);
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
      if (data.error.code === 429 || /rate limit/i.test(detail)) throw rateLimit(message, response.headers.get('Retry-After'));
      if ([503, -32005].includes(data.error.code) && !/range|result|response size/i.test(detail)) throw temporary(message);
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
          if (!error.retryable || error.retryMs > 2000) throw error;
          await wait(error.retryMs ?? 350, undefined, {signal});
          resolve(await request(method, params));
        }
      } catch (error) {
        if (error.retryable) rpc.outage = error;
        if (error.rateLimited) cooldowns.set(url, Date.now() + Math.max(error.retryMs, 5000));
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
    if (cooldowns.get(url) > Date.now()) {
      failures.push(hostname + ': wacht op herstel van de RPC-limiet.');
      continue;
    }
    cooldowns.delete(url);
    const controller = new AbortController();
    const signal = options?.signal ? AbortSignal.any([options.signal, controller.signal]) : controller.signal;
    try {
      return await operation(createRpc(url, {...options, signal}), hostname, url);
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
