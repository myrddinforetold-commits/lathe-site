// Buyer sign-off for the BCU sale. A buyer accepts the purchase terms and states their country; if the
// country is allowed, the registrar's key signs the approval that the sale contract checks on their first buy.
// Bundled into functions/api/approve.js by build-approve.mjs. Secrets and settings (Cloudflare Pages):
//   REGISTRAR_KEY (secret), SALE_ADDRESS, CHAIN_ID (8453), REGISTRATIONS (KV, already bound).
import { secp256k1 } from '@noble/curves/secp256k1';
import { keccak_256 } from '@noble/hashes/sha3';
import { bind } from './reflib.js';

export const TERMS_VERSION = '2026-12-14';
// Blocked: comprehensively sanctioned countries and regions. Confirmed by the issuer on 14 December 2026.
export const BLOCKED = { CU: 'Cuba', IR: 'Iran', KP: 'North Korea', SY: 'Syria' };
export const BLOCKED_UA_REGIONS = { '43': 'Crimea', '40': 'Sevastopol', '14': 'Donetsk region', '09': 'Luhansk region' }; // ISO 3166-2:UA
const REFUSAL = 'The BCU sale is not open to residents of your country or region.';

const enc = new TextEncoder();
const hex = (b) => Array.from(b, (x) => x.toString(16).padStart(2, '0')).join('');
const unhex = (h) => Uint8Array.from(h.replace(/^0x/, '').match(/.{2}/g).map((x) => parseInt(x, 16)));
const word = (v) => unhex(BigInt(v).toString(16).padStart(64, '0'));
const cat = (...a) => { const o = new Uint8Array(a.reduce((n, x) => n + x.length, 0)); let i = 0; for (const x of a) { o.set(x, i); i += x.length; } return o; };
const k = (b) => keccak_256(b);

export function digest(chainId, sale, buyer, expiry) {
  const domain = k(cat(k(enc.encode('EIP712Domain(string name,string version,uint256 chainId,address verifyingContract)')), k(enc.encode('BCU Sale')), k(enc.encode('1')), word(chainId), word(sale)));
  const struct = k(cat(k(enc.encode('Approval(address buyer,uint64 expiry)')), word(buyer), word(expiry)));
  return k(cat(Uint8Array.of(0x19, 0x01), domain, struct));
}
export function sign(key, d) {
  const s = secp256k1.sign(d, unhex(key), { lowS: true });
  return '0x' + hex(s.toCompactRawBytes()) + (27 + s.recovery).toString(16);
}
export function addressOf(key) { return '0x' + hex(k(secp256k1.getPublicKey(unhex(key), false).slice(1)).slice(12)); }

const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store' } });

export async function onRequestGet({ env }) { // what the portal needs to show before asking
  return json({ open: !!(env.REGISTRAR_KEY && env.SALE_ADDRESS), termsVersion: TERMS_VERSION, sale: env.SALE_ADDRESS || null, chainId: Number(env.CHAIN_ID || 8453), blocked: [...Object.values(BLOCKED), 'Crimea, Donetsk and Luhansk regions'] });
}

export async function onRequestPost({ request, env, waitUntil }) {
  if (!env.REGISTRAR_KEY || !env.SALE_ADDRESS || !env.REGISTRATIONS) return json({ error: "Sign-off isn't open yet. Register and we'll email you when the sale opens." }, 503);
  let d;
  try { d = await request.json(); } catch { return json({ error: "That didn't go through. Try again." }, 400); }
  const wallet = String(d.wallet || '').trim();
  const country = String(d.country || '').trim().toUpperCase();
  const region = String(d.region || '').trim();
  if (!/^0x[0-9a-fA-F]{40}$/.test(wallet)) return json({ error: 'Connect a wallet first.' }, 400);
  if (d.accept !== true || d.termsVersion !== TERMS_VERSION) return json({ error: 'Accept the purchase terms to continue.' }, 400);
  if (!/^[A-Z]{2}$/.test(country)) return json({ error: 'Choose the country you live in.' }, 400);
  if (d.notSanctioned !== true) return json({ error: 'Confirm that you are not resident in a blocked country or region.' }, 400);

  const cf = request.cf || {};
  const ipCountry = String(cf.country || '').toUpperCase(), ipRegion = String(cf.regionCode || '');
  const blocked = BLOCKED[country] || (country === 'UA' && BLOCKED_UA_REGIONS[region]) || BLOCKED[ipCountry] || (ipCountry === 'UA' && BLOCKED_UA_REGIONS[ipRegion]);
  const key = 'buyer:' + wallet.toLowerCase();
  const now = new Date().toISOString();
  if (blocked) {
    await env.REGISTRATIONS.put('refused:' + wallet.toLowerCase(), JSON.stringify({ wallet, country, region, ipCountry, ipRegion, at: now }));
    return json({ error: REFUSAL }, 403);
  }
  const expiry = Math.floor(Date.now() / 1000) + 400 * 86400; // covers the whole sale
  const chainId = Number(env.CHAIN_ID || 8453);
  const sig = sign(env.REGISTRAR_KEY, digest(chainId, env.SALE_ADDRESS, wallet, expiry));
  const prev = await env.REGISTRATIONS.get(key, 'json');
  await env.REGISTRATIONS.put(key, JSON.stringify({ wallet, country, region, ipCountry, ipRegion, termsVersion: TERMS_VERSION, accepted: (prev && prev.accepted) || now, updated: now, expiry }));
  // Referrals: a wallet accepting the terms for the first time, after opening a referral link (the bcu_ref cookie),
  // is linked to that referrer (reflib.js). It runs after the answer is sent and can never hold up or fail the sign-off.
  const ref = String(d.ref || (/(?:^|;\s*)bcu_ref=([A-Za-z0-9_-]{3,24})/.exec(request.headers.get('cookie') || '') || [])[1] || '');
  if (!prev && ref) {
    const linking = bind(env, wallet, ref, { payoutWallet: env.REF_PAYOUT_KEY ? addressOf(env.REF_PAYOUT_KEY) : null }).catch((e) => 'error: ' + e.message).then((r) => console.log('referral', ref, wallet, r));
    if (waitUntil) waitUntil(linking); else await linking;
  }
  return json({ ok: true, expiry, sig, sale: env.SALE_ADDRESS, chainId });
}
