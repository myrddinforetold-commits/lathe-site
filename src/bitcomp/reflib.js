// Bitcomp referrals: shared by /api/approve (links a new buyer's wallet to a referrer), /api/ref/* (the referrals
// page and its admin) and /api/tick (buys the referrers' BCU and sends it to them).
//
// How it works
// - Anyone can become a referrer by signing in on bitcomp.network/referrals with their email and picking a code
//   (REF_OPEN "0" closes sign-up, so only admins can add referrers). Admins can also add referrers and pause them.
//   SEED below lists accounts that exist from the start. Each has a code; their link is bitcomp.network/r/<code>.
// - Opening the link sets a bcu_ref cookie (functions/_middleware.js). When that visitor accepts the purchase
//   terms on the portal for the first time, /api/approve links their wallet to the referrer, once and for good.
//   Wallets that have already bought, Lathe's buying wallet and the payout wallet are never linked.
// - Every buy by a linked wallet earns its referrer REF_RATE_BPS (2,500 = 25%) of what it paid. The payout
//   wallet (REF_PAYOUT_KEY) buys that amount in the same round, so the referrer gets the round's price. A buy
//   made in a round's last minutes, after the payout wallet's last top-up, is bought in the next round instead.
// - After a round closes, /api/tick works out each referrer's share of the payout wallet's BCU from the chain
//   (the ledger, kept in KV as ref:ledger), claims it and sends it to the referrer's payout address: the wallet
//   they got when they first signed in with their email.
//
// Storage (REGISTRATIONS KV, shared with the rest of the site):
//   ref:acct:<email>  { email, name, code, created, by, payout, wallets: [{ w, at }] }
//   ref:code:<CODE>   email
//   ref:accts         [email, ...]
//   ref:buyer:<0x..>  { code, email, at }     one per linked wallet; the first referrer keeps it
//   ref:ledger        { through, pending: { CODE: usd6 }, windows: { w: { totalIn, supply, done, rows: { CODE: row } } } }
import { keccak_256 } from '@noble/hashes/sha3';

export const SEED = [{ email: 'eusebio.coterillo@identite.us', name: 'Eusebio Coterillo', code: 'EUSEBIO' }];
export const ADMINS = ['info@latheintelligence.com', 'haydn@latheintelligence.com'];
export const PRIVY_APP = 'cmxp1qeas00mr0hlhi6wkiphb';
export const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
export const BCU = '0x5D68aEd75EA2A844126674f92A4Df85466aad7FD';
export const SITE = 'https://bitcomp.network';
export const SALE = '0xDBbaE6E34ACBDE33A97e01eeD317b4c1abe86BA3'; // the live sale on Base, used where SALE_ADDRESS isn't set (previews)
export const rateBps = (env) => { const r = Number(env.REF_RATE_BPS || 2500); return Number.isFinite(r) && r >= 0 && r <= 10000 ? BigInt(Math.round(r)) : 2500n; };
// codes people can't pick for themselves, so nobody's link looks official
const RESERVED = /^(BITCOMP|BCU|LATHE|LATHEINTELLIGENCE|ADMIN|OFFICIAL|SUPPORT|TEAM|HELP|STAFF|SALE)/;
export const openSignup = (env) => env.REF_OPEN !== '0';
export const admins = (env) => (env.REF_ADMINS ? env.REF_ADMINS.split(',') : ADMINS).map(norm).filter(Boolean);

export const norm = (e) => String(e || '').trim().toLowerCase();
export const normCode = (c) => String(c || '').trim().toUpperCase();
export const validCode = (c) => /^[A-Z0-9][A-Z0-9_-]{2,23}$/.test(c);
export const validEmail = (e) => /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(e) && e.length <= 200;
export const validAddr = (a) => /^0x[0-9a-fA-F]{40}$/.test(String(a || ''));
export const json = (body, status = 200) => new Response(JSON.stringify(body, (_, v) => (typeof v === 'bigint' ? v.toString() : v)), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

// ---- reading Base without a library: plain JSON-RPC calls with hand-encoded arguments
const RPCS = ['https://base-rpc.publicnode.com', 'https://base.drpc.org', 'https://1rpc.io/base', 'https://mainnet.base.org'];
const enc = new TextEncoder();
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const sels = {};
const sel = (sig) => (sels[sig] ||= hex(keccak_256(enc.encode(sig)).slice(0, 4)));
const word = (v) => (typeof v === 'string' && v.startsWith('0x') ? v.slice(2).toLowerCase() : BigInt(v).toString(16)).padStart(64, '0');
export const data = (sig, ...args) => '0x' + sel(sig) + args.map(word).join('');
export async function rpc(env, method, params) {
  let last;
  for (const url of env.BASE_RPC ? [env.BASE_RPC] : RPCS) {
    try {
      const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }) });
      if (!r.ok) { last = new Error(url + ' answered ' + r.status); continue; }
      const j = await r.json();
      if (j.error) { last = new Error(j.error.message || 'RPC error'); continue; }
      return j.result;
    } catch (e) { last = e; }
  }
  throw last || new Error('no Base endpoint answered');
}
export const call = (env, to, d) => rpc(env, 'eth_call', [{ to, data: d }, 'latest']);
export const uint = async (env, to, sig, ...args) => BigInt(await call(env, to, data(sig, ...args)));
export const addrOf = async (env, to, sig, ...args) => '0x' + (await call(env, to, data(sig, ...args))).slice(-40).toLowerCase();
export async function currentWindow(env) {
  const r = (await call(env, env.SALE_ADDRESS, data('currentWindow()'))).slice(2);
  return { open: BigInt('0x' + r.slice(0, 64)) === 1n, w: Number(BigInt('0x' + r.slice(64, 128))) };
}
// many calls at once, a few in flight at a time to stay inside the public endpoints' limits
export async function each(items, fn, width = 6) {
  const out = new Array(items.length); let i = 0;
  await Promise.all(Array.from({ length: Math.min(width, items.length) }, async () => { while (i < items.length) { const k = i++; out[k] = await fn(items[k], k); } }));
  return out;
}

