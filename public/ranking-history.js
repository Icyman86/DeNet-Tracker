let db;
async function cache(access, write = false) {
  db ??= new Promise((resolve, reject) => {
    const req = indexedDB.open('denet-pool-history-v1', 1);
    req.onupgradeneeded = () => req.result.createObjectStore('poolDays');
    req.onsuccess = () => resolve(req.result);
    req.onerror = () => reject(req.error);
  });
  const database = await db;
  return new Promise((resolve, reject) => {
    const tx = database.transaction('poolDays', write ? 'readwrite' : 'readonly');
    const req = access(tx.objectStore('poolDays'));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}

export async function collectHistory(ranking, pools, days, signal, progress, retry = false) {
  const values = new Map(), jobs = [];
  const status = {values, done:0, total:days*pools.length, missing:0, indexed:0, issue:null, lossMissing:0};
  const key = localStorage.getItem('denet-subscan-key');
  const headers = key ? {'X-Subscan-Key': key} : {};
  const lastDay = ranking.asOf.slice(0, 10);
  for (let offset = 0; offset < days; offset++) {
    const date = new Date(Date.parse(lastDay) - offset * 86400000).toISOString().slice(0, 10);
    for (const pool of pools) jobs.push({
      key: [date, pool.id, offset === 0 ? ranking.through : 'closed'],
      query: new URLSearchParams({pool: pool.id, date, through: ranking.through})
    });
  }
  async function get(path, withKey = false) {
    const response = await fetch(path, {signal, headers: withKey ? headers : {}});
    if (!response.ok) throw new Error('HTTP ' + response.status);
    return response.json();
  }
  const metrics = id => {
    if (!values.has(id)) values.set(id, {});
    return values.get(id);
  };
  async function load(job, index, cachedOnly = false) {
    const cacheKey = [index ? 'index' : 'cycles-v1', ...job.key];
    let saved = await cache(s => s.get(cacheKey)).catch(() => undefined);
    if (!saved && index) {
      // Version 2.2 stored both sources together. Reuse successfully indexed days.
      const legacy = await cache(s => s.get(job.key)).catch(() => undefined);
      if (legacy?.data.tx || legacy?.data.absent) saved = legacy;
    }
    if (cachedOnly) return saved?.data;
    const partial = index ? saved?.data.txPartial : saved?.data.losses == null;
    if (!saved || (!saved.data.absent && partial && (retry || Date.now() - saved.time > 600000))) {
      try {
        const data = await get('/api/ranking-' + (index ? 'index' : 'history') + '?' + job.query, index);
        signal.throwIfAborted();
        if (index && data.issue) status.issue = data.issue;
        if (!saved || !data.txPartial || Object.values(data.tx ?? {}).reduce((n,r)=>n+r.attempts,0) >=
            Object.values(saved.data.tx ?? {}).reduce((n,r)=>n+r.attempts,0)) {
          saved = {data, time:Date.now()};
          await cache(s => s.put(saved, cacheKey), true).catch(() => {});
        }
      } catch (error) { signal.throwIfAborted(); if (!saved) throw error; }
    }
    return saved.data;
  }
  let next = 0;
  async function rpcWorker() {
    while (next < jobs.length) {
      signal.throwIfAborted();
      const job = jobs[next++];
      try {
        const data = await load(job, false);
        if (!data.absent && data.losses == null) status.lossMissing++;
        for (const [id, row] of Object.entries(data.counts)) {
          const value = metrics(id);
          for (const field of ['proofs','penalties']) value[field] = (value[field] ?? 0) + row[field];
        }
        for (const [id, row] of Object.entries(data.losses ?? {})) {
          const value = metrics(id);
          value.misses = (value.misses ?? 0) + row.misses;
          value.priced = (value.priced ?? 0) + row.priced;
          value.loss = (value.loss ?? 0n) + BigInt(row.raw);
        }
      } catch { signal.throwIfAborted(); status.missing++; }
      signal.throwIfAborted();
      status.done++;
      progress(status);
    }
  }
  async function indexWorker() {
    try {
      const config = await get('/api/ranking-index-status', true);
      if (!config.hasKey) status.issue = 'noKey';
      for (const job of jobs) {
        signal.throwIfAborted();
        const paused = ['noKey','auth','limit'].includes(status.issue);
        let data;
        try {
          data = await load(job, true, paused);
        } catch {
          signal.throwIfAborted();
          status.issue = 'error';
          progress(status);
          continue;
        }
        if (!data) continue;
        if (data.absent || (data.tx && !data.txPartial)) status.indexed++;
        for (const [id, row] of Object.entries(data.tx ?? {})) {
          const value = metrics(id);
          for (const field of ['attempts','failed']) value[field] = (value[field] ?? 0) + row[field];
        }
        signal.throwIfAborted();
        if (!paused && data.issue) status.issue = data.issue;
        progress(status);
      }
    } catch { signal.throwIfAborted(); status.issue = 'error'; }
    finally { if (!signal.aborted) progress(status); }
  }
  await Promise.all([rpcWorker(), rpcWorker(), indexWorker()]);
  signal.throwIfAborted();
  progress({...status, finished:true});
}

export function historyValue(history, id, key) {
  if (!history) return null;
  const row = history.values.get(id);
  const indexed = history.total > 0 && history.indexed === history.total;
  if (key === 'successRate') {
    return indexed && row?.attempts > 0 ? 100 * (row.attempts - row.failed) / row.attempts : null;
  }
  return row?.[key] ?? (indexed && ['attempts', 'failed'].includes(key) ? 0 : null);
}
