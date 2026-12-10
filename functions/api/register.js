// Bitcomp registration list. Stores one record per email in the REGISTRATIONS KV namespace.
const INTERESTS = new Set(["buy", "provide", "both"]);
const json = (body, status = 200) =>
  new Response(JSON.stringify(body), { status, headers: { "content-type": "application/json", "cache-control": "no-store" } });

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

  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) return json({ error: "Enter an email address in the form name@example.com." }, 400);
  if (!country) return json({ error: "Enter the country you live in." }, 400);
  if (wallet && !/^0x[0-9a-fA-F]{40}$/.test(wallet)) return json({ error: "That wallet address isn't valid. Check it, or leave it blank." }, 400);

  const key = "email:" + email;
  const prev = await env.REGISTRATIONS.get(key, "json");
  const now = new Date().toISOString();
  const record = {
    email, country, interest, wallet: wallet || (prev && prev.wallet) || "", gpu: gpu || (prev && prev.gpu) || "",
    ipCountry: (request.cf && request.cf.country) || "",
    first: (prev && prev.first) || now, updated: now,
  };
  await env.REGISTRATIONS.put(key, JSON.stringify(record));
  return json({ ok: true });
}

export const onRequest = () => json({ error: "Use POST." }, 405);
