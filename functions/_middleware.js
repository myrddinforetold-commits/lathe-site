// Cloudflare Pages: latheintelligence.com, lathesports.com and bitcomp.network share this project.
// Same job as middleware.js on Vercel: send www to the bare domain, and send each domain's home page,
// robots.txt and sitemap to its own files before static files are served.
const SITES = [
  [/(^|\.)lathesports\.com$/, { '/': '/sports', '/robots.txt': '/sports-robots.txt', '/sitemap.xml': '/sports-sitemap.xml' }],
  [/(^|\.)bitcomp\.network$/, { '/': '/bitcomp-sale', '/sale': '/bitcomp-sale', '/portal': '/bitcomp-terminal', '/whitepaper': '/bitcomp-whitepaper', '/check': '/bitcomp-check', '/link': '/bitcomp-link', '/client': '/bitcomp-client', '/robots.txt': '/bitcomp-robots.txt', '/sitemap.xml': '/bitcomp-sitemap.xml',
    '/favicon.ico': '/bitcomp-favicon.ico', '/favicon.svg': '/bitcomp-favicon.svg', '/apple-touch-icon.png': '/bitcomp-apple-touch-icon.png' }],
  [/\.pages\.dev$/, { '/check': '/bitcomp-check', '/link': '/bitcomp-link', '/door': '/bitcomp-door', '/sale': '/bitcomp-sale', '/portal': '/bitcomp-terminal', '/whitepaper': '/bitcomp-whitepaper', '/deploy': '/bitcomp-deploy', '/client': '/bitcomp-client' }], // previews: same short path for the GPU check
];
export async function onRequest(context) {
  const url = new URL(context.request.url);
  const host = url.hostname.toLowerCase();
  if (host.startsWith('www.')) {
    url.hostname = host.slice(4);
    return Response.redirect(url.toString(), 308);
  }
  const site = SITES.find(([re]) => re.test(host));
  const to = site && site[1][url.pathname];
  if (!to) return context.next();
  url.pathname = to;
  return context.env.ASSETS.fetch(new Request(url.toString(), context.request));
}
