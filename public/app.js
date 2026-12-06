import {expectedTbyRaw, formatUnits, usdPerTby} from './units.js';

const $ = id => document.getElementById(id);
const defaultWallet = '0x476ccb25d890a3bb936c1c6299a4382aaa13b24f';
const samples = ['Noord', 'West', 'Centraal'].map((name, index) => ({
  label: 'DeNet Pool ' + name, address: '0x' + String(index + 1).repeat(40)
}));
const defaults = {wallets: [{address: defaultWallet, label: 'Hoofdwallet'}], pools: []};
let settings = defaults;
try { settings = JSON.parse(localStorage.getItem('denet-settings')) || defaults; } catch {}
let demo = false;
const licenseInventories = new Map();
let result;
let stale = false;
const scanCache = 'denet-scans-v2';
const savedScans = new Map();
try {
  const previous = JSON.parse(localStorage.getItem('denet-last-scan-v1'));
  if (previous?.key && previous.data) savedScans.set(previous.key, previous.data);
  const recent = JSON.parse(localStorage.getItem(scanCache)) ?? [];
  for (const [key, data] of recent) savedScans.set(key, data);
} catch {}
let pending;
let autoTimer;
const refreshInterval = 5 * 60 * 1000;
const walletColors = ['#f7de37', '#60c9f1', '#a8df76', '#ed95d2', '#faad66', '#a89df8', '#56dfbf', '#f59393', '#b6c8e8', '#d2bd85'];
let editType;
const save = () => localStorage.setItem('denet-settings', JSON.stringify(settings));
const days = () => Number($('days').value);
const dateAt = offset => new Date(Date.parse(new Date().toISOString().slice(0, 10)) + offset * 86400000).toISOString();
const percentFormat = new Intl.NumberFormat('nl-NL', {style: 'percent', maximumFractionDigits: 1});
const storageFormat = new Intl.NumberFormat('nl-NL', {maximumFractionDigits: 2});
const activationFormat = new Intl.DateTimeFormat('nl-NL', {dateStyle: 'medium', timeZone: 'UTC'});
const dateFormat = new Intl.DateTimeFormat('nl-NL', {day: 'numeric', month: 'short', timeZone: 'UTC'});
const timeFormat = new Intl.DateTimeFormat('nl-NL', {dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC'});
const short = address => address.slice(0, 6) + '…' + address.slice(-4);

function element(tag, value, className) {
  const node = document.createElement(tag);
  if (value !== undefined) node.textContent = value;
  if (className) node.className = className;
  return node;
}
function link(label, url) {
  const anchor = element('a', label);
  anchor.href = url;
  anchor.target = '_blank';
  anchor.rel = 'noopener noreferrer';
  return anchor;
}
function example() {
  const rows = [];
  const amounts = [456, 588, 502, 710, 645, 868, 782];
  for (let offset = 0; offset < days(); offset++) {
    samples.forEach((pool, index) => rows.push({
      date: dateAt(-offset), wallet: defaultWallet, from: pool.address,
      kind: 'pool', status: 'assigned', poolId: String(index + 21), licenseIds: [String(index + 1)],
      raw: String(Math.round(amounts[(offset + 2) % 7] * [1, 0.46, 0.19][index]))
    }));
  }
  rows.push({wallet: defaultWallet, date: dateAt(-1), from: '0x' + '4'.repeat(40), raw: '125', kind: 'other', status: 'other', licenseIds: []});
  return {rows, decimals: 1, startDate: dateAt(1 - days()), averageUntil: dateAt(0),
    balances: [{wallet: defaultWallet, raw: '433'}],
    licenses: samples.map((_, index) => ({id: String(index + 1), wallet: defaultWallet, currentPool: String(index + 21)}))};
}
function removeButton(type, entry) {
  const button = element('button', '×');
  button.setAttribute('aria-label', 'Verwijder ' + entry.label);
  button.onclick = () => {
    settings[type] = settings[type].filter(item => item.address !== entry.address);
    if (type === 'wallets') licenseInventories.delete(entry.address);
    save();
    if (type === 'wallets') {
      reset();
      scheduleScan(0);
    }
    else render();
  };
  return button;
}
const rawSum = rows => rows.reduce((total, row) => total + BigInt(row.raw), 0n);
const statusLabels = {
  assigned: 'Eenduidig gekoppeld', shared: 'Gedeeld, niet toegewezen',
  unknown: 'Licentie onbekend', other: 'Geen herkende poolbeloning'
};
function appendRow(table, values) {
  const row = element('tr');
  for (const value of values) {
    const cell = element('td');
    if (value instanceof Node) cell.append(value);
    else cell.textContent = value;
    row.append(cell);
  }
  table.append(row);
}
function emptyRow(table, message, columns) {
  appendRow(table, [message]);
  table.lastElementChild.firstElementChild.colSpan = columns;
}
function coloredWallet(wallet) {
  const name = element('span', wallet.label, 'wallet-key');
  const swatch = element('span', undefined, 'wallet-color');
  swatch.style.backgroundColor = wallet.color;
  name.prepend(swatch);
  return name;
}

function renderChart(data, wallets, daily, units) {
  const chart = $('chart');
  chart.replaceChildren();
  if (!data) {
    chart.append(element('p', 'Dagopbrengsten worden na de eerste scan getoond.', 'empty'));
    return;
  }
  const legend = element('div', undefined, 'chart-legend');
  legend.append(...wallets.map(coloredWallet));
  const dates = Array.from({length: days()}, (_, index) =>
    new Date(Date.parse(data.startDate) + index * 86400000));
  const values = dates.map(date => {
    const byWallet = daily.get(date.toISOString().slice(0, 10));
    const stats = wallets.map(wallet => ({...wallet, ...(byWallet?.get(wallet.address) ?? {amount: 0n, count: 0})}));
    return {stats, total: stats.reduce((sum, item) => sum + item.amount, 0n)};
  });
  const max = values.reduce((highest, {total}) => total > highest ? total : highest, 1n);
  const bars = element('div', undefined, 'bars');
  dates.forEach((date, index) => {
    const {stats, total} = values[index];
    const label = dateFormat.format(date);
    const partial = date >= new Date(data.averageUntil);
    const available = !data.throughDate || date <= new Date(data.throughDate);
    const bar = element('button', undefined, 'day-button');
    bar.type = 'button';
    bar.disabled = !available;
    bar.title = label + ' · ' + (available ? units(total) : 'nog niet gescand') + (partial && available ? ' · onvolledige dag' : '');
    bar.setAttribute('aria-label', bar.title + (available ? ' · toon walletdetails' : ''));
    const stack = element('span', undefined, 'bar' + (partial ? ' partial' : ''));
    stack.style.height = Number(total * 10000n / max) / 100 + '%';
    for (const item of stats.filter(item => item.amount > 0n)) {
      const segment = element('span', undefined, 'bar-segment');
      segment.style.flexGrow = String(Number(item.amount * 1000000n / total) / 1000000);
      segment.style.backgroundColor = item.color;
      stack.append(segment);
    }
    bar.append(stack);
    bar.onclick = () => {
      $('daily-title').textContent = 'Poolopbrengst · ' + label;
      $('daily-total').textContent = units(total) + ' totaal' + (partial ? ' · onvolledige UTC-dag' : ' · UTC');
      const table = $('daily-rows');
      table.replaceChildren();
      for (const item of stats) {
        const part = total ? Number(item.amount * 10000n / total) / 10000 : 0;
        appendRow(table, [coloredWallet(item), String(item.count), units(item.amount), percentFormat.format(part)]);
      }
      $('daily-details').showModal();
    };
    const column = element('div', undefined, 'column');
    column.append(bar, element('span', days() === 7 || index % 5 === 0 ? label : '', 'date-label'));
    bars.append(column);
  });
  chart.append(legend, bars);
}

function renderComparison(data, wallets, rewards, units) {
  const table = $('comparison-rows');
  table.replaceChildren();
  const period = $('comparison-period');
  period.textContent = '';
  if (!data?.throughDate || !wallets.length) {
    emptyRow(table, 'De vergelijking verschijnt na een TBY-scan.', 6);
    return;
  }
  const seconds = Math.max(0, Math.floor((Date.parse(data.throughDate) - Date.parse(data.startDate)) / 1000));
  const storageByWallet = new Map(wallets.map(wallet => [wallet.address, 0n]));
  const inventories = data.storageInventories;
  const known = inventories?.every(inventory => !inventory.warnings.some(warning => warning.startsWith('Pool-')));
  if (known) {
    for (const inventory of inventories) {
      for (const license of inventory.licenses) {
        if (!storageByWallet.has(license.beneficiary)) continue;
        const previous = storageByWallet.get(license.beneficiary);
        storageByWallet.set(license.beneficiary,
          license.provedMiB == null || previous == null ? null : previous + BigInt(license.provedMiB));
      }
    }
  }
  period.textContent = timeFormat.format(new Date(data.startDate)) + ' tot ' +
    timeFormat.format(new Date(data.throughDate)) + ' UTC. Verwachting geëxtrapoleerd uit bewezen opslag bij de scan ' +
    'voor de bekende licenties met dit beloningsadres.';
  if (!known) period.textContent += ' Opslaggegevens zijn onvolledig.';
  if (data.rewardCoverageIncomplete) period.textContent += ' Poolherkenning is onvolledig.';
  for (const wallet of wallets) {
    const actual = rawSum(rewards.filter(row => row.wallet === wallet.address));
    const storage = known ? storageByWallet.get(wallet.address) : null;
    const expected = storage == null ? null : expectedTbyRaw(storage, seconds, data.decimals);
    const amount = raw => raw == null ? '—' :
      units(raw) + ' · US$ ' + formatUnits(raw * usdPerTby, data.decimals, 1, 2);
    const comparable = expected != null && !data.rewardCoverageIncomplete;
    const ratio = comparable && expected > 0n ? percentFormat.format(Number(actual * 10000n / expected) / 10000) : '—';
    appendRow(table, [coloredWallet(wallet), storage == null ? '—' : storageFormat.format(Number(storage) / 1024) + ' GiB',
      amount(expected), amount(actual), comparable ? amount(actual - expected) : '—', ratio]);
  }
}

function render() {
  const data = demo ? example() : result;
  const walletEntries = settings.wallets;
  const wallets = new Map(walletEntries.map(wallet => [wallet.address, wallet.label]));
  const chartWallets = walletEntries.map((wallet, index) => ({...wallet, color: walletColors[index]}));
  const names = new Map(settings.pools.map(pool => [pool.address, pool.label]));
  const filter = $('wallet-filter');
  const selected = wallets.has(filter.value) ? filter.value : '';
  filter.replaceChildren(new Option('Alle wallets', ''), ...walletEntries.map(wallet => new Option(wallet.label, wallet.address)));
  filter.value = selected;
  const inScope = entry => !selected || entry.wallet === selected;
  const selectedChartWallets = chartWallets.filter(wallet => !selected || wallet.address === selected);
  const allRows = data?.rows ?? [];
  const rows = allRows.filter(inScope);
  const rewarded = rows.filter(row => row.kind === 'pool');
  const daily = new Map();
  const poolTotals = new Map();
  const licenseTotals = new Map();
  for (const row of rewarded) {
    const raw = BigInt(row.raw);
    const date = row.date.slice(0, 10);
    if (!daily.has(date)) daily.set(date, new Map());
    const byWallet = daily.get(date);
    const day = byWallet.get(row.wallet) ?? {amount: 0n, count: 0};
    day.amount += raw;
    day.count++;
    byWallet.set(row.wallet, day);
    const key = row.poolId ?? row.from;
    const pool = poolTotals.get(key) ?? {id: row.poolId, from: row.from, amount: 0n, count: 0};
    pool.amount += raw;
    pool.count++;
    poolTotals.set(key, pool);
    if (row.status !== 'assigned') continue;
    const id = row.licenseIds[0];
    const license = licenseTotals.get(id) ?? {amount: 0n, count: 0};
    license.amount += raw;
    license.count++;
    licenseTotals.set(id, license);
  }
  const elapsedDays = data ? (Date.parse(data.averageUntil) - Date.parse(data.startDate)) / 86400000 : 0;
  const units = (amount, divisor = 1) => !data || amount == null || divisor < 1
    ? '—' : formatUnits(amount, data.decimals, divisor, settings.shortAmounts ? 5 : 18) + ' TBY';
  const average = payments => units(rawSum(payments.filter(row => row.kind === 'pool' && row.date < data?.averageUntil)), elapsedDays);
  const balances = data?.balances.filter(inScope);
  $('mode').textContent = demo ? 'Demodata' : stale ? 'Laatste bekende scan' :
    data?.warnings.length ? 'Onvolledige scan' : data ? 'Live · peaq' : 'peaq';
  $('balance').textContent = balances?.length && balances.every(entry => entry.raw !== null) ? units(rawSum(balances)) : '—';
  $('incoming').textContent = units(rawSum(rows));
  $('rewards').textContent = units(rawSum(rewarded));
  $('average').textContent = average(rewarded);
  renderChart(data, selectedChartWallets, daily, units);
  renderComparison(data, selectedChartWallets, rewarded, units);

  const poolList = $('pool-list');
  poolList.replaceChildren();
  if (!poolTotals.size) poolList.append(element('p', data ? 'Geen herkende poolbetalingen in de selectie.' : 'Scan je wallets om poolbetalingen te laden.', 'empty'));
  for (const pool of poolTotals.values()) {
    const row = element('div', undefined, 'item');
    const info = element('div', pool.id ? 'Pool ' + pool.id : 'Pool-ID onbekend');
    info.append(element('small', pool.count + ' betalingen · ' + (names.get(pool.from) ?? short(pool.from))));
    row.append(element('i', '◇'), info, element('strong', units(pool.amount)));
    poolList.append(row);
  }
  for (const pool of settings.pools) {
    const row = element('div', undefined, 'item');
    row.append(element('span', pool.label + ' · adreslabel ' + short(pool.address)), removeButton('pools', pool));
    poolList.append(row);
  }

  const walletList = $('wallet-list');
  walletList.replaceChildren();
  for (const wallet of walletEntries) {
    const payments = allRows.filter(row => row.wallet === wallet.address);
    const balance = data?.balances.find(entry => entry.wallet === wallet.address);
    const account = link(wallet.label, 'https://peaq.subscan.io/account/' + wallet.address);
    account.title = wallet.address;
    appendRow(walletList, [account, balance?.raw != null ? units(BigInt(balance.raw)) : '—',
      units(rawSum(payments)), units(rawSum(payments.filter(row => row.kind === 'pool'))),
      units(rawSum(payments.filter(row => row.kind === 'other'))), average(payments), removeButton('wallets', wallet)]);
  }

  const selectedWallets = walletEntries.filter(wallet => !selected || wallet.address === selected);
  const inventories = selectedWallets.map(wallet => ({wallet, entry: licenseInventories.get(wallet.address)}));
  const licenses = demo ? data.licenses.filter(inScope) : inventories.flatMap(({entry}) => entry?.data?.licenses ?? []);
  const licenseTable = $('license-rows');
  licenseTable.replaceChildren();
  const complete = demo || inventories.every(({entry}) => entry?.data && !entry.error && !entry.loading);
  const active = licenses.filter(license => license.active === true).length;
  const penaltyWarnings = licenses.filter(license => license.penalty > 5).length;
  const pools = new Set(licenses.map(license => license.currentPool).filter(Boolean));
  const hasStorage = licenses.length > 0 && licenses.every(license => license.provedMiB != null);
  const storage = hasStorage ? licenses.reduce((sum, license) => sum + Number(license.provedMiB), 0) : null;
  $('license-summary').textContent = licenses.length ? [
    licenses.length + (complete ? ' licenties' : ' bekende licenties'),
    licenses.every(license => license.active != null) ? active + ' actief' : null,
    licenses.every(license => license.poolAddress || license.currentPool) ? pools.size + ' pools' : null,
    storage === null ? null : storageFormat.format(storage / 1024) + ' GiB bewezen',
    licenses.every(license => license.penalty != null || license.active === false && !license.currentPool)
      ? penaltyWarnings + ' penaltywaarschuwingen' : null
  ].filter(Boolean).join(' · ') : '';
  $('license-status').textContent = demo ? '' : inventories.map(({wallet, entry}) => {
    const status = entry?.loading ? 'licenties ophalen…' : entry?.error;
    const saved = entry?.data;
    const source = saved ? saved.source + ' · ' + scanTime(saved) : '';
    return wallet.label + ' · ' + [status, source, saved?.sourceWarning, ...(saved?.warnings ?? [])].filter(Boolean).join(' · ');
  }).join(' | ');
  if (!licenses.length) emptyRow(licenseTable, !selectedWallets.length ? 'Voeg een wallet toe.' :
    complete ? 'Geen DeNet-licenties voor deze selectie.' : 'Licenties nog niet beschikbaar.', 10);
  for (const license of [...licenses].sort((a, b) => Number(a.id) - Number(b.id))) {
    const total = licenseTotals.get(license.id);
    const owner = link(wallets.get(license.wallet) ?? short(license.wallet), 'https://peaq.subscan.io/account/' + license.wallet);
    const status = license.active == null ? '—' : license.active ? 'Actief' : 'Inactief';
    const beneficiary = license.beneficiary ? link(short(license.beneficiary), 'https://peaq.subscan.io/account/' + license.beneficiary) : '—';
    appendRow(licenseTable, [
      license.id, status,
      license.provedMiB == null ? '—' : storageFormat.format(Number(license.provedMiB) / 1024) + ' GiB',
      license.currentPool ? '#' + license.currentPool : '—',
      license.penalty == null ? '—' : String(license.penalty),
      license.activatedAt ? activationFormat.format(new Date(license.activatedAt)) : '—',
      owner, beneficiary, total ? String(total.count) : '—', total ? units(total.amount) : '—'
    ]);
  }

  const table = $('rows');
  table.replaceChildren();
  if (!rows.length) emptyRow(table, data ? 'Geen ontvangsten voor deze selectie.' : 'Nog geen scanresultaten.', 8);
  for (const row of [...rows].sort((a, b) => b.date.localeCompare(a.date))) {
    const controls = element('span');
    if (row.hash) {
      const input = element('button', 'Input', 'input-button');
      input.onclick = () => showInput(row, data);
      controls.append(link('Subscan ↗', 'https://peaq.subscan.io/tx/' + row.hash), input);
    }
    const source = row.kind === 'pool' ? row.poolId ? 'Pool ' + row.poolId : 'Pool-ID onbekend' : names.get(row.from) ?? short(row.from);
    const status = element('span', statusLabels[row.status]);
    if (row.reason) status.title = row.reason;
    appendRow(table, [timeFormat.format(new Date(row.date)), source, row.wallet,
      row.licenseIds.join(', ') || '—', status, row.logIndex ?? '—', controls,
      element('span', '+' + units(BigInt(row.raw)), 'positive')]);
  }
}
async function showInput(row, data) {
  const {hash} = row;
  $('transaction-tby').textContent = 'TBY-contract ' + data.tokenContract + ' · ruwe waarde ' +
    row.raw + ' · decimalen ' + data.decimals + ' · logindex ' + row.logIndex;
  const dialog = $('transaction');
  dialog.dataset.hash = hash;
  const pools = $('transaction-pools');
  pools.hidden = true;
  pools.textContent = '';
  $('transaction-to').textContent = hash;
  $('transaction-input').textContent = 'Input ophalen…';
  dialog.showModal();
  try {
    const response = await fetch('/api/transaction?' + new URLSearchParams({hash}));
    const transaction = await response.json();
    if (!response.ok) throw new Error(transaction.error);
    if (dialog.dataset.hash !== hash) return;
    $('transaction-to').textContent = 'Doelcontract: ' + (transaction.to ?? 'Geen');
    if (transaction.poolCandidates?.length) {
      pools.textContent = 'Mogelijke poolnummers in deze aanroep: ' +
        transaction.poolCandidates.join(', ') + '. De verdeling per uitbetaling is onbekend.';
      pools.hidden = false;
    }
    $('transaction-input').textContent = transaction.input || 'Geen input.';
  } catch (error) {
    if (dialog.dataset.hash === hash) $('transaction-input').textContent = error.message;
  }
}
const scanKey = () => JSON.stringify([days(), settings.wallets.map(wallet => wallet.address).sort()]);
function rememberScan(data) {
  const key = scanKey();
  savedScans.delete(key);
  savedScans.set(key, data);
  if (savedScans.size > 8) savedScans.delete(savedScans.keys().next().value);
  try { localStorage.setItem(scanCache, JSON.stringify([...savedScans])); } catch {}
}
const scanLabel = data => data.warnings.length ? 'laatste onvolledige scan' : 'laatst geslaagde scan';
const scanTime = data => timeFormat.format(new Date(data.scannedAt)) + ' UTC';
async function refreshLicenses(wallet, force = false) {
  const previous = licenseInventories.get(wallet);
  if (previous?.loading || (previous?.data && !force)) return;
  const entry = {data: previous?.data, loading: true};
  licenseInventories.set(wallet, entry);
  render();
  try {
    const response = await fetch('/api/licenses?' + new URLSearchParams({wallet}));
    const data = await response.json();
    if (!response.ok) throw new Error(data.error);
    entry.data = data;
  } catch (error) {
    entry.error = 'Licenties ophalen mislukt. ' + error.message;
  } finally {
    entry.loading = false;
    render();
  }
}
async function refreshWalletLicenses() {
  for (const {address} of settings.wallets) await refreshLicenses(address, true);
}
function scheduleScan(delay = refreshInterval) {
  clearTimeout(autoTimer);
  autoTimer = undefined;
  if (!demo && settings.autoScan !== false && settings.wallets.length) {
    autoTimer = setTimeout(() => void scanWallets(), delay);
  }
}
function reset() {
  clearTimeout(autoTimer);
  autoTimer = undefined;
  pending?.abort();
  pending = undefined;
  result = demo ? undefined : savedScans.get(scanKey());
  stale = Boolean(result);
  $('scan').disabled = false;
  $('status').textContent = demo ? 'Voorbeeldgegevens · bedragen en poolnamen zijn fictief.' :
    result ? 'Zichtbaar: ' + scanLabel(result) + ' van ' + scanTime(result) + '.' : 'Klaar voor een scan.';
  render();
}
function edit(type) {
  editType = type;
  $('editor-form').reset();
  $('editor-error').textContent = '';
  $('editor-title').textContent = type === 'wallets' ? 'Wallet toevoegen' : 'Pooladres labelen';
  $('editor').showModal();
}
$('add-wallet').onclick = () => edit('wallets');
$('add-pool').onclick = () => edit('pools');
$('cancel').onclick = () => $('editor').close();
$('editor-form').onsubmit = event => {
  event.preventDefault();
  const address = $('entity-address').value.toLowerCase();
  const label = $('label').value.trim();
  if (!label || settings[editType].some(entry => entry.address === address) ||
      (editType === 'wallets' && settings.wallets.length >= 10)) {
    $('editor-error').textContent = 'Kies een naam en een uniek adres. Je kunt maximaal tien wallets toevoegen.';
    return;
  }
  settings[editType].push({address, label});
  save();
  $('editor').close();
  if (editType === 'wallets' || demo) {
    demo = false;
    reset();
  } else render();
  if (editType === 'wallets') void refreshLicenses(address).then(() => {
    if (!pending) scheduleScan(0);
  });
};
$('demo').onclick = () => { demo = true; reset(); };
$('days').onchange = () => {
  reset();
  scheduleScan(0);
};
$('auto-scan').checked = settings.autoScan !== false;
$('auto-scan').onchange = () => {
  settings.autoScan = $('auto-scan').checked;
  save();
  scheduleScan(0);
};
$('amount-format').value = settings.shortAmounts ? 'short' : 'long';
$('amount-format').onchange = () => {
  settings.shortAmounts = $('amount-format').value === 'short';
  save();
  render();
};
$('wallet-filter').onchange = render;
$('scan').onclick = () => {
  demo = false;
  void scanWallets();
};
async function scanWallets() {
  if (pending) return;
  reset();
  if (!settings.wallets.length) {
    $('status').textContent = 'Voeg minimaal één wallet toe.';
    $('wallets').scrollIntoView();
    return;
  }
  const controller = new AbortController();
  pending = controller;
  const query = new URLSearchParams({days: days()});
  settings.wallets.forEach(wallet => query.append('wallet', wallet.address));
  $('scan').disabled = true;
  $('status').textContent = 'Wallets scannen op peaq…' +
    (result ? ' Zichtbaar: scan van ' + scanTime(result) + '.' : '');
  try {
    const response = await fetch('/api/scan?' + query, {signal: controller.signal});
    const data = await response.json();
    if (pending !== controller) return;
    if (!response.ok) throw new Error(data.error);
    if (result && BigInt(data.through) < BigInt(result.through)) {
      throw new Error('RPC loopt achter op de vorige scan.');
    }
    const lostBalance = result?.balances.some(old => old.raw != null &&
      data.balances.find(balance => balance.wallet === old.wallet)?.raw == null);
    if (result && ((!result.rewardCoverageIncomplete && data.rewardCoverageIncomplete) || lostBalance)) {
      throw new Error('Nieuwe scan onvolledig. ' + data.warnings.join(' '));
    }
    result = data;
    stale = false;
    rememberScan(data);
    $('status').textContent = 'Scan voltooid tot en met blok ' + Number(data.through).toLocaleString('nl-NL') + ' via ' + data.provider + ' op ' + scanTime(data) +
      '. Gemiddelde over volledige UTC-dagen. ' +
      (data.warnings.length ? 'Onvolledig: ' + data.warnings.join(' ') : '');
  } catch (error) {
    if (pending === controller) {
      $('status').textContent = 'Scan mislukt. ' + error.message +
        (result ? ' Zichtbaar: ' + scanLabel(result) + ' van ' + scanTime(result) + '.' : '');
    }
  } finally {
    if (pending === controller) {
      pending = undefined;
      $('scan').disabled = false;
      render();
      void refreshWalletLicenses();
      scheduleScan();
    }
  }
}
function syncNav() {
  document.querySelectorAll('nav a').forEach(anchor => {
    if (anchor.hash === (location.hash || '#overzicht')) anchor.setAttribute('aria-current', 'location');
    else anchor.removeAttribute('aria-current');
  });
}
window.addEventListener('hashchange', syncNav);
syncNav();
reset();
void refreshWalletLicenses().then(() => {
  if (!pending && autoTimer === undefined) scheduleScan(0);
});
