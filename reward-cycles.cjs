const {uint, encode, manager, tby, transfer, decodeMembers} = require('./tracker.cjs');
const {tuple} = require('./licenses.cjs');
const {missedReward} = require('./history.cjs');

const dispatcher = '0xc992df3948bde3dd401019b15dc9fcd27f0a3435';
const tag = height => '0x' + height.toString(16);

function proofReward(fund, total, challenge, after, proofBlock) {
  const expected = missedReward(fund, uint(challenge[0]), total);
  if (expected === null || !proofBlock) return null;
  const proof = uint(challenge[3]), penalty = uint(challenge[6], 8);
  const nextPenalty = uint(after[6], 8);
  if (proof === proofBlock && uint(after[3]) === proof && nextPenalty === 0n) {
    return {expected, earned:expected, missed:0n};
  }
  if (uint(after[3]) === proof && nextPenalty === penalty + 1n) {
    return {expected, earned:0n, missed:expected};
  }
  return {expected, earned:null, missed:null};
}

async function auditCycles(rpc, pool, poolId, wallets, first, last, verify, cache) {
  const totals = Object.fromEntries(wallets.map(w => [w, {expected:0n, earned:0n, missed:0n, checked:0, incomplete:0}]));
  const transactions = new Map(), blocks = new Map();
  let gaps = 0;
  // Look for payouts to any member, including cycles in which every selected license missed.
  for (let b = first; b <= last; b += 2000n) {
    try {
      const end = b + 1999n < last ? b + 1999n : last;
      const logs = await rpc('eth_getLogs', [{address:tby, fromBlock:tag(b), toBlock:tag(end),
        topics:[transfer,'0x' + encode(pool)]}]);
      for (const log of logs) {
        const height = BigInt(log.blockNumber);
        if (log.removed || log.address.toLowerCase() !== tby || log.topics[0] !== transfer ||
            log.topics[1] !== '0x' + encode(pool) || height < b || height > end) throw new Error('Invalid pool transfer');
        transactions.set(log.transactionHash, log.blockNumber);
        if (!blocks.has(log.blockNumber)) blocks.set(log.blockNumber,new Set());
        blocks.get(log.blockNumber).add(log.transactionHash);
      }
    } catch { gaps++; }
  }
  for (const [hash, block] of transactions) {
    const key = [pool,hash,...wallets].join(':');
    try {
      let cycle = cache.get(key);
      if (!cycle) {
        const tx = await rpc('eth_getTransactionByHash',[hash]);
        if (tx.hash !== hash || tx.blockNumber !== block) throw new Error('Transaction changed');
        if (tx.to?.toLowerCase() !== dispatcher || !tx.input.startsWith('0x7177db87') ||
            !decodeMembers('0x' + tx.input.slice(10)).includes(String(poolId))) continue;
        if (blocks.get(block).size !== 1) throw new Error('Ambiguous intra-block accounting');
        const prev = tag(BigInt(block)-1n);
        await verify(prev);
        const call = (to,data,at=prev) => rpc('eth_call',[{to,data:'0x'+data},at]);
        const [fundRaw,totalRaw,proofRaw,roster] = await Promise.all(['96f1a1cc','98eb92f8','3488dd04','3b703bbf'].map(s => call(pool,s)));
        const ids = decodeMembers(roster);
        if (ids.length > 32 || new Set(ids).size !== ids.length) throw new Error('Invalid roster');
        cycle = await Promise.all(ids.map(async id => {
          const owner = await call(manager,'d0018234'+encode(id));
          if (!/^0x0{24}[0-9a-f]{40}$/i.test(owner)) throw new Error('Unknown beneficiary');
          const wallet = '0x'+owner.slice(-40).toLowerCase();
          if (!wallets.includes(wallet)) return null;
          const data = 'a093c9f8'+encode(id);
          const [before,after] = await Promise.all([call(pool,data),call(pool,data,block)]);
          return {wallet,reward:proofReward(uint(fundRaw),uint(totalRaw),tuple(before,9),tuple(after,9),uint(proofRaw))};
        }));
        cache.set(key,cycle);
        if (cache.size > 1600) cache.delete(cache.keys().next().value);
      }
      for (const entry of cycle.filter(Boolean)) {
        const sum = totals[entry.wallet], reward = entry.reward;
        if (reward) sum.expected += reward.expected;
        if (reward?.earned == null) { sum.incomplete++; continue; }
        sum.checked++;
        sum.earned += reward.earned;
        sum.missed += reward.missed;
      }
    } catch { gaps++; }
  }
  return {gaps, wallets:Object.fromEntries(Object.entries(totals).map(([wallet,s]) => [wallet,
    {...s, expected:String(s.expected), earned:String(s.earned), missed:String(s.missed)}]))};
}

module.exports = {proofReward,auditCycles};
