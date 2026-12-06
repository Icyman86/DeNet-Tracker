const http = require('node:http');
const {readFile} = require('node:fs/promises');
const {join, dirname} = require('node:path');
const {scan, verifiedProfiles, pool26Implementation} = require('./tracker.cjs');
const {readLicenses, managerHash} = require('./licenses.cjs');
const {readRankings, parseEndpoints, tcpReachable, readPoolTransactions} = require('./rankings.cjs');
const {withRpcFallback} = require('./rpc.cjs');
const {spawn} = require('node:child_process');
const {getAsset, isSea} = require('node:sea');

const packaged = isSea();
const host = packaged ? '127.0.0.1' : process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);

const quickNodes = ['https://quicknode1.peaq.xyz', 'https://quicknode2.peaq.xyz', 'https://quicknode3.peaq.xyz'];
const denetRpc = 'https://rpc.denetwork.xyz';
const rpcUrls = [
  process.env.PEAQ_RPC_URL, process.env.PEAQ_RPC_FALLBACK_URL,
  ...quickNodes, 'https://peaq.api.onfinality.io/public', 'https://evm.peaq.network', denetRpc
].filter(Boolean);
const scanCheckpoints = new Map();
const address = /^0x[0-9a-f]{40}$/i;
const profilePath = process.env.DENET_POOL_PROFILES || join(packaged ? dirname(process.execPath) : __dirname, 'pool-profiles.json');
const files = {'/': ['index.html', 'text/html'], '/style.css': ['style.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'], '/units.js': ['units.js', 'text/javascript'], '/i18n.js': ['i18n.js', 'text/javascript']};

function logAmounts(data) {
  if (process.env.DENET_DIAGNOSTICS !== '1') return;
  const received = data.rows.reduce((total, row) => total + BigInt(row.raw), 0n);
  console.info(JSON.stringify({
    event: 'tby-scan', tokenContract: data.tokenContract, decimals: data.decimals,
    balanceOfRaw: data.balances, receivedRaw: received.toString(), through: data.through
  }));
  for (const row of data.rows) console.info(JSON.stringify({
    event: 'tby-transfer', tokenContract: data.tokenContract, decimals: data.decimals,
    hash: row.hash, logIndex: row.logIndex, raw: row.raw
  }));
}

function decodePoolCandidates(input) {
  // The supplied batch call has one ABI array argument. The exact ABI and
  // its relation to individual Transfer logs still need confirmation.
  if (!/^0x7177db87(?:[0-9a-f]{64}){2,}$/i.test(input)) return null;
  const [offset, count, ...entries] = input.slice(10).match(/.{64}/g);
  if (BigInt('0x' + offset) !== 32n || BigInt('0x' + count) !== BigInt(entries.length)) return null;
  return entries.map(word => BigInt('0x' + word).toString());
}

async function loadProfiles() {
  try {
    return verifiedProfiles(JSON.parse(await readFile(profilePath, 'utf8')));
  } catch (error) {
    if (error.code === 'ENOENT' && !process.env.DENET_POOL_PROFILES) return verifiedProfiles();
    throw error;
  }
}

const inventories = new Map();
const incompletePools = inventory => inventory.warnings.some(warning => warning.startsWith('Pool-'));

async function walletInventory(wallet, signal) {
  const saved = inventories.get(wallet);
  if (saved && Date.now() - Date.parse(saved.scannedAt) < 60000) return saved;
  let partial;
  let data;
  try {
    data = await withRpcFallback(rpcUrls, async (rpc, provider) => {
      const inventory = {
        ...await readLicenses(rpc, wallet, {apiKey: process.env.SUBSCAN_API_KEY, signal}),
        provider, scannedAt: new Date().toISOString()
      };
      if (rpc.outage && incompletePools(inventory)) {
        partial ??= inventory;
        throw rpc.outage;
      }
      return inventory;
    }, {signal});
  } catch (error) {
    signal.throwIfAborted();
    if (!partial) throw error;
    data = partial;
  }
  if (!incompletePools(data)) {
    inventories.delete(wallet);
    inventories.set(wallet, data);
    if (inventories.size > 20) inventories.delete(inventories.keys().next().value);
  }
  return data;
}

