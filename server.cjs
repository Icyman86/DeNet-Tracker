const http = require('node:http');
const {readFile} = require('node:fs/promises');
const {join} = require('node:path');
const {spawn} = require('node:child_process');
const {getAsset, isSea} = require('node:sea');

const packaged = isSea();
const host = packaged ? '127.0.0.1' : process.env.HOST || '127.0.0.1';
const port = Number(process.env.PORT || 3000);

const rpcUrl = process.env.PEAQ_RPC_URL || 'https://evm.peaq.network';
const address = /^0x[0-9a-f]{40}$/i;
const transfer = '0xddf252ad1be2c89b69c2b068fc378daa952ba7f163c4a11628f55a4df523b3ef';
const hex = number => '0x' + number.toString(16);
const files = {'/': ['index.html', 'text/html'], '/style.css': ['style.css', 'text/css'], '/app.js': ['app.js', 'text/javascript']};

async function rpc(method, params = []) {
  const response = await fetch(rpcUrl, {
    method: 'POST',
    headers: {'Content-Type': 'application/json'},
    body: JSON.stringify({jsonrpc: '2.0', id: 1, method, params}),
    signal: AbortSignal.timeout(15000)
  }).catch(() => { throw new Error('De peaq-RPC is onbereikbaar. Controleer de netwerktoegang.'); });
  if (!response.ok) throw new Error('peaq-RPC HTTP ' + response.status);
  const data = await response.json();
  if (data.error) throw new Error('peaq-RPC weigerde het verzoek (' + data.error.code + ').');
  if (data.result == null) throw new Error('peaq-RPC gaf geen resultaat terug.');
  return data.result;
}

function decodePoolCandidates(input) {
  // The supplied batch call has one ABI array argument. The exact ABI and
  // its relation to individual Transfer logs still need confirmation.
  if (!/^0x7177db87(?:[0-9a-f]{64}){2,}$/i.test(input)) return null;
  const [offset, count, ...entries] = input.slice(10).match(/.{64}/g);
  if (BigInt('0x' + offset) !== 32n || BigInt('0x' + count) !== BigInt(entries.length)) return null;
  return entries.map(word => BigInt('0x' + word).toString());
}

async function scan(wallets, contract, days) {
  if (Number(await rpc('eth_chainId')) !== 3338) throw new Error('Het RPC-adres verwijst niet naar peaq mainnet.');
  const latest = await rpc('eth_getBlockByNumber', ['latest', false]);
  const decimals = Number(await rpc('eth_call', [{to: contract, data: '0x313ce567'}, latest.number]));
  if (!Number.isInteger(decimals) || decimals < 0 || decimals > 255) throw new Error('Ongeldige ERC-20 decimalen.');
  const cutoff = Date.parse(new Date().toISOString().slice(0, 10)) / 1000 - (days - 1) * 86400;
  if (Number(latest.timestamp) < cutoff) throw new Error('Het laatste peaq-blok valt buiten de gekozen periode.');
  const timestamps = new Map([[latest.number, Number(latest.timestamp)]]);
  async function timestamp(block) {
    if (!timestamps.has(block)) {
      const result = await rpc('eth_getBlockByNumber', [block, false]);
      timestamps.set(block, Number(result.timestamp));
    }
    return timestamps.get(block);
  }
  const head = Number(latest.number);
  let first = 0;
  let last = head;
  while (first < last) {
    const middle = Math.floor((first + last) / 2);
    if (await timestamp(hex(middle)) < cutoff) first = middle + 1;
    else last = middle;
  }
  const recipients = wallets.map(wallet => '0x' + wallet.slice(2).padStart(64, '0'));
  const logs = [];
  let pageSize = 5000;
  for (let start = first; start <= head;) {
    const end = Math.min(head, start + pageSize - 1);
    try {
      const result = await rpc('eth_getLogs', [{
        address: contract, fromBlock: hex(start), toBlock: hex(end), topics: [transfer, null, recipients]
      }]);
      logs.push(...result);
      start = end + 1;
    } catch (error) {
      if (!/\(-?\d+\)/.test(error.message) || pageSize <= 625) throw error;
      pageSize = Math.floor(pageSize / 2);
    }
  }
  const rows = [];
  const seen = new Set();
  for (const log of logs.reverse()) {
    if (log.removed || log.topics.length !== 3 || !/^0x[0-9a-f]{64}$/i.test(log.data)) continue;
    const id = log.transactionHash + ':' + log.logIndex;
    if (seen.has(id)) continue;
    seen.add(id);
    rows.push({
      hash: log.transactionHash, from: '0x' + log.topics[1].slice(-40).toLowerCase(),
      wallet: '0x' + log.topics[2].slice(-40).toLowerCase(), raw: BigInt(log.data).toString(),
      date: new Date(await timestamp(log.blockNumber) * 1000).toISOString()
    });
  }
  const balances = await Promise.all(wallets.map(async wallet => {
    const data = '0x70a08231' + wallet.slice(2).padStart(64, '0');
    const balance = await rpc('eth_call', [{to: contract, data}, latest.number]);
    return {wallet, raw: BigInt(balance).toString()};
  }));
  return {decimals, balances, rows, through: latest.number, startDate: new Date(cutoff * 1000).toISOString()};
}

const server = http.createServer(async (req, res) => {
  const url = new URL(req.url, 'http://localhost');
  const send = (status, data, type = 'application/json') => {
    res.writeHead(status, {'Content-Type': type + '; charset=utf-8', 'Cache-Control': 'no-store'});
    res.end(type === 'application/json' ? JSON.stringify(data) : data);
  };
  if (req.method !== 'GET') return send(405, {error: 'Methode niet toegestaan.'});
  if (url.pathname === '/api/transaction') {
    const hash = url.searchParams.get('hash');
    if (!/^0x[0-9a-f]{64}$/i.test(hash)) return send(400, {error: 'Ongeldige transactiehash.'});
    try {
      const transaction = await rpc('eth_getTransactionByHash', [hash]);
      return send(200, {
        to: transaction.to, input: transaction.input,
        poolCandidates: decodePoolCandidates(transaction.input)
      });
    } catch (error) {
      return send(502, {error: error.message});
    }
  }
  if (url.pathname === '/api/scan') {
    const wallets = [...new Set(url.searchParams.getAll('wallet').map(value => value.toLowerCase()))];
    const contract = url.searchParams.get('contract')?.toLowerCase();
    const days = Number(url.searchParams.get('days'));
    if (!address.test(contract) || !wallets.length || wallets.length > 10 || wallets.some(wallet => !address.test(wallet)) || ![7, 30].includes(days)) {
      return send(400, {error: 'Gebruik een geldig tokencontract, één tot tien wallets en een periode van 7 of 30 dagen.'});
    }
    try { return send(200, await scan(wallets, contract, days)); }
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
