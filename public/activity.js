export function licensePayments(rows, licenses) {
  const owned = new Set(licenses.map(license => String(license.id)));
  return rows.filter(row => row.kind === 'pool' &&
    (row.status === 'assigned' || row.status === 'shared') &&
    row.licenseIds?.length && row.licenseIds.every(id => owned.has(String(id))));
}

const selectors = {
  '0xab8d3936': 'joinPool', '0xdcfd5bb0': 'confirmReach',
  '0x8929ed2f': 'nodeSnapshot', '0xbd12599d': 'userSnapshot',
  '0xf456307e': 'networkStorage', '0xbdd859e9': 'userStorage',
  '0x7177db87': 'batchCall', '0xa9059cbb': 'tokenTransfer'
};

export function describeInput(input) {
  const selector = /^0x[0-9a-f]{8}/i.exec(input)?.[0].toLowerCase();
  return selector ? {selector, key: selectors[selector] || 'unknownMethod'} : null;
}

// A unique UTC day key makes simultaneous dashboard windows share one observation.
let database;
export async function rankingStore(operation, write = false) {
  database ??= new Promise((resolve, reject) => {
    const open = indexedDB.open('denet-ranking-history', 1);
    open.onupgradeneeded = () => open.result.createObjectStore('days');
    open.onsuccess = () => resolve(open.result);
    open.onerror = () => reject(open.error);
  });
  const db = await database.catch(error => { database = undefined; throw error; });
  return new Promise((resolve, reject) => {
    const tx = db.transaction('days', write ? 'readwrite' : 'readonly');
    const req = operation(tx.objectStore('days'));
    tx.oncomplete = () => resolve(req.result);
    tx.onabort = () => reject(tx.error);
  });
}

export function recordRanking(day) {
  async function capture() {
    if (await rankingStore(store => store.count(day))) return;
    const response = await fetch('/api/rankings');
    const data = await response.json();
    if (!response.ok || data.scannedAt?.slice(0, 10) !== day) throw new Error(data.error || 'Outdated ranking');
    try {
      await rankingStore(store => store.add(data, day), true);
    } catch (error) {
      if (error.name !== 'ConstraintError') throw error;
    }
  }
  return navigator.locks ? navigator.locks.request('denet-ranking-' + day, capture) : capture();
}
