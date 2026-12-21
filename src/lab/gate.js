// Private lab pages (helper for functions/_middleware.js and functions/api/lab/session.js) (/lab/nfl/...): only the Lathe admin emails may open them.
// The sign-in page (/lab/) signs in with Privy (email) and posts the Privy identity token to /api/lab/session,
// which checks it here and stores it in the HttpOnly lathe_lab cookie. The middleware checks that cookie on every
// request under /lab/nfl/ (pages and data files alike) and sends anyone without a valid one to /lab/.
// Same token check as src/bitcomp/reflib.js verifyIdentity (Privy ES256 token, issuer privy.io, audience the app id).
export const LAB_EMAILS = ['info@latheintelligence.com', 'haydn@latheintelligence.com'];
const PRIVY_APP = 'cmxp1qeas00mr0hlhi6wkiphb';
const enc = new TextEncoder();
let jwks = null, jwksAt = 0;
const b64u = (s) => Uint8Array.from(atob(s.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (s.length % 4)) % 4)), (c) => c.charCodeAt(0));

// Returns { email, exp } for a valid identity token of an allowed email, otherwise null. Never throws.
export async function labUser(token, now = Date.now(), fetchFn = fetch) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return null;
    const head = JSON.parse(new TextDecoder().decode(b64u(parts[0])));
    const claims = JSON.parse(new TextDecoder().decode(b64u(parts[1])));
    if (head.alg !== 'ES256') return null;
    if (!claims.exp || claims.exp * 1000 < now) return null;
    if (claims.iss !== 'privy.io' || (Array.isArray(claims.aud) ? !claims.aud.includes(PRIVY_APP) : claims.aud !== PRIVY_APP)) return null;
    if (!jwks || now - jwksAt > 3600e3 || !jwks.some((k) => k.kid === head.kid)) {
      const r = await fetchFn('https://auth.privy.io/api/v1/apps/' + PRIVY_APP + '/jwks.json');
      if (!r.ok) return null;
      jwks = (await r.json()).keys || []; jwksAt = now;
    }
    const jwk = jwks.find((k) => k.kid === head.kid);
    if (!jwk) return null;
    const key = await crypto.subtle.importKey('jwk', { kty: jwk.kty, crv: jwk.crv, x: jwk.x, y: jwk.y }, { name: 'ECDSA', namedCurve: 'P-256' }, false, ['verify']);
    const ok = await crypto.subtle.verify({ name: 'ECDSA', hash: 'SHA-256' }, key, b64u(parts[2]), enc.encode(parts[0] + '.' + parts[1]));
    if (!ok) return null;
    let linked = claims.linked_accounts;
    if (typeof linked === 'string') { try { linked = JSON.parse(linked); } catch { linked = []; } }
    const em = (Array.isArray(linked) ? linked : []).find((a) => a.type === 'email');
    const email = em ? String(em.address || '').trim().toLowerCase() : '';
    if (!LAB_EMAILS.includes(email)) return null;
    return { email, exp: claims.exp };
  } catch { return null; }
}

export function labCookie(request) {
  const m = /(?:^|;\s*)lathe_lab=([^;]+)/.exec(request.headers.get('cookie') || '');
  return m ? m[1] : '';
}

// Middleware part: returns a Response for /lab/... requests, or null for every other path.
export async function labGate(context, url) {
  const p = url.pathname;
  if (p !== '/lab' && !p.startsWith('/lab/')) return null;
  const priv = p === '/lab/nfl' || p.startsWith('/lab/nfl/');
  if (priv) {
    const who = await labUser(labCookie(context.request));
    if (!who) {
      const nav = (context.request.headers.get('accept') || '').includes('text/html') || p === '/lab/nfl' || p.endsWith('/');
      if (!nav) return new Response('Sign in at /lab/', { status: 401, headers: { 'cache-control': 'no-store', 'x-robots-tag': 'noindex, nofollow' } });
      return new Response(null, { status: 302, headers: { location: '/lab/?next=' + encodeURIComponent(p + url.search), 'cache-control': 'no-store' } });
    }
    if (p === '/lab/nfl') return new Response(null, { status: 302, headers: { location: '/lab/nfl/' + url.search, 'cache-control': 'no-store' } });
  }
  let res = await context.next();
  res = new Response(res.body, res);
  res.headers.set('x-robots-tag', 'noindex, nofollow');
  res.headers.set('cache-control', priv ? 'private, no-store' : 'no-store');
  return res;
}
