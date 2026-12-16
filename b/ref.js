// Bitcomp referrals page (bitcomp-referrals.html). Sign-in is Privy's email code, loaded only when needed; the page
// sends Privy's identity token to /api/ref/me, which checks it and answers with this referrer's figures.
const $ = (id) => document.getElementById(id);
window.__bcuPrivyOpts = { loginMethods: ['email'], header: 'Sign in to your referrals', message: 'Use the email address your referral account was set up with.' };
const KEEP = 'bcu-ref-in';
// Typical price to rent an RTX 4090, across the providers GetDeploying lists (getdeploying.com/gpus/nvidia-rtx-4090).
// Fixed here: update it now and then.
const GPU = { card: 'RTX 4090', perHour: 0.43, asOf: '16 Dec 2026' };
let privy = null;
async function loadPrivy() { if (!privy) { await import(document.body.dataset.privy); privy = window.__bcuPrivy; } return privy; }

const usd = (v) => '$' + (Number(BigInt(v)) / 1e6).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
const short = (a) => a.slice(0, 6) + '…' + a.slice(-4);
const day = (iso) => new Date(iso).toLocaleDateString('en-GB', { day: 'numeric', month: 'short', year: 'numeric' });
const scan = (kind, x) => `<a href="https://basescan.org/${kind}/${x}" target="_blank" rel="noopener">`;
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' })[c]);
const txCell = (tx) => (tx ? scan('tx', tx) + '<code>' + short(tx) + '</code></a>' : '<span class="note">Not given</span>');

function say(id, text, err) { const m = $(id); m.textContent = text || ''; m.classList.toggle('err', !!err); }
function show(signedIn) { $('out').hidden = signedIn; $('in').hidden = !signedIn; }

async function api(path, opts = {}) {
  const token = await privy.identity();
  const r = await fetch('/api/ref/' + path, { ...opts, headers: { ...(opts.headers || {}), authorization: 'Bearer ' + token, 'content-type': 'application/json' } });
  let j = {}; try { j = await r.json(); } catch { /* not json */ }
  if (!r.ok) throw Object.assign(new Error(j.error || 'Something went wrong. Try again.'), { status: r.status });
  return j;
}

const SUBJECT = "Something I think you'd want to see: Bitcomp";
function emailBody(m) {
  const p = m.now && m.now.price;
  const priceLine = p ? ` BCU is selling for about $${p < 0.001 ? p.toPrecision(2) : p < 1 ? p.toFixed(4) : p.toFixed(2)} so far in the current round. The final price for the round is set when it closes.` : '';
  return `Hi [name],

I wanted to share something I've been looking at. Think of it like Bitcoin, but BCU is the coin used to rent computing power to run AI. Bitcomp is building an open network that puts idle graphics cards to work on AI jobs, and BCU is on sale to the public now.

To give you a sense of it: renting an ${GPU.card}, a top gaming graphics card, costs about $${GPU.perHour.toFixed(2)} an hour today.${priceLine}

A few things stood out to me:

- It already has a customer. Lathe Intelligence, an AI lab, has committed about $10 million to buying BCU over the year-long sale, to pay for the jobs it will run on the network.
- Everyone pays the same price in each round. There's no private round and no BCU set aside for the team or investors.
- If you have a gaming PC or a recent Mac, you can check for free whether it can join the network as a provider.

The network hasn't launched yet; the sale comes first. Have a look and see what you think: ${m.link}

The whitepaper explains how it all works: bitcomp.network/whitepaper

Nothing here is investment advice. BCU's value depends on the network being used, so only put in what you can afford to lose.

${m.name}`;
}
let current = null;
function drawEmail(m) {
  current = m;
  const body = emailBody(m);
  $('emailText').textContent = 'Subject: ' + SUBJECT + '\n\n' + body;
  $('mailEmail').href = 'mailto:?subject=' + encodeURIComponent(SUBJECT) + '&body=' + encodeURIComponent(body);
}

