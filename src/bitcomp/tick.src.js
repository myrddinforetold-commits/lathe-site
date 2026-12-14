// Lathe's hourly buyer and the window closer. Runs inside this Cloudflare Pages project (Lathe's server) when
// POST /api/tick is called; a timer calls it every hour. Bundled into functions/api/tick.js by build-tick.mjs.
// Each run: (1) closes any sale window that has ended, (2) places Lathe's buy on credit in the open window.
// The call needs no password because it cannot be abused: it only ever does what the timer would do, and it
// refuses to run again within 50 minutes of the last run.
// Secrets and settings: BUYER_KEY (secret: the Lathe buying wallet's private key), SALE_ADDRESS, BASE_RPC
// (default https://mainnet.base.org), MAX_OWED_USDC (default 25000000), BUYER_DRY_RUN ("1" sends nothing),
// REGISTRATIONS (KV, already bound: holds the time and result of the last run).
import { JsonRpcProvider, Wallet, Contract, NonceManager } from 'ethers';
import { tick, ABI } from './vendor/lathe-tick.cjs';

const EXTRA = ['function finalize(uint256 maxCount) returns (uint256)', 'function windowEnd(uint256) view returns (uint256)', 'function creditBuyer() view returns (address)', 'function startTime() view returns (uint64)'];
const MIN_GAP = 50 * 60;
const str = (r) => JSON.stringify(r, (_, v) => (typeof v === 'bigint' ? v.toString() : v));
const json = (body, status = 200) => new Response(typeof body === 'string' ? body : str(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function run(env, now = Math.floor(Date.now() / 1000)) {
  if (!env.BUYER_KEY || !env.SALE_ADDRESS) return { action: 'idle', reason: 'not configured' };
  const provider = new JsonRpcProvider(env.BASE_RPC || 'https://mainnet.base.org', Number(env.CHAIN_ID || 8453), { staticNetwork: true });
  const wallet = new Wallet(env.BUYER_KEY, provider);
  const sale = new Contract(env.SALE_ADDRESS, [...ABI, ...EXTRA], new NonceManager(wallet)); // counts its own transactions, so two in one run never share a number
  const out = { wallet: wallet.address };
  if ((await sale.creditBuyer()).toLowerCase() !== wallet.address.toLowerCase()) return { ...out, action: 'idle', reason: "this key is not the sale's buying wallet" };
  if (now < Number(await sale.startTime())) return { ...out, action: 'idle', reason: 'the sale has not opened' };
  const dry = env.BUYER_DRY_RUN === '1';
  const next = await sale.nextToFinalize(), count = await sale.WINDOW_COUNT();
  if (next < count && now > Number(await sale.windowEnd(next))) {
    if (dry) out.closed = 'would close from window ' + next;
    else { const tx = await sale.finalize(5); await tx.wait(); out.closed = 'closed from window ' + next + ' (' + tx.hash + ')'; }
  }
  const state = { received: 0n, counted: 0n }; // rebuilt from the chain every run
  const r = await tick(sale, wallet.address, state, { dryRun: dry, maxOwed: env.MAX_OWED_USDC ? BigInt(env.MAX_OWED_USDC) * 1_000_000n : undefined });
  return { ...out, ...r };
}

export async function onRequestPost({ env }) {
  if (!env.BUYER_KEY || !env.SALE_ADDRESS || !env.REGISTRATIONS) return json({ action: 'idle', reason: 'not configured' }, 503);
  const now = Math.floor(Date.now() / 1000);
  const last = await env.REGISTRATIONS.get('tick:last', 'json');
  if (last && now - last.at < MIN_GAP) return json({ action: 'idle', reason: 'ran ' + Math.round((now - last.at) / 60) + ' minutes ago', last: last.result }, 429);
  await env.REGISTRATIONS.put('tick:last', str({ at: now, result: { action: 'running' } })); // claim the slot before sending anything
  let result;
  try { result = await run(env, now); } catch (e) { result = { action: 'error', reason: String(e.shortMessage || e.message).slice(0, 300) }; }
  await env.REGISTRATIONS.put('tick:last', str({ at: now, result }));
  return json(result, result.action === 'error' ? 500 : 200);
}
export async function onRequestGet({ env }) { // status: when it last ran and what it did (all of it is public on the chain anyway)
  const last = env.REGISTRATIONS ? await env.REGISTRATIONS.get('tick:last', 'json') : null;
  return json({ configured: !!(env.BUYER_KEY && env.SALE_ADDRESS), last });
}
