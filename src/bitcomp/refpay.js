// The referral payout wallet's work, run by /api/tick after Lathe's buy (see reflib.js for the whole scheme).
// Each run does the bookkeeping for any rounds that have closed, then at most one transaction, in this order:
//   1. top up: buy, in the open round, what referrers are owed and the payout wallet hasn't bought yet
//   2. claim the payout wallet's BCU from the oldest closed round that has referral BCU
//   3. send one referrer their BCU from a claimed round
// Settings: REF_PAYOUT_KEY (secret: the payout wallet's private key; nothing runs without it), REF_RATE_BPS (2500),
// REF_DRY_RUN ("1": works everything out and reports it, sends nothing and saves nothing), REGISTRAR_KEY (signs the
// payout wallet's own sale approval), SALE_ADDRESS.
import { Wallet, Contract } from 'ethers';
import { allAccts, getLedger, pendingOf, settle, big, unbig, rateBps, each, USDC, BCU } from './reflib.js';
import { digest, sign } from './approve.src.js';

const SALE_ABI = ['function contributed(uint256 window, address buyer) view returns (uint256)', 'function totalIn(uint256 window) view returns (uint256)', 'function supplyOf(uint256 window) view returns (uint256)', 'function nextToFinalize() view returns (uint256)', 'function currentWindow() view returns (bool open, uint256 w)', 'function buysPaused() view returns (bool)', 'function claimed(uint256 window, address buyer) view returns (bool)', 'function allocation(uint256 w, address buyer) view returns (uint256)', 'function buyWithUsdc(uint256 amount, uint64 expiry, bytes sig)', 'function claim(uint256[] windows) returns (uint256)'];
const ERC20 = ['function balanceOf(address) view returns (uint256)', 'function allowance(address, address) view returns (uint256)', 'function approve(address, uint256) returns (bool)', 'function transfer(address, uint256) returns (bool)'];
const MIN_TOPUP = 1_000_000n; // $1: smaller amounts wait for the next run
const CATCH_UP = 4; // closed rounds worked out per run at most

