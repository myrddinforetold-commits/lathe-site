// Lathe's buyer and the window closer. Runs inside this Cloudflare Pages project (Lathe's server) when
// POST /api/tick is called; a timer calls it every 6 minutes, so 10 times an hour. Bundled into
// functions/api/tick.js by build-tick.mjs.
// Each run: (1) closes any sale window that has ended, (2) places one buy on credit for Lathe in the open window,
// of a random amount between MIN_BUY_USDC and MAX_BUY_USDC ($50 and $200 unless set; $100-500 until 11:13 UTC and $20-100 until about 12:00 UTC on 15 Dec 2026), whatever other buyers do.
// It stops at the ceiling on what Lathe may owe (MAX_OWED_USDC, $25,000,000).
// The call needs no password because it cannot be abused: it only ever does what the timer would do, and it
// refuses to run again within 5 minutes of the last run.
// Secrets and settings: BUYER_KEY (secret: the Lathe buying wallet's private key), SALE_ADDRESS, BASE_RPC
// (default https://mainnet.base.org), MIN_BUY_USDC (50), MAX_BUY_USDC (200), MAX_OWED_USDC (25000000), BUYER_DRY_RUN ("1" sends nothing),
// REGISTRATIONS (KV, already bound: holds the time and result of the last run).
import { JsonRpcProvider, FetchRequest, Wallet, Contract, NonceManager } from 'ethers';
import { refStep } from './refpay.js';

