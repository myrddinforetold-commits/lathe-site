// Bitcomp registration list. Stores one record per email in the REGISTRATIONS KV namespace.
// Providers who use the GPU check also send a `rig` (card, count, memory, tier). It is kept with their
// record and, separately, under "rig:<email>" with a small summary in the key's metadata, so the
// committed-GPU totals can be counted by listing keys (see gpu-stats.js) without race conditions.
const INTERESTS = new Set(["buy", "provide", "both"]);
const TIERS = new Set(["full", "standard", "light", "waitlist", "none"]);
const VENDORS = new Set(["nvidia", "amd", "apple", "intel", "other"]);
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

function cleanRig(r) {
  if (!r || typeof r !== "object") return null;
  const model = String(r.model || "").trim().slice(0, 80);
  const vendor = VENDORS.has(r.vendor) ? r.vendor : "other";
  let tier = TIERS.has(r.tier) ? r.tier : "none";
  if (["full", "standard", "light"].includes(tier) && !["nvidia", "amd", "apple"].includes(vendor)) tier = "waitlist";
  const vram = Math.round(Number(r.vram) || 0);
  const count = Math.round(Number(r.count) || 0);
  const tflops = Math.round((Number(r.tflops) || 0) * 10) / 10;
  if (!model || vram < 1 || vram > 256 || count < 1 || count > 64 || tflops < 0 || tflops > 1000) return null;
  return { model, vendor, tier, vram, count, tflops, source: r.source === "manual" ? "manual" : "check" };
}

export async function onRequestPost({ request, env }) {
  if (!env.REGISTRATIONS) return json({ error: "Registration isn't switched on yet. Write to hello@latheintelligence.com and we'll add you." }, 503);

  let d;
  try { d = await request.json(); } catch { return json({ error: "Registration didn't go through. Try again." }, 400); }
  if (d.company) return json({ ok: true }); // honeypot: bots fill the hidden field

  const email = String(d.email || "").trim().toLowerCase().slice(0, 200);
  const country = String(d.country || "").trim().slice(0, 80);
  const interest = INTERESTS.has(d.interest) ? d.interest : "buy";
  const wallet = String(d.wallet || "").trim();
  const gpu = String(d.gpu || "").trim().slice(0, 600);
  const rig = interest === "buy" ? null : cleanRig(d.rig);

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter an email address in the form name@example.com." }, 400);
  if (!country) return json({ error: "Enter the country you live in." }, 400);
  if (wallet && !/^0x[0-9a-fA-F]{40}$/.test(wallet)) return json({ error: "That wallet address isn't valid. Check it, or leave it blank." }, 400);
  if (d.rig && interest !== "buy" && !rig) return json({ error: "The GPU details didn't come through. Run the check again." }, 400);

  const key = "email:" + email;
  const prev = await env.REGISTRATIONS.get(key, "json");
  const now = new Date().toISOString();
  const interestFinal = prev && prev.interest && prev.interest !== interest ? "both" : interest;
  const record = {
    email, country, interest: interestFinal, wallet: wallet || (prev && prev.wallet) || "", gpu: gpu || (prev && prev.gpu) || "",
    rig: rig || (prev && prev.rig) || null,
    ipCountry: (request.cf && request.cf.country) || "",
    first: (prev && prev.first) || now, updated: now,
  };
  await env.REGISTRATIONS.put(key, JSON.stringify(record));
  if (rig) {
    // one rig per email: re-registering replaces it, so totals never double count
    await env.REGISTRATIONS.put("rig:" + email, JSON.stringify({ ...rig, updated: now }), {
      metadata: { t: rig.tier, n: rig.count, v: rig.vram, f: rig.tflops, d: rig.vendor },
    });
  }
  return json({ ok: true });
}

export const onRequest = () => json({ error: "Use POST." }, 405);
