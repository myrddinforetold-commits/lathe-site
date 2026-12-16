// Card payments for people new to crypto: a Privy sign-in (email or whatever the Privy dashboard allows) that
// gives the buyer a wallet, and a card onramp that puts USDC on Base into it. Loaded only when someone picks
// "Sign in with email" on the sale page, so wallet users never download it.
//
// The sale page talks to this through window.__bcuPrivy:
//   connect()      -> { info, provider }  an EIP-1193 provider for the buyer's Privy wallet, usable like any wallet
//   fund(addr, $)  -> opens the card onramp for USDC on Base to that address
//   logout()
//   identity()     -> signs in (email) if needed and returns the Privy identity token, for the referrals page
// Transactions the page sends through the provider go through Privy's own send, with gas sponsorship asked for,
// so a buyer who only has USDC can still pay the network fee.
import React, { useRef } from 'react';
import { createRoot } from 'react-dom/client';
import { PrivyProvider, usePrivy, useLogin, useWallets, useCreateWallet, useSendTransaction, useAddFunds, useFundWallet, useLogout, getIdentityToken } from '@privy-io/react-auth';
import { base } from 'viem/chains';

const APP_ID = 'cmxp1qeas00mr0hlhi6wkiphb';
const USDC = '0x833589fCD6eDb6E08f4c7C32D4f71b54bdA02913';
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const live = { ready: false, authenticated: false, wallets: [], fns: {} };
let pendingLogin = null;

function Bridge() {
  const { ready, authenticated } = usePrivy();
  const { wallets } = useWallets();
  const { login } = useLogin({
    onComplete: () => { if (pendingLogin) { pendingLogin.resolve(); pendingLogin = null; } },
    onError: (e) => { if (pendingLogin) { pendingLogin.reject(new Error(e === 'exited_auth_flow' ? 'Sign-in was closed before it finished.' : 'Sign-in did not go through (' + e + ').')); pendingLogin = null; } },
  });
  const { createWallet } = useCreateWallet();
  const { sendTransaction } = useSendTransaction();
  const { addFunds } = useAddFunds();
  const { fundWallet } = useFundWallet();
  const { logout } = useLogout();
  const ref = useRef(live);
  Object.assign(ref.current, { ready, authenticated, wallets });
  Object.assign(ref.current.fns, { login, createWallet, sendTransaction, addFunds, fundWallet, logout });
  return null;
}

async function until(test, ms, what) {
  const end = Date.now() + ms;
  while (Date.now() < end) { const v = test(); if (v) return v; await sleep(150); }
  throw new Error(what);
}

let mounted = null;
function mount() {
  if (mounted) return mounted;
  const host = document.createElement('div'); host.id = 'bcuPrivy'; document.body.appendChild(host);
  // the referrals page sets window.__bcuPrivyOpts to sign in by email only, with its own wording
  const o = window.__bcuPrivyOpts || {};
  createRoot(host).render(
    <PrivyProvider appId={APP_ID} config={{
      // wallets connect directly on the sale page; this sign-in is only for people without one
      loginMethods: o.loginMethods || ['email', 'sms'],
      appearance: { theme: 'dark', accentColor: '#F0C25A', landingHeader: o.header || 'Sign in to buy BCU', loginMessage: o.message || 'We create a wallet for you. No app or extension needed.', showWalletLoginFirst: false, walletChainType: 'ethereum-only' },
      embeddedWallets: { ethereum: { createOnLogin: 'users-without-wallets' }, showWalletUIs: true },
      defaultChain: base,
      supportedChains: [base],
    }}>
      <Bridge />
    </PrivyProvider>,
  );
  mounted = until(() => live.ready, 20000, 'The sign-in service did not load. Check your connection and try again.');
  return mounted;
}

const embedded = () => live.wallets.find((w) => w.walletClientType === 'privy');