// ---- accounts
const KV = (env) => { if (!env.REGISTRATIONS) throw Object.assign(new Error('Storage is not switched on.'), { status: 503 }); return env.REGISTRATIONS; };
export async function createAcct(env, { email, name, code }, by) {
  email = norm(email); code = normCode(code); name = String(name || '').trim().slice(0, 80);
  if (!validEmail(email)) throw Object.assign(new Error('Enter an email address in the form name@example.com.'), { status: 400 });
  if (!name) throw Object.assign(new Error("Enter the referrer's name."), { status: 400 });
  if (!validCode(code)) throw Object.assign(new Error('Codes are 3 to 24 letters, numbers, - or _, starting with a letter or number.'), { status: 400 });
  const kv = KV(env);
  if (await kv.get('ref:acct:' + email)) throw Object.assign(new Error('That email already has a referral account.'), { status: 409 });
  if (by === 'self' && RESERVED.test(code)) throw Object.assign(new Error('That code is reserved. Choose another.'), { status: 409 });
  const taken = await kv.get('ref:code:' + code);
  if (taken || (SEED.some((s) => s.code === code && s.email !== email))) throw Object.assign(new Error('That code is taken. Choose another.'), { status: 409 });
  const acct = { email, name, code, created: new Date().toISOString(), by, payout: null, wallets: [] };
  await kv.put('ref:acct:' + email, JSON.stringify(acct));
  await kv.put('ref:code:' + code, email);
  const list = (await kv.get('ref:accts', 'json')) || [];
  if (!list.includes(email)) { list.push(email); await kv.put('ref:accts', JSON.stringify(list)); }
  return acct;
}
export async function getAcct(env, email) {
  email = norm(email);
  const a = await KV(env).get('ref:acct:' + email, 'json');
  if (a) return a;
  const s = SEED.find((x) => x.email === email);
  return s ? createAcct(env, s, 'seed') : null;
}
export async function putAcct(env, a) { await KV(env).put('ref:acct:' + a.email, JSON.stringify(a)); }
export async function codeEmail(env, code) {
  code = normCode(code); if (!validCode(code)) return null;
  const e = await KV(env).get('ref:code:' + code);
  if (e) return e;
  const s = SEED.find((x) => x.code === code);
  return s ? s.email : null;
}
export async function allAccts(env) {
  const list = (await KV(env).get('ref:accts', 'json')) || [];
  for (const s of SEED) if (!list.includes(s.email)) list.push(s.email);
  return (await each(list, (e) => getAcct(env, e))).filter(Boolean);
}

// ---- linking a wallet to a referrer (called by /api/approve when a wallet accepts the terms for the first time)
export async function bind(env, wallet, code, { payoutWallet } = {}) {
  wallet = norm(wallet); code = normCode(code);
  if (!validAddr(wallet) || !validCode(code) || !env.SALE_ADDRESS) return 'skipped';
  const kv = KV(env);
  if (await kv.get('ref:buyer:' + wallet)) return 'already linked';
  const email = await codeEmail(env, code); if (!email) return 'unknown code';
  const acct = await getAcct(env, email); if (!acct) return 'no account';
  if (acct.paused) return 'referrer paused';
  if (norm(acct.payout) === wallet) return 'own wallet';
  if (payoutWallet && norm(payoutWallet) === wallet) return 'payout wallet';
  const [until, credit] = await Promise.all([uint(env, env.SALE_ADDRESS, 'approvedUntil(address)', wallet), addrOf(env, env.SALE_ADDRESS, 'creditBuyer()')]);
  if (until > 0n) return 'has bought before';
  if (credit === wallet) return "Lathe's buying wallet";
  const at = new Date().toISOString();
  await kv.put('ref:buyer:' + wallet, JSON.stringify({ code: acct.code, email, at }));
  const fresh = (await kv.get('ref:acct:' + email, 'json')) || acct; // re-read just before writing
  fresh.wallets = (fresh.wallets || []).filter((x) => x.w !== wallet).concat({ w: wallet, at });
  await putAcct(env, fresh);
  return 'linked';
}

