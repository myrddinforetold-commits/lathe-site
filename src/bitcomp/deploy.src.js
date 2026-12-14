// The mainnet deployment page for the BCU sale. The Deployer wallet signs each transaction in the wallet
// app; no key is ever on this page. Bundled into /b/deploy.js by build-deploy.mjs.
import { BrowserProvider, JsonRpcProvider, ContractFactory, Contract, getCreateAddress, parseUnits, formatEther, getAddress } from 'ethers';
import C from './abi/contracts.json';

const LOCAL = ['localhost', '127.0.0.1'].includes(location.hostname);
const CFG = {
  chainId: 8453,
  deployer: '0xf9f70482261EA91f558B92a7f7EFaF52b6Cc0C4A',
  proceeds: '0xAE67B077c37Ae2D709F3a843545C1708903543CB',
  council: '0x76835e749656158a0f3CCEDC29e7000e59CfF73D',
  latheBuyer: '0x33ce40b33A1C28acb46A5DAd1b12147f0f445336',
  registrar: '0xCf26B855eE6A526B71839BDfE78F66A9d8b87cfA',
  poster: '0x828d063A46A46Eb474c11D2F3ba9C8B89B53e47d',
  usdc: '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913',
  router: '0x2626664c2603336E57B271c5C0b26F421741e481',
  weth: '0x4200000000000000000000000000000000000006',
  poolFee: 500,
  ...(LOCAL && window.__DEPLOY_TEST ? window.__DEPLOY_TEST : {}), // rehearsal on a local copy of Base only
};
const $ = (id) => document.getElementById(id);
const log = (t, cls) => { const li = document.createElement('li'); li.textContent = t; if (cls) li.className = cls; $('log').appendChild(li); li.scrollIntoView({ block: 'nearest' }); return li; };
const short = (a) => a.slice(0, 6) + '…' + a.slice(-4);
let provider, signer, eth;

