// Lab pages (/lab/nfl/...): open to anyone with the link, but unlisted (not linked from the site, not indexed).
// /lab and /lab/ go straight to /lab/nfl/. Used by functions/_middleware.js.
export async function labGate(context, url) {
  const p = url.pathname;
  if (p !== '/lab' && !p.startsWith('/lab/')) return null;
  if (p === '/lab' || p === '/lab/' || p === '/lab/index.html' || p === '/lab/nfl') {
    return new Response(null, { status: 302, headers: { location: '/lab/nfl/' + url.search, 'cache-control': 'no-store' } });
  }
  let res = await context.next();
  res = new Response(res.body, res);
  res.headers.set('x-robots-tag', 'noindex, nofollow');
  res.headers.set('cache-control', 'public, max-age=300, must-revalidate');
  return res;
}