export async function refStep(env, provider, within) {
  if (!env.REF_PAYOUT_KEY) return { referrals: 'off (no payout wallet set)' };
  const kv = env.REGISTRATIONS, dry = env.REF_DRY_RUN === '1';
  const payout = new Wallet(env.REF_PAYOUT_KEY, provider);
  const me = payout.address.toLowerCase();
  const sale = new Contract(env.SALE_ADDRESS, SALE_ABI, payout);
  const usdc = new Contract(USDC, ERC20, payout), bcu = new Contract(env.BCU_ADDRESS || BCU, ERC20, payout);
  const out = { payoutWallet: payout.address };
  const accts = await allAccts(env);
  const byCode = Object.fromEntries(accts.map((a) => [a.code, a]));
  const linked = accts.flatMap((a) => (a.wallets || []).map((x) => ({ w: x.w, code: a.code })));
  const rate = rateBps(env);
  let ledger = await getLedger(env), changed = false;

  // bookkeeping for closed rounds
  const next = Number(await sale.nextToFinalize());
  let u = ledger.through + 1;
  for (let n = 0; u < next && n < CATCH_UP; u++, n++) {
    const paid = await each(linked, (x) => sale.contributed(u, x.w));
    const [done, totalIn, supply] = await Promise.all([sale.contributed(u, me), sale.totalIn(u), sale.supplyOf(u)]);
    const rowsIn = {};
    linked.forEach((x, i) => { if (paid[i] > 0n) { const r = (rowsIn[x.code] ||= { wallets: {}, own: 0n }); r.wallets[x.w] = paid[i]; r.own += (paid[i] * rate) / 10000n; } });
    const s = settle(pendingOf(ledger), rowsIn, done, totalIn, supply);
    if (Object.keys(s.rows).length || done > 0n) ledger.windows[u] = big({ totalIn, supply, done, rows: s.rows });
    ledger.pending = big(s.pending); ledger.through = u; changed = true;
  }
  const save = async () => { if (changed && !dry) { await kv.put('ref:ledger', JSON.stringify(ledger)); changed = false; } };
  await save(); // the bookkeeping is kept even if a transaction below fails
  out.through = ledger.through;

  // 1. top up the open round
  const [open, cur] = await sale.currentWindow();
  if (open && ledger.through >= Number(cur) - 1 && !(await sale.buysPaused())) {
    const paid = await each(linked, (x) => sale.contributed(cur, x.w));
    let owed = 0n; for (const v of Object.values(pendingOf(ledger))) owed += v;
    paid.forEach((p) => { owed += (p * rate) / 10000n; });
    const done = await sale.contributed(cur, me);
    let need = owed - done;
    out.round = Number(cur); out.owedThisRound = owed; out.boughtThisRound = done;
    if (need >= MIN_TOPUP) {
      const bal = await usdc.balanceOf(me);
      if (bal < need) { out.short = need - bal; need = bal; }
      if (need >= MIN_TOPUP) {
        if (dry) { await save(); return { ...out, action: 'would top up', amount: need }; }
        if ((await usdc.allowance(me, env.SALE_ADDRESS)) < need) { const t = await usdc.approve(env.SALE_ADDRESS, 2n ** 256n - 1n); await within(60000, t.wait()); }
        const expiry = Math.floor(Date.now() / 1000) + 400 * 86400;
        const sig = sign(env.REGISTRAR_KEY, digest(Number(env.CHAIN_ID || 8453), env.SALE_ADDRESS, me, expiry));
        const tx = await sale.buyWithUsdc(need, expiry, sig);
        await save();
        const rc = await within(60000, tx.wait());
        return { ...out, action: rc && rc.status === 1 ? 'topped up' : 'top-up failed', amount: need, tx: tx.hash };
      }
    }
  }

  // 2. claim the oldest closed round with referral BCU
  for (const [w, win] of Object.entries(ledger.windows)) {
    if (win.claimed || !Object.values(win.rows || {}).some((r) => unbig(r.bcu) > 0n)) continue;
    if (await sale.claimed(Number(w), me)) { win.claimed = true; changed = true; continue; }
    if ((await sale.allocation(Number(w), me)) === 0n) { win.claimed = true; win.note = 'nothing to claim'; changed = true; continue; }
    if (dry) { await save(); return { ...out, action: 'would claim', round: Number(w) }; }
    const tx = await sale.claim([Number(w)]);
    const rc = await within(60000, tx.wait());
    if (rc && rc.status === 1) { win.claimed = true; win.claimTx = tx.hash; changed = true; }
    await save();
    return { ...out, action: rc && rc.status === 1 ? 'claimed' : 'claim failed', round: Number(w), tx: tx.hash };
  }

  // 3. send one referrer their BCU. The nonce is saved before sending, so a run that dies mid-send can never pay twice:
  // the next run sees the nonce used up and marks it sent, or sends again with that same nonce.
  for (const [w, win] of Object.entries(ledger.windows)) {
    if (!win.claimed) continue;
    for (const [code, row] of Object.entries(win.rows || {})) {
      const amount = unbig(row.bcu);
      if (amount === 0n || row.tx) continue;
      const to = row.to || (byCode[code] && byCode[code].payout);
      if (!to) continue; // waits until the referrer signs in and gets a payout address
      const latest = await provider.getTransactionCount(me, 'latest');
      if (row.nonce != null && latest > row.nonce) { row.tx = row.hash || 'sent'; changed = true; await save(); continue; }
      if (dry) { await save(); return { ...out, action: 'would send', round: Number(w), code, amount, to }; }
      if ((await bcu.balanceOf(me)) < amount) { await save(); return { ...out, action: 'waiting', reason: 'payout wallet holds less BCU than it owes', round: Number(w), code }; }
      if (row.nonce == null) { row.nonce = latest; row.to = to; changed = true; await save(); }
      const tx = await bcu.transfer(row.to, amount, { nonce: row.nonce });
      row.hash = tx.hash; changed = true; await save();
      const rc = await within(60000, tx.wait());
      if (rc && rc.status === 1) { row.tx = tx.hash; changed = true; }
      await save();
      return { ...out, action: rc && rc.status === 1 ? 'sent' : 'send failed', round: Number(w), code, amount, to: row.to, tx: tx.hash };
    }
  }
  await save();
  return { ...out, action: 'nothing to do' };
}