const ABI = ['function currentWindow() view returns (bool open, uint256 w)', 'function nextToFinalize() view returns (uint256)', 'function WINDOW_COUNT() view returns (uint256)', 'function buysPaused() view returns (bool)', 'function creditOwed() view returns (uint256)', 'function buyOnCredit(uint256 amount)', 'function finalize(uint256 maxCount) returns (uint256)', 'function windowEnd(uint256) view returns (uint256)', 'function creditBuyer() view returns (address)', 'function startTime() view returns (uint64)'];
const MIN_GAP = 5 * 60 - 30;
// a random whole number of cents between lo and hi dollars, as USDC (6 decimals)
function randomAmount(lo, hi) { const r = new Uint32Array(1); crypto.getRandomValues(r); const cents = lo * 100 + Math.floor((r[0] / 2 ** 32) * ((hi - lo) * 100 + 1)); return BigInt(cents) * 10_000n; }
const str = (r) => JSON.stringify(r, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const json = (body, status = 200) => new Response(typeof body === 'string' ? body : str(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

// Public Base endpoints, tried in order. Base's own endpoint limits requests per address, and Cloudflare's
// servers share addresses with a lot of other traffic, so it is not the first choice here.
const RPCS = ['https://base-rpc.publicnode.com', 'https://base.drpc.org', 'https://1rpc.io/base', 'https://mainnet.base.org'];
// Starts with the given endpoint and moves to the next one in the list whenever an endpoint refuses (a 403 or 429)
// or doesn't answer. Sending the same signed transaction to a second endpoint is harmless: it has the same hash.
class Fallback extends JsonRpcProvider {
  constructor(urls, chainId) { super(new FetchRequest(urls[0]), chainId, { staticNetwork: true, batchMaxCount: 1 }); this.urls = urls; }
  async _send(payload) {
    let last;
    for (const url of this.urls) {
      try {
        const r = await fetch(url, { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify(payload), signal: AbortSignal.timeout(12000) });
        if (!r.ok) { last = new Error(url.replace('https://', '') + ': server response ' + r.status); continue; }
        const j = await r.json();
        return Array.isArray(j) ? j : [j];
      } catch (e) { last = e; }
    }
    throw last;
  }
}
function rpc(url, chainId) { return new Fallback([url, ...RPCS.filter((u) => u !== url)], chainId); }
async function pickProvider(env, chainId) {
  const list = env.BASE_RPC ? [env.BASE_RPC] : RPCS, tried = [];
  for (const url of list) {
    const p = rpc(url, chainId);
    try { await p.getBlockNumber(); return { provider: p, url }; } catch (e) { tried.push(url.replace('https://', '') + ': ' + String(e.shortMessage || e.message).slice(0, 60)); }
  }
  throw new Error('no Base endpoint answered (' + tried.join('; ') + ')');
}
const within = (ms, p) => Promise.race([p, new Promise((_, no) => setTimeout(() => no(new Error('took longer than ' + ms / 1000 + ' s')), ms))]);

// Each run also does the referral bookkeeping (refpay.js), after Lathe's part and only if there is time left.
// It never changes what Lathe's part does, and its errors are reported beside Lathe's result, not instead of it.
export async function run(env, now = Math.floor(Date.now() / 1000), at = null, ctx = {}) {
  const began = Date.now();
  const result = await lathe(env, now, at, ctx);
  if (!env.REGISTRATIONS || !ctx.provider || result.action === 'error') return result;
  if (Date.now() - began > 30000) return { ...result, referrals: { action: 'skipped', reason: "Lathe's part took most of this run" } };
  try { result.referrals = await within(Math.max(5000, 80000 - (Date.now() - began)), refStep(env, ctx.provider, within)); }
  catch (e) { result.referrals = { action: 'error', reason: String(e.shortMessage || e.message).slice(0, 200) }; }
  return result;
}

// ctx.sent is set once a transaction has left, so a failed run is only retried on another endpoint if nothing was sent
async function lathe(env, now, at, ctx) {
  if (!env.BUYER_KEY || !env.SALE_ADDRESS) return { action: 'idle', reason: 'not configured' };
  const { provider, url } = at ? { provider: rpc(at, Number(env.CHAIN_ID || 8453)), url: at } : await pickProvider(env, Number(env.CHAIN_ID || 8453));
  ctx.url = url; ctx.provider = provider;
  const wallet = new Wallet(env.BUYER_KEY, provider);
  const sale = new Contract(env.SALE_ADDRESS, ABI, new NonceManager(wallet)); // counts its own transactions, so two in one run never share a number
  const out = { wallet: wallet.address, via: url.replace('https://', '') };
  if ((await sale.creditBuyer()).toLowerCase() !== wallet.address.toLowerCase()) return { ...out, action: 'idle', reason: "this key is not the sale's buying wallet" };
  if (now < Number(await sale.startTime())) return { ...out, action: 'idle', reason: 'the sale has not opened' };
  const dry = env.BUYER_DRY_RUN === '1';
  const next = await sale.nextToFinalize(), count = await sale.WINDOW_COUNT();
  if (next < count && now > Number(await sale.windowEnd(next))) {
    if (dry) out.closed = 'would close from window ' + next;
    else { const tx = await sale.finalize(5); ctx.sent = tx.hash; await within(60000, tx.wait()); out.closed = 'closed from window ' + next + ' (' + tx.hash + ')'; }
  }
  const [open, w] = await sale.currentWindow();
  if (!open) return { ...out, action: 'idle', reason: 'no window open' };
  if (await sale.buysPaused()) return { ...out, action: 'idle', reason: 'buying is paused' };
  const ceiling = BigInt(env.MAX_OWED_USDC || 25_000_000) * 1_000_000n, owed = await sale.creditOwed();
  if (owed >= ceiling) return { ...out, action: 'idle', reason: 'the ceiling on what Lathe can owe has been reached', window: w };
  let amount = randomAmount(Number(env.MIN_BUY_USDC || 50), Number(env.MAX_BUY_USDC || 200));
  if (owed + amount > ceiling) amount = ceiling - owed;
  if (dry) return { ...out, action: 'would buy', window: w, amount };
  const tx = await sale.buyOnCredit(amount); ctx.sent = tx.hash; const rc = await within(60000, tx.wait());
  if (!rc || rc.status !== 1) return { ...out, action: 'error', reason: 'buy failed on Base', tx: tx.hash };
  return { ...out, action: 'bought', window: w, amount, tx: tx.hash };
}

export async function onRequestPost({ env }) {
  if (!env.REGISTRATIONS) return json({ action: 'idle', reason: 'not configured' }, 503);
  const now = Math.floor(Date.now() / 1000);
  const last = await env.REGISTRATIONS.get('tick:last', 'json');
  if (last && now - last.at < MIN_GAP) return json({ action: 'idle', reason: 'ran ' + Math.round((now - last.at) / 60) + ' minutes ago' }, 429);
  // one storage write per run (the free plan allows 1,000 a day across the whole site): it claims the slot
  // before anything is sent and shows, on GET, that the timer is calling
  const configured = !!(env.BUYER_KEY && env.SALE_ADDRESS);
  await env.REGISTRATIONS.put('tick:last', str({ at: now, configured }));
  if (!configured) return json({ action: 'idle', reason: 'not configured' }, 503);
  let result;
  // try each public endpoint in turn; move on only while nothing has been sent
  const list = env.BASE_RPC ? [env.BASE_RPC] : RPCS, began = Date.now(), errors = [];
  for (const url of list) {
    const ctx = {};
    try { result = await within(Math.max(5000, 95000 - (Date.now() - began)), run(env, now, url, ctx)); }
    catch (e) { errors.push(url.replace('https://', '') + ': ' + String(e.shortMessage || e.message).slice(0, 120)); result = { action: 'error', reason: errors.join('; '), tx: ctx.sent }; }
    if (result.action !== 'error' || ctx.sent || Date.now() - began > 80000) break;
  }
  if (result.action === 'error') { try { await env.REGISTRATIONS.put('tick:error', str({ at: now, result })); } catch { /* storage full for today */ } }
  console.log(str(result));
  return json(result, result.action === 'error' ? 500 : 200);
}
export async function onRequestGet({ env }) { // status: when it last ran and what it did (all of it is public on the chain anyway)
  const last = env.REGISTRATIONS ? await env.REGISTRATIONS.get('tick:last', 'json') : null;
  const lastError = env.REGISTRATIONS ? await env.REGISTRATIONS.get('tick:error', 'json') : null;
  return json({ configured: !!(env.BUYER_KEY && env.SALE_ADDRESS), last, lastError });
}