// ---- Privy identity token (ES256), checked against Privy's published keys; turned on in the Privy dashboard under
// User management > Authentication > Advanced > "Return user data in an identity token".
let jwks = null, jwksAt = 0;
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));
export async function verifyIdentity(token, now = Date.now()) {
  const parts = String(token || '').split('.');
  if (parts.length !== 3) throw Object.assign(new Error('Sign in again.'), { status: 401 });
  const head = JSON.parse(new TextDecoder().decode(b64u(parts[0])));
  const claims = JSON.parse(new TextDecoder().decode(b64u(parts[1])));
  if (head.alg !== 'ES256') throw Object.assign(new Error('Sign in again.'), { status: 401 });
  if (!jwks || now - jwksAt > 3600e3 || !jwks.some((k) => k.kid === head.kid)) {
    const r = await fetch('https://auth.privy.io/api/v1/apps/' + PRIVY_APP + '/jwks.json');
    if (!r.ok) throw Object.assign(new Error("The sign-in service didn't answer. Try again in a minute."), { status: 502 });
    jwks = (await r.json()).keys || []; jwksAt = now;
  }
  const jwk = jwks.find((k) => k.kid === head.kid);
  if (!jwk) throw Object.assign(new Error('Sign in again.'), { status: 401 });
  const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
  const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64u(parts[2]), enc.encode(parts[0] + '.' + parts[1]));
  if (!ok || claims.iss !== 'privy.io' || (Array.isArray(claims.aud) ? !claims.aud.includes(PRIVY_APP) : claims.aud !== PRIVY_APP)) throw Object.assign(new Error('Sign in again.'), { status: 401 });
  if (!claims.exp || claims.exp * 1000 < now) throw Object.assign(new Error('Your sign-in has expired. Sign in again.'), { status: 401 });
  let linked = claims.linked_accounts;
  if (typeof linked === 'string') { try { linked = JSON.parse(linked); } catch { linked = []; } }
  linked = Array.isArray(linked) ? linked : [];
  const email = linked.find((a) => a.type === 'email');
  const wallet = linked.find((a) => a.type === 'wallet' && (a.wallet_client_type || a.walletClientType) === 'privy' && (a.chain_type || a.chainType || 'ethereum') === 'ethereum');
  return { sub: claims.sub, email: email ? norm(email.address) : null, wallet: wallet ? norm(wallet.address) : null };
}

// ---- the ledger: each closed round's referral BCU, worked out from the chain
// For round u: each referrer's demand is what is still owed from earlier rounds plus 25% of what their wallets paid
// in u. The payout wallet's own contribution in u ("done") funds that demand, shared pro rata; anything unfunded
// carries to the next round. Funded dollars become BCU at round u's price (supply / totalIn).
export function settle(pending, rowsIn, done, totalIn, supply) {
  const codes = new Set([...Object.keys(pending), ...Object.keys(rowsIn)]);
  const demand = {}; let D = 0n;
  for (const c of codes) { const d = (pending[c] || 0n) + ((rowsIn[c] && rowsIn[c].own) || 0n); if (d > 0n) { demand[c] = d; D += d; } }
  const F = done < D ? done : D;
  const rows = {}, next = {};
  for (const c of codes) {
    const own = (rowsIn[c] && rowsIn[c].own) || 0n, d = demand[c] || 0n;
    const funded = D > 0n ? (d * F) / D : 0n;
    const bcu = totalIn > 0n ? (funded * supply) / totalIn : 0n;
    if (d - funded > 0n) next[c] = d - funded;
    if (own > 0n || funded > 0n) rows[c] = { wallets: (rowsIn[c] && rowsIn[c].wallets) || {}, own, carried: pending[c] || 0n, funded, bcu };
  }
  return { rows, pending: next };
}
// bigints are kept as decimal strings in storage
export const big = (o) => JSON.parse(JSON.stringify(o, (_, v) => (typeof v === 'bigint' ? v.toString() : v)));
export const unbig = (s) => (typeof s === 'string' && /^\d+$/.test(s) ? BigInt(s) : 0n);
export async function getLedger(env) {
  const l = await KV(env).get('ref:ledger', 'json');
  return l || { through: -1, pending: {}, windows: {} };
}
export const pendingOf = (l) => Object.fromEntries(Object.entries(l.pending || {}).map(([c, v]) => [c, unbig(v)]));
