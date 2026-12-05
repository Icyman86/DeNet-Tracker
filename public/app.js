const $ = id => document.getElementById(id);
const defaultWallet = '0x476ccb25d890a3bb936c1c6299a4382aaa13b24f';
const samples = ['Noord', 'West', 'Centraal'].map((name, index) => ({
  label: 'DeNet Pool ' + name, address: '0x' + String(index + 1).repeat(40)
}));
const tbyContract = '0xfa99c5a41eb33521cba06d5de0f9fd93837e5c99';
const defaults = {wallets: [{address: defaultWallet, label: 'Hoofdwallet'}], pools: [], contract: tbyContract};
let settings = defaults;
try { settings = JSON.parse(localStorage.getItem('denet-settings')) || defaults; } catch {}
settings.contract ||= tbyContract;
let demo = false;
let result;
let pending;
let editType;
const save = () => localStorage.setItem('denet-settings', JSON.stringify(settings));
const days = () => Number($('days').value);
const dateAt = offset => new Date(Date.parse(new Date().toISOString().slice(0, 10)) + offset * 86400000).toISOString();
const dateFormat = new Intl.DateTimeFormat('nl-NL', {day: 'numeric', month: 'short', timeZone: 'UTC'});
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
      raw: String(Math.round(amounts[(offset + 2) % 7] * [1, 0.46, 0.19][index]))
    }));
  }
  rows.push({wallet: defaultWallet, date: dateAt(-1), from: '0x' + '4'.repeat(40), raw: '125'});
  return {rows, decimals: 1, startDate: dateAt(1 - days())};
}
function removeButton(type, entry) {
  const button = element('button', '×');
  button.setAttribute('aria-label', 'Verwijder ' + entry.label);
  button.onclick = () => {
    settings[type] = settings[type].filter(item => item.address !== entry.address);
    save();
    if (type === 'wallets') reset();
    else render();
  };
  return button;
}
function render() {
  const data = demo ? example() : result;
  const pools = demo ? samples : settings.pools;
  const names = new Map(pools.map(pool => [pool.address, pool.label]));
  const wallets = new Map(settings.wallets.map(wallet => [wallet.address, wallet.label]));
  const rows = data?.rows.filter(row => row.from !== row.wallet && !wallets.has(row.from)) ?? [];
  const amounts = new Map();
  const daily = new Map();
  let incoming = 0n;
  let rewards = 0n;
  for (const row of rows) {
    const raw = BigInt(row.raw);
    incoming += raw;
    if (!names.has(row.from)) continue;
    rewards += raw;
    amounts.set(row.from, (amounts.get(row.from) ?? 0n) + raw);
    const date = row.date.slice(0, 10);
    daily.set(date, (daily.get(date) ?? 0n) + raw);
  }
  const units = (amount, divisor = 1) => {
    if (!data) return '—';
    const scale = 10n ** BigInt(data.decimals) * BigInt(divisor);
    const precision = Math.min(18, data.decimals + (divisor > 1 ? 2 : 0));
    const multiplier = 10n ** BigInt(precision);
    const rounded = (amount * multiplier + scale / 2n) / scale;
    const fraction = String(rounded % multiplier).padStart(precision, '0').replace(/0+$/, '');
    return (rounded / multiplier).toLocaleString('nl-NL') + (fraction ? ',' + fraction : '') + ' TBY';
  };
  $('mode').textContent = demo ? 'Demodata' : 'Live · peaq';
  $('balance').textContent = data?.balances
    ? units(data.balances.reduce((total, balance) => total + BigInt(balance.raw), 0n)) : '—';
  $('incoming').textContent = units(incoming);
  $('rewards').textContent = units(rewards);
  $('average').textContent = units(rewards, days());
  const chart = $('chart');
  chart.replaceChildren();
  if (data) {
    const dates = Array.from({length: days()}, (_, index) =>
      new Date(Date.parse(data.startDate) + index * 86400000));
    const values = dates.map(date => daily.get(date.toISOString().slice(0, 10)) ?? 0n);
    const max = values.reduce((highest, value) => value > highest ? value : highest, 1n);
    const bars = element('div', undefined, 'bars');
    dates.forEach((date, index) => {
      const column = element('div', undefined, 'column');
      const bar = element('div', undefined, 'bar');
      bar.style.height = Number(values[index] * 1000n / max) / 10 + '%';
      const label = dateFormat.format(date);
      bar.title = label + ' · ' + units(values[index]);
      bar.setAttribute('role', 'img');
      bar.setAttribute('aria-label', bar.title);
      column.append(bar, element('span', days() === 7 || index % 5 === 0 ? label : ''));
      bars.append(column);
    });
    chart.append(bars);
  } else chart.append(element('p', 'Scan je wallets om de dagopbrengsten te laden.', 'empty'));

  $('pool-list').replaceChildren();
  if (!pools.length) $('pool-list').append(element('p', 'Voeg een poolcontract toe om transfers te koppelen.', 'empty'));
  pools.forEach(pool => {
    const row = element('div', undefined, 'item');
    const info = element('div', pool.label);
    info.append(element('small', demo ? 'Voorbeeldpool' : short(pool.address)));
    row.append(element('i', '◇'), info, element('strong', units(amounts.get(pool.address) ?? 0n)));
    if (!demo) row.append(removeButton('pools', pool));
    $('pool-list').append(row);
  });
  $('wallet-list').replaceChildren();
  settings.wallets.forEach(wallet => {
    const row = element('div', undefined, 'item');
    const balance = data?.balances?.find(entry => entry.wallet === wallet.address);
    row.append(link(wallet.label, 'https://peaq.subscan.io/account/' + wallet.address + '?tab=internal_transaction'),
      element('code', wallet.address));
    if (balance) row.append(element('strong', units(BigInt(balance.raw))));
    row.append(removeButton('wallets', wallet));
    $('wallet-list').append(row);
  });
  const selected = $('wallet-filter').value;
  $('wallet-filter').replaceChildren(new Option('Alle wallets', ''), ...settings.wallets.map(wallet => new Option(wallet.label, wallet.address)));
  $('wallet-filter').value = wallets.has(selected) ? selected : '';
  const table = $('rows');
  table.replaceChildren();
  const visible = rows.filter(row => !$('wallet-filter').value || row.wallet === $('wallet-filter').value)
    .sort((a, b) => b.date.localeCompare(a.date));
  if (!visible.length) {
    const tr = element('tr');
    const cell = element('td', data ? 'Geen ontvangsten voor deze selectie.' : 'Nog geen scanresultaten.', 'empty');
    cell.colSpan = 4;
    tr.append(cell);
    table.append(tr);
  }
  visible.forEach(row => {
    const tr = element('tr');
    const source = element('td', names.get(row.from) ?? short(row.from));
    if (row.hash) {
      const input = element('button', 'Input', 'input-button');
      input.onclick = () => showInput(row.hash);
      source.append(link(' ↗', 'https://peaq.subscan.io/tx/' + row.hash), input);
    }
    tr.append(element('td', dateFormat.format(new Date(row.date))), source,
      element('td', wallets.get(row.wallet) ?? short(row.wallet)), element('td', '+' + units(BigInt(row.raw)), 'positive'));
    table.append(tr);
  });
}
async function showInput(hash) {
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
function reset() {
  pending?.abort();
  pending = undefined;
  result = undefined;
  $('scan').disabled = false;
  $('status').textContent = demo ? 'Voorbeeldgegevens · bedragen en poolnamen zijn fictief.' : 'Klaar voor een scan.';
  render();
}
function edit(type) {
  editType = type;
  $('editor-form').reset();
  $('editor-error').textContent = '';
  $('editor-title').textContent = type === 'wallets' ? 'Wallet toevoegen' : 'Pool koppelen';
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
};
$('contract').value = settings.contract;
$('token-form').onsubmit = event => {
  event.preventDefault();
  settings.contract = $('contract').value.toLowerCase();
  save();
  demo = false;
  reset();
};
$('demo').onclick = () => { demo = true; reset(); };
$('days').onchange = reset;
$('wallet-filter').onchange = render;
$('scan').onclick = async () => {
  demo = false;
  reset();
  if (!settings.contract || !settings.wallets.length) {
    $('status').textContent = 'Sla een TBY-contractadres op en voeg minimaal één wallet toe.';
    $('wallets').scrollIntoView();
    if (!settings.contract) $('contract').focus();
    return;
  }
  const controller = new AbortController();
  pending = controller;
  const query = new URLSearchParams({contract: settings.contract, days: days()});
  settings.wallets.forEach(wallet => query.append('wallet', wallet.address));
  $('scan').disabled = true;
  $('status').textContent = 'Wallets scannen op peaq…';
  try {
    const response = await fetch('/api/scan?' + query, {signal: controller.signal});
    const data = await response.json();
    if (pending !== controller) return;
    if (!response.ok) throw new Error(data.error);
    result = data;
    $('status').textContent = 'Scan voltooid tot en met blok ' + Number(data.through).toLocaleString('nl-NL') + '.';
  } catch (error) {
    if (pending === controller) $('status').textContent = 'Scan mislukt. ' + error.message;
  } finally {
    if (pending === controller) {
      pending = undefined;
      $('scan').disabled = false;
      render();
    }
  }
};
function syncNav() {
  document.querySelectorAll('nav a').forEach(anchor => {
    if (anchor.hash === (location.hash || '#overzicht')) anchor.setAttribute('aria-current', 'location');
    else anchor.removeAttribute('aria-current');
  });
}
window.addEventListener('hashchange', syncNav);
syncNav();
reset();