async function connect() {
  await mount();
  if (!live.authenticated) {
    await new Promise((resolve, reject) => { pendingLogin = { resolve, reject }; live.fns.login(); });
    await until(() => live.authenticated, 10000, 'Sign-in did not finish. Try again.');
  }
  let w;
  try { w = await until(embedded, 8000, 'no wallet'); } catch { await live.fns.createWallet(); w = await until(embedded, 15000, 'Your wallet could not be created. Try again.'); }
  await w.switchChain(base.id).catch(() => {});
  const raw = await w.getEthereumProvider();
  const address = w.address;
  const send = async (t) => {
    const tx = { to: t.to, data: t.data, chainId: base.id };
    if (t.value && BigInt(t.value) > 0n) tx.value = BigInt(t.value);
    try { return (await live.fns.sendTransaction(tx, { sponsor: true, address })).hash; }
    catch (e) {
      // Sponsorship not switched on for this app: fall back to the buyer paying the fee in ETH.
      if (/sponsor/i.test((e && e.message) || '')) return (await live.fns.sendTransaction(tx, { address })).hash;
      throw e;
    }
  };
  const provider = {
    isPrivy: true,
    request: async ({ method, params }) => {
      if (method === 'eth_sendTransaction') return send(params[0]);
      if (method === 'wallet_revokePermissions') { await live.fns.logout(); return null; }
      if (method === 'eth_requestAccounts' || method === 'eth_accounts') return live.authenticated ? [address] : [];
      return raw.request({ method, params });
    },
    on: (ev, fn) => (raw.on ? raw.on(ev, fn) : undefined),
    removeListener: (ev, fn) => (raw.removeListener ? raw.removeListener(ev, fn) : undefined),
  };
  return { info: { uuid: 'privy', name: 'Email wallet', icon: '' }, provider, address };
}

// Opens the card onramp for USDC on Base. Resolves once the buyer finished the card step (the USDC may still be on
// its way); rejects with closed: true if they closed the window.
async function fund(address, amount) {
  await mount();
  const closed = (e) => /exit|clos|cancel|abort/i.test(String((e && (e.message || e)) || ''));
  try {
    return await live.fns.addFunds({ destination: { address, chain: 'eip155:' + base.id, asset: USDC }, fiat: { defaultAmount: String(amount), preferredPaymentMethod: 'CREDIT_DEBIT_CARD' } });
  } catch (e) {
    if (closed(e)) throw Object.assign(new Error('The card window was closed.'), { closed: true });
    // older funding flow (MoonPay / Coinbase), for apps where only that is switched on
    const r = await live.fns.fundWallet({ address, options: { chain: base, asset: 'USDC', amount: String(amount), defaultFundingMethod: 'card' } });
    if (r && r.status === 'cancelled') throw Object.assign(new Error('The card window was closed.'), { closed: true });
    return r;
  }
}

async function logout() { await mount(); await live.fns.logout(); }

// Referrals page: sign in by email if not already, make sure the email wallet exists (it receives the BCU), and return
// the identity token the server checks. With silent, it never opens the sign-in window and returns null if signed out.
async function identity({ silent = false } = {}) {
  await mount();
  if (!live.authenticated) {
    if (silent) return null;
    await new Promise((resolve, reject) => { pendingLogin = { resolve, reject }; live.fns.login(); });
    await until(() => live.authenticated, 10000, 'Sign-in did not finish. Try again.');
  }
  try { await until(embedded, 6000, 'no wallet'); } catch { try { await live.fns.createWallet(); await until(embedded, 15000, 'no wallet'); } catch { /* the page still works; payouts wait for a wallet */ } }
  let t = null;
  for (let i = 0; i < 8 && !t; i++) { t = await getIdentityToken(); if (!t) await sleep(500); }
  if (!t) throw new Error("Signed in, but the sign-in service didn't confirm your email. Try again, or tell Bitcomp if it keeps happening.");
  return t;
}

window.__bcuPrivy = { connect, fund, logout, identity };
