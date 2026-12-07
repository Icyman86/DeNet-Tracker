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

export async function collectHistory(ranking, pools, days, signal, progress) {
  const values = new Map(), total = days * pools.length;
  let done = 0, missing = 0, indexed = 0;
  let noKey = false;
  const lastDay = ranking.asOf.slice(0, 10);
  const retryDelay = 3600000;
  for (let offset = 0; offset < days; offset++) {
    const date = new Date(Date.parse(lastDay) - offset * 86400000).toISOString().slice(0,10);
    for (const pool of pools) {
      signal.throwIfAborted();
      const key = [date, pool.id, offset === 0 ? ranking.through : 'closed'];
      try {
        let saved = await cache(s => s.get(key)).catch(() => undefined);
        if (!saved || ((!saved.data.tx || saved.data.txPartial) && !saved.data.absent && Date.now() - saved.time > retryDelay)) {
          try {
            const response = await fetch('/api/ranking-history?' + new URLSearchParams({pool: pool.id, date, through: ranking.through}), {signal});
            if (!response.ok) throw new Error('History unavailable');
            const data = await response.json();
            saved = {data, time: Date.now()};
            await cache(s => s.put(saved, key), true).catch(() => {});
          } catch (error) { if (!saved) throw error; }
        }
        const {counts, tx, txPartial, absent, hasKey} = saved.data;
        if ((tx && !txPartial) || absent) indexed++;
        if (!absent && !hasKey) noKey = true;
        for (const id of new Set([...Object.keys(counts), ...Object.keys(tx ?? {})])) {
          const value = values.get(id) ?? {proofs: null, penalties: null, attempts: null, failed: null};
          if (counts[id]) {
            value.proofs = (value.proofs ?? 0) + counts[id].proofs;
            value.penalties = (value.penalties ?? 0) + counts[id].penalties;
          }
          if (tx && (!txPartial || tx[id])) {
            value.attempts = (value.attempts ?? 0) + (tx[id]?.attempts ?? 0);
            value.failed = (value.failed ?? 0) + (tx[id]?.failed ?? 0);
          }
          values.set(id, value);
        }
      } catch { signal.throwIfAborted(); missing++; }
      signal.throwIfAborted();
      progress({values, done: ++done, total, missing, indexed, noKey});
    }
  }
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
