const {dashboardVersion} = require('./scripts/dashboard-version.cjs');
const http = require('node:http');
const {readFile} = require('node:fs/promises');
const {join, dirname} = require('node:path');
const {verifiedProfiles} = require('./tracker.cjs');
const {parseEndpoints, tcpReachable} = require('./endpoints.cjs');
const {createApi} = require('./api.cjs');
const {spawn} = require('node:child_process');
const {getAsset, isSea} = require('node:sea');

const packaged = isSea();
const host = packaged ? '127.0.0.1' : process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);

const profilePath = process.env.DENET_POOL_PROFILES || join(packaged ? dirname(process.execPath) : __dirname, 'pool-profiles.json');
const files = {'/ranking-history.js': ['ranking-history.js', 'text/javascript'], '/activity.js': ['activity.js', 'text/javascript'], '/': ['index.html', 'text/html'], '/style.css': ['style.css', 'text/css'], '/app.js': ['app.js', 'text/javascript'], '/units.js': ['units.js', 'text/javascript'], '/i18n.js': ['i18n.js', 'text/javascript']};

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

async function loadProfiles() {
  try {
    return verifiedProfiles(JSON.parse(await readFile(profilePath, 'utf8')));
  } catch (error) {
    if (error.code === 'ENOENT' && !process.env.DENET_POOL_PROFILES) return verifiedProfiles();
    throw error;
  }
}

const endpointPath = process.env.DENET_NODE_ENDPOINTS || join(packaged ? dirname(process.execPath) : __dirname, 'node-endpoints.json');
async function probeNodes(data, signal) {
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
  return {probes, endpointConfigError};
}

const handleApi = createApi({loadProfiles, probeNodes, logAmounts, apiKey: process.env.SUBSCAN_API_KEY,
  extraRpcs: [process.env.PEAQ_RPC_URL, process.env.PEAQ_RPC_FALLBACK_URL]});
const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const controller = new AbortController();
  res.once('close', () => controller.abort());
  const send = (status, data, type = 'application/json') => {
    if (res.destroyed) return;
    res.writeHead(status, {'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store'});
    res.end(type === 'application/json' ? JSON.stringify(data) : data);
  };
  if (req.method !== 'GET') return send(405, {error: 'Methode niet toegestaan.'});
  if (url.pathname.startsWith('/api/')) {
    const {status, data} = await handleApi(url, controller.signal, req.headers['x-subscan-key'] || undefined);
    return send(status, data);
  }
  const file = Object.hasOwn(files, url.pathname) && files[url.pathname];
  if (!file) return send(404, {error: 'Pagina niet gevonden.'});
  try {
    const content = packaged ? getAsset(file[0], 'utf8') : await readFile(join(__dirname, 'public', file[0]));
    send(200, file[0] === 'index.html' ? dashboardVersion(content) : content, file[1]);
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
