// Cloudflare Pages: latheintelligence.com, lathesports.com and bitcomp.network share this project.
// Same job as middleware.js on Vercel: send www to the bare domain, and send each domain's home page,
// robots.txt and sitemap to its own files before static files are served.
// Private lab pages under /lab/nfl/ need a signed-in Lathe admin (src/lab/gate.js); /lab/ is their sign-in page.
import { labGate } from '../src/lab/gate.js';
const SITES = [
  [/(^|\.)lathesports\.com$/, { '/': '/sports', '/robots.txt': '/sports-robots.txt', '/sitemap.xml': '/sports-sitemap.xml' }],
  [/(^|\.)bitcomp\.network$/, { '/': '/bitcomp-sale', '/sale': '/bitcomp-sale', '/portal': '/bitcomp-terminal', '/whitepaper': '/bitcomp-whitepaper', '/check': '/bitcomp-check', '/link': '/bitcomp-link', '/client': '/bitcomp-client', '/referrals': '/bitcomp-referrals', '/robots.txt': '/bitcomp-robots.txt', '/sitemap.xml': '/bitcomp-sitemap.xml',
    '/favicon.ico': '/bitcomp-favicon.ico', '/favicon.svg': '/bitcomp-favicon.svg', '/apple-touch-icon.png': '/bitcomp-apple-touch-icon.png' }],
  [/\.pages\.dev$/, { '/check': '/bitcomp-check', '/link': '/bitcomp-link', '/door': '/bitcomp-door', '/sale': '/bitcomp-sale', '/portal': '/bitcomp-terminal', '/whitepaper': '/bitcomp-whitepaper', '/deploy': '/bitcomp-deploy', '/client': '/bitcomp-client', '/referrals': '/bitcomp-referrals' }], // previews: same short path for the GPU check
];
export async function onRequest(context) {
  const url = new URL(context.request.url);
  const host = url.hostname.toLowerCase();
  if (host.startsWith('www.')) {
    url.hostname = host.slice(4);
    return Response.redirect(url.toString(), 308);
  }
  const lab = await labGate(context, url);
  if (lab) return lab;
  // Bitcomp referral links: /r/<code> (or any page with ?ref=<code>) remembers the code for 90 days in the bcu_ref
  // cookie. /api/approve reads it when the visitor first accepts the sale terms (src/bitcomp/reflib.js).
  const bitcomp = /(^|\.)bitcomp\.network$|\.pages\.dev$/.test(host);
  const r = bitcomp && /^\/r\/([A-Za-z0-9_-]{3,24})\/?$/.exec(url.pathname);
  if (r) return new Response(null, { status: 302, headers: { location: '/', 'set-cookie': refCookie(r[1]), 'cache-control': 'no-store' } });
  const q = bitcomp && url.searchParams.get('ref');
  const site = SITES.find(([re]) => re.test(host));
  const to = site && site[1][url.pathname];
  let res;
  if (!to) res = await context.next();
  else { url.pathname = to; res = await context.env.ASSETS.fetch(new Request(url.toString(), context.request)); }
  if (q && /^[A-Za-z0-9_-]{3,24}$/.test(q)) { res = new Response(res.body, res); res.headers.append('set-cookie', refCookie(q)); res.headers.set('cache-control', 'no-store'); }
  return res;
}
const refCookie = (code) => 'bcu_ref=' + code.toUpperCase() + '; Max-Age=7776000; Path=/; SameSite=Lax; Secure';
