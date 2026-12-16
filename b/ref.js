// Bitcomp referrals page (bitcomp-referrals.html). Sign-in is Privy's email code, loaded only when needed; the page
// sends Privy's identity token to /api/ref/me, which checks it and answers with this referrer's figures.
const $ = (id) => document.getElementById(id);
window.__bcuPrivyOpts = { loginMethods: ['email'], header: 'Sign in to your referrals', message: 'Use the email address your referral account was set up with.' };
const KEEP = 'bcu-ref-in';
let privy = null;
async function loadPrivy() { if (!privy) { await import(document.body.dataset.privy); privy = window.__bcuPrivy; } return privy; }

const usd = (v) => '$' + (Number(BigInt(v)) / 1e6).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const bcu = (v) => { const n = Number(BigInt(v) / 10n ** 12n) / 1e6; return n.toLocaleString('en-US', { maximumFractionDigits: n < 100 ? 2 : 0 }); };
const price = (p) => (p == null ? '–' : '$' + (p < 0.01 ? p.toPrecision(3) : p.toFixed(4)));
const short = (a) => a.slice(0, 6) + '…' + a.slice(-4);
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const scan = (kind, x) => `<a href="https://basescan.org/${kind}/${x}" target="_blank" rel="noopener">`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const STATUS = { open: 'Round open: bought for you before it closes', claiming: 'Round closed: claiming', sending: 'Sending to your wallet', sent: 'Sent', carried: 'Moved to the next round', none: '–' };

function say(id, text, err) { const m = $(id); m.textContent = text || ''; m.classList.toggle('err', !!err); }
function show(signedIn) { $('out').hidden = signedIn; $('in').hidden = !signedIn; }

async function api(path, opts = {}) {
  const token = await privy.identity();
  const r = await fetch('/api/ref/' + path, { ...opts, headers: { ...(opts.headers || {}), authorization: 'Bearer ' + token, 'content-type': 'application/json' } });
  let j = {}; try { j = await r.json(); } catch { /* not json */ }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { status: r.status });
  return j;
}

function drawMine(m) {
  $('hello').textContent = 'Your referrals';
  $('name').textContent = m.name; $('email').textContent = m.email;
  $('link').value = m.link;
  $('rate').textContent = m.ratePct; document.querySelectorAll('.rateTxt').forEach((e) => { e.textContent = m.ratePct; });
  $('sWallets').textContent = m.totals.wallets;
  $('sReferred').textContent = usd(m.totals.referred);
  $('sEarned').textContent = usd(m.totals.earned);
  $('sBcu').textContent = bcu(BigInt(m.totals.bcuSent) + BigInt(m.totals.bcuDue));
  $('sBcuNote').textContent = BigInt(m.totals.bcuDue) > 0n ? bcu(m.totals.bcuSent) + ' sent, ' + bcu(m.totals.bcuDue) + ' on its way' : '';
  $('payout').innerHTML = m.payout ? `Your BCU is sent to your email wallet, ${scan('address', m.payout)}<code>${short(m.payout)}</code></a>.` : 'Your email wallet is still being set up. Sign out and in again if this doesn\'t change.';
  $('rounds').innerHTML = m.rounds.length ? m.rounds.map((r) => `<tr><td>${r.round + 1}</td><td class="n">${usd(r.referred)}</td><td class="n">${usd(BigInt(r.earned) + BigInt(r.carried))}${BigInt(r.carried) > 0n ? '<br><span class="note">incl. ' + usd(r.carried) + ' from the round before</span>' : ''}</td><td class="n">${price(r.price)}</td><td class="n">${r.open ? '≈ ' : ''}${bcu(r.bcu)}</td><td class="status ${r.status}">${r.tx ? scan('tx', r.tx) + STATUS.sent + '</a>' : STATUS[r.status] || r.status}</td></tr>`).join('') : '<tr><td colspan="6" class="empty">Nothing yet. Rounds appear here once a wallet you referred buys.</td></tr>';
  $('wallets').innerHTML = m.wallets.length ? m.wallets.map((w) => `<tr><td>${scan('address', w.wallet)}<code>${short(w.wallet)}</code></a></td><td>${day(w.joined)}</td><td class="n">${usd(w.paid)}</td></tr>`).join('') : '<tr><td colspan="3" class="empty">No wallets yet. They appear when someone who opened your link accepts the purchase terms.</td></tr>';
}

