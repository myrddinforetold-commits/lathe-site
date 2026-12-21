// POST /api/lab/session {token}: checks a Privy identity token (allowed emails only) and stores it in the HttpOnly
// lathe_lab cookie that /lab/nfl/ requires. DELETE signs out. See src/lab/gate.js.
import { labUser } from '../../../src/lab/gate.js';

const json = (o, status = 200, extra = {}) => new Response(JSON.stringify(o), { status, headers: { 'content-type': 'application/json', 'cache-control': 'no-store', ...extra } });

export async function onRequestPost({ request }) {
  let token = '';
  try { token = String((await request.json()).token || ''); } catch { return json({ error: 'Bad request.' }, 400); }
  const who = await labUser(token);
  if (!who) return json({ error: "This email doesn't have access to the lab." }, 403);
  const ttl = Math.max(60, Math.floor(who.exp - Date.now() / 1000));
  return json({ ok: true, email: who.email }, 200, { 'set-cookie': 'lathe_lab=' + token + '; Max-Age=' + ttl + '; Path=/; HttpOnly; Secure; SameSite=Lax' });
}

export async function onRequestDelete() {
  return json({ ok: true }, 200, { 'set-cookie': 'lathe_lab=; Max-Age=0; Path=/; HttpOnly; Secure; SameSite=Lax' });
}
