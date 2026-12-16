import {collectHistory, historyValue} from './ranking-history.js';
import {licensePayments, describeInput, recordRanking, rankingStore} from './activity.js';
import {languages, translate} from './i18n.js';
import {expectedTbyRaw, formatUnits, usdPerTby} from './units.js';

const $ = id => document.getElementById(id);
const samples = Array.from({length: 3}, (_, index) => ({
  address: '0x' + String(index + 1).repeat(40)
}));
const defaults = {wallets: [], pools: []};
let settings = defaults;
try { settings = JSON.parse(localStorage.getItem('denet-settings')) || defaults; } catch {}
const locale = () => Object.hasOwn(languages, settings.language) ? settings.language : 'en';
const t = (key, values) => translate(locale(), key, values);
let demo = false;
let scanStatus = {kind: 'ready'};

function warningKey(message) {
  if (/snapshot|historisch|koppelingen/i.test(message)) return 'historicalMissing';
  if (/saldo/i.test(message)) return 'balanceMissing';
  if (/activatie/i.test(message)) return 'activationMissing';
  if (/activiteitsstatus|toetredingen/i.test(message)) return 'activityMissing';
  if (/pool/i.test(message)) return 'poolIncomplete';
  return 'providerError';
}

function providerMessage(error) {
  const codes = [...new Set(String(error?.message ?? error).match(/HTTP [45]\d{2}/g) ?? [])];
  return [t('providerError'), ...codes].join(' · ');
}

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
let percentFormat, storageFormat, activationFormat, dateFormat, timeFormat;
function localize() {
  const language = locale();
  document.documentElement.lang = language;
  document.title = 'DeNet Tracker · ' + t('title');
  for (const node of document.querySelectorAll('[data-i18n]')) node.textContent = t(node.dataset.i18n);
  for (const node of document.querySelectorAll('[data-i18n-label]')) {
    node.setAttribute('aria-label', t(node.dataset.i18nLabel));
    if (node.classList.contains('panel-control')) node.title = t(node.dataset.i18nLabel);
  }
  percentFormat = new Intl.NumberFormat(language, {style: 'percent', maximumFractionDigits: 1});
  storageFormat = new Intl.NumberFormat(language, {maximumFractionDigits: 2});
  activationFormat = new Intl.DateTimeFormat(language, {dateStyle: 'medium', timeZone: 'UTC'});
  dateFormat = new Intl.DateTimeFormat(language, {day: 'numeric', month: 'short', timeZone: 'UTC'});
  timeFormat = new Intl.DateTimeFormat(language, {dateStyle: 'medium', timeStyle: 'medium', timeZone: 'UTC'});
}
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
  const demoWallet = settings.wallets[0].address;
  const rows = [];
  const amounts = [456, 588, 502, 710, 645, 868, 782];
  for (let offset = 0; offset < days(); offset++) {
    samples.forEach((pool, index) => rows.push({
      date: dateAt(-offset), wallet: demoWallet, from: pool.address,
      kind: 'pool', status: 'assigned', poolId: String(index + 21), licenseIds: [String(index + 1)],
      raw: String(Math.round(amounts[(offset + 2) % 7] * [1, 0.46, 0.19][index]))
    }));
  }
  rows.push({wallet: demoWallet, date: dateAt(-1), from: '0x' + '4'.repeat(40), raw: '125', kind: 'other', status: 'other', licenseIds: []});
  return {rows, decimals: 1, startDate: dateAt(1 - days()), averageUntil: dateAt(0),
    balances: [{wallet: demoWallet, raw: '433'}],
    licenses: samples.map((_, index) => ({id: String(index + 1), wallet: demoWallet, currentPool: String(index + 21)}))};
}
function removeButton(type, entry) {
  const button = element('button', '×');
  button.setAttribute('aria-label', t('remove', {name: entry.label}));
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
  assigned: 'assigned', shared: 'shared',
  unknown: 'unknownLicense', other: 'unknownReward'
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
    chart.append(element('p', t('awaitDaily'), 'empty'));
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
    bar.title = label + ' · ' + (available ? units(total) : t('unscanned')) + (partial && available ? ' · ' + t('partialDay') : '');
    bar.setAttribute('aria-label', bar.title + (available ? ' · ' + t('walletDetails') : ''));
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
      $('daily-title').textContent = t('poolRewards') + ' · ' + label;
      $('daily-total').textContent = t('total', {amount: units(total)}) + (partial ? ' · ' + t('partialDay') : ' · UTC');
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
  const totals = $('cycle-totals');
  totals.replaceChildren();
  for (const wallet of wallets) {
    const pools = new Set(rewards.filter(r => r.wallet === wallet.address).map(r => r.from));
    for (const inv of data?.storageInventories ?? []) for (const license of inv.licenses) {
      if (license.beneficiary === wallet.address && license.poolAddress) pools.add(license.poolAddress);
    }
    const sums = {earned:0n, expected:0n, missed:0n};
    let checked = 0, partial = Boolean(data?.rewardCoverageIncomplete), measured = false;
    for (const pool of pools) {
      const cycles = data?.economics?.[pool]?.cycles;
      const entry = cycles?.wallets[wallet.address];
      if (!entry || cycles.gaps || entry.incomplete) partial = true;
      if (!entry) continue;
      measured ||= entry.checked > 0;
      checked += entry.checked;
      for (const key of Object.keys(sums)) sums[key] += BigInt(entry[key]);
    }
    const amount = key => measured ? units(sums[key]) : t('unavailableValue');
    appendRow(totals, [coloredWallet(wallet), amount('expected'), amount('earned'),
      data ? units(rawSum(rewards.filter(r => r.wallet === wallet.address))) : '—', amount('missed'),
      String(checked) + (partial || !measured ? ' · ' + t('poolIncomplete') : '')]);
  }
  const cycles = $('cycle-rows');
  cycles.replaceChildren();
  const unknown = t('unavailableValue');
  for (const wallet of wallets) {
    const poolAddresses = new Set(rewards.filter(r => r.wallet === wallet.address).map(r => r.from));
    for (const address of poolAddresses) {
      const estimate = data?.economics?.[address]?.estimates.find(item => item.wallet === wallet.address);
      const payments = rewards.filter(r => r.wallet === wallet.address && r.from === address);
      const last = payments.reduce((a, b) => BigInt(a.block ?? 0) > BigInt(b.block ?? 0) ? a : b);
      const hash = estimate?.hash ?? last.hash;
      const received = rawSum(payments.filter(r => r.hash === hash));
      appendRow(cycles, [address, coloredWallet(wallet), estimate ? units(BigInt(estimate.forecast)) : unknown, estimate ? units(BigInt(estimate.raw)) : unknown,
        hash ? units(received) : unknown,
        hash ? link(short(hash), 'https://peaq.subscan.io/tx/' + hash) : unknown]);
    }
    if (!poolAddresses.size) appendRow(cycles, [unknown, coloredWallet(wallet), unknown, unknown, unknown, '—']);
  }
  const period = $('comparison-period');
  period.textContent = '';
  if (!data?.throughDate || !wallets.length) {
    emptyRow(table, t('awaitComparison'), 4);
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
  period.textContent = t('comparisonPeriod', {
    start: timeFormat.format(new Date(data.startDate)), end: timeFormat.format(new Date(data.throughDate))
  });
  if (!known) period.textContent += ' ' + t('storageIncomplete');
  if (data.rewardCoverageIncomplete) period.textContent += ' ' + t('poolIncomplete');
  for (const wallet of wallets) {
    const actual = rawSum(rewards.filter(row => row.wallet === wallet.address));
    const storage = known ? storageByWallet.get(wallet.address) : null;
    const expected = storage == null ? null : expectedTbyRaw(storage, seconds, data.decimals);
    const amount = raw => raw == null ? '—' :
      units(raw) + ' · US$ ' + formatUnits(raw * usdPerTby, data.decimals, 1, 2, locale());
    appendRow(table, [coloredWallet(wallet), storage == null ? '—' : storageFormat.format(Number(storage) / 1024) + ' GiB',
      amount(expected), amount(actual)]);
  }
}

let rankings;
let rankingLoading = false;
let rankingError;
let rankingPage = 0;
const poolSamples = new Map();
const pageSize = 50;

let history, historyKey, historyController, historyActive = false;
let descending = true, retryHistory = false, historyPaint;
function syncHistory(selected) {
  const days = Number($('history-window').value);
  const ownIds = new Set(settings.wallets.flatMap(w => licenseInventories.get(w.address)?.data?.licenses.map(node => node.id) ?? []));
  const ownPools = new Set(rankings?.rows.filter(row => ownIds.has(row.id)).map(row => row.pool));
  const pools = rankings?.pools.filter(pool => (!selected || String(pool.id) === selected) &&
    (!$('ranking-mine').checked || ownPools.has(pool.id))) ?? [];
  const key = historyActive && !demo && rankings && settings.wallets.length ?
    [rankings.through, selected, days, pools.map(p => p.id)].join(':') : '';
  if (key === historyKey) return;
  historyKey = key;
  historyController?.abort();
  history = undefined;
  if (!key) return;
  if (!pools.length) return;
  const controller = historyController = new AbortController();
  history = {values: new Map(), done: 0, total: days * pools.length, indexed: 0, missing: 0};
  void collectHistory(rankings, pools, days, controller.signal, result => {
    if (controller.signal.aborted) return;
    history = result;
    if (!historyPaint) historyPaint = setTimeout(() => { historyPaint = undefined; renderRankings(); }, 150);
  }, retryHistory).catch(error => { if (!controller.signal.aborted) { rankingError = error; renderRankings(); } });
}
if (window.isSecureContext) {
  $('index-key-label').hidden = false;
  const input = $('index-key');
  input.value = localStorage.getItem('denet-subscan-key') || '';
  input.onchange = () => {
    localStorage.setItem('denet-subscan-key', input.value.trim());
    window.dispatchEvent(new Event('denet-key-change'));
  };
}
function retrySync() {
  retryHistory = true;
  historyKey = null;
  historyActive = true;
  renderRankings();
  retryHistory = false;
}
$('history-retry').onclick = retrySync;
window.addEventListener('denet-key-change', () => {
  poolSamples.clear();
  retrySync();
  void refreshPoolSample();
});
$('history-window').onchange = $('history-sort').onchange = () => {
  historyActive = true;
  rankingPage = 0;
  renderRankings();
};
$('history-direction').onclick = () => {
  descending = !descending;
  $('history-direction').textContent = descending ? '↓' : '↑';
  rankingPage = 0;
  renderRankings();
};
new IntersectionObserver(entries => {
  if (entries.some(entry => entry.isIntersecting)) {
    historyActive = true;
    renderRankings();
  }
}).observe($('rankings'));

function renderRankings() {
  const selector = $('ranking-pool');
  const selected = rankings?.pools.some(pool => String(pool.id) === selector.value) ? selector.value : '';
  selector.replaceChildren(new Option(t('allPools'), ''), ...(rankings?.pools ?? []).map(pool =>
    new Option(t('pool', {id: pool.id}), String(pool.id))));
  selector.value = selected;
  syncHistory(selected);
  $('history-progress').textContent = history ? t('historyProgress', history) +
    (history.issue ? ' · Subscan: ' + t(({noKey:'indexKey', auth:'indexAuth', limit:'indexLimit', error:'poolTxUnavailable'})[history.issue]) : '') +
    (history.lossMissing ? ' · ' + t('lossTby') + ' — (' + history.lossMissing + ')' : '') : '';
  $('history-retry').disabled = !!history && !history.finished && !['auth','limit','error'].includes(history.issue);
  $('refresh-ranking').textContent = t(rankings ? 'refreshRankings' : 'loadRankings');
  $('refresh-ranking').disabled = rankingLoading || recordedDay === todayUtc();
  $('ranking-day').disabled = rankingLoading;
  const status = [];
  if (rankingLoading) status.push(t('loadingRankings'));
  if (rankingError) status.push(t('rankingFailed'), providerMessage(rankingError));
  if (rankings) {
    if (rankings.reconstructed) status.push(t('archiveRanking'));
    status.push(t('rankingSummary', {
      pools: rankings.pools.filter(pool => pool.count !== null).length, licenses: rankings.rows.length,
      time: timeFormat.format(new Date(rankings.asOf)) + ' UTC'
    }));
    if (rankings.missingPools.length || rankings.rows.some(row => row.score === null && row.proofBlock !== '0x0')) {
      status.push(t('rankingPartial'));
    }
    if (rankings.endpointConfigError) status.push(t('rankingConfigError'));
  }
  $('ranking-status').textContent = status.join(' ');
  const sample = poolSamples.get(selected);
  $('ranking-transactions').textContent = selected && historySelect.value === todayUtc() ? t({
    loading: 'poolTxLoading', noKey: 'indexKey', sample: 'poolTxSample', failed: 'poolTxUnavailable'
  }[sample?.state] ?? 'poolTxLoading', sample) : '';

  if (selected && historySelect.value === todayUtc() && sample?.methodCounts) {
    for (const [selector, count] of Object.entries(sample.methodCounts)) {
      $('ranking-transactions').textContent += ' · ' + t(describeInput(selector).key) + ' (' + selector + ') × ' + count;
    }
  }

  const mine = new Set(settings.wallets.flatMap(wallet =>
    licenseInventories.get(wallet.address)?.data?.licenses.map(license => license.id) ?? []));
  const rows = rankings?.rows.filter(row => (!selected || String(row.pool) === selected) &&
    (!$('ranking-mine').checked || mine.has(row.id))) ?? [];
  const sort = $('history-sort').value;
  if (sort) rows.sort((a,b) => {
    const x = historyValue(history, a.id, sort), y = historyValue(history, b.id, sort);
    if (x == null || y == null) return Number(x == null) - Number(y == null);
    return (x < y ? -1 : x > y ? 1 : 0) * (descending ? -1 : 1);
  });
  else if (!descending) rows.reverse();
  const pages = Math.ceil(rows.length / pageSize);
  rankingPage = Math.max(0, Math.min(rankingPage, pages - 1));
  $('ranking-prev').disabled = rankingPage === 0;
  $('ranking-next').disabled = rankingPage + 1 >= pages;
  $('ranking-page').textContent = pages ? (rankingPage + 1) + ' / ' + pages : '';
  const table = $('ranking-rows');
  table.replaceChildren();
  if (!rows.length && rankings) emptyRow(table, t('rankingEmpty'), 15);
  for (const row of rows.slice(rankingPage * pageSize, (rankingPage + 1) * pageSize)) {
    const probe = rankings.probes[row.id];
    const label = mine.has(row.id) ? element('strong', row.id) : row.id;
    appendRow(table, [
      String(row.overallRank ?? '—'), String(row.poolRank ?? '—'), t('pool', {id: row.pool}), label,
      row.score === null ? '—' : row.score + ' / 100',
      ...['attempts','failed','successRate','penalties','proofs'].map(key => {
        const value = historyValue(history, row.id, key);
        if (value == null) return '—';
        if (key === 'successRate') return percentFormat.format(value / 100);
        return (['attempts','failed'].includes(key) && history.indexed < history.total ? '≥' : '') + value;
      }),
      history?.values.get(row.id)?.loss != null && (history.values.get(row.id).priced || !history.values.get(row.id).misses)
        ? '≈ ' + formatUnits(history.values.get(row.id).loss, 18, 1, 18, locale()) + ' (' + history.values.get(row.id).priced + '/' + history.values.get(row.id).misses + ')' : '—',
      row.lastProof ? timeFormat.format(new Date(row.lastProof)) + ' UTC' : '—',
      row.penalty + ' / 10', storageFormat.format(Number(row.provedMiB) / 1024) + ' GiB',
      probe === undefined ? '—' : t(probe ? 'tcpYes' : 'tcpNo')
    ]);
    if (mine.has(row.id)) table.lastElementChild.classList.add('own-license');
  }
}

async function refreshPoolSample() {
  const pool = $('ranking-pool').value;
  if (historySelect.value !== todayUtc() || !pool || poolSamples.has(pool)) return;
  poolSamples.set(pool, {state: 'loading'});
  renderRankings();
  try {
    const response = await fetch('/api/pool-transactions?' + new URLSearchParams({pool}), {
      headers: {'X-Subscan-Key': localStorage.getItem('denet-subscan-key') || ''}
    });
    if (!response.ok) throw new Error('HTTP ' + response.status);
    poolSamples.set(pool, await response.json());
  } catch {
    poolSamples.set(pool, {state: 'failed'});
  } finally {
    renderRankings();
  }
}

const historySelect = $('ranking-day');
let recordedDay = '';
const todayUtc = () => new Date().toISOString().slice(0, 10);

async function refreshRankings() {
  if (rankingLoading || demo || !settings.wallets.length || document.hidden) return;
  const day = todayUtc();
  if (recordedDay === day) return;
  rankingLoading = true;
  rankingError = undefined;
  renderRankings();
  try {
    let days = await rankingStore(store => store.getAllKeys());
    if (!days.includes(day)) {
      if (!historySelect.options.length && days.length) {
        historySelect.replaceChildren(...days.toReversed().map(date => new Option(date + ' UTC', date)));
        rankings = await rankingStore(store => store.get(historySelect.value));
        renderRankings();
      }
      await recordRanking(day);
      days = await rankingStore(store => store.getAllKeys());
    }
    const selected = historySelect.value;
    const wasLatest = !selected || selected === historySelect.options[0]?.value;
    const recent = Array.from({length: 30}, (_, i) => new Date(Date.parse(day) - i * 86400000).toISOString().slice(0, 10));
    historySelect.replaceChildren(...[...new Set([...recent, ...days])].sort().reverse().map(date => new Option(date + ' UTC', date)));
    historySelect.value = wasLatest ? day : selected;
    rankings = await rankingStore(store => store.get(historySelect.value));
    recordedDay = day;
    poolSamples.clear();
  } catch (error) {
    rankingError = error;
  } finally {
    rankingLoading = false;
    renderRankings();
    void refreshPoolSample();
  }
}

historySelect.onchange = async () => {
  const day = historySelect.value;
  rankingLoading = true;
  rankingError = undefined;
  rankings = undefined;
  renderRankings();
  try {
    let record = await rankingStore(store => store.get(day));
    if (!record) {
      const response = await fetch('/api/rankings?' + new URLSearchParams({date: day}));
      record = await response.json();
      if (!response.ok || !record.reconstructed || record.asOf.slice(0,10) !== day) throw new Error('Archive unavailable');
      await rankingStore(store => store.put(record, day), true);
    }
    rankings = record;
    rankingPage = 0;
  } catch (error) {
    rankingError = error;
  } finally {
    rankingLoading = false;
    renderRankings();
    void refreshPoolSample();
  }
};
$('refresh-ranking').onclick = refreshRankings;
setInterval(refreshRankings, 5 * 60 * 1000);
document.addEventListener('visibilitychange', refreshRankings);
$('ranking-pool').onchange = () => {
  rankingPage = 0;
  renderRankings();
  void refreshPoolSample();
};
$('ranking-mine').onchange = () => {
  rankingPage = 0;
  renderRankings();
};
$('ranking-prev').onclick = () => {
  rankingPage--;
  renderRankings();
};
$('ranking-next').onclick = () => {
  rankingPage++;
  renderRankings();
};

function render() {
  const onboarding = settings.wallets.length === 0;
  $('welcome').hidden = !onboarding;
  $('dashboard').hidden = onboarding;
  $('navigation').hidden = onboarding;
  if (onboarding && arranging) {
    arranging = false;
    applyLayout();
  }
  $('arrange-layout').hidden = onboarding;
  lock.hidden = onboarding || !desktop;
  if (onboarding) {
    syncHistory('');
    return;
  }
  renderScanStatus();
  renderRankings();
  const data = demo ? example() : result;
  const walletEntries = settings.wallets;
  const wallets = new Map(walletEntries.map(wallet => [wallet.address, wallet.label]));
  const chartWallets = walletEntries.map((wallet, index) => ({...wallet, color: walletColors[index]}));
  const names = new Map(settings.pools.map(pool => [pool.address, pool.label]));
  const filter = $('wallet-filter');
  const selected = wallets.has(filter.value) ? filter.value : '';
  filter.replaceChildren(new Option(t('allWallets'), ''), ...walletEntries.map(wallet => new Option(wallet.label, wallet.address)));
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
    ? '—' : formatUnits(amount, data.decimals, divisor, settings.shortAmounts ? 5 : 18, locale()) + ' TBY';
  const average = payments => units(rawSum(payments.filter(row => row.kind === 'pool' && row.date < data?.averageUntil)), elapsedDays);
  const balances = data?.balances.filter(inScope);
  $('mode').textContent = demo ? t('demoData') : stale ? t('stale') :
    data?.warnings.length ? t('partialScan') : data ? t('live') + ' · peaq' : 'peaq';
  $('balance').textContent = balances?.length && balances.every(entry => entry.raw !== null) ? units(rawSum(balances)) : '—';
  $('incoming').textContent = units(rawSum(rows));
  $('rewards').textContent = units(rawSum(rewarded));
  $('average').textContent = average(rewarded);
  renderChart(data, selectedChartWallets, daily, units);
  renderComparison(data, selectedChartWallets, rewarded, units);

  const poolList = $('pool-list');
  poolList.replaceChildren();
  if (!poolTotals.size) poolList.append(element('p', data ? t('noPool') : t('awaitPool'), 'empty'));
  for (const pool of poolTotals.values()) {
    const row = element('div', undefined, 'item');
    const info = element('div', pool.id ? t('pool', {id: pool.id}) : t('poolUnknown'));
    info.append(element('small', t('paymentCount', {n: pool.count}) + ' · ' + (names.get(pool.from) ?? short(pool.from))));
    row.append(element('i', '◇'), info, element('strong', units(pool.amount)));
    poolList.append(row);
  }
  const addresses = new Set([...poolTotals.values()].map(pool => pool.from));
  for (const inv of data?.storageInventories ?? []) for (const license of inv.licenses) {
    if (license.poolAddress && (!selected || selected === license.beneficiary || selected === license.wallet)) addresses.add(license.poolAddress);
  }
  for (const address of addresses) {
    const detail = data?.economics?.[address];
    const unknown = t('unavailableValue');
    poolList.append(element('p', address + ' · ' + t('poolFund') + ' ' + (detail?.fund != null ? units(BigInt(detail.fund)) : unknown)),
      element('small', t('observedUsers') + ' · ' + t('customer')));
    if (!detail?.customers.length) poolList.append(element('p', unknown));
    for (const customer of detail?.customers ?? []) {
      const line = element('p');
      line.append(link(customer.address, 'https://peaq.subscan.io/account/' + customer.address), ' · ',
        [customer.remaining != null ? units(BigInt(customer.remaining)) : unknown,
          customer.billableMiB != null ? customer.billableMiB + ' MiB' : unknown,
          customer.dailyRaw != null ? units(BigInt(customer.dailyRaw)) + ' / 24 h' : unknown,
          customer.refill ? timeFormat.format(new Date(customer.refill)) + ' UTC' : unknown,
          customer.asOf ? timeFormat.format(new Date(customer.asOf)) + ' UTC' : unknown].join(' · '));
      poolList.append(line);
    }
  }
  for (const pool of settings.pools) {
    const row = element('div', undefined, 'item');
    row.append(element('span', pool.label + ' · ' + t('addressLabel', {address: short(pool.address)})), removeButton('pools', pool));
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
    t(complete ? 'licenseCount' : 'knownLicenseCount', {n: licenses.length}),
    licenses.every(license => license.active != null) ? t('activeCount', {n: active}) : null,
    licenses.every(license => license.poolAddress || license.currentPool) ? t('poolCount', {n: pools.size}) : null,
    storage === null ? null : t('storageCount', {n: storageFormat.format(storage / 1024)}),
    licenses.every(license => license.penalty != null || license.active === false && !license.currentPool)
      ? t('penaltyCount', {n: penaltyWarnings}) : null
  ].filter(Boolean).join(' · ') : '';
  $('license-status').textContent = demo ? '' : inventories.map(({wallet, entry}) => {
    const status = entry?.loading ? t('loadingLicenses') : entry?.error ? t('licenseFailed') + ' ' + providerMessage(entry.error) : '';
    const saved = entry?.data;
    const source = saved ? saved.source + ' · ' + scanTime(saved) : '';
    return wallet.label + ' · ' + [status, source, saved?.sourceWarning ? t('subscanFallback') : '', ...(saved?.warnings ?? []).map(warning => t(warningKey(warning)))].filter(Boolean).join(' · ');
  }).join(' | ');
  if (!licenses.length) emptyRow(licenseTable, !selectedWallets.length ? t('welcome') :
    complete ? t('noLicenses') : t('awaitLicenses'), 10);
  for (const license of [...licenses].sort((a, b) => Number(a.id) - Number(b.id))) {
    const total = licenseTotals.get(license.id);
    const owner = link(wallets.get(license.wallet) ?? short(license.wallet), 'https://peaq.subscan.io/account/' + license.wallet);
    const status = license.active == null ? '—' : license.active ? t('active') : t('inactive');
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
  const owned = inventories.flatMap(({wallet, entry}) => entry?.data?.licenses ??
    data?.storageInventories?.find(inventory => inventory.licenses?.some(item => item.wallet === wallet.address))?.licenses ?? []);
  const payments = licensePayments(rows, demo ? licenses : owned);
  if (!payments.length) emptyRow(table, data ? t('noReceipts') : t('awaitScan'), 8);
  for (const row of payments.sort((a, b) => b.date.localeCompare(a.date))) {
    const controls = element('span');
    if (row.hash) {
      const input = element('button', t('input'), 'input-button');
      input.onclick = () => showInput(row, data);
      controls.append(link('Subscan ↗', 'https://peaq.subscan.io/tx/' + row.hash), input);
    }
    const source = row.kind === 'pool' ? row.poolId ? t('pool', {id: row.poolId}) : t('poolUnknown') : names.get(row.from) ?? short(row.from);
    const status = element('span', t(statusLabels[row.status] ?? 'unknownLicense'));
    if (row.reason) status.title = t(/^Pooltoestand gewijzigd/.test(row.reason) ? 'poolChanged' : 'attributionUnclear');
    appendRow(table, [timeFormat.format(new Date(row.date)), source, row.wallet,
      row.licenseIds.join(', ') || '—', status, row.logIndex ?? '—', controls,
      element('span', '+' + units(BigInt(row.raw)), 'positive')]);
  }
}
async function showInput(row, data) {
  const {hash} = row;
  $('transaction-tby').textContent = t('txDetails', {
    contract: data.tokenContract, raw: row.raw, decimals: data.decimals, index: row.logIndex
  });
  const dialog = $('transaction');
  dialog.dataset.hash = hash;
  const pools = $('transaction-pools');
  pools.hidden = true;
  pools.textContent = '';
  $('transaction-to').textContent = hash;
  $('transaction-input').textContent = t('loadingInput');
  dialog.showModal();
  try {
    const response = await fetch('/api/transaction?' + new URLSearchParams({hash}));
    const transaction = await response.json();
    if (!response.ok) throw new Error(transaction.error);
    if (dialog.dataset.hash !== hash) return;
    $('transaction-to').textContent = t('target', {address: transaction.to ?? t('none')});
    if (transaction.poolCandidates?.length) {
      pools.textContent = t('poolCandidates', {ids: transaction.poolCandidates.join(', ')});
      pools.hidden = false;
    }
    const method = describeInput(transaction.input);
    $('transaction-input').textContent = (method ? t(method.key) + ' · ' + method.selector + '\n' : '') + (transaction.input || t('noInput'));
  } catch (error) {
    if (dialog.dataset.hash === hash) $('transaction-input').textContent = t('inputFailed') + ' ' + providerMessage(error);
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
const scanTime = data => timeFormat.format(new Date(data.scannedAt)) + ' UTC';
const snapshotMessage = () => result ? t(result.warnings.length ? 'snapshotPartial' : 'snapshot', {time: scanTime(result)}) : '';
function renderScanStatus() {
  const {kind, error, detail, warnings = []} = scanStatus;
  let parts;
  if (demo) parts = [t('demoHint')];
  else if (kind === 'success') parts = [
    t('scanSuccess', {block: Number(result.through).toLocaleString(locale()), provider: result.provider, time: scanTime(result)}),
    ...[...new Set(result.warnings.map(warningKey))].map(key => t(key))
  ];
  else if (kind === 'failed') parts = [
    t('scanFailed'), detail ? t(detail) : providerMessage(error), ...[...new Set(warnings.map(warningKey))].map(key => t(key)), snapshotMessage()
  ];
  else if (kind === 'scanning') parts = [t('scanning'), snapshotMessage()];
  else parts = [snapshotMessage() || t('ready')];
  $('status').textContent = parts.filter(Boolean).join(' ');
}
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
    entry.error = error;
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
  scanStatus = {kind: 'ready'};
  render();
}
function edit(type) {
  editType = type;
  $('editor-form').reset();
  $('editor-error').textContent = '';
  delete $('editor-error').dataset.invalid;
  $('editor-title').textContent = type === 'wallets' ? t('addWallet') : t('addPool');
  $('editor').showModal();
}
$('add-wallet').onclick = () => edit('wallets');
$('add-pool').onclick = () => edit('pools');
$('cancel').onclick = () => $('editor').close();
function addEntry(type, labelInput, addressInput, errorNode) {
  const address = addressInput.value.trim().toLowerCase();
  const label = labelInput.value.trim();
  if (!label || !/^0x[0-9a-f]{40}$/.test(address) || settings[type].some(entry => entry.address === address) ||
      (type === 'wallets' && settings.wallets.length >= 10)) {
    errorNode.dataset.invalid = 'true';
    errorNode.textContent = t('invalidWallet');
    return false;
  }
  settings[type].push({address, label});
  save();
  delete errorNode.dataset.invalid;
  errorNode.textContent = '';
  if (type === 'wallets' || demo) {
    demo = false;
    reset();
  } else render();
  if (type === 'wallets') void refreshRankings();
  if (type === 'wallets') void refreshLicenses(address).then(() => {
    if (!pending) scheduleScan(0);
  });
  return true;
}
$('editor-form').onsubmit = event => {
  event.preventDefault();
  if (addEntry(editType, $('label'), $('entity-address'), $('editor-error'))) $('editor').close();
};
$('welcome-form').onsubmit = event => {
  event.preventDefault();
  if (addEntry('wallets', $('welcome-name'), $('welcome-address'), $('welcome-error'))) {
    event.currentTarget.reset();
    $('scan').focus();
  }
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
  if (!settings.wallets.length) return;
  const controller = new AbortController();
  pending = controller;
  const query = new URLSearchParams({days: days()});
  settings.wallets.forEach(wallet => query.append('wallet', wallet.address));
  $('scan').disabled = true;
  scanStatus = {kind: 'scanning'};
  renderScanStatus();
  try {
    const response = await fetch('/api/scan?' + query, {signal: controller.signal});
    const data = await response.json();
    if (pending !== controller) return;
    if (!response.ok) throw new Error(data.error);
    if (result && BigInt(data.through) < BigInt(result.through)) {
      throw Object.assign(new Error('RPC behind'), {detail: 'rpcBehind'});
    }
    const lostBalance = result?.balances.some(old => old.raw != null &&
      data.balances.find(balance => balance.wallet === old.wallet)?.raw == null);
    if (result && ((!result.rewardCoverageIncomplete && data.rewardCoverageIncomplete) || lostBalance)) {
      throw Object.assign(new Error('Incomplete scan'), {detail: 'partialScan', warnings: data.warnings});
    }
    result = data;
    stale = false;
    rememberScan(data);
    scanStatus = {kind: 'success'};
  } catch (error) {
    if (pending === controller) scanStatus = {kind: 'failed', error, detail: error.detail, warnings: error.warnings};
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
const panelGrid = $('panels');
const panels = new Map([...panelGrid.children].map(panel => [panel.dataset.panel, panel]));
const defaultOrder = [...panels.keys()];
const defaultNarrow = ['daily', 'pools'];
let arranging = false;
let dragged;
let order = Array.isArray(settings.layout?.order)
  ? [...new Set([...settings.layout.order, ...defaultOrder])].filter(key => panels.has(key))
  : [...defaultOrder];
let narrow = new Set(Array.isArray(settings.layout?.narrow) ? settings.layout.narrow : defaultNarrow);
const controls = new Map();

const lock = $('layout-lock');
const desktop = location.hostname !== 'appassets.androidplatform.net';
document.body.classList.toggle('desktop-layout', desktop);
let positions = {...settings.layout?.positions};
const preview = element('div', undefined, 'drop-preview');
preview.hidden = true;
document.body.append(preview);

function panelPosition(key) {
  const pos = positions[key];
  const span = [3, 6, 12].includes(pos?.span) ? pos.span : narrow.has(key) ? 6 : 12;
  const col = Number.isInteger(pos?.col) ? Math.max(1, Math.min(13 - span, pos.col)) : null;
  return {span, col};
}

function updateLock() {
  const action = arranging ? 'lockLayout' : 'unlockLayout';
  lock.title = t(action);
  lock.setAttribute('aria-label', lock.title);
  lock.textContent = arranging ? '🔓' : '🔒';
}
lock.onclick = () => {
  arranging = !arranging;
  applyLayout();
};

function applyLayout() {
  updateLock();
  dragged = undefined;
  preview.hidden = true;
  $('layout-tools').hidden = !arranging;
  panelGrid.classList.toggle('arranging', arranging);
  for (const [index, key] of order.entries()) {
    const panel = panels.get(key);
    panel.classList.toggle('narrow', narrow.has(key));
    if (desktop) {
      const {col, span} = panelPosition(key);
      panel.style.setProperty('--wide-track', (col || 'auto') + ' / span ' + span);
      // A quarter-width panel needs at least half the grid on medium screens.
      panel.style.setProperty('--medium-track', span === 12 ? '1 / -1' :
        (col ? (col > 4 ? 2 : 1) : 'auto') + ' / span 1');
    }
    panelGrid.append(panel);
    const tools = controls.get(key);
    tools.group.hidden = !arranging;
    tools.earlier.disabled = index === 0;
    tools.later.disabled = index === order.length - 1;
    tools.width.setAttribute('aria-pressed', String(narrow.has(key)));
  }
}

function saveLayout() {
  settings.layout = {order, narrow: [...narrow], positions};
  save();
  applyLayout();
}

function movePanel(key, target) {
  order.splice(order.indexOf(key), 1);
  order.splice(target, 0, key);
  saveLayout();
}

for (const [key, panel] of panels) {
  const group = element('div', undefined, 'panel-tools');
  const control = (tag, icon, label) => {
    const node = element(tag, icon, 'panel-control');
    node.dataset.i18nLabel = label;
    if (tag === 'button') node.type = 'button';
    group.append(node);
    return node;
  };
  const drag = control('span', '⠿', 'drag');
  drag.draggable = true;
  const earlier = control('button', '↑', 'earlier');
  const later = control('button', '↓', 'later');
  const width = control('button', '↔', 'width');
  controls.set(key, {group, earlier, later, width});
  panel.prepend(group);
  earlier.onclick = () => {
    movePanel(key, order.indexOf(key) - 1);
    (earlier.disabled ? later : earlier).focus();
  };
  later.onclick = () => {
    movePanel(key, order.indexOf(key) + 1);
    (later.disabled ? earlier : later).focus();
  };
  width.onclick = () => {
    if (desktop) {
      const current = panelPosition(key);
      const span = current.span === 12 ? 6 : current.span === 6 ? 3 : 12;
      positions[key] = {span, col: current.col && Math.min(current.col, 13 - span)};
      if (span < 12) narrow.add(key);
      else narrow.delete(key);
    } else if (narrow.has(key)) narrow.delete(key);
    else narrow.add(key);
    saveLayout();
    width.focus();
  };
  drag.ondragstart = event => {
    if (!arranging) return;
    dragged = key;
    event.dataTransfer.effectAllowed = 'move';
    event.dataTransfer.setData('text/plain', key);
  };
  drag.ondragend = () => { dragged = undefined; preview.hidden = true; };
  drag.onpointerdown = event => {
    if (arranging && event.pointerType !== 'mouse') {
      drag.setPointerCapture(event.pointerId);
      dragged = key;
    }
  };
  drag.onpointerup = event => {
    if (event.pointerType === 'mouse' || dragged !== key) return;
    const target = document.elementFromPoint(event.clientX, event.clientY)?.closest('[data-panel]')?.dataset.panel;
    if (target && target !== key) movePanel(key, order.indexOf(target));
    dragged = undefined;
  };
  drag.onpointercancel = event => { if (event.pointerType !== 'mouse') dragged = undefined; };
  panel.ondragover = event => {
    if (!desktop && arranging && dragged && dragged !== key) {
      event.preventDefault();
      event.dataTransfer.dropEffect = 'move';
    }
  };
  panel.ondrop = event => {
    if (desktop || !arranging || !dragged || dragged === key) return;
    event.preventDefault();
    movePanel(dragged, order.indexOf(key));
    dragged = undefined;
  };
}
// Keep the twelve-column placement as the desktop preference. Responsive
// tracks are a projection of that preference and never write to storage.
function dropLocation(event) {
  const rect = panelGrid.getBoundingClientRect();
  const columns = getComputedStyle(panelGrid).gridTemplateColumns.split(' ').length;
  const x = Math.max(0, Math.min(1, (event.clientX - rect.left) / rect.width));
  const old = panelPosition(dragged);
  const position = {...old};
  if (columns > 1) {
    if (old.span === 12 && (x < 0.35 || x > 0.65)) position.span = 6;
    position.col = Math.max(1, Math.min(13 - position.span, Math.round(12 * x - position.span / 2) + 1));
  }
  const span = columns === 12 ? position.span : columns === 2 && position.span !== 12 ? 1 : columns;
  const col = columns === 12 ? position.col : columns === 2 && span === 1 && position.col > 4 ? 2 : 1;
  const gap = parseFloat(getComputedStyle(panelGrid).columnGap);
  const unit = (rect.width + gap) / columns;
  const left = rect.left + (col - 1) * unit;
  // Resolve the row even over an empty track or the whitespace below a short panel.
  const remaining = order.filter(key => key !== dragged);
  const index = remaining.findIndex(key => {
    const box = panels.get(key).getBoundingClientRect();
    if (event.clientY < box.top) return true;
    if (event.clientY > box.bottom) return false;
    if (left + 1 < box.left) return true;
    if (left >= box.right) return false;
    return event.clientY < box.top + box.height / 2;
  });
  return {position, index: index < 0 ? remaining.length : index, left, width: unit * span - gap};
}

panelGrid.ondragover = event => {
  if (!desktop || !arranging || !dragged) return;
  event.preventDefault();
  event.dataTransfer.dropEffect = 'move';
  const drop = dropLocation(event);
  preview.hidden = false;
  Object.assign(preview.style, {left: drop.left + 'px', top: event.clientY + 'px', width: drop.width + 'px'});
};
panelGrid.ondragleave = event => {
  if (!panelGrid.contains(event.relatedTarget)) preview.hidden = true;
};
panelGrid.ondrop = event => {
  if (!desktop || !arranging || !dragged) return;
  event.preventDefault();
  const key = dragged;
  const {position, index} = dropLocation(event);
  positions[key] = position;
  if (position.span < 12) narrow.add(key);
  else narrow.delete(key);
  movePanel(key, index);
};

$('arrange-layout').onclick = () => {
  $('settings-dialog').close();
  arranging = true;
  applyLayout();
  $('finish-layout').focus();
};
$('finish-layout').onclick = () => {
  arranging = false;
  applyLayout();
  (desktop ? lock : $('open-settings')).focus();
};
$('reset-layout').onclick = () => {
  order = [...defaultOrder];
  narrow = new Set(defaultNarrow);
  positions = {};
  saveLayout();
};
applyLayout();

function syncNav() {
  document.querySelectorAll('nav a').forEach(anchor => {
    if (anchor.hash === (location.hash || '#overzicht')) anchor.setAttribute('aria-current', 'location');
    else anchor.removeAttribute('aria-current');
  });
}
window.addEventListener('hashchange', () => {
  syncNav();
  if (location.hash === '#rankings' && !rankings) void refreshRankings();
});
syncNav();
$('language').replaceChildren(...Object.entries(languages).map(([code, name]) => new Option(name, code)));
$('language').value = locale();
$('open-settings').onclick = () => $('settings-dialog').showModal();
$('language').onchange = () => {
  settings.language = $('language').value;
  save();
  localize();
  updateLock();
  for (const error of document.querySelectorAll('[data-invalid]')) error.textContent = t('invalidWallet');
  render();
};
localize();
reset();
void refreshRankings();
void refreshWalletLicenses().then(() => {
  if (!pending && autoTimer === undefined) scheduleScan(0);
});