const endpointPath = process.env.DENET_NODE_ENDPOINTS || join(packaged ? dirname(process.execPath) : __dirname, 'node-endpoints.json');
const rankingRpcs = [
  process.env.PEAQ_RPC_URL, process.env.PEAQ_RPC_FALLBACK_URL,
  'https://peaq.api.onfinality.io/public', ...rpcUrls
].filter(Boolean);
let rankingSnapshot;
const poolSamples = new Map();

async function loadRanking(signal) {
  if (rankingSnapshot && Date.now() - Date.parse(rankingSnapshot.scannedAt) < 120000) return rankingSnapshot;
  const data = await withRpcFallback(rankingRpcs, async (rpc, provider) => ({
    ...await readRankings(rpc), provider
  }), {signal});
  let endpoints = new Map();
  let endpointConfigError = false;
  try {
    endpoints = parseEndpoints(JSON.parse(await readFile(endpointPath, 'utf8')));
  } catch (error) {
    endpointConfigError = error.code !== 'ENOENT' || Boolean(process.env.DENET_NODE_ENDPOINTS);
  }
  signal.throwIfAborted();
  const ids = new Set(data.rows.map(row => row.id));
  const probes = Object.create(null);
  const pending = [...endpoints].filter(([id]) => ids.has(id));
  for (let offset = 0; offset < pending.length; offset += 5) {
    await Promise.all(pending.slice(offset, offset + 5).map(async ([id, endpoint]) => {
      probes[id] = await tcpReachable(endpoint, signal);
    }));
  }
  signal.throwIfAborted();
  rankingSnapshot = {...data, probes, endpointConfigError, scannedAt: new Date().toISOString()};
  return rankingSnapshot;
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const controller = new AbortController();
  res.once('close', () => controller.abort());
  const rpcOptions = {signal: controller.signal};
  const send = (status, data, type = 'application/json') => {
    if (res.destroyed) return;
    res.writeHead(status, {'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store'});
    res.end(type === 'application/json' ? JSON.stringify(data) : data);
  };
  if (req.method !== 'GET') return send(405, {error: 'Methode niet toegestaan.'});
  if (url.pathname === '/api/rankings') {
    try {
      return send(200, await loadRanking(controller.signal));
    } catch (error) {
      return send(502, {error: error.message});
    }
  }
  if (url.pathname === '/api/pool-transactions') {
    const id = url.searchParams.get('pool');
    const pool = rankingSnapshot?.pools.find(pool => String(pool.id) === id);
    if (!pool) return send(404, {error: 'Pool unavailable'});
    const saved = poolSamples.get(pool.address);
    if (saved && Date.now() - saved.time < 120000) return send(200, saved.data);
    try {
      const data = await readPoolTransactions(pool.address, process.env.SUBSCAN_API_KEY, controller.signal);
      poolSamples.set(pool.address, {data, time: Date.now()});
      if (poolSamples.size > 50) poolSamples.delete(poolSamples.keys().next().value);
      return send(200, data);
    } catch (error) {
      return send(502, {error: error.message});
    }
  }
  if (url.pathname === '/api/transaction') {
    const hash = url.searchParams.get('hash');
    if (!/^0x[0-9a-f]{64}$/i.test(hash)) return send(400, {error: 'Ongeldige transactiehash.'});
    try {
      const transaction = await withRpcFallback(rpcUrls, async rpc => {
        if (Number(await rpc('eth_chainId')) !== 3338) throw new Error('RPC is geen peaq mainnet.');
        return rpc('eth_getTransactionByHash', [hash]);
      }, rpcOptions);
      return send(200, {
        to: transaction.to, input: transaction.input,
        poolCandidates: decodePoolCandidates(transaction.input)
      });
    } catch (error) {
      return send(502, {error: error.message});
    }
  }
  if (url.pathname === '/api/licenses') {
    const wallet = url.searchParams.get('wallet')?.toLowerCase();
    if (!address.test(wallet)) return send(400, {error: 'Gebruik een geldig walletadres.'});
    try {
      return send(200, await walletInventory(wallet, controller.signal));
    } catch (error) {
      return send(502, {error: error.message});
    }
  }
  if (url.pathname === '/api/scan') {
    const wallets = [...new Set(url.searchParams.getAll('wallet').map(value => value.toLowerCase()))];
    const days = Number(url.searchParams.get('days'));
    if (!wallets.length || wallets.length > 10 || wallets.some(wallet => !address.test(wallet)) || ![7, 30].includes(days)) {
      return send(400, {error: 'Gebruik één tot tien wallets en een periode van 7 of 30 dagen.'});
    }
    try {
      const profiles = await loadProfiles();
      const inventoryWarnings = [];
      const storageInventories = [];
      for (const wallet of wallets) {
        try {
          const inventory = await walletInventory(wallet, controller.signal);
          storageInventories.push(inventory);
          if (incompletePools(inventory)) inventoryWarnings.push('Actuele poolgegevens zijn onvolledig voor ' + wallet + '.');
          for (const {poolAddress, currentPool} of inventory.licenses) {
            if (poolAddress && !profiles.has(poolAddress)) {
              profiles.set(poolAddress, {id: currentPool, implementation: pool26Implementation, managerCodeSha256: managerHash});
            }
          }
        } catch {
          controller.signal.throwIfAborted();
          inventoryWarnings.push('Actuele pools konden niet worden opgehaald voor ' + wallet + '.');
        }
      }
      const key = JSON.stringify([wallets.toSorted(), days, [...profiles].sort()]);
      const data = await withRpcFallback(rpcUrls, async (rpc, provider, url) => {
        const cacheKey = JSON.stringify([key, url]);
        const checkpoint = scanCheckpoints.get(cacheKey);
        const result = await scan(rpc, wallets, days, {
          profiles, checkpoint, includeCurrentLicenses: false, blockTag: 'finalized',
          maxLogRange: quickNodes.includes(url) ? 10000n : 2000n
        });
        if (rpc.outage && result.warnings.length) throw rpc.outage;
        if (checkpoint && BigInt(result.through) < BigInt(checkpoint.through)) {
          throw new Error('RPC loopt achter op de vorige scan.');
        }
        scanCheckpoints.delete(cacheKey);
        scanCheckpoints.set(cacheKey, result);
        if (scanCheckpoints.size > 8) scanCheckpoints.delete(scanCheckpoints.keys().next().value);
        return {...result, provider};
      }, rpcOptions);
      logAmounts(data);
      return send(200, {...data, warnings: [...inventoryWarnings, ...data.warnings],
        storageInventories: storageInventories.length === wallets.length ? storageInventories : null,
        rewardCoverageIncomplete: inventoryWarnings.length > 0, scannedAt: new Date().toISOString()});
    }
    catch (error) { return send(502, {error: error.message}); }
  }
  const file = Object.hasOwn(files, url.pathname) && files[url.pathname];
  if (!file) return send(404, {error: 'Pagina niet gevonden.'});
  try {
    const content = packaged ? getAsset(file[0], 'utf8') : await readFile(join(__dirname, 'public', file[0]));
    send(200, content, file[1]);
  }
  catch { send(500, {error: 'Bestand kon niet worden geladen.'}); }
});

server.on('error', error => {
  console.error(error.code === 'EADDRINUSE'
    ? 'DeNet Tracker kon niet starten. Poort ' + port + ' wordt al gebruikt.'
    : 'DeNet Tracker kon niet starten. ' + error.message);
  if (packaged && process.platform === 'win32' && process.stdin.isTTY) {
    console.error('Druk op Enter om dit venster te sluiten.');
    process.stdin.once('data', () => process.exit(1));
  } else process.exitCode = 1;
});

server.listen(port, host, () => {
  if (!packaged || process.platform !== 'win32') return;
  const url = 'http://127.0.0.1:' + server.address().port + '/';
  console.log('DeNet Tracker draait op ' + url);
  console.log('Laat dit venster open. Sluit het venster om DeNet Tracker te stoppen.');
  const browser = spawn('rundll32.exe', ['url.dll,FileProtocolHandler', url], {
    stdio: 'ignore', windowsHide: true
  });
  browser.on('error', () => console.error('Open dit adres zelf in je browser. ' + url));
});