function drawMine(m) {
  drawEmail(m);
  $('mine').hidden = false;
  $('name').textContent = m.name; $('email').textContent = m.email;
  $('link').value = m.link;
  $('rate').textContent = m.ratePct; document.querySelectorAll('.rateTxt').forEach((e) => { e.textContent = m.ratePct; });
  $('sWallets').textContent = m.totals.wallets;
  $('sReferred').textContent = usd(m.totals.referred);
  $('sEarned').textContent = usd(m.totals.earned);
  $('sPaid').textContent = usd(m.totals.paid);
  $('sOwed').textContent = BigInt(m.totals.owed) > 0n ? usd(m.totals.owed) + ' still to be paid' : '';
  $('payout').innerHTML = m.payout ? `Bitcomp pays you in USDC on Base to your email wallet, ${scan('address', m.payout)}<code>${short(m.payout)}</code></a>.` : 'Your email wallet is still being set up. Sign out and in again if this doesn\'t change.';
  $('rounds').innerHTML = m.rounds.length ? m.rounds.map((r) => `<tr><td>${r.round + 1}</td><td class="n">${usd(r.referred)}</td><td class="n">${usd(r.earned)}</td><td class="status ${r.open ? 'open' : ''}">${r.open ? 'Open' : 'Closed'}</td></tr>`).join('') : '<tr><td colspan="4" class="empty">Nothing yet. Rounds appear here once a wallet you referred buys.</td></tr>';
  $('payments').innerHTML = m.payments.length ? m.payments.map((p) => `<tr><td>${day(p.at)}</td><td class="n">${usd(p.amount)}</td><td>${txCell(p.tx)}</td></tr>`).join('') : '<tr><td colspan="3" class="empty">No payments yet.</td></tr>';
  $('wallets').innerHTML = m.wallets.length ? m.wallets.map((w) => `<tr><td>${scan('address', w.wallet)}<code>${short(w.wallet)}</code></a></td><td>${day(w.joined)}</td><td class="n">${usd(w.paid)}</td></tr>`).join('') : '<tr><td colspan="3" class="empty">No wallets yet. They appear when someone who opened your link accepts the purchase terms.</td></tr>';
}

function drawAdmin(a) {
  $('admin').hidden = false;
  $('people').innerHTML = a.people.length ? a.people.map((p) => `<tr><td>${esc(p.name)}<br><span class="note">${esc(p.email)}</span></td><td><code>${esc(p.link.replace('https://', ''))}</code></td><td class="n">${p.totals.wallets}</td><td class="n">${usd(p.totals.referred)}</td><td class="n">${usd(p.totals.earned)}</td><td class="n">${usd(p.totals.paid)}</td><td class="n">${usd(p.totals.owed)}</td><td>${p.payout ? scan('address', p.payout) + '<code>' + p.payout + '</code></a>' : '<span class="note">Hasn\'t signed in yet, so has no wallet</span>'}</td><td>${p.paused ? '<span class="note">Paused</span> ' : ''}<button class="linkbtn" type="button" data-pause="${esc(p.code)}" data-to="${p.paused ? '0' : '1'}">${p.paused ? 'Resume' : 'Pause'}</button></td></tr>`).join('') : '<tr><td colspan="9" class="empty">No referrers yet.</td></tr>';
  const sel = $('payWho'), keep = sel.value;
  sel.innerHTML = a.people.map((p) => `<option value="${esc(p.code)}">${esc(p.name)} (${usd(p.totals.owed)} owed)</option>`).join('');
  if (keep) sel.value = keep;
  const all = a.people.flatMap((p) => p.payments.map((x) => ({ ...x, who: p.name, code: p.code }))).sort((x, y) => (x.at < y.at ? 1 : -1));
  $('allPayments').innerHTML = all.length ? all.map((x) => `<tr><td>${day(x.at)}</td><td>${esc(x.who)}</td><td class="n">${usd(x.amount)}</td><td>${txCell(x.tx)}</td><td><button class="linkbtn" type="button" data-rm="${esc(x.id)}" data-code="${esc(x.code)}">Remove</button></td></tr>`).join('') : '<tr><td colspan="5" class="empty">No payments recorded yet.</td></tr>';
}

