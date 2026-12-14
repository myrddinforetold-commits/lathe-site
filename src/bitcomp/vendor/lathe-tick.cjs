// COPY of bitcomp/contracts/scripts/lathe-tick.js. Change it there, then copy it here.
// The rule Lathe's buyer follows each hour. No dependencies, so the same file runs in the command-line
// buyer (lathe-buyer.js) and in the Cloudflare Worker (services/lathe-buyer).
const TARGET_DEFAULT = 100_000_000n * 10n ** 18n;
const ABI = [
  "function currentWindow() view returns (bool open, uint256 w)",
  "function nextToFinalize() view returns (uint256)",
  "function totalIn(uint256) view returns (uint256)",
  "function contributed(uint256, address) view returns (uint256)",
  "function allocation(uint256, address) view returns (uint256)",
  "function baseSupply(uint256) pure returns (uint256)",
  "function WINDOW_COUNT() view returns (uint256)",
  "function buysPaused() view returns (bool)",
  "function creditOwed() view returns (uint256)",
  "function buyOnCredit(uint256 amount)",
];

/** One cycle. `state` is kept between calls: { received, counted }. Returns what it did. */
async function tick(sale, buyer, state, opts = {}) {
  const target = opts.target ?? TARGET_DEFAULT;
  const minBuy = opts.minBuy ?? 1_000_000n; // $1
  const [open, w] = await sale.currentWindow();
  if (!open) return { action: "idle", reason: "no window open" };
  if (await sale.buysPaused()) return { action: "idle", reason: "buying is paused" };

  // BCU received from windows that have closed and been finalized
  const finalized = await sale.nextToFinalize();
  while (state.counted < finalized) { state.received += await sale.allocation(state.counted, buyer); state.counted++; }

  // BCU still to be sold from this window on, and the share of it Lathe needs
  const count = await sale.WINDOW_COUNT();
  const daily = await sale.baseSupply(1n);
  let supplyLeft = (await sale.baseSupply(w)) + (w + 1n < count ? daily * (count - w - 1n) : 0n);
  for (let k = state.counted; k < w; k++) supplyLeft += await sale.baseSupply(k); // closed but not yet finalized: counted as still to come
  const need = target > state.received ? target - state.received : 0n;
  if (need === 0n) return { action: "idle", reason: "target reached", window: w };
  const SCALE = 10n ** 18n;
  let share = (need * SCALE) / supplyLeft;
  if (share > SCALE / 2n) share = SCALE / 2n; // never more than half a window

  // hold `share` of the window's money: mine = others * share / (1 - share)
  const total = await sale.totalIn(w);
  const mine = await sale.contributed(w, buyer);
  const others = total - mine;
  const want = (others * share) / (SCALE - share);
  if (want <= mine || want - mine < minBuy) return { action: "idle", reason: others === 0n ? "nobody else has bought in this window yet" : "already at target share", window: w, share };
  let amount = want - mine;
  const ceiling = opts.maxOwed ?? 25_000_000n * 1_000_000n, owed = await sale.creditOwed();
  if (owed >= ceiling) return { action: "idle", reason: "the ceiling on what Lathe can owe has been reached", window: w };
  if (owed + amount > ceiling) amount = ceiling - owed;
  if (opts.dryRun) return { action: "would buy", window: w, amount, share };
  const tx = await sale.buyOnCredit(amount);
  await tx.wait();
  return { action: "bought", window: w, amount, share, tx: tx.hash };
}

module.exports = { tick, ABI, TARGET_DEFAULT };
