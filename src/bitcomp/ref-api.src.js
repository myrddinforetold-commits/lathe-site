// /api/ref/*: the referrals page's data. Bundled into functions/api/ref/[[path]].js by build-ref.mjs.
//   GET  /api/ref/me        the signed-in referrer's link, referred wallets and earnings (and, for admins, everyone's)
//   POST /api/ref/accounts  admins add a referrer: { name, email, code }
// Every request carries the Privy identity token from the email sign-in (Authorization: Bearer ...); nobody has a
// password. Admins are the emails in ADMINS (reflib.js) or REF_ADMINS.
import { verifyIdentity, getAcct, putAcct, allAccts, createAcct, admins, getLedger, pendingOf, unbig, rateBps, currentWindow, uint, rpc, each, json, SITE, USDC, SALE } from './reflib.js';
import { addressOf } from './approve.src.js';

async function who(request) {
  const h = request.headers.get('authorization') || '';
  const m = /^Bearer\s+(\S+)$/.exec(h);
  if (!m) throw Object.assign(new Error('Sign in with your email to see your referrals.'), { status: 401 });
  const id = await verifyIdentity(m[1]);
  if (!id.email) throw Object.assign(new Error("Sign in with your email address. Referral accounts aren't linked to phone numbers."), { status: 403 });
  return id;
}

// One referrer's view: the closed rounds from the ledger, plus the open round worked out live.
async function view(env, acct, ledger, live) {
  const rate = rateBps(env);
  const rounds = [], wallets = {};
  for (const x of acct.wallets || []) wallets[x.w] = { wallet: x.w, joined: x.at, paid: 0n };
  for (const [w, win] of Object.entries(ledger.windows || {})) {
    const r = win.rows && win.rows[acct.code]; if (!r) continue;
    let referred = 0n;
    for (const [a, v] of Object.entries(r.wallets || {})) { referred += unbig(v); if (wallets[a]) wallets[a].paid += unbig(v); }
    const totalIn = unbig(win.totalIn), supply = unbig(win.supply);
    rounds.push({ round: Number(w), open: false, referred, earned: unbig(r.own), carried: unbig(r.carried), funded: unbig(r.funded), bcu: unbig(r.bcu), price: supply > 0n ? Number(totalIn) / 1e6 / (Number(supply) / 1e18) : null,
      status: unbig(r.bcu) === 0n ? (unbig(r.own) > 0n ? 'carried' : 'none') : r.tx ? 'sent' : win.claimed ? 'sending' : 'claiming', tx: r.tx && r.tx !== 'sent' ? r.tx : null, to: r.to || null });
  }
  let pendingUsd = (pendingOf(ledger)[acct.code]) || 0n;
  if (live && live.open) {
    let referred = 0n;
    live.paid.forEach((p, i) => { if (p > 0n) { referred += p; const a = live.ws[i]; if (wallets[a]) wallets[a].paid += p; } });
    const earned = (referred * rate) / 10000n;
    const owed = earned + pendingUsd;
    if (referred > 0n || pendingUsd > 0n) rounds.push({ round: live.w, open: true, referred, earned, carried: pendingUsd, funded: 0n, bcu: live.price ? BigInt(Math.floor((Number(owed) / 1e6 / live.price) * 1e6)) * 10n ** 12n : 0n, price: live.price, status: 'open' });
  }
  rounds.sort((a, b) => b.round - a.round);
  const sum = (k) => rounds.reduce((n, r) => n + r[k], 0n);
  return {
    name: acct.name, email: acct.email, code: acct.code, link: SITE + '/r/' + acct.code, payout: acct.payout, ratePct: Number(rate) / 100,
    totals: { wallets: Object.keys(wallets).length, referred: sum('referred'), earned: sum('earned'), bcuSent: rounds.filter((r) => r.status === 'sent').reduce((n, r) => n + r.bcu, 0n), bcuDue: rounds.filter((r) => r.status !== 'sent').reduce((n, r) => n + r.bcu, 0n) },
    rounds, wallets: Object.values(wallets).sort((a, b) => (a.joined < b.joined ? 1 : -1)),
  };
}