function joinPreview() { const c = ($('joinCode').value || '').trim().toUpperCase(); $('joinPreview').textContent = c ? 'Your link will be bitcomp.network/r/' + c : ''; }

async function refresh() { const k = await api('me'); if (k.me) drawMine(k.me); if (k.admin) drawAdmin(k.admin); }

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
    $('join').hidden = !j.join;
    if (j.me) drawMine(j.me);
    else { $('mine').hidden = true; $('name').textContent = j.admin ? 'Bitcomp admin' : ''; $('email').textContent = j.signedInAs; }
    if (j.join) { $('hello').textContent = 'Your referrals'; if (!$('joinCode').value) $('joinCode').value = j.join.suggested || ''; joinPreview(); }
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
    await refresh();
  } catch (e) { say('addMsg', e.message, true); }
});
$('pay').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  const who = $('payWho').selectedOptions[0];
  if (!confirm(`Record a payment of $${f.get('amount')} USDC to ${who ? who.textContent.replace(/ \(.*$/, '') : 'this referrer'}?`)) return;
  say('payMsg', 'Recording…');
  try {
    await api('payments', { method: 'POST', body: JSON.stringify({ code: f.get('code'), amount: f.get('amount'), tx: f.get('tx') }) });
    say('payMsg', 'Recorded. It now shows on their page.');
    ev.target.amount.value = ''; ev.target.tx.value = '';
    await refresh();
  } catch (e) { say('payMsg', e.message, true); }
});
$('copyEmail').addEventListener('click', async () => {
  if (!current) return;
  try { const k = await api('me'); if (k.me) drawEmail(k.me); } catch { /* copy with the price already shown */ }
  const text = 'Subject: ' + SUBJECT + '\n\n' + emailBody(current);
  try { await navigator.clipboard.writeText(text); say('emailMsg', 'Copied. Paste it into a new email and put in their name.'); }
  catch { $('emailText').closest('details').open = true; say('emailMsg', "Your browser didn't allow copying. Select the email below and copy it.", true); }
});
$('joinCode').addEventListener('input', joinPreview);
$('joinForm').addEventListener('submit', async (ev) => {
  ev.preventDefault();
  const f = new FormData(ev.target);
  say('joinMsg', 'Setting up your link…');
  try {
    await api('join', { method: 'POST', body: JSON.stringify({ name: f.get('name'), code: f.get('code') }) });
    say('joinMsg', '');
    $('join').hidden = true;
    const j = await api('me'); if (j.me) drawMine(j.me); if (j.admin) drawAdmin(j.admin);
  } catch (e) { say('joinMsg', e.message, true); }
});
$('people').addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-pause]'); if (!b) return;
  try { await api('accounts/pause', { method: 'POST', body: JSON.stringify({ code: b.dataset.pause, paused: b.dataset.to === '1' }) }); await refresh(); }
  catch (e) { say('addMsg', e.message, true); }
});
$('allPayments').addEventListener('click', async (ev) => {
  const b = ev.target.closest('[data-rm]'); if (!b) return;
  if (!confirm('Remove this payment record? It will count as owed again.')) return;
  try { await api('payments/remove', { method: 'POST', body: JSON.stringify({ code: b.dataset.code, id: b.dataset.rm }) }); say('payMsg', 'Removed.'); await refresh(); }
  catch (e) { say('payMsg', e.message, true); }
});
let keep = false; try { keep = localStorage.getItem(KEEP) === '1'; } catch { /* fine */ }
if (keep) load(false);
