// Totals of the GPUs committed by registered providers, counted from the "rig:" keys' metadata.
// Public and anonymous: counts only, no emails. Cached for a minute at the edge.
const QUALIFYING = new Set(["full", "standard", "light"]);

export async function onRequestGet({ request, env, waitUntil }) {
  const headers = { "content-type": "application/json", "cache-control": "public, max-age=60" };
  if (!env.REGISTRATIONS) return new Response(JSON.stringify({ error: "not available" }), { status: 503, headers });
  const cache = caches.default;
  const hit = await cache.match(request);
  if (hit) return hit;

  const s = { providers: 0, gpus: 0, vramGB: 0, tflops: 0, waitlist: { providers: 0, gpus: 0 }, tiers: { full: 0, standard: 0, light: 0 }, makers: { nvidia: 0, amd: 0 }, updated: new Date().toISOString() };
  let cursor;
  do {
    const page = await env.REGISTRATIONS.list({ prefix: "rig:", cursor });
    for (const k of page.keys) {
      const m = k.metadata || {};
      const n = Number(m.n) || 0;
      if (QUALIFYING.has(m.t)) {
        s.providers += 1;
        s.gpus += n;
        s.vramGB += n * (Number(m.v) || 0);
        s.tflops += n * (Number(m.f) || 0);
        s.tiers[m.t] += n;
        if (m.d === "nvidia" || m.d === "amd") s.makers[m.d] += n;
      } else if (m.t === "waitlist") {
        s.waitlist.providers += 1;
        s.waitlist.gpus += n;
      }
    }
    cursor = page.list_complete ? null : page.cursor;
  } while (cursor);
  s.tflops = Math.round(s.tflops);

  const res = new Response(JSON.stringify(s), { headers });
  waitUntil(cache.put(request, res.clone()));
  return res;
}

export const onRequest = () => new Response(JSON.stringify({ error: "Use GET." }), { status: 405, headers: { "content-type": "application/json" } });
