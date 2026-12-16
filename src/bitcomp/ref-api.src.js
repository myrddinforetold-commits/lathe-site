// /api/ref/*: the referrals page's data. Bundled into functions/api/ref/[[path]].js by build-ref.mjs.
//   GET  /api/ref/me        the signed-in referrer's link, referred wallets and earnings (and, for admins, everyone's)
//   POST /api/ref/accounts  admins add a referrer: { name, email, code }
//   POST /api/ref/payments  admins record a USDC payment to a referrer: { code, amount, tx?, note? }
//   POST /api/ref/payments/remove  { code, id }
// Every request carries the Privy identity token from the email sign-in (Authorization: Bearer ...); nobody has a
// password. Admins are the emails in ADMINS (reflib.js) or REF_ADMINS.
import { verifyIdentity, getAcct, putAcct, allAccts, createAcct, codeEmail, admins, getLedger, unbig, rateBps, currentWindow, uint, each, json, SITE, SALE } from './reflib.js';

async function who(request) {
  const h = request.headers.get('authorization') || '';
  const m = /^Bearer\s+(\S+)$/.exec(h);
  if (!m) throw Object.assign(new Error('Sign in with your email to see your referrals.'), { status: 401 });
  const id = await verifyIdentity(m[1]);
  if (!id.email) throw Object.assign(new Error("Sign in with your email address. Referral accounts aren't linked to phone numbers."), { status: 403 });
  return id;
}

// One referrer's view, in USDC: what their wallets paid each round and the 25% that earned them (closed rounds from
// the ledger kept by /api/tick, the open round live from the chain), less the payments Bitcomp has recorded.
// (REF_MODE "bcu", the automatic BCU payout in refpay.js, isn't shown here; it is off.)
async function view(env, acct, ledger, live) {
  const rate = rateBps(env);
  const rounds = [], wallets = {};
  for (const x of acct.wallets || []) wallets[x.w] = { wallet: x.w, joined: x.at, paid: 0n };
  for (const [w, win] of Object.entries(ledger.windows || {})) {
    const r = win.rows && win.rows[acct.code]; if (!r) continue;
    let referred = 0n;
    for (const [a, v] of Object.entries(r.wallets || {})) { referred += unbig(v); if (wallets[a]) wallets[a].paid += unbig(v); }
    rounds.push({ round: Number(w), open: false, referred, earned: unbig(r.own) });
  }
  if (live && live.open) {
    let referred = 0n;
    live.paid.forEach((p, i) => { if (p > 0n) { referred += p; const a = live.ws[i]; if (wallets[a]) wallets[a].paid += p; } });
    if (referred > 0n) rounds.push({ round: live.w, open: true, referred, earned: (referred * rate) / 10000n });
  }
  rounds.sort((a, b) => b.round - a.round);
  const payments = (acct.payments || []).map((p) => ({ ...p, amount: unbig(p.amount) })).sort((a, b) => (a.at < b.at ? 1 : -1));
  const earned = rounds.reduce((n, r) => n + r.earned, 0n), paid = payments.reduce((n, p) => n + p.amount, 0n);
  return {
    name: acct.name, email: acct.email, code: acct.code, link: SITE + '/r/' + acct.code, payout: acct.payout, ratePct: Number(rate) / 100,
    totals: { wallets: Object.keys(wallets).length, referred: rounds.reduce((n, r) => n + r.referred, 0n), earned, paid, owed: earned - paid },
    rounds, payments, wallets: Object.values(wallets).sort((a, b) => (a.joined < b.joined ? 1 : -1)),
  };
}

async function liveRound(env, ws) {
  const { open, w } = await currentWindow(env);
  if (!open) return { open: false, w };
  const S = env.SALE_ADDRESS;
  const paid = await each(ws, (a) => uint(env, S, 'contributed(uint256,address)', w, a));
  return { open, w, ws, paid };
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
    const live = await liveRound(env, accts.flatMap((a) => (a.wallets || []).map((x) => x.w)));
    const people = [];
    for (const a of accts) {
      const idx = new Set((a.wallets || []).map((x) => x.w));
      const sub = live.open ? { ...live, ws: live.ws.filter((x) => idx.has(x)), paid: live.ws.map((x, i) => [x, live.paid[i]]).filter(([x]) => idx.has(x)).map(([, p]) => p) } : live;
      const v = await view(env, a, ledger, sub);
      people.push({ name: a.name, email: a.email, code: a.code, link: v.link, payout: a.payout, created: a.created, totals: v.totals, payments: v.payments });
    }
    admin = { people, through: ledger.through };
  }
  return json({ me: mine, admin, signedInAs: id.email });
}

// Admins record a USDC payment they made to a referrer (or remove one recorded by mistake).
async function payments(env, request, remove) {
  const id = await who(request);
  if (!admins(env).includes(id.email)) return json({ error: 'Only Bitcomp admins can record payments.' }, 403);
  let d; try { d = await request.json(); } catch { return json({ error: "That didn't go through. Try again." }, 400); }
  const email = await codeEmail(env, d.code);
  const acct = email && (await getAcct(env, email));
  if (!acct) return json({ error: 'Choose a referrer.' }, 400);
  acct.payments = acct.payments || [];
  if (remove) {
    const before = acct.payments.length;
    acct.payments = acct.payments.filter((p) => p.id !== d.id);
    if (acct.payments.length === before) return json({ error: 'That payment was already removed.' }, 404);
  } else {
    const amt = String(d.amount || '').replace(/[$,\s]/g, '');
    if (!/^\d+(\.\d{1,6})?$/.test(amt) || Number(amt) <= 0) return json({ error: 'Enter the amount paid in USDC, for example 250.' }, 400);
    const [whole, frac = ''] = amt.split('.');
    const tx = String(d.tx || '').trim();
    if (tx && !/^0x[0-9a-fA-F]{64}$/.test(tx)) return json({ error: 'The transaction hash should start with 0x and have 64 characters after it, or leave it blank.' }, 400);
    acct.payments.push({ id: crypto.randomUUID(), amount: (BigInt(whole) * 1_000_000n + BigInt((frac + '000000').slice(0, 6))).toString(), at: new Date().toISOString(), tx: tx || null, note: String(d.note || '').trim().slice(0, 120) || null, by: id.email });
  }
  await putAcct(env, acct);
  return json({ ok: true });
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
    if (path === '/payments' && request.method === 'POST') return await payments(env, request, false);
    if (path === '/payments/remove' && request.method === 'POST') return await payments(env, request, true);
    return json({ error: 'Not found.' }, 404);
  } catch (e) {
    console.log('ref api', path, e && e.stack);
    return json({ error: e.status ? e.message : 'Something went wrong on our side. Try again in a minute.' }, e.status || 500);
  }
}