async function liveRound(env, ws) {
  const { open, w } = await currentWindow(env);
  if (!open) return { open: false, w };
  const S = env.SALE_ADDRESS;
  const [totalIn, base, carry, paid] = await Promise.all([uint(env, S, 'totalIn(uint256)', w), uint(env, S, 'baseSupply(uint256)', w), uint(env, S, 'carry()'), each(ws, (a) => uint(env, S, 'contributed(uint256,address)', w, a))]);
  const supply = base + carry;
  return { open, w, ws, paid, price: totalIn > 0n && supply > 0n ? Number(totalIn) / 1e6 / (Number(supply) / 1e18) : null };
}

async function me(env, request) {
  const id = await who(request);
  const isAdmin = admins(env).includes(id.email);
  const acct = await getAcct(env, id.email);
  if (!acct && !isAdmin) return json({ error: "This email doesn't have a referral account. Ask Bitcomp to set one up, or sign in with the email it was set up for.", email: id.email }, 403);
  const ledger = await getLedger(env);
  let mine = null;
  if (acct) {
    if (!acct.payout && id.wallet) { acct.payout = id.wallet; await putAcct(env, acct); } // their email wallet receives the BCU
    mine = await view(env, acct, ledger, await liveRound(env, (acct.wallets || []).map((x) => x.w)));
  }
  let admin = null;
  if (isAdmin) {
    const accts = await allAccts(env);
    const ws = accts.flatMap((a) => (a.wallets || []).map((x) => x.w));
    const live = await liveRound(env, ws);
    const people = [];
    for (const a of accts) {
      const idx = new Set((a.wallets || []).map((x) => x.w));
      const sub = live.open ? { ...live, ws: live.ws.filter((x) => idx.has(x)), paid: live.ws.map((x, i) => [x, live.paid[i]]).filter(([x]) => idx.has(x)).map(([, p]) => p) } : live;
      const v = await view(env, a, ledger, sub);
      people.push({ name: a.name, email: a.email, code: a.code, link: v.link, payout: a.payout, created: a.created, totals: v.totals });
    }
    let wallet = null;
    if (env.REF_PAYOUT_KEY) {
      const addr = addressOf(env.REF_PAYOUT_KEY).toLowerCase();
      const [usdc, eth] = await Promise.all([uint(env, USDC, 'balanceOf(address)', addr), rpc(env, 'eth_getBalance', [addr, 'latest']).then(BigInt)]);
      wallet = { address: addr, usdc, eth };
    }
    let owed = 0n; for (const v of Object.values(pendingOf(ledger))) owed += v;
    admin = { people, payoutWallet: wallet, carried: owed, through: ledger.through };
  }
  return json({ me: mine, admin, signedInAs: id.email });
}

async function addAccount(env, request) {
  const id = await who(request);
  if (!admins(env).includes(id.email)) return json({ error: 'Only Bitcomp admins can add referrers.' }, 403);
  let d; try { d = await request.json(); } catch { return json({ error: "That didn't go through. Try again." }, 400); }
  const a = await createAcct(env, d, id.email);
  return json({ ok: true, account: { name: a.name, email: a.email, code: a.code, link: SITE + '/r/' + a.code } });
}

export async function onRequest({ request, env: given, params }) {
  const path = '/' + [].concat(params.path || []).join('/');
  const env = { ...given, SALE_ADDRESS: given.SALE_ADDRESS || SALE };
  try {
    if (!env.REGISTRATIONS) return json({ error: "Referrals aren't switched on here yet." }, 503);
    if (path === '/me' && request.method === 'GET') return await me(env, request);
    if (path === '/accounts' && request.method === 'POST') return await addAccount(env, request);
    return json({ error: 'Not found.' }, 404);
  } catch (e) {
    console.log('ref api', path, e && e.stack);
    return json({ error: e.status ? e.message : 'Something went wrong on our side. Try again in a minute.' }, e.status || 500);
  }
}
