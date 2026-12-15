// Live buying in the sale portal: wallet connection (any installed wallet), buyer sign-off, USDC and ETH
// purchases on Base, paying with another token (swapped to USDC on Base through LI.FI first), and claims. Bundled into /b/sale.js by build-sale.mjs. Stays hidden until the sale's
// address is configured on the server (GET /api/approve says so).
import { BrowserProvider, JsonRpcProvider, Contract, parseUnits, formatUnits, parseEther, formatEther, getAddress } from 'ethers';
import SALE_ABI from './abi/sale-abi.json';

const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const T = (LOCAL && window.__SALE_TEST) || {};
const BASE = T.chainId || 8453;
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913', WETH = '0x4200000000000000000000000000000000000006', QUOTER = '0x3d4e44Eb1374240CE5F1B871ab261CD16335B76a';
const ERC20 = ['function balanceOf(address) view returns (uint256)', 'function allowance(address,address) view returns (uint256)', 'function approve(address,uint256) returns (bool)'];
const QUOTER_ABI = ['function quoteExactInputSingle((address tokenIn,address tokenOut,uint256 amountIn,uint24 fee,uint160 sqrtPriceLimitX96)) returns (uint256 amountOut,uint160,uint32,uint256)'];
const COUNTRIES = 'AF Afghanistan|AL Albania|DZ Algeria|AD Andorra|AO Angola|AG Antigua and Barbuda|AR Argentina|AM Armenia|AU Australia|AT Austria|AZ Azerbaijan|BS Bahamas|BH Bahrain|BD Bangladesh|BB Barbados|BY Belarus|BE Belgium|BZ Belize|BJ Benin|BT Bhutan|BO Bolivia|BA Bosnia and Herzegovina|BW Botswana|BR Brazil|BN Brunei|BG Bulgaria|BF Burkina Faso|BI Burundi|KH Cambodia|CM Cameroon|CA Canada|CV Cape Verde|CF Central African Republic|TD Chad|CL Chile|CN China|CO Colombia|KM Comoros|CG Congo|CD Congo (DRC)|CR Costa Rica|CI Côte d\'Ivoire|HR Croatia|CU Cuba|CY Cyprus|CZ Czechia|DK Denmark|DJ Djibouti|DM Dominica|DO Dominican Republic|EC Ecuador|EG Egypt|SV El Salvador|GQ Equatorial Guinea|ER Eritrea|EE Estonia|SZ Eswatini|ET Ethiopia|FJ Fiji|FI Finland|FR France|GA Gabon|GM Gambia|GE Georgia|DE Germany|GH Ghana|GR Greece|GD Grenada|GT Guatemala|GN Guinea|GW Guinea-Bissau|GY Guyana|HT Haiti|HN Honduras|HK Hong Kong|HU Hungary|IS Iceland|IN India|ID Indonesia|IR Iran|IQ Iraq|IE Ireland|IL Israel|IT Italy|JM Jamaica|JP Japan|JO Jordan|KZ Kazakhstan|KE Kenya|KI Kiribati|KP North Korea|KR South Korea|XK Kosovo|KW Kuwait|KG Kyrgyzstan|LA Laos|LV Latvia|LB Lebanon|LS Lesotho|LR Liberia|LY Libya|LI Liechtenstein|LT Lithuania|LU Luxembourg|MO Macao|MG Madagascar|MW Malawi|MY Malaysia|MV Maldives|ML Mali|MT Malta|MH Marshall Islands|MR Mauritania|MU Mauritius|MX Mexico|FM Micronesia|MD Moldova|MC Monaco|MN Mongolia|ME Montenegro|MA Morocco|MZ Mozambique|MM Myanmar|NA Namibia|NR Nauru|NP Nepal|NL Netherlands|NZ New Zealand|NI Nicaragua|NE Niger|NG Nigeria|MK North Macedonia|NO Norway|OM Oman|PK Pakistan|PW Palau|PS Palestine|PA Panama|PG Papua New Guinea|PY Paraguay|PE Peru|PH Philippines|PL Poland|PT Portugal|PR Puerto Rico|QA Qatar|RO Romania|RU Russia|RW Rwanda|KN Saint Kitts and Nevis|LC Saint Lucia|VC Saint Vincent and the Grenadines|WS Samoa|SM San Marino|ST São Tomé and Príncipe|SA Saudi Arabia|SN Senegal|RS Serbia|SC Seychelles|SL Sierra Leone|SG Singapore|SK Slovakia|SI Slovenia|SB Solomon Islands|SO Somalia|ZA South Africa|SS South Sudan|ES Spain|LK Sri Lanka|SD Sudan|SR Suriname|SE Sweden|CH Switzerland|SY Syria|TW Taiwan|TJ Tajikistan|TZ Tanzania|TH Thailand|TL Timor-Leste|TG Togo|TO Tonga|TT Trinidad and Tobago|TN Tunisia|TR Türkiye|TM Turkmenistan|TV Tuvalu|UG Uganda|UA Ukraine|AE United Arab Emirates|GB United Kingdom|US United States|UY Uruguay|UZ Uzbekistan|VU Vanuatu|VA Vatican City|VE Venezuela|VN Vietnam|YE Yemen|ZM Zambia|ZW Zimbabwe'.split('|').map((s) => [s.slice(0, 2), s.slice(3)]);

const $ = (id) => document.getElementById(id);
const el = (tag, attrs = {}, text) => { const n = document.createElement(tag); for (const k in attrs) n.setAttribute(k, attrs[k]); if (text != null) n.textContent = text; return n; };
const short = (a) => a.slice(0, 6) + '…' + a.slice(-4);
const usd = (v) => '$' + Number(formatUnits(v, 6)).toLocaleString('en-US', { maximumFractionDigits: 2 });
const bcu = (v) => Number(formatUnits(v, 18)).toLocaleString('en-US', { maximumFractionDigits: 0 });
const S = { wallets: [], w: null, provider: null, signer: null, addr: null, chain: null, cfg: null, approval: null, asset: 'USDC', busy: false, swapping: false };