// Every installed wallet announces itself (EIP-6963). The page lists them all and the person picks one.
const WALLETS = [];
function listen() {
  window.addEventListener('eip6963:announceProvider', (e) => { if (!WALLETS.find((w) => w.info.uuid === e.detail.info.uuid)) { WALLETS.push(e.detail); drawWallets(); } });
  window.dispatchEvent(new Event('eip6963:requestProvider'));
  setTimeout(() => { if (!WALLETS.length && window.ethereum) { WALLETS.push({ info: { uuid: 'legacy', name: 'Browser wallet', icon: '' }, provider: window.ethereum }); } drawWallets(); }, 500);
}
function drawWallets() {
  const box = $('wallets'); box.textContent = '';
  for (const w of WALLETS) {
    const b = document.createElement('button'); b.type = 'button'; b.className = 'quiet wbtn';
    if (w.info.icon && /^data:image\//.test(w.info.icon)) { const img = document.createElement('img'); img.src = w.info.icon; img.alt = ''; img.width = 20; img.height = 20; b.appendChild(img); }
    b.appendChild(document.createTextNode(w.info.name));
    b.addEventListener('click', () => connect(w).catch((e) => { $('err').textContent = e.shortMessage || e.message; }));
    box.appendChild(b);
  }
  $('nowallet').hidden = WALLETS.length > 0;
}

async function connect(w) {
  $('err').textContent = '';
  eth = w.provider; const walletName = w.info.name; // the wallet's announcement is frozen: never write to it
  provider = new BrowserProvider(eth, 'any');
  await provider.send('eth_requestAccounts', []);
  let net = await provider.getNetwork();
  if (Number(net.chainId) !== CFG.chainId) {
    try { await provider.send('wallet_switchEthereumChain', [{ chainId: '0x' + CFG.chainId.toString(16) }]); } catch { /* shown below */ }
    net = await provider.getNetwork();
  }
  signer = await provider.getSigner();
  const addr = await signer.getAddress();
  const bal = await provider.getBalance(addr);
  $('wallet').textContent = `${walletName}: ${addr}, ${Number(formatEther(bal)).toFixed(5)} ETH, network ${Number(net.chainId) === 8453 ? 'Base' : 'chain ' + net.chainId}`;
  const problems = [];
  if (Number(net.chainId) !== CFG.chainId) problems.push('Switch the wallet to the Base network.');
  if (getAddress(addr) !== getAddress(CFG.deployer)) problems.push(`Switch the wallet to the Deployer account, ${CFG.deployer}. The connected account is a different one.`);
  $('err').textContent = problems.join(' ');
  $('go').disabled = problems.length > 0;
}

function startTime() {
  const v = $('start').value;
  const t = Math.floor(new Date(v).getTime() / 1000);
  if (!v || !Number.isFinite(t)) throw new Error('Set the opening date and time.');
  if (t < Date.now() / 1000 + 600) throw new Error('The opening time must be at least 10 minutes from now, so the deployment finishes before the sale opens.');
  return t;
}
function showStart() {
  try { const t = startTime(); $('startNote').textContent = `Opens ${new Date(t * 1000).toUTCString()}. The opening window closes ${new Date((t + 5 * 86400) * 1000).toUTCString()}. This cannot be changed after deployment.`; }
  catch (e) { $('startNote').textContent = e.message; }
}

async function deploy() {
  $('err').textContent = '';
  let start;
  try { start = startTime(); } catch (e) { $('err').textContent = e.message; return; }
  if (!$('sure').checked) { $('err').textContent = 'Tick the box to confirm the opening time and addresses.'; return; }
  $('go').disabled = true; $('start').disabled = true;
  try {
    const from = await signer.getAddress();
    const readOnly = new JsonRpcProvider(LOCAL && window.__DEPLOY_TEST && window.__DEPLOY_TEST.rpc ? window.__DEPLOY_TEST.rpc : 'https://mainnet.base.org', CFG.chainId, { staticNetwork: true });
    const n0 = await readOnly.getTransactionCount(from, 'latest');
    const at = (i) => getCreateAddress({ from, nonce: n0 + i });
    const want = { adapter: at(0), token: at(1), sale: at(2), fund: at(3), pool: at(4), rewards: at(5) };
    const plan = [
      ['adapter', 'ETH converter', C.UniswapV3EthToUsdc, [CFG.router, CFG.weth, CFG.usdc, CFG.poolFee]],
      ['token', 'BCU token', C.BCUToken, [want.sale, want.pool, want.fund, CFG.council]],
      ['sale', 'Sale', C.BCUSale, [CFG.usdc, want.token, CFG.proceeds, want.adapter, CFG.registrar, CFG.council, start, 0, CFG.latheBuyer]],
      ['fund', 'Customer fund', C.CustomerFund, [want.token, CFG.council, CFG.latheBuyer, start]],
      ['pool', 'Genesis pool', C.GenesisPool, [want.token, CFG.council]],
      ['rewards', 'Provider rewards', C.BCURewards, [want.token, CFG.council, CFG.poster, parseUnits('410958', 18), 12 * 3600]],
    ];
    const got = {};
    for (let i = 0; i < plan.length; i++) {
      const [key, label, art, args] = plan[i];
      const li = log(`${i + 1} of ${plan.length}  ${label}: approve in your wallet…`);
      // The page works out the gas itself through Base's public endpoint, so the wallet only has to sign and send.
      const factory = new ContractFactory(art.abi, art.bytecode, signer);
      const txReq = await factory.getDeployTransaction(...args);
      let gasLimit;
      try { gasLimit = ((await readOnly.estimateGas({ ...txReq, from })) * 125n) / 100n; } catch { gasLimit = undefined; }
      const fee = await readOnly.getFeeData();
      const fees = fee.maxFeePerGas ? { maxFeePerGas: fee.maxFeePerGas * 2n, maxPriorityFeePerGas: fee.maxPriorityFeePerGas || 1000000n } : {};
      const hash = await signer.sendUncheckedTransaction({ ...txReq, ...(gasLimit ? { gasLimit } : {}), ...fees });
      li.textContent = `${i + 1} of ${plan.length}  ${label}: sent (${hash.slice(0, 10)}…), waiting for Base…`;
      const rc = await readOnly.waitForTransaction(hash, 1, 300000);
      if (!rc || rc.status !== 1) throw new Error(`${label} failed or was not seen on Base (transaction ${hash}). Stop here and tell Claude.`);
      const c = new Contract(rc.contractAddress, art.abi, provider);
      got[key] = await c.getAddress();
      if (got[key] !== want[key]) throw new Error(`${label} landed at ${got[key]}, not the expected ${want[key]}. Stop here and tell Claude.`);
      li.textContent = `${i + 1} of ${plan.length}  ${label}: ${got[key]}`; li.className = 'ok';
    }
    // read back what matters
    const token = new Contract(got.token, C.BCUToken.abi, provider), sale = new Contract(got.sale, C.BCUSale.abi, provider);
    const e18 = (n) => parseUnits(String(n), 18);
    const checks = [
      ['Token is named Bitcomp, symbol BCU', (await token.name()) === 'Bitcomp' && (await token.symbol()) === 'BCU'],
      ['Total supply is 1,000,000,000 BCU', (await token.totalSupply()) === e18(1_000_000_000)],
      ['Sale holds 891,000,000 BCU', (await token.balanceOf(got.sale)) === e18(891_000_000)],
      ['Customer fund holds 100,000,000 BCU', (await token.balanceOf(got.fund)) === e18(100_000_000)],
      ['Genesis pool holds 9,000,000 BCU', (await token.balanceOf(got.pool)) === e18(9_000_000)],
      ['Sale pays into the Proceeds Safe', getAddress(await sale.proceeds()) === getAddress(CFG.proceeds)],
      ['Sale names Lathe\'s buying wallet', getAddress(await sale.creditBuyer()) === getAddress(CFG.latheBuyer)],
      ['Sale opens at the chosen time', Number(await sale.startTime()) === start],
    ];
    for (const [t, ok] of checks) log((ok ? 'PASS  ' : 'FAIL  ') + t, ok ? 'ok' : 'bad');
    const out = { network: 'base', chainId: CFG.chainId, startTime: start, usdc: CFG.usdc, ethSwapper: got.adapter, registrar: CFG.registrar, council: CFG.council, proceeds: CFG.proceeds, latheBuyer: CFG.latheBuyer, poster: CFG.poster, token: got.token, sale: got.sale, fund: got.fund, pool: got.pool, rewards: got.rewards };
    $('out').value = JSON.stringify(out, null, 2); $('done').hidden = false;
    log(checks.every((c) => c[1]) ? 'Deployed. Copy the box below and paste it to Claude.' : 'Deployed, but a check failed. Copy the box below and paste it to Claude before doing anything else.', checks.every((c) => c[1]) ? 'ok' : 'bad');
  } catch (e) {
    const msg = e.code === 'ACTION_REJECTED' || e.code === 4001 ? 'You declined a transaction in the wallet. Nothing further was sent. Reload the page to start again; contracts already deployed in this attempt are abandoned.' : (() => { const raw = (e.info && e.info.error && e.info.error.message) || (e.error && e.error.message) || e.shortMessage || e.message || ''; return /network error|failed to fetch|timeout/i.test(raw) ? 'The wallet could not reach the Base network (' + raw + '). Check the wallet is on Base and connected, then reload this page and start again. Tell Claude how many steps above are ticked.' : /enough funds|insufficient funds/i.test(raw + ' ' + (e.message || '')) ? 'The Deployer does not hold enough ETH for this step. Add ETH on Base to the Deployer, reload the page and start again.' : (raw || 'The wallet returned an error.') + ' Nothing further was sent.'; })();
    log(msg, 'bad'); $('err').textContent = msg;
  }
}

function init() {
  for (const [k, label] of [['deployer', 'Deployer'], ['proceeds', 'Proceeds Safe'], ['council', 'Council Safe'], ['latheBuyer', 'Lathe buying wallet'], ['registrar', 'Registrar'], ['poster', 'Rewards poster'], ['usdc', 'USDC (Circle, Base)'], ['router', 'Uniswap router']]) {
    const tr = document.createElement('tr'); tr.innerHTML = `<th scope="row">${label}</th><td>${CFG[k]}</td>`; $('roles').appendChild(tr);
  }
  const d = new Date(Date.now() + 3600e3); d.setMinutes(0, 0, 0); d.setHours(d.getHours() + 1);
  $('start').value = new Date(d.getTime() - d.getTimezoneOffset() * 60000).toISOString().slice(0, 16);
  $('start').addEventListener('input', showStart); showStart();
  listen();
  $('go').addEventListener('click', deploy);
  $('copy').addEventListener('click', async () => { await navigator.clipboard.writeText($('out').value); $('copy').textContent = 'Copied'; });
}
init();