function drawAdmin(a) {
  $('admin').hidden = false;
  $('people').innerHTML = a.people.length ? a.people.map((p) => `<tr><td>${esc(p.name)}<br><span class="note">${esc(p.email)}</span></td><td><code>${esc(p.link.replace('https://', ''))}</code></td><td class="n">${p.totals.wallets}</td><td class="n">${usd(p.totals.referred)}</td><td class="n">${usd(p.totals.earned)}</td><td class="n">${bcu(p.totals.bcuSent)}</td><td class="n">${bcu(p.totals.bcuDue)}</td><td>${p.payout ? scan('address', p.payout) + '<code>' + short(p.payout) + '</code></a>' : '<span class="note">Hasn\'t signed in yet</span>'}</td></tr>`).join('') : '<tr><td colspan="8" class="empty">No referrers yet.</td></tr>';
  const w = a.payoutWallet;
  $('wallet').innerHTML = w
    ? `${scan('address', w.address)}<code>${w.address}</code></a> holds ${usd(w.usdc)} USDC and ${(Number(BigInt(w.eth) / 10n ** 12n) / 1e6).toFixed(4)} ETH for fees. It buys each referrer's share in the round it was earned, then sends them their BCU once the round closes.${BigInt(a.carried) > 0n ? ' Owed from earlier rounds and not yet bought: ' + usd(a.carried) + '.' : ''}`
    : 'The payout wallet isn\'t set up yet, so referrals are being counted but nothing is bought or sent. It starts once its private key is saved in Cloudflare as REF_PAYOUT_KEY and the wallet holds USDC and a little ETH on Base.';
}

async function load(interactive) {
  say('outMsg', interactive ? 'Signing in…' : 'Loading…');
  $('signIn').disabled = true;
  try {
    await loadPrivy();
    const token = await privy.identity({ silent: !interactive });
    if (!token) { say('outMsg', ''); return; }
    const j = await api('me');
    try { localStorage.setItem(KEEP, '1'); } catch { /* fine */ }
    show(true);
    if (j.me) drawMine(j.me); else { $('mine').hidden = true; $('name').textContent = 'Bitcomp admin'; $('email').textContent = j.signedInAs; }
    if (j.admin) drawAdmin(j.admin);
    say('outMsg', '');
  } catch (e) {
    show(false);
    say('outMsg', e.message, true);
    if (e.status === 403) { try { await privy.logout(); localStorage.removeItem(KEEP); } catch { /* fine */ } }
  } finally { $('signIn').disabled = false; }
}

$('signIn').addEventListener('click', () => load(true));
$('signOut').addEventListener('click', async () => { try { localStorage.removeItem(KEEP); await (await loadPrivy()).logout(); } catch { /* fine */ } show(false); say('outMsg', 'Signed out.'); });
$('copy').addEventListener('click', async () => { try { await navigator.clipboard.writeText($('link').value); $('copy').textContent = 'Copied'; setTimeout(() => { $('copy').textContent = 'Copy'; }, 1600); } catch { $('link').select(); } });
$('add').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  say('addMsg', 'Adding…');
  try {
    const j = await api('accounts', { method: 'POST', body: JSON.stringify({ name: f.get('name'), email: f.get('email'), code: f.get('code') }) });
    say('addMsg', `Added ${j.account.name}. Their link is ${j.account.link.replace('https://', '')}; they sign in at bitcomp.network/referrals with ${j.account.email}.`);
    ev.target.reset();
    const k = await api('me'); if (k.admin) drawAdmin(k.admin);
  } catch (e) { say('addMsg', e.message, true); }
});
let keep = false; try { keep = localStorage.getItem(KEEP) === '1'; } catch { /* fine */ }
if (keep) load(false);
