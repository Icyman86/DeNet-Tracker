const {encode, uint, tby, transfer, manager, pool26Implementation, decodeMembers, sha256} = require('./tracker.cjs');
const {managerHash, implementationHash, poolCode, tuple} = require('./licenses.cjs');

const {missedReward} = require('./history.cjs');

const userUpdated = '0xad03c98c33e0e22985107df2d37e3b9af45d87fe8930915e46c700e33adccd7c';
const dispatcher = '0xc992df3948bde3dd401019b15dc9fcd27f0a3435';
const unit = 10n ** 18n;
const year = 31536000n;
const period = 2592000n;
const tagOf = height => '0x' + height.toString(16);

function customerCredit(balance, size, last, now) {
  const rate = (size < 102400n ? 102400n : size) * unit;
  const divisor = 1048576n * year;
  const billing = {balance: balance.toString(), billableMiB: (rate / unit).toString(),
    dailyRaw: (rate * 86400n / divisor).toString(), asOf: new Date(Number(now) * 1000).toISOString()};
  if (!last || last > now) return {...billing, remaining: null, refill: null};
  const elapsed = now - last;
  const accrued = rate * (elapsed > period ? period : elapsed) / divisor;
  const remaining = balance > accrued ? balance - accrued : 0n;
  const seconds = (remaining * divisor + rate - 1n) / rate;
  const date = now + seconds;
  return {...billing, remaining: remaining.toString(),
    refill: date < 8640000000000n ? new Date(Number(date) * 1000).toISOString() : null};
}

function depositCustomer(tx, log, pool) {
  if (tx?.to?.toLowerCase() !== pool || tx.hash !== log.transactionHash || tx.blockNumber !== log.blockNumber ||
      log.removed || log.address?.toLowerCase() !== tby || log.topics?.length !== 3 ||
      log.topics[0] !== transfer || log.topics[2] !== '0x' + encode(pool) ||
      !/^0x[0-9a-f]{40}$/i.test(tx.from) || log.topics[1] !== '0x' + encode(tx.from)) return null;
  const input = tx.input.toLowerCase();
  const self = /^0xb6b55f25[0-9a-f]{64}$/.test(input);
  if (!self && !/^0x36efd16f[0-9a-f]{64}0{24}[0-9a-f]{40}$/.test(input)) return null;
  if (uint(log.data) !== BigInt('0x' + input.slice(10, 74))) return null;
  return self ? tx.from.toLowerCase() : '0x' + input.slice(-40);
}

async function poolEconomics(rpc, pool, poolId, rows, through, audit) {
  const call = (address, data, tag) => rpc('eth_call', [{to: address, data: '0x' + data}, tag]);
  async function verify(tag) {
    const [proxy, impl, mgr, id] = await Promise.all([
      rpc('eth_getCode', [pool, tag]), rpc('eth_getCode', [pool26Implementation, tag]).then(sha256),
      rpc('eth_getCode', [manager, tag]).then(sha256), call(pool, 'e0d7d0e9', tag)
    ]);
    if (proxy.toLowerCase() !== poolCode || impl !== implementationHash || mgr !== managerHash ||
        uint(id).toString() !== String(poolId)) throw new Error('Unknown pool version');
  }
  const data = {fund: null, customers: [], estimates: []};
  await verify(through);
  const get = (selector, tag) => call(pool, selector, tag).then(uintWord => uint(uintWord));
  data.fund = (await get('96f1a1cc', through)).toString();
  const first = BigInt(through) > 1999n ? BigInt(through) - 1999n : 0n;
  try {
    const logs = await rpc('eth_getLogs', [{address: pool, fromBlock: tagOf(first), toBlock: through, topics: [userUpdated]}]);
    const users = new Set();
    for (const log of logs) {
      if (!log.removed && log.address.toLowerCase() === pool && log.topics[0] === userUpdated &&
          /^0x0{24}[0-9a-f]{40}$/i.test(log.topics[1])) users.add('0x' + log.topics[1].slice(-40).toLowerCase());
    }
    try {
      const incoming = await rpc('eth_getLogs', [{address: tby, fromBlock: tagOf(first), toBlock: through,
        topics: [transfer, null, '0x' + encode(pool)]}]);
      for (const log of incoming) {
        const tx = await rpc('eth_getTransactionByHash', [log.transactionHash]);
        const address = depositCustomer(tx, log, pool);
        if (address) users.add(address);
      }
    } catch { /* Root-update events still identify individual customer accounts. */ }
    const head = await rpc('eth_getBlockByNumber', [through, false]);
    for (const address of users) {
      const customer = {address};
      try {
        const words = tuple(await call(pool, 'a87430ba' + encode(address), through), 5);
        Object.assign(customer, customerCredit(uint(words[3]), uint(words[2], 32), uint(words[4], 64), BigInt(head.timestamp)));
      } catch { /* Keep the observed address when its credit cannot be read. */ }
      data.customers.push(customer);
    }
  } catch { /* Customer discovery is independent of reward estimation. */ }

  // Use the last observed payout per wallet. All inputs precede that payment.
  const latest = new Map();
  for (const row of rows) {
    if (!latest.has(row.wallet) || BigInt(row.block) > BigInt(latest.get(row.wallet).block)) latest.set(row.wallet, row);
  }
  for (const [wallet, row] of latest) {
    try {
      const tag = tagOf(BigInt(row.block) - 1n);
      const tx = await rpc('eth_getTransactionByHash', [row.hash]);
      if (tx.hash !== row.hash || tx.blockNumber !== row.block || tx.to?.toLowerCase() !== dispatcher ||
          !tx.input.startsWith('0x7177db87') || !decodeMembers('0x' + tx.input.slice(10)).includes(String(poolId))) continue;
      await verify(tag);
      const [fund, total, roster] = await Promise.all([get('96f1a1cc', tag), get('98eb92f8', tag), call(pool, '3b703bbf', tag)]);
      const ids = decodeMembers(roster);
      if (!total || new Set(ids).size !== ids.length || ids.length > 32) continue;
      let stored = 0n, expected = 0n, forecast = 0n;
      const owners = await Promise.all(ids.map(id => call(manager, 'd0018234' + encode(id), tag)));
      let matched = false;
      for (const [index, id] of ids.entries()) {
        const owner = owners[index];
        if (!/^0x0{24}[0-9a-f]{40}$/i.test(owner)) throw new Error('Invalid beneficiary');
        if (BigInt(owner) !== BigInt(wallet)) continue;
        const size = uint(tuple(await call(pool, 'a093c9f8' + encode(id), tag), 9)[0]);
        matched = true;
        stored += size;
        if (size > total) throw new Error('Storage exceeds pool total');
        forecast += missedReward(BigInt(data.fund), size, total);
        expected += missedReward(fund, size, total);
      }
      if (!matched || stored > total) continue;
      const actual = rows.filter(r => r.hash === row.hash && r.wallet === wallet).reduce((sum, r) => sum + BigInt(r.raw), 0n);
      data.estimates.push({wallet, hash:row.hash, block:row.block, raw:expected.toString(), forecast:forecast.toString(), received:actual.toString()});
    } catch { /* Missing historical state leaves this estimate unknown. */ }
  }
  if (audit) data.cycles = await require('./reward-cycles.cjs').auditCycles(rpc, pool, poolId,
    audit.wallets, audit.first, BigInt(through), verify, audit.cache);
  return data;
}

module.exports = {customerCredit, depositCustomer, poolEconomics};