// ---- wallets: every installed wallet announces itself (EIP-6963); older ones only set window.ethereum
// Wallets reach the page in different ways and at different times. Desktop extensions announce themselves
// (EIP-6963). In-app browsers inside phone wallets (Trust, MetaMask, Coinbase and others) set window.ethereum
// or their own object, sometimes a second or two after the page loads. Look several times before deciding
// there is no wallet, and never offer "open in a wallet app" while still looking.
let looking = true;
function nameOf(e) { return e.isRabby ? 'Rabby' : (e.isTrust || e.isTrustWallet) ? 'Trust Wallet' : (e.isCoinbaseWallet || e.isCoinbaseBrowser) ? 'Coinbase Wallet' : e.isPhantom ? 'Phantom' : e.isOkxWallet ? 'OKX Wallet' : e.isBraveWallet ? 'Brave Wallet' : e.isMetaMask ? 'MetaMask' : 'This browser\'s wallet'; }
function addInjected() {
  if (S.wallets.some((w) => w.info.uuid !== 'injected' && w.info.uuid.indexOf('injected') !== 0) && S.wallets.length) { drawWallets(); return; } // announced wallets already listed
  const seen = new Set(S.wallets.map((w) => w.provider));
  const cands = [];
  if (window.ethereum) { if (Array.isArray(window.ethereum.providers) && window.ethereum.providers.length) cands.push(...window.ethereum.providers); else cands.push(window.ethereum); }
  for (const k of ['trustwallet', 'trustWallet']) if (window[k] && typeof window[k].request === 'function') cands.push(window[k]);
  if (window.phantom && window.phantom.ethereum) cands.push(window.phantom.ethereum);
  if (window.okxwallet && typeof window.okxwallet.request === 'function') cands.push(window.okxwallet);
  let k = 0;
  for (const e of cands) if (e && !seen.has(e) && typeof e.request === 'function') { seen.add(e); S.wallets.push({ info: { uuid: 'injected-' + k++, name: nameOf(e), icon: '' }, provider: e }); }
  drawWallets();
}
function discover() {
  window.addEventListener('eip6963:announceProvider', (e) => { if (!S.wallets.find((w) => w.info.uuid === e.detail.info.uuid || w.provider === e.detail.provider)) { S.wallets = S.wallets.filter((w) => w.provider !== e.detail.provider); S.wallets.push(e.detail); drawWallets(); } });
  window.addEventListener('ethereum#initialized', addInjected, { once: true });
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  for (const ms of [0, 400, 1200, 2500]) setTimeout(addInjected, ms);
  setTimeout(() => { looking = false; addInjected(); }, 4000);
  drawWallets();
}
function drawWallets() {
  const box = $('lvWallets'); if (!box) return; box.textContent = '';
  for (const w of S.wallets) { const b = el('button', { type: 'button', class: 'lv-w' }); if (w.info.icon && /^data:image\//.test(w.info.icon)) b.appendChild(el('img', { src: w.info.icon, alt: '', width: 20, height: 20 })); b.appendChild(el('span', {}, w.info.name)); b.addEventListener('click', () => connect(w).catch(fail)); box.appendChild(b); }
  const here = encodeURIComponent(location.href), bare = location.host + location.pathname;
  const mobile = /Android|iPhone|iPad/i.test(navigator.userAgent);
  $('lvNone').hidden = S.wallets.length > 0;
  if (!S.wallets.length && looking) { $('lvNone').textContent = 'Looking for your wallet…'; $('lvPhone').hidden = true; return; }
  $('lvNone').textContent = mobile ? 'No wallet found in this browser. Open this page inside your wallet app, or sign in with email below:' : 'No wallet found in this browser. Install a wallet extension such as MetaMask, Rabby, Trust Wallet or Coinbase Wallet, then reload, or sign in with email below. On a phone, open this page inside your wallet app.';
  const links = $('lvPhone'); links.textContent = ''; links.hidden = !(mobile && !S.wallets.length);
  for (const [name, href] of [['MetaMask', 'https://metamask.app.link/dapp/' + bare], ['Trust Wallet', 'https://link.trustwallet.com/open_url?coin_id=60&url=' + location.origin + location.pathname], ['Coinbase Wallet', 'https://go.cb-w.com/dapp?cb_url=' + here], ['Phantom', 'https://phantom.app/ul/browse/' + here + '?ref=' + encodeURIComponent(location.origin)]]) links.appendChild(el('a', { href, class: 'lv-w' }, name));
}

// ---- email sign-in for people new to crypto (Privy): a wallet made for them, and USDC bought by card
const isEmail = () => !!(S.w && S.w.info.uuid === 'privy');
let privyLib = null;
async function privy() {
  if (!privyLib) privyLib = import($('live').dataset.privy).then(() => window.__bcuPrivy).catch((e) => { privyLib = null; throw new Error('The email sign-in could not load. Check your connection and try again.'); });
  return privyLib;
}
async function emailIn() {
  if (S.busy) return; busy(true, 'Opening the sign-in…');
  try { const w = await (await privy()).connect(); say(''); await connect(w); }
  catch (e) { fail(e); } finally { busy(false); }
}
const LISTENING = new WeakSet(); // wallets this page already listens to (never write to a wallet's own object)
async function connect(w) {
  say('');
  S.w = w; S.provider = new BrowserProvider(w.provider, 'any');
  const accts = await S.provider.send('eth_requestAccounts', []);
  if (!accts.length) throw new Error('The wallet did not share an account.');
  if (w.provider.on && !LISTENING.has(w.provider)) { LISTENING.add(w.provider); const onChange = () => { if (S.w && S.w.provider === w.provider && !S.swapping) refresh().catch(fail); }; w.provider.on('accountsChanged', onChange); w.provider.on('chainChanged', onChange); }
  await refresh();
}
async function refresh() {
  S.provider = new BrowserProvider(S.w.provider, 'any');
  const accts = await S.provider.send('eth_accounts', []);
  if (!accts.length) { S.addr = null; return draw(); }
  S.signer = await S.provider.getSigner(); S.addr = getAddress(accts[0]);
  S.chain = Number((await S.provider.getNetwork()).chainId);
  S.approval = null;
  {
    const sale = new Contract(S.cfg.sale, SALE_ABI, baseRead());
    const until = Number(await sale.approvedUntil(S.addr));
    if (await sale.revoked(S.addr)) S.approval = { revoked: true };
    else if (until > Date.now() / 1000) S.approval = { onChain: true };
    else { try { const s = JSON.parse(localStorage.getItem('bcu-approval:' + S.cfg.sale + ':' + S.addr) || 'null'); if (s && s.expiry > Date.now() / 1000) S.approval = s; } catch { /* storage unavailable */ } }
  }
  await draw();
}
// Disconnect: ask the wallet to forget this site where it supports that (MetaMask and others do), then clear
// the page so another wallet or account can be connected.
async function disconnect() {
  const w = S.w;
  try { if (w) await w.provider.request({ method: 'wallet_revokePermissions', params: [{ eth_accounts: {} }] }); } catch { /* not every wallet supports it; the page still forgets the wallet */ }
  Object.assign(S, { w: null, provider: null, signer: null, addr: null, chain: null, approval: null });
  $('lvSteps').textContent = ''; say('');
  drawWallets(); await draw();
}
async function switchToBase() {
  try { await S.provider.send('wallet_switchEthereumChain', [{ chainId: '0x' + BASE.toString(16) }]); }
  catch (e) { if (e.code === 4902 || /unrecognized|not added/i.test(e.message || '')) await S.provider.send('wallet_addEthereumChain', [{ chainId: '0x2105', chainName: 'Base', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://mainnet.base.org'], blockExplorerUrls: ['https://basescan.org'] }]); else throw e; }
  await refresh();
}

// ---- sign-off
async function signOff() {
  const country = $('lvCountry').value, region = $('lvRegion').value;
  if (!country) return say('Choose the country you live in.');
  if (!$('lvTerms').checked) return say('Accept the purchase terms to continue.');
  if (!$('lvSanc').checked) return say('Confirm that you are not resident in a blocked country or region.');
  busy(true, 'Checking…');
  try {
    const r = await fetch('/api/approve', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ wallet: S.addr, country, region, accept: true, notSanctioned: true, termsVersion: S.cfg.termsVersion }) });
    const j = await r.json();
    if (!r.ok) return say(j.error || 'Sign-off did not go through. Try again.');
    S.approval = { expiry: j.expiry, sig: j.sig };
    try { localStorage.setItem('bcu-approval:' + S.cfg.sale + ':' + S.addr, JSON.stringify(S.approval)); } catch { /* fine */ }
    say('');
  } finally { busy(false); }
  await draw();
}

// ---- buying
const amount = () => { const v = $('lvAmt').value.replace(/,/g, '').trim(); if (!/^\d+(\.\d+)?$/.test(v) || Number(v) <= 0) throw new Error('Enter an amount, for example 250.'); return v; };
function step(text) { const li = el('li', {}, text); $('lvSteps').appendChild(li); return li; }
async function buy() {
  if (S.busy) return; say(''); $('lvSteps').textContent = '';
  let amt; try { amt = amount(); } catch (e) { return say(e.message); }
  busy(true, 'Waiting for your wallet…');
  try {
    const sale = new Contract(S.cfg.sale, SALE_ABI, S.signer);
    const [open, w] = await sale.currentWindow();
    if (!open) throw new Error('No round is open right now.');
    if (await sale.buysPaused()) throw new Error('Buying is paused. Nothing was sent. Try again later.');
    const expiry = S.approval.onChain ? 0 : S.approval.expiry, sig = S.approval.onChain ? '0x' : S.approval.sig;
    let tx;
    if (S.asset === 'USDC') {
      const value = parseUnits(amt, 6), token = new Contract(USDC, ERC20, S.signer);
      if ((await token.balanceOf(S.addr)) < value) throw new Error('This wallet holds less USDC on Base than that amount.');
      tx = await payUsdc(sale, value, w, expiry, sig);
    } else {
      const value = parseEther(amt);
      if ((await S.provider.getBalance(S.addr)) <= value) throw new Error('This wallet holds less ETH on Base than that amount plus the network fee.');
      const quote = (await new Contract(QUOTER, QUOTER_ABI, S.provider).quoteExactInputSingle.staticCall({ tokenIn: WETH, tokenOut: USDC, amountIn: value, fee: 500, sqrtPriceLimitX96: 0 }))[0];
      const min = (quote * 990n) / 1000n; // accept up to 1% less than the quote, otherwise the purchase fails and nothing is spent
      const s2 = step('Pay ' + amt + ' ETH (about ' + usd(quote) + ', at least ' + usd(min) + ') into round ' + (Number(w) + 1) + ': approve in your wallet…');
      tx = await sale.buyWithEth(min, expiry, sig, { value }); s2.textContent = 'Sent, waiting for Base…'; S._s = s2;
    }
    const rc = await tx.wait();
    S._s.textContent = 'Bought in round ' + (Number(w) + 1) + '. '; S._s.className = 'ok';
    S._s.appendChild(el('a', { href: 'https://basescan.org/tx/' + rc.hash, target: '_blank', rel: 'noopener' }, 'View on Basescan'));
    S.approval = { onChain: true };
  } catch (e) { fail(e); } finally { busy(false); }
  await draw();
}
async function buyCard() {
  if (S.busy) return; say(''); $('lvSteps').textContent = '';
  let amt; try { amt = amount(); } catch (e) { return say(e.message); }
  busy(true, 'Checking the round…');
  try {
    const sale = new Contract(S.cfg.sale, SALE_ABI, S.signer);
    const [open] = await sale.currentWindow();
    if (!open) throw new Error('No round is open right now.');
    if (await sale.buysPaused()) throw new Error('Buying is paused. Nothing was charged. Try again later.');
    const want = parseUnits(amt, 6), before = await usdcOnBase();
    if (before < want) {
      const s0 = step('Pay $' + Number(amt).toLocaleString('en-US') + ' by card in the window that opens…');
      try { await (await privy()).fund(S.addr, amt); }
      catch (e) { s0.textContent = 'The card window was closed.'; throw e.closed ? new Error('The card window was closed before the payment finished. If you were charged, the USDC will still arrive in this wallet and you can buy with it.') : e; }
      s0.textContent = 'Card payment done'; s0.className = 'ok';
      const s1 = step('Waiting for the USDC to arrive in your wallet. This usually takes a few minutes; keep this page open.');
      let now = before; const end = Date.now() + 45 * 60e3;
      while ((now = await usdcOnBase()) <= before) { if (Date.now() > end) throw new Error('The USDC has not arrived yet. It will reach this wallet when the card company sends it; come back and buy with USDC then.'); await sleep(8000); }
      s1.textContent = usd(now - before) + ' USDC arrived'; s1.className = 'ok';
    }
    // the card company's fee comes out of what arrives, so buy with what is there, up to the amount asked for
    const have = await usdcOnBase(), value = have < want ? have : want;
    if (value <= 0n) throw new Error('No USDC arrived in this wallet.');
    const [open2, w] = await sale.currentWindow();
    if (!open2) throw new Error('The round closed while the card payment went through. The USDC is in your wallet; buy with it when the next round opens.');
    const expiry = S.approval.onChain ? 0 : S.approval.expiry, sig = S.approval.onChain ? '0x' : S.approval.sig;
    const tx = await payUsdc(sale, value, w, expiry, sig);
    const rc = await tx.wait();
    S._s.textContent = 'Bought in round ' + (Number(w) + 1) + '. '; S._s.className = 'ok';
    S._s.appendChild(el('a', { href: 'https://basescan.org/tx/' + rc.hash, target: '_blank', rel: 'noopener' }, 'View on Basescan'));
    S.approval = { onChain: true };
  } catch (e) { fail(e); } finally { busy(false); }
  await draw();
}
async function payUsdc(sale, value, w, expiry, sig) {
  const token = new Contract(USDC, ERC20, S.signer);
  if ((await token.allowance(S.addr, S.cfg.sale)) < value) { const s1 = step('Allow the sale to take ' + usd(value) + ' USDC: ' + (isEmail() ? 'confirm in the window that opens…' : 'approve in your wallet…')); const a = await token.approve(S.cfg.sale, value); s1.textContent = 'Allowance sent, waiting for Base…'; await a.wait(); s1.textContent = 'USDC allowance set'; s1.className = 'ok'; }
  const s2 = step('Pay ' + usd(value) + ' into round ' + (Number(w) + 1) + ': ' + (isEmail() ? 'confirm in the window that opens…' : 'approve in your wallet…'));
  const tx = await sale.buyWithUsdc(value, expiry, sig); s2.textContent = 'Sent, waiting for Base…'; S._s = s2;
  return tx;
}

// ---- paying with another token: LI.FI finds a swap (and a bridge, from another network) into USDC on Base, in the
// buyer's own wallet; then the USDC buys in the round like any USDC purchase. Nothing about the sale changes.
const LIFI = 'https://li.quest/v1', MULTICALL = '0xcA11bde05977b3631167028862bE2a173976CA11';
const MC_ABI = ['function aggregate3((address target,bool allowFailure,bytes callData)[]) payable returns ((bool success,bytes returnData)[])', 'function getEthBalance(address) view returns (uint256)'];
const NATIVE = '0x0000000000000000000000000000000000000000';
const SWAP_FROM = [[8453, 'Base'], [1, 'Ethereum'], [42161, 'Arbitrum'], [10, 'Optimism'], [137, 'Polygon'], [56, 'BNB Chain'], [43114, 'Avalanche']];
// well-known tokens worth looking for in a wallet; anything else can be pasted by its address
const MAJOR = new Set('ETH WETH USDT USDC USDC.E DAI WBTC CBBTC BTCB BNB WBNB POL MATIC WPOL AVAX WAVAX ARB OP LINK UNI AAVE WSTETH CBETH RETH WEETH EURC USDE PYUSD USDS FDUSD TUSD FRAX GHO CRV LDO PEPE SHIB DEGEN AERO BRETT VIRTUAL TOSHI ZRO ENA EIGEN MORPHO COMP MKR SKY'.split(' '));
const SW = { chains: null, tokens: {}, held: [], tok: null, quote: null, timer: 0, n: 0 };
const lifi = async (path) => { const r = await fetch(LIFI + path); const j = await r.json().catch(() => ({})); if (!r.ok) throw new Error(j.message || 'The swap service did not answer. Try again.'); return j; };
const units = (v, d) => Number(formatUnits(v, d)).toLocaleString('en-US', { maximumFractionDigits: d > 8 ? 6 : d });
const dollars = (n) => '$' + Number(n).toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 });
async function swapChains() {
  if (!SW.chains) { const j = await lifi('/chains?chainTypes=EVM'); SW.chains = {}; for (const c of j.chains) SW.chains[c.id] = c; }
  return SW.chains;
}
const fromChain = () => Number($('lvFrom').value || BASE);
const readRpc = (id) => new JsonRpcProvider(id === BASE ? RPC : SW.chains[id].metamask.rpcUrls[0], id, { staticNetwork: true });
// the tokens this wallet holds on a network, among the well-known ones, most valuable first
async function loadHeld() {
  const id = fromChain(), n = ++SW.n, sel = $('lvTok');
  sel.textContent = ''; sel.appendChild(el('option', { value: '' }, 'Looking at this wallet…')); SW.tok = null; showQuote('');
  try {
    await swapChains();
    if (!SW.tokens[id]) SW.tokens[id] = (await lifi('/tokens?chains=' + id)).tokens[id] || [];
    let list = SW.tokens[id].filter((t) => t.verificationStatus === 'verified' && Number(t.priceUSD) > 0 && MAJOR.has((t.coinKey || t.symbol).toUpperCase()));
    if (id === BASE) list = list.filter((t) => t.address !== NATIVE && t.address.toLowerCase() !== USDC.toLowerCase()); // those two have their own buttons
    const mc = new Contract(MULTICALL, MC_ABI, readRpc(id)), erc = new Contract(USDC, ERC20).interface;
    const calls = list.map((t) => (t.address === NATIVE ? { target: MULTICALL, allowFailure: true, callData: mc.interface.encodeFunctionData('getEthBalance', [S.addr]) } : { target: t.address, allowFailure: true, callData: erc.encodeFunctionData('balanceOf', [S.addr]) }));
    const res = calls.length ? await mc.aggregate3.staticCall(calls) : [];
    if (n !== SW.n) return;
    SW.held = list.map((t, i) => ({ ...t, bal: res[i] && res[i].success && res[i].returnData.length >= 66 ? BigInt(res[i].returnData.slice(0, 66)) : 0n }))
      .filter((t) => t.bal > 0n).map((t) => ({ ...t, usd: Number(formatUnits(t.bal, t.decimals)) * Number(t.priceUSD) }))
      .filter((t) => t.usd >= 0.5).sort((a, b) => b.usd - a.usd);
  } catch (e) { if (n !== SW.n) return; SW.held = []; }
  sel.textContent = '';
  for (const t of SW.held) sel.appendChild(el('option', { value: t.address }, t.symbol + ' · ' + units(t.bal, t.decimals) + ' (' + dollars(t.usd) + ')'));
  if (!SW.held.length) sel.appendChild(el('option', { value: '' }, 'No well-known tokens found in this wallet on ' + chainName(id)));
  sel.appendChild(el('option', { value: 'paste' }, 'Another token: paste its address'));
  pickTok().catch(fail);
}
async function pickTok() {
  const v = $('lvTok').value; $('lvPasteRow').hidden = v !== 'paste'; SW.tok = null; showQuote('');
  if (v === 'paste') { const a = $('lvPaste').value.trim(); if (!/^0x[0-9a-fA-F]{40}$/.test(a)) return; const t = await lifi('/token?chain=' + fromChain() + '&token=' + a); if (t.verificationStatus === 'flagged') return showQuote('This token is flagged by the swap service\'s safety checks, so it cannot be used here.'); SW.tok = t; }
  else SW.tok = SW.held.find((t) => t.address === v) || null;
  $('lvUnit').textContent = SW.tok ? SW.tok.symbol : '';
  requote();
}
function showQuote(t) { $('lvQuote').textContent = t; }
function swapAmount() { const v = $('lvAmt').value.replace(/,/g, '').trim(); if (!SW.tok) throw new Error('Choose a token to pay with.'); if (!/^\d+(\.\d+)?$/.test(v) || Number(v) <= 0) throw new Error('Enter an amount of ' + SW.tok.symbol + '.'); return parseUnits(v, SW.tok.decimals); }
// a little of the payment can arrive as ETH on Base, for the purchase's network fee, when the wallet has none there
async function gasPart(id, tok) {
  if (id === BASE) return null;
  const eth = await new JsonRpcProvider(RPC, BASE, { staticNetwork: true }).getBalance(S.addr);
  if (eth >= 20000000000000n) return null; // 0.00002 ETH covers a purchase on Base many times over
  try { const g = await lifi('/gas/suggestion/' + BASE + '?fromChain=' + id + '&fromToken=' + tok.address); if (g.available && g.fromAmount) return { fromAmount: g.fromAmount, usd: g.recommended && g.recommended.amountUsd }; } catch { /* none offered */ }
  return { none: true };
}
async function getQuote(amountIn) {
  const id = fromChain(), q = new URLSearchParams({ fromChain: id, toChain: BASE, fromToken: SW.tok.address, toToken: USDC, fromAmount: amountIn.toString(), fromAddress: S.addr, toAddress: S.addr, slippage: '0.005', integrator: 'bitcomp' });
  const gas = await gasPart(id, SW.tok);
  if (gas && gas.fromAmount) q.set('fromAmountForGas', gas.fromAmount);
  const j = await lifi('/quote?' + q);
  return { ...j, gas };
}
function requote() {
  clearTimeout(SW.timer); SW.quote = null;
  if (S.asset !== 'ANY' || !SW.tok) return;
  let amt; try { amt = swapAmount(); } catch { return showQuote(''); }
  if (SW.tok.bal != null && amt > SW.tok.bal) return showQuote('This wallet holds ' + units(SW.tok.bal, SW.tok.decimals) + ' ' + SW.tok.symbol + ' on ' + chainName(fromChain()) + '.');
  showQuote('Finding the best swap…');
  const n = ++SW.n;
  SW.timer = setTimeout(async () => {
    try {
      const j = await getQuote(amt); if (n !== SW.n) return;
      SW.quote = j;
      const fees = (j.estimate.feeCosts || []).reduce((a, f) => a + Number(f.amountUSD || 0), 0) + (j.estimate.gasCosts || []).reduce((a, g) => a + Number(g.amountUSD || 0), 0);
      showQuote('About ' + usd(BigInt(j.estimate.toAmount)) + ' in USDC on Base, at least ' + usd(BigInt(j.estimate.toAmountMin)) + '. Swap fees and network costs about ' + dollars(fees) + ', through ' + (j.toolDetails ? j.toolDetails.name : j.tool) + '.' + (j.gas && j.gas.fromAmount ? ' A few cents of it arrives as ETH on Base, for the purchase\'s network fee.' : j.gas && j.gas.none ? ' This wallet also needs a little ETH on Base (a few cents) for the purchase\'s network fee.' : ''));
    } catch (e) { if (n === SW.n) showQuote(/no.*(route|quote)/i.test(e.message) ? 'No swap found for this token and amount. Try another amount or token.' : e.message); }
  }, 600);
}
async function goTo(id) {
  if (S.chain === id) return;
  const hex = '0x' + id.toString(16);
  try { await S.provider.send('wallet_switchEthereumChain', [{ chainId: hex }]); }
  catch (e) {
    if (!(e.code === 4902 || /unrecognized|not added/i.test(e.message || ''))) throw e;
    const m = id === BASE ? { chainName: 'Base', nativeCurrency: { name: 'Ether', symbol: 'ETH', decimals: 18 }, rpcUrls: ['https://mainnet.base.org'], blockExplorerUrls: ['https://basescan.org'] } : SW.chains[id].metamask;
    await S.provider.send('wallet_addEthereumChain', [{ chainId: hex, chainName: m.chainName, nativeCurrency: m.nativeCurrency, rpcUrls: m.rpcUrls, blockExplorerUrls: m.blockExplorerUrls }]);
  }
  S.provider = new BrowserProvider(S.w.provider, 'any'); S.signer = await S.provider.getSigner();
  S.chain = Number((await S.provider.getNetwork()).chainId);
  if (S.chain !== id) throw new Error('The wallet did not switch network. Switch it yourself and try again.');
}
const usdcOnBase = () => new Contract(USDC, ERC20, new JsonRpcProvider(RPC, BASE, { staticNetwork: true })).balanceOf(S.addr);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
async function buyAny() {
  if (S.busy) return; say(''); $('lvSteps').textContent = '';
  let amt; try { amt = swapAmount(); } catch (e) { return say(e.message); }
  const id = fromChain(), tok = SW.tok, name = chainName(id);
  busy(true, 'Checking the round…'); S.swapping = true;
  let got = 0n;
  try {
    // the round must be open, and the buyer signed off, before anything is swapped
    const readSale = new Contract(S.cfg.sale, SALE_ABI, new JsonRpcProvider(RPC, BASE, { staticNetwork: true }));
    const [open] = await readSale.currentWindow();
    if (!open) throw new Error('No round is open right now. Nothing was swapped.');
    if (await readSale.buysPaused()) throw new Error('Buying is paused. Nothing was swapped. Try again later.');
    if (S.chain !== id) { const s0 = step('Switch your wallet to ' + name + ': approve in your wallet…'); await goTo(id); s0.textContent = 'Wallet on ' + name; s0.className = 'ok'; }
    say('Getting a fresh swap price…', true);
    let q; try { q = await getQuote(amt); } catch (e) { throw new Error('No swap could be prepared for ' + units(amt, tok.decimals) + ' ' + tok.symbol + ' right now. With a small amount, the network fee can be more than the wallet holds. Try another amount or token. Nothing was swapped.'); }
    if (q.gas && q.gas.none) throw new Error('This wallet has no ETH on Base for the purchase\'s network fee (a few cents). Add a little ETH on Base, then try again. Nothing was swapped.');
    say('');
    if (tok.address !== NATIVE) {
      const t = new Contract(tok.address, ERC20, S.signer);
      if ((await t.balanceOf(S.addr)) < amt) throw new Error('This wallet holds less ' + tok.symbol + ' on ' + name + ' than that amount.');
      if ((await t.allowance(S.addr, q.estimate.approvalAddress)) < amt) { const s1 = step('Allow the swap to take ' + units(amt, tok.decimals) + ' ' + tok.symbol + ': approve in your wallet…'); const a = await t.approve(q.estimate.approvalAddress, amt); s1.textContent = 'Allowance sent, waiting for ' + name + '…'; await a.wait(); s1.textContent = tok.symbol + ' allowance set'; s1.className = 'ok'; }
    }
    const before = await usdcOnBase();
    const s2 = step('Swap ' + units(amt, tok.decimals) + ' ' + tok.symbol + ' for about ' + usd(BigInt(q.estimate.toAmount)) + ' USDC on Base: approve in your wallet…');
    const tr = q.transactionRequest;
    const stx = await S.signer.sendTransaction({ to: tr.to, data: tr.data, value: tr.value ? BigInt(tr.value) : 0n, ...(tr.gasLimit ? { gasLimit: BigInt(tr.gasLimit) } : {}) });
    s2.textContent = 'Swap sent, waiting for ' + name + '…';
    const src = await stx.wait();
    if (!src || src.status !== 1) throw new Error('The swap did not go through on ' + name + '. Nothing was bought.');
    if (id === BASE) got = (await usdcOnBase()) - before;
    else {
      s2.textContent = 'Swap sent. Waiting for the USDC to arrive on Base…';
      for (let i = 0; i < 180 && !got; i++) { // up to about 15 minutes
        await sleep(5000);
        let st = null; try { st = await lifi('/status?txHash=' + src.hash + '&fromChain=' + id + '&toChain=' + BASE); } catch { /* keep waiting */ }
        if (st && st.status === 'FAILED') throw new Error('The swap failed on its way to Base: ' + (st.substatusMessage || 'no reason given') + '. Whatever was not spent comes back to this wallet. Nothing was bought.');
        if (st && st.status === 'DONE' && st.substatus && st.substatus !== 'COMPLETED') throw new Error('The swap ended without delivering USDC on Base (' + (st.substatusMessage || st.substatus) + '). Check this wallet on Base. Nothing was bought.');
        const now = await usdcOnBase(); if (now > before && (!st || st.status === 'DONE' || now - before >= BigInt(q.estimate.toAmountMin))) got = now - before;
      }
      if (!got) throw new Error('The USDC has not reached Base yet. It may still be on its way: check this wallet on Base in a few minutes, then buy with Pay with USDC.');
    }
    if (got <= 0n) throw new Error('No USDC arrived from the swap. Check this wallet. Nothing was bought.');
    s2.textContent = 'Swapped: ' + usd(got) + ' USDC is in your wallet on Base'; s2.className = 'ok';
    if (S.chain !== BASE) { const s3 = step('Switch your wallet back to Base: approve in your wallet…'); await goTo(BASE); s3.textContent = 'Wallet on Base'; s3.className = 'ok'; }
    const sale = new Contract(S.cfg.sale, SALE_ABI, S.signer);
    const [open2, w] = await sale.currentWindow();
    if (!open2) throw new Error('The round closed while the swap ran. Your ' + usd(got) + ' USDC is in your wallet on Base; buy with Pay with USDC when the next round opens.');
    const expiry = S.approval.onChain ? 0 : S.approval.expiry, sig = S.approval.onChain ? '0x' : S.approval.sig;
    const tx = await payUsdc(sale, got, w, expiry, sig);
    const rc = await tx.wait();
    S._s.textContent = 'Bought in round ' + (Number(w) + 1) + '. '; S._s.className = 'ok';
    S._s.appendChild(el('a', { href: 'https://basescan.org/tx/' + rc.hash, target: '_blank', rel: 'noopener' }, 'View on Basescan'));
    S.approval = { onChain: true };
  } catch (e) {
    fail(e);
    if (got > 0n) { const m = $('lvMsg'); m.textContent += ' Your swap went through: ' + usd(got) + ' USDC is in your wallet on Base. Choose Pay with USDC to buy with it.'; }
  } finally { S.swapping = false; busy(false); }
  await refresh();
}

const baseRead = () => new JsonRpcProvider(RPC, BASE, { staticNetwork: true });
const chainName = (id) => (SWAP_FROM.find(([c]) => c === id) || [0, SW.chains && SW.chains[id] ? SW.chains[id].name : 'network ' + id])[1];
async function claim() {
  if (S.busy) return; say(''); busy(true, 'Waiting for your wallet…');
  try { const sale = new Contract(S.cfg.sale, SALE_ABI, S.signer); const tx = await sale.claim(S.claimable); await tx.wait(); say('Claimed. The BCU is in your wallet.', true); }
  catch (e) { fail(e); } finally { busy(false); }
  await draw();
}

// ---- drawing
function say(t, good) { const m = $('lvMsg'); m.textContent = t || ''; m.className = 'lv-msg' + (good ? ' ok' : ''); }
function fail(e) {
  const raw = (e && (e.reason || (e.info && e.info.error && e.info.error.message) || e.shortMessage || e.message)) || 'Something went wrong.';
  const name = e && e.revert && e.revert.name;
  const map = { NotApproved: 'This wallet is not approved to buy. Complete the sign-off first.', ApprovalExpired: 'Your approval has expired. Complete the sign-off again.', Paused: 'Buying is paused. Nothing was sent.', NotOpen: 'No round is open right now.', SwapShort: 'The ETH price moved before your purchase landed, so it was cancelled. Nothing was spent except the network fee. Try again.', OverCap: 'That is more than one wallet may pay into a single round.', NothingToClaim: 'There is nothing to claim yet.' };
  say(e && (e.code === 'ACTION_REJECTED' || e.code === 4001 || /user (rejected|exited|denied|closed)/i.test(raw)) ? 'You declined in the wallet. Nothing was sent.' : map[name] || (/insufficient funds/i.test(raw) ? 'This wallet does not hold enough ETH on Base for the network fee.' : raw));
}
function busy(on, label) { S.busy = on; for (const id of ['lvBuy', 'lvSign', 'lvClaim', 'lvSwitch', 'lvEmail']) if ($(id)) $(id).disabled = on; if (on && label) say(label, true); }
async function draw() {
  if (S.swapping) return;
  const connected = !!S.addr, onBase = S.chain === BASE, swapNet = SWAP_FROM.some(([c]) => c === S.chain);
  const canBuy = connected && S.approval && !S.approval.revoked && (onBase || swapNet);
  $('lvConnect').hidden = connected; $('lvWho').hidden = !connected;
  $('lvNet').hidden = !connected || onBase; $('lvSignBox').hidden = !(connected && (onBase || swapNet) && !S.approval);
  $('lvBuyBox').hidden = !canBuy; $('lvMine').hidden = !(connected && onBase);
  if (!connected) return;
  $('lvWhoTxt').textContent = (isEmail() ? 'Your email wallet' : S.w.info.name) + ' · ' + short(S.addr) + ' · ' + chainName(S.chain);
  // off Base, only a swap can pay: USDC and ETH on Base need the wallet on Base
  for (const b of document.querySelectorAll('#lvBuyBox [data-asset]')) b.hidden = isEmail() ? !['CARD', 'USDC'].includes(b.dataset.asset) : (b.dataset.asset === 'CARD' || (!onBase && b.dataset.asset !== 'ANY'));
  if (isEmail() && !['CARD', 'USDC'].includes(S.asset)) document.querySelector('#lvBuyBox [data-asset=CARD]').click();
  if (!isEmail() && S.asset === 'CARD') document.querySelector('#lvBuyBox [data-asset=USDC]').click();
  $('lvSwitch').classList.toggle('alt', swapNet && !onBase);
  if (!onBase) {
    $('lvNetMsg').textContent = swapNet ? 'Your wallet is on ' + chainName(S.chain) + '. Pay with a token from there below: it is swapped to USDC on Base first. To pay with USDC or ETH on Base, switch to Base.' : 'The sale runs on Base. Switch your wallet to Base to buy.';
    if (canBuy && (S.asset !== 'ANY' || fromChain() !== S.chain)) { $('lvFrom').value = String(S.chain); document.querySelector('#lvBuyBox [data-asset=ANY]').click(); }
  }
  if (!onBase && !canBuy) return;
  if (S.approval && S.approval.revoked) return say('This wallet is not able to buy in the sale.');
  const sale = new Contract(S.cfg.sale, SALE_ABI, baseRead());
  const [open, w] = await sale.currentWindow(), start = Number(await sale.startTime());
  $('lvBuy').disabled = !open || S.busy;
  $('lvState').textContent = open ? 'Round ' + (Number(w) + 1) + ' is open. ' + usd(await sale.totalIn(w)) + ' in this round so far.' : Date.now() / 1000 < start ? 'The first round opens ' + new Date(start * 1000).toLocaleString() + '.' : 'No round is open right now.';
  const rb = baseRead(), token = new Contract(USDC, ERC20, rb);
  $('lvBal').textContent = 'In this wallet on Base: ' + usd(await token.balanceOf(S.addr)) + ' USDC, ' + Number(formatEther(await rb.getBalance(S.addr))).toFixed(4) + ' ETH';
  // my purchases: the open window, and anything finished and unclaimed (looks back 40 windows)
  const done = Number(await sale.nextToFinalize()), from = Math.max(0, done - 40); let lines = [], claimable = [], total = 0n;
  if (open) { const mine = await sale.contributed(w, S.addr); if (mine > 0n) lines.push('Round ' + (Number(w) + 1) + ' (open): you paid ' + usd(mine)); }
  for (let i = from; i < done; i++) { const a = await sale.allocation(i, S.addr); if (a > 0n && !(await sale.claimed(i, S.addr))) { claimable.push(i); total += a; } }
  S.claimable = claimable;
  $('lvMineTxt').textContent = lines.concat(claimable.length ? ['Ready to claim: ' + bcu(total) + ' BCU from ' + claimable.length + (claimable.length === 1 ? ' round' : ' rounds')] : []).join(' · ') || 'No purchases from this wallet yet.';
  $('lvClaim').hidden = !claimable.length;
}

// ---- live figures for the whole portal (header, price, orders, charts). Read-only, no wallet needed.
// Closed sales never change, so their totals are kept in this browser between visits.
const RPC = T.rpc || 'https://mainnet.base.org';
// Base's own endpoint will not search event logs, so the transaction behind each order is found through a second
// public endpoint that does. If it fails, orders still show, without their transaction link.
const LOGS_RPC = T.logsRpc || 'https://base-rpc.publicnode.com';
const CONTRIBUTED = '0x611ce9c70988dfa20af518b2da9c61b3e1a6c8f9d7cda710ad4995e580084bb3';
const txs = { scanned: 0, logs: [], eth: {} }; // logs of the open sale, oldest first: { hash, block, index, amount, viaEth }
async function orderTxs(saleAddr, w, ws, need) {
  const lp = new JsonRpcProvider(LOGS_RPC, BASE, { staticNetwork: true, batchMaxCount: 4 });
  const head = await lp.getBlockNumber();
  const topicW = '0x' + BigInt(w).toString(16).padStart(64, '0');
  if (txs.w !== w) { txs.w = w; txs.logs = []; txs.scanned = 0; }
  if (!txs.spb) { // seconds per block, measured (Base makes a block every 0.2 s, not 2 s as it once did)
    const [hb, pb] = await Promise.all([lp.getBlock(head), lp.getBlock(head - 5000)]);
    txs.spb = hb && pb && hb.timestamp > pb.timestamp ? (hb.timestamp - pb.timestamp) / 5000 : 0.2;
  }
  const startGuess = Math.max(0, head - Math.ceil((Date.now() - ws) / 1000 / txs.spb) - 3000);
  const grab = async (from, to) => (await lp.getLogs({ address: saleAddr, topics: [CONTRIBUTED, topicW], fromBlock: from, toBlock: to })).map((l) => ({ hash: l.transactionHash, block: l.blockNumber, index: l.index, amount: BigInt('0x' + l.data.slice(2, 66)), viaEth: BigInt('0x' + l.data.slice(66, 130)) === 1n }));
  if (!txs.scanned) { // first look: walk back from the newest block until enough orders are found or the sale's start is reached
    let to = head, found = [];
    while (to > startGuess && found.length < need) { const from = Math.max(startGuess, to - 45000); found = (await grab(from, to)).concat(found); to = from - 1; }
    txs.logs = found; txs.scanned = head;
  } else if (head > txs.scanned) { txs.logs = txs.logs.concat(await grab(txs.scanned + 1, head)); txs.scanned = head; }
  txs.logs.sort((a, b) => a.block - b.block || a.index - b.index);
  for (const l of txs.logs.slice(-40)) if (l.viaEth && txs.eth[l.hash] === undefined) { const t = await lp.getTransaction(l.hash); txs.eth[l.hash] = t ? Number(formatEther(t.value)).toFixed(4) : null; }
  return txs.logs;
}
const n6 = (v) => Number(v) / 1e6, n18 = (v) => Number(v / 10n ** 12n) / 1e6;
async function feedLoop() {
  const portal = window.bitcompPortal; if (!portal) return;
  const ro = new JsonRpcProvider(RPC, BASE, { staticNetwork: true, batchMaxCount: 8 });
  const sale = new Contract(S.cfg.sale, SALE_ABI, ro);
  const start = Number(await sale.startTime()) * 1000;
  const key = 'bcu-closed:' + S.cfg.sale;
  let closed = {}; try { closed = JSON.parse(localStorage.getItem(key) || '{}'); } catch { /* fine */ }
  const save = () => { try { localStorage.setItem(key, JSON.stringify(closed)); } catch { /* fine */ } };
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  let filling = false;
  async function fillClosed(upTo, finalized) { // totals of closed sales, a few at a time to stay inside the public endpoint's limits
    if (filling) return; filling = true;
    try {
      for (let k = 0; k < upTo; k++) {
        const c = closed[k];
        if (c && (c.s || k >= finalized)) continue;
        const [t, sup] = await Promise.all([sale.totalIn(k), k < finalized ? sale.supplyOf(k) : Promise.resolve(0n)]);
        closed[k] = { t: n6(t), s: sup > 0n ? n18(sup) : 0 };
        if (k % 8 === 7) { save(); await wait(400); }
      }
      save();
    } finally { filling = false; }
  }
  async function once() {
    const now = Date.now();
    if (now < start) { portal.feed({ start, open: false }); return; }
    const [[open, wb], finalized, carry, owed, paid] = await Promise.all([sale.currentWindow(), sale.nextToFinalize(), sale.carry(), sale.creditOwed(), sale.creditPaid()]);
    const i = Number(wb), fin = Number(finalized);
    const [sentB, count, recent, base] = await Promise.all([sale.totalIn(wb), sale.ordersIn(wb), sale.recentOrders(64), sale.baseSupply(wb)]);
    fillClosed(i, fin).then(() => portal.feed(build()), () => {});
    const sent = n6(sentB), supplyNow = n18(base) + (fin === i ? n18(carry) : 0);
    const ws = start + (i === 0 ? 0 : (120 + (i - 1) * 23) * 3600e3), wl = (i === 0 ? 120 : 23) * 3600e3;
    // orders in this sale, newest first, with the price for everyone just after each one
    let run = sent; const tape = [], pts = [[Math.min(1, (now - ws) / wl), sent]];
    let logs = []; try { logs = await orderTxs(S.cfg.sale, i, ws, Math.min(40, Number(count))); } catch (e) { console.warn('order transactions:', e.shortMessage || e.message); }
    let li = logs.length - 1;
    for (const o of recent) {
      if (Number(o.window) !== i) break;
      const amt = n6(o.amount), t = Number(o.time) * 1000;
      const l = li >= 0 && logs[li].amount === o.amount ? logs[li--] : null; // newest order matches the newest log of this sale
      tape.push({ t, tx: l ? l.hash : null, eth: l && l.viaEth ? txs.eth[l.hash] : null, amt, price: run / supplyNow, you: !!(S.addr && getAddress(o.buyer) === S.addr) });
      pts.unshift([Math.max(0, (t - ws) / wl), run]); run -= amt; pts.unshift([Math.max(0, (t - ws) / wl), run]);
    }
    if (Number(count) <= tape.length) pts.unshift([0, 0]);
    function build() {
      const totals = {}, supply = {};
      for (const k in closed) { totals[k] = closed[k].t; if (closed[k].s) supply[k] = closed[k].s; }
      supply[i] = supplyNow;
      return { start, open, i, sent, count: Number(count), hist: pts, tape: tape.slice(0, 40), totals, supply, credit: { owed: n6(owed), paid: n6(paid) } };
    }
    portal.feed(build());
  }
  for (;;) {
    try { await once(); } catch (e) { console.warn('live figures:', e.shortMessage || e.message); }
    await wait(document.hidden ? 30000 : 8000);
  }
}

async function init() {
  const root = $('live'); if (!root) return;
  let cfg = T.cfg;
  if (!cfg) { try { cfg = await (await fetch('/api/approve')).json(); } catch { return; } }
  // branch previews (<branch>.lathe-site.pages.dev) have no sale settings of their own: show the live sale read-only,
  // so a layout can be checked against real figures. Signing off cannot work there, so nobody can buy from a preview.
  if (cfg && !cfg.open && /\.lathe-site\.pages\.dev$/.test(location.hostname)) cfg = { ...cfg, open: true, sale: '0xDBbaE6E34ACBDE33A97e01eeD317b4c1abe86BA3', chainId: 8453 };
  if (!cfg || !cfg.open || !cfg.sale) return; // not deployed yet: the portal keeps its registration ticket
  S.cfg = cfg; root.hidden = false; document.documentElement.classList.add('sale-live');
  const sel = $('lvCountry'); sel.appendChild(el('option', { value: '' }, 'Choose…')); for (const [c, n] of [...COUNTRIES].sort((a, b) => a[1].localeCompare(b[1]))) sel.appendChild(el('option', { value: c }, n));
  const reg = $('lvRegion'); for (const [c, n] of [['', 'Another region of Ukraine'], ['43', 'Crimea'], ['40', 'Sevastopol'], ['14', 'Donetsk region'], ['09', 'Luhansk region']]) reg.appendChild(el('option', { value: c }, n));
  sel.addEventListener('change', () => { $('lvRegionRow').hidden = sel.value !== 'UA'; });
  const box = $('lvTermsBox');
  const read = () => { if (box.clientHeight > 0 && box.scrollHeight > box.clientHeight && box.scrollTop + box.clientHeight >= box.scrollHeight - 8) { $('lvTerms').disabled = false; $('lvTermsHint').hidden = true; } };
  fetch('/b/terms-' + cfg.termsVersion + '.html').then((r) => { if (!r.ok) throw 0; return r.text(); }).then((t) => { box.innerHTML = t; read(); }).catch(() => { box.textContent = 'The purchase terms could not be loaded. Reload the page.'; });
  box.addEventListener('scroll', read);
  $('lvSign').addEventListener('click', () => signOff().catch(fail));
  $('lvBuy').addEventListener('click', () => (S.asset === 'ANY' ? buyAny() : S.asset === 'CARD' ? buyCard() : buy()));
  $('lvEmail').addEventListener('click', () => emailIn());
  $('lvClaim').addEventListener('click', () => claim());
  $('lvSwitch').addEventListener('click', () => switchToBase().catch(fail));
  $('lvOut').addEventListener('click', () => disconnect().catch(fail));
  for (const b of root.querySelectorAll('[data-asset]')) b.addEventListener('click', () => {
    S.asset = b.dataset.asset; for (const x of root.querySelectorAll('[data-asset]')) x.classList.toggle('on', x === b);
    const any = S.asset === 'ANY', card = S.asset === 'CARD'; $('lvAny').hidden = !any; $('lvQuote').hidden = !any; $('lvEst').hidden = any; root.querySelector('.lv-anynote').hidden = !any; root.querySelector('.lv-cardnote').hidden = !card;
    $('lvBuy').textContent = any ? 'Swap and buy BCU' : card ? 'Pay by card and buy BCU' : 'Buy BCU';
    if (any) { $('lvAmt').value = ''; $('lvAmt').placeholder = 'Amount'; $('lvUnit').textContent = ''; if (S.addr) loadHeld(); }
    else { $('lvUnit').textContent = card ? 'USD' : S.asset; $('lvAmt').value = S.asset === 'ETH' ? '0.1' : card ? '100' : '250'; }
  });
  const from = $('lvFrom'); for (const [id, n] of SWAP_FROM) from.appendChild(el('option', { value: id }, n));
  from.addEventListener('change', () => loadHeld());
  $('lvTok').addEventListener('change', () => pickTok().catch(fail));
  $('lvPaste').addEventListener('input', () => pickTok().catch((e) => showQuote(e.message)));
  $('lvAmt').addEventListener('input', requote);
  discover();
  feedLoop();
}
init();
