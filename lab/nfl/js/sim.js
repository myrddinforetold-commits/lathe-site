// sim.js — Lathe Sports NFL anytime-TD Monte Carlo (worker N2). Dependency-free ES module (browser + node).
//
// Usage (front end):
//   import { setModel, paramsFor, simulateGame } from './js/sim.js';
//   setModel(await (await fetch('data/model.json')).json());
//   const params = paramsFor(playerDetail, defenceEntryOrAbbr, offenceEntryOrAbbr, league, schedule);
//   const r = simulateGame(params, { n: 10000, seed: 'gibbs-wk16', onProgress: ({i, n, p_td}) => {} });
//   r.p_td        -> simulated anytime-TD probability (converges to params.p_td, the analytic model value = week.json p_td)
//   r.sims        -> [{plays: [PlaySpec rows], events: [{t, trip, zone, kind}], td: bool, n_td, simulated: true}]
//   r.trace       -> running simulated p_td (one value every r.trace_every sims)
// Every play returned here is SIMULATED from the player's real rates; it is not footage or tracking.
//
// The simulation is a play-level rendering of the same Poisson model as week.json:
//   team red-zone trips ~ Poisson(T); each trip has 1 + Poisson(m) team red-zone snaps; each snap is his target / carry in
//   zone z with probability q_z (his share of team red-zone volume); his touch scores with probability s * p_z (p_z = his
//   calibrated TD rate per opportunity in the zone x matchup multipliers; s is solved so the per-trip TD chance equals
//   lambda_rz / T exactly). Outside the red zone his targets and carries are Poisson and score with his long-TD rates.
//   Hence P(no TD) = exp(-lambda_rz) * exp(-lambda_long) exactly and the simulated % converges to the model %.

export const COLS = ["s", "w", "opp", "d", "tg", "yl", "k", "rt", "ay", "pl", "cv", "mz", "bx", "pr", "bl", "fm", "pe",
  "res", "yds", "yac", "td", "epa", "ca", "ct", "cr", "dr", "gap"];
const CI = Object.fromEntries(COLS.map((c, i) => [c, i]));
const ZT = ["T1", "T2", "T3"], ZC = ["C1", "C2", "C3"], ZONES = [...ZT, ...ZC], VOL = [...ZONES, "trips"];
const RZ_ZONES = ["T1", "T2", "C1", "C2"];
const FAM_OF = { C0: "MAN", C1: "MAN", "2M": "MAN", C3: "Z1", C2: "Z2", C4: "Z2", C6: "Z2", C9: "Z2" };
const MZ_OF = { C0: "M", C1: "M", "2M": "M", C2: "Z", C3: "Z", C4: "Z", C6: "Z", C9: "Z", PRE: "Z", OTH: null };
const ROUTES = ["HITCH", "OUT", "DEEP_OUT", "SLANT", "IN", "CROSS", "POST", "CORNER", "GO", "FLAT", "SWING", "SCREEN", "ANGLE", "WHEEL", "OTHER"];
const SHORT_ROUTES = new Set(["SCREEN", "SWING", "FLAT"]);

let MODEL = null;
/** Register model.json once (alternatively pass it as the 6th argument of paramsFor). */
export function setModel(model) { MODEL = model; }

// ------------------------------------------------------------------ seeded RNG
function xmur3(str) {
  let h = 1779033703 ^ str.length;
  for (let i = 0; i < str.length; i++) { h = Math.imul(h ^ str.charCodeAt(i), 3432918353); h = (h << 13) | (h >>> 19); }
  return () => { h = Math.imul(h ^ (h >>> 16), 2246822507); h = Math.imul(h ^ (h >>> 13), 3266489909); return (h ^= h >>> 16) >>> 0; };
}
function sfc32(a, b, c, d) {
  return () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11); d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
}
/** Seeded RNG: makeRng(seed) with seed a string or number. Methods: u(), int(n), poisson(mu), pickW(obj|array). */
export function makeRng(seed = 1) {
  const s = xmur3(String(seed));
  const u = sfc32(s(), s(), s(), s());
  for (let i = 0; i < 12; i++) u();
  const rng = {
    u,
    int: (n) => Math.floor(u() * n),
    poisson(mu) {
      let k = 0;
      while (mu > 30) { k += rng.poisson(30); mu -= 30; }
      if (mu <= 0) return k;
      const L = Math.exp(-mu); let p = 1, j = -1;
      do { j++; p *= u(); } while (p > L);
      return k + j;
    },
    // weighted pick from {key: weight} or [[key, weight], ...]
    pickW(w) {
      const ent = Array.isArray(w) ? w : Object.entries(w);
      let tot = 0; for (const [, v] of ent) tot += v > 0 ? v : 0;
      if (!(tot > 0)) return ent.length ? ent[0][0] : null;
      let x = u() * tot;
      for (const [k, v] of ent) { if (v > 0) { x -= v; if (x <= 0) return k; } }
      return ent[ent.length - 1][0];
    },
    pick: (arr) => arr[Math.floor(u() * arr.length)],
  };
  return rng;
}

// ------------------------------------------------------------------ helpers
const clip = (x, lo, hi) => Math.min(hi, Math.max(lo, x));
const abbr = (x) => (x == null ? null : typeof x === "string" ? x : (x.team || x.abbr || x.id || null));
const r4 = (x) => Math.round(x * 1e4) / 1e4;

function findGame(schedule, team, opp) {
  if (schedule == null) return null;
  if (typeof schedule === "number") return { itt: schedule };
  let games = Array.isArray(schedule) ? schedule : (schedule.games || schedule.upcoming || (schedule.home ? [schedule] : []));
  const hits = games.filter((g) => (g.home === team && g.away === opp) || (g.away === team && g.home === opp)
    || (g.home_team === team && g.away_team === opp) || (g.away_team === team && g.home_team === opp));
  if (!hits.length) return null;
  hits.sort((a, b) => (a.week ?? 0) - (b.week ?? 0) || String(a.kickoff_utc ?? a.gameday ?? "").localeCompare(String(b.kickoff_utc ?? b.gameday ?? "")));
  const g = hits[0];
  const home = (g.home ?? g.home_team) === team;
  let itt = home ? g.home_implied : g.away_implied;
  if (itt == null && g.total_line != null && g.spread_line != null) {
    itt = home ? (g.total_line + g.spread_line) / 2 : (g.total_line - g.spread_line) / 2; // nflverse spread: + = home favoured
  }
  if (itt == null) return null;
  return { itt, game_id: g.game_id ?? null, home, week: g.week ?? null, spread_line: g.spread_line ?? null, total_line: g.total_line ?? null };
}

// Solve (1-h) * exp(-m h) = 1 - mu for h in [0, 1)
function solveHazard(mu, m) {
  const target = 1 - mu;
  let lo = 0, hi = 1;
  for (let i = 0; i < 80; i++) {
    const h = (lo + hi) / 2;
    if ((1 - h) * Math.exp(-m * h) > target) lo = h; else hi = h;
  }
  return (lo + hi) / 2;
}

// ------------------------------------------------------------------ texture (play look) from the player's real PlaySpec rows
function buildTexture(detail, pos, M) {
  const lt = (M.texture && M.texture[pos]) || {};
  const tex = {
    byFamRz: {}, byFam: {}, rz: {}, all: {}, rzTd: {}, allTd: {}, ay: {}, plByRoute: {}, catch: lt.catch_rate ?? 0.65,
    yac: [], gaps: {}, ryds: [], fmP: [], fmR: [], nonRzYl: [], league: lt,
  };
  const rows = (detail && Array.isArray(detail.plays)) ? detail.plays : [];
  let tg = 0, comp = 0;
  for (const r of rows) {
    const k = r[CI.k], yl = r[CI.yl], rt = r[CI.rt], cv = r[CI.cv];
    if (k === "P") {
      tg++; if (r[CI.res] === "C") { comp++; if (r[CI.yac] != null) tex.yac.push(r[CI.yac]); }
      if (r[CI.fm] != null) tex.fmP.push([r[CI.fm], r[CI.pe]]);
      if (yl > 20) tex.nonRzYl.push(yl);
      if (rt && ROUTES.includes(rt)) {
        const fam = FAM_OF[cv];
        const td = r[CI.td] === 1 ? 1 : 0;
        tex.all[rt] = (tex.all[rt] || 0) + 1; tex.allTd[rt] = (tex.allTd[rt] || 0) + td;
        if (fam) { (tex.byFam[fam] ||= {}); tex.byFam[fam][rt] = (tex.byFam[fam][rt] || 0) + 1; }
        if (yl <= 20) {
          tex.rz[rt] = (tex.rz[rt] || 0) + 1; tex.rzTd[rt] = (tex.rzTd[rt] || 0) + td;
          if (fam) { (tex.byFamRz[fam] ||= {}); tex.byFamRz[fam][rt] = (tex.byFamRz[fam][rt] || 0) + 1; }
        }
        if (r[CI.ay] != null) (tex.ay[rt] ||= []).push(r[CI.ay]);
        if (r[CI.pl]) { (tex.plByRoute[rt] ||= {}); tex.plByRoute[rt][r[CI.pl]] = (tex.plByRoute[rt][r[CI.pl]] || 0) + 1; }
      }
    } else if (k === "R") {
      if (r[CI.gap]) tex.gaps[r[CI.gap]] = (tex.gaps[r[CI.gap]] || 0) + 1;
      if (r[CI.td] !== 1 && r[CI.yds] != null) tex.ryds.push(r[CI.yds]);
      if (r[CI.fm] != null) tex.fmR.push([r[CI.fm], r[CI.pe]]);
      if (yl > 20) tex.nonRzYl.push(yl);
    }
  }
  if (tg >= 15) tex.catch = comp / tg;
  if (!Object.keys(tex.gaps).length && lt.gaps) {
    const map = { M: "M", LE: "LE", LT: "LT", LG: "LG", RG: "RG", RT: "RT", RE: "RE" };
    for (const [g, v] of Object.entries(lt.gaps)) if (map[g]) tex.gaps[map[g]] = v;
  }
  if (!Object.keys(tex.gaps).length) Object.assign(tex.gaps, { LE: 1, LT: 1, LG: 1, M: 2, RG: 1, RT: 1, RE: 1 });
  return tex;
}

/**
 * Build simulation parameters for any player vs any defence.
 * playerDetail: the player's p_b bundle entry (needs .id; .plays used for the play look) or a gsis id string.
 * defence / offence: entries of defenses.json / offenses.json (anything with .team) or team abbreviations; offence defaults to his team.
 * league: league.json (unused for numbers; may carry .model). schedule: schedule.json array (or a game, or an implied team total number).
 * model: model.json (or call setModel once). Returns params with the analytic p_td (identical to week.json for the real matchup).
 */
export function paramsFor(playerDetail, defence, offence, league, schedule, model) {
  const M = model || (league && league.model) || MODEL;
  if (!M) throw new Error("sim.js: call setModel(model.json) first or pass model as the 6th argument");
  const pid = typeof playerDetail === "string" ? playerDetail : (playerDetail && playerDetail.id);
  const P = M.players[pid];
  if (!P) throw new Error(`sim.js: no fitted parameters for player ${pid} in model.json`);
  const team = abbr(offence) || P.team;
  const opp = abbr(defence);
  const TO = M.teams[team], TDf = M.teams[opp];
  if (!TO || !TDf) throw new Error(`sim.js: unknown team ${team} or ${opp}`);
  const th = M.theta, kept = new Set(M.kept || []), [blo, bhi] = M.bounds || [0.75, 1.3];
  const mult = (raw, beta) => clip(Math.exp(beta * raw), blo, bhi);
  const game = findGame(schedule, team, opp);
  const V = {};
  const Lz = M.volume.L;
  for (const z of VOL) {
    const b = game ? M.volume.line[z] : M.volume.noline[z];
    let eta = b[0] + b[1] * Math.log(TO.O[z] / Lz[z]) + b[2] * Math.log(TDf.D[z] / Lz[z]);
    if (game) eta += b[3] * Math.log(clip(game.itt, M.volume.itt_clip[0], M.volume.itt_clip[1]) / M.volume.L_itt);
    V[z] = Math.exp(eta);
  }
  const x = {}, lraw = {};
  let base = 0;
  for (const z of ZONES) { x[z] = P.sh[z] * V[z]; lraw[z] = x[z] * P.r[z]; base += lraw[z]; }
  const pos = P.pos;
  const cpos = Math.exp(Math.log(th["c_" + pos])) * Math.pow(Math.max(base, 1e-9), th.g || 0);
  let ma = 1, mb = 1, mcr = 1, mcc = 1;
  let la = 0;
  if (P.cov_r) {
    const F = M.league.families;
    let num = 0, den = 0;
    for (const f of F) { num += TDf.rz_fam_mix[f] * P.cov_r[f]; den += M.league.rz_fam_mix[f] * P.cov_r[f]; }
    la = Math.log(num / den);
  }
  if (kept.has("a")) ma = mult(la, th.beta_a);
  if (kept.has("b")) mb = mult(Math.log(TDf.Dtd[pos]), th.beta_b);
  if (kept.has("c") && pos === "RB") { mcr = mult(TDf.zbox, th.beta_box); mcc = mult(TDf.zblz, th.beta_blz); }
  const p = {};
  for (const z of ZT) p[z] = cpos * mb * ma * mcc * P.r[z];
  for (const z of ZC) p[z] = cpos * mb * mcr * P.r[z];
  const lam = {
    rec: x.T1 * p.T1 + x.T2 * p.T2, rush: x.C1 * p.C1 + x.C2 * p.C2,
    long: x.T3 * p.T3 + x.C3 * p.C3,
  };
  lam.rz = lam.rec + lam.rush; lam.total = lam.rz + lam.long;
  const p_td = 1 - Math.exp(-lam.total);

  // simulation structure: trips, snaps per trip, per-snap zone probabilities, scale s for exact per-trip TD chance
  let T = Math.max(V.trips, 0.5);
  const teamRz = V.T1 + V.T2 + V.C1 + V.C2;
  const nbar = Math.max(teamRz / V.trips, 1.2);
  const m = nbar - 1;
  let q, s, h;
  for (let it = 0; it < 40; it++) {
    q = {}; let qsum = 0, h0 = 0;
    for (const z of RZ_ZONES) { q[z] = x[z] / (T * nbar); qsum += q[z]; h0 += q[z] * p[z]; }
    const mu = lam.rz / T;
    const pmax = Math.max(...RZ_ZONES.map((z) => p[z]));
    if (qsum <= 0.98 && mu < 0.9 && h0 > 0) {
      h = solveHazard(mu, m); s = h / h0;
      if (s * pmax <= 0.999) break;
    } else if (h0 === 0) { s = 1; h = 0; break; }
    T *= 1.25; // render more, shorter-share trips; leaves lambda_rz unchanged
  }
  return {
    simulated_label: "Simulated from his real rates, not footage or tracking",
    id: pid, name: P.name, short: P.short, pos, team, opp, status: P.status ?? null,
    game_id: game ? game.game_id : null, home: game ? game.home : null, itt: game ? game.itt : null, line: !!game,
    season: M.as_of ? M.as_of.season : null, week: game && game.week != null ? game.week : (M.as_of ? M.as_of.target_week : null),
    p_td, lambda: lam,
    exp: x, team_volume: V,
    rates: p,
    multipliers: { scheme_fit: ma, pos_td_allowed: mb, box_rush: mcr, blitz_rec: mcc, calibration: cpos, scheme_raw_log: la },
    sim: { T, m, nbar, q, s, h, xT3: x.T3, xC3: x.C3 },
    def: TDf.sim, texture: buildTexture(typeof playerDetail === "string" ? null : playerDetail, pos, M),
  };
}

// ------------------------------------------------------------------ play generation
function pickCoverage(rng, def, rz) {
  const mix = def ? (rz ? def.rz_cov : def.cov) : null;
  return mix ? rng.pickW(mix) : rng.pickW({ C1: 3, C3: 2, C2: 2, C4: 1, "2M": 0.5, C0: 0.4, C6: 0.6 });
}

function pickRoute(rng, tex, fam, rz, td, zone) {
  const w = {};
  const add = (obj, k) => { if (!obj) return; for (const [r, v] of Object.entries(obj)) w[r] = (w[r] || 0) + k * v; };
  if (rz) { add(tex.byFamRz[fam], 1.0); add(tex.rz, 0.5); }
  add(tex.byFam[fam], rz ? 0.15 : 1.0); add(tex.all, rz ? 0.05 : 0.5);
  const lg = rz ? tex.league.routes_rz : tex.league.routes;
  const tot = Object.values(w).reduce((a, b) => a + b, 0);
  add(lg, Math.max(1, tot * 0.05) * (tot ? 1 : 10));
  if (zone === "T1") { // inside the 10: no deep-developing routes
    for (const r of ["DEEP_OUT", "POST", "IN"]) if (w[r]) w[r] *= 0.5;
  }
  if (td) {
    const rzT = rz ? tex.rz : tex.all, rzD = rz ? tex.rzTd : tex.allTd;
    for (const r of Object.keys(w)) w[r] *= ((rzD[r] || 0) + 0.3) / ((rzT[r] || 0) + 1.5);
    if (!rz) for (const r of ["GO", "POST", "CROSS", "SLANT", "IN", "SCREEN", "WHEEL"]) if (w[r]) w[r] *= 1.5;
  }
  return rng.pickW(w) || "OTHER";
}

function sampleAy(rng, tex, rt) {
  const own = tex.ay[rt];
  if (own && own.length >= 3) return rng.pick(own);
  const q = tex.league.ay_by_route && tex.league.ay_by_route[rt];
  if (q && q.length) return Math.round(rng.pick(q) + (rng.u() - 0.5) * 2);
  return { SCREEN: -2, SWING: -1, FLAT: 1, HITCH: 7, OUT: 5, SLANT: 6, CROSS: 4, ANGLE: 5, IN: 11, DEEP_OUT: 13, CORNER: 15, POST: 18, GO: 25, WHEEL: 14 }[rt] ?? 8;
}

function pickLoc(rng, tex, rt) {
  const own = tex.plByRoute[rt];
  if (own) return rng.pickW(own);
  const lg = tex.league.pl_by_route && tex.league.pl_by_route[rt];
  return lg ? rng.pickW(lg) : rng.pickW({ L: 4, M: 2, R: 4 });
}

function downDist(rng, yl, idx) {
  const d = idx === 0 ? 1 : Number(rng.pickW({ 1: 0.3, 2: 0.36, 3: 0.27, 4: 0.07 }));
  let tg;
  if (yl <= 10) tg = d === 1 || rng.u() < 0.7 ? yl : Math.max(1, Math.min(yl, 1 + rng.int(yl)));
  else tg = d === 1 ? Math.min(10, yl) : Math.min(yl, 1 + rng.int(d === 2 ? 10 : 8));
  return [d, tg];
}

function zoneYardline(rng, zone, tex) {
  switch (zone) {
    case "T1": return 1 + rng.int(10);
    case "T2": return 11 + rng.int(10);
    case "C1": return 1 + rng.int(5);
    case "C2": return 6 + rng.int(15);
    default: {
      if (tex.nonRzYl.length >= 10 && rng.u() < 0.85) return rng.pick(tex.nonRzYl);
      return 21 + rng.int(60);
    }
  }
}

function passPlay(rng, P, zone, yl, d, tg, td) {
  const tex = P.texture, def = P.def;
  const rz = yl <= 20;
  const cv = pickCoverage(rng, def, rz);
  const fam = FAM_OF[cv] || "Z1";
  const rt = pickRoute(rng, tex, fam, rz, td, zone);
  let ay = sampleAy(rng, tex, rt);
  const pl = pickLoc(rng, tex, rt);
  let res, yds, yac;
  if (td) {
    if (SHORT_ROUTES.has(rt) || ay < yl - 3 && rng.u() < 0.6) { ay = Math.min(ay, yl - 1); yac = yl - ay; }
    else { ay = clip(ay, yl, yl + 9); yac = 0; }
    res = "C"; yds = yl;
  } else {
    if (rz) ay = Math.min(ay, yl + 9);
    const u = rng.u();
    if (u < 0.02) { res = "X"; yds = 0; yac = null; }
    else if (u < 0.02 + 0.98 * tex.catch) {
      res = "C";
      if (ay >= yl) ay = Math.max(yl - 1 - rng.int(3), Math.min(ay, -1));
      const yacS = tex.yac.length ? rng.pick(tex.yac) : rng.int(6);
      yac = clip(Math.round(yacS), 0, Math.max(0, yl - 1 - ay));
      yds = ay + yac;
    } else { res = "I"; yds = 0; yac = null; }
  }
  const fp = tex.fmP.length ? rng.pick(tex.fmP) : ["S", "11"];
  const bx = Math.round(clip((def && def.box_pass ? def.box_pass : 6) + (rng.u() - 0.5) * 2, 4, 8));
  const pr = def && def.pr ? Number(rng.pickW(def.pr)) : 4;
  const bl = def && def.bl ? Number(rng.pickW(def.bl)) : 0;
  return [P.season, P.week, P.opp, d, tg, yl, "P", rt, ay, pl, cv, MZ_OF[cv] ?? null, bx, pr, bl, fp[0], fp[1] ?? null,
    res, yds, yac, td ? 1 : 0, null, null, null, null, null, null];
}

function runPlay(rng, P, zone, yl, d, tg, td) {
  const tex = P.texture, def = P.def;
  const gap = rng.pickW(tex.gaps);
  const boxDist = def ? (yl <= 10 ? def.box_run_gl : def.box_run) : null;
  const bx = boxDist ? Number(rng.pickW(boxDist)) : (yl <= 5 ? 8 : 7);
  let yds;
  if (td) yds = yl;
  else {
    const s = tex.ryds.length ? rng.pick(tex.ryds) : (tex.league.ypc_q ? rng.pick(tex.league.ypc_q) : 3);
    yds = clip(Math.round(s), -3, yl - 1);
  }
  const fr = tex.fmR.length ? rng.pick(tex.fmR) : ["U", "12"];
  return [P.season, P.week, P.opp, d, tg, yl, "R", null, null, null, null, null, bx, null, null, fr[0], fr[1] ?? null,
    "R", yds, null, td ? 1 : 0, null, null, null, null, null, gap];
}

/** Simulate one game for the player. Returns {plays, events, td, n_td}. mode: 'all' | 'rz' | 'td' controls which plays are kept. */
export function simulateOne(P, rng, mode = "all") {
  const S = P.sim;
  const evs = [];
  // red-zone trips
  const nTrips = rng.poisson(S.T);
  const qEnt = Object.entries(S.q);
  let qsum = 0; for (const [, v] of qEnt) qsum += v;
  for (let k = 0; k < nTrips; k++) {
    const t = rng.u() * 60;
    const np = 1 + rng.poisson(S.m);
    const mine = [];
    for (let i = 0; i < np; i++) {
      const u = rng.u();
      if (u >= qsum) continue;
      let acc = 0, zone = null;
      for (const [z, v] of qEnt) { acc += v; if (u < acc) { zone = z; break; } }
      if (!zone) zone = qEnt[qEnt.length - 1][0];
      const td = rng.u() < S.s * P.rates[zone];
      mine.push({ i, zone, td });
      if (td) break;
    }
    // yardlines non-increasing through the trip
    const yls = mine.map((e) => zoneYardline(rng, e.zone, P.texture));
    const order = mine.map((_, j) => j);
    // keep the TD (if any) last; sort the rest by yardline descending
    const tdIdx = mine.findIndex((e) => e.td);
    const rest = order.filter((j) => j !== tdIdx).sort((a, b) => yls[b] - yls[a]);
    const seq = tdIdx >= 0 ? [...rest, tdIdx] : rest;
    if (tdIdx >= 0 && rest.length) { // TD snap no further out than earlier snaps in the trip
      const minYl = Math.min(...rest.map((j) => yls[j]));
      if (yls[tdIdx] > minYl) yls[tdIdx] = Math.max(1, Math.min(yls[tdIdx], minYl));
      if (mine[tdIdx].zone === "C1" || mine[tdIdx].zone === "T1") yls[tdIdx] = Math.min(yls[tdIdx], mine[tdIdx].zone === "C1" ? 5 : 10);
    }
    seq.forEach((j, n) => {
      const e = mine[j];
      evs.push({ t: t + n * 0.4, trip: k, zone: e.zone, td: e.td, yl: yls[j], idx: n });
    });
  }
  // outside the red zone
  const nT3 = rng.poisson(S.xT3), nC3 = rng.poisson(S.xC3);
  for (let i = 0; i < nT3; i++) evs.push({ t: rng.u() * 60, trip: null, zone: "T3", td: rng.u() < P.rates.T3, yl: null, idx: 0 });
  for (let i = 0; i < nC3; i++) evs.push({ t: rng.u() * 60, trip: null, zone: "C3", td: rng.u() < P.rates.C3, yl: null, idx: 0 });
  evs.sort((a, b) => a.t - b.t);
  const tripNo = new Map(); // number red-zone trips in game order
  for (const e of evs) if (e.trip != null && !tripNo.has(e.trip)) tripNo.set(e.trip, tripNo.size);
  let nTd = 0;
  const plays = [], events = [];
  for (const e of evs) {
    if (e.td) nTd++;
    if (mode === "td" && !e.td) continue;
    if (mode === "rz" && e.trip == null && !e.td) continue;
    const yl = e.yl ?? zoneYardline(rng, e.zone, P.texture);
    const [d, tg] = e.trip == null ? downDist(rng, yl, rng.int(3)) : downDist(rng, yl, e.idx);
    const row = e.zone[0] === "T" ? passPlay(rng, P, e.zone, yl, d, tg, e.td) : runPlay(rng, P, e.zone, yl, d, tg, e.td);
    plays.push(row);
    events.push({ t: Math.round(e.t * 100) / 100, quarter: Math.min(4, 1 + Math.floor(e.t / 15)), trip: e.trip == null ? null : tripNo.get(e.trip),
      zone: e.zone, kind: e.zone[0] === "T" ? "target" : "carry", td: e.td });
  }
  return { plays, events, td: nTd > 0, n_td: nTd, simulated: true };
}

/**
 * Monte Carlo for one player-game. opts: {n=10000, seed=1, onProgress, progressEvery=500, keep (sims whose plays are returned;
 * default all if n<=2000 else 500), mode ('all'|'rz'|'td'), traceEvery (default 1 if n<=5000 else ceil(n/5000))}.
 */
export function simulateGame(params, opts = {}) {
  const n = opts.n ?? 10000;
  const rng = makeRng(opts.seed ?? 1);
  const keep = opts.keep ?? (n <= 2000 ? n : 500);
  const mode = opts.mode ?? "all";
  const every = opts.traceEvery ?? (n <= 5000 ? 1 : Math.ceil(n / 5000));
  const pe = opts.progressEvery ?? 500;
  const sims = [], trace = [];
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const one = simulateOne(params, rng, i < keep ? mode : "td");
    if (one.td) hits++;
    if (i < keep) sims.push(one);
    if ((i + 1) % every === 0 || i === n - 1) trace.push(hits / (i + 1));
    if (opts.onProgress && ((i + 1) % pe === 0 || i === n - 1)) opts.onProgress({ i: i + 1, n, p_td: hits / (i + 1) });
  }
  return { simulated: true, label: params.simulated_label, cols: COLS, id: params.id, n, seed: opts.seed ?? 1,
    p_td: hits / n, p_model: params.p_td, sims, trace, trace_every: every };
}

/** Same as simulateGame but yields to the event loop between chunks (keeps the UI responsive). */
export async function simulateGameAsync(params, opts = {}) {
  const n = opts.n ?? 10000;
  const rng = makeRng(opts.seed ?? 1);
  const keep = opts.keep ?? (n <= 2000 ? n : 500);
  const mode = opts.mode ?? "all";
  const every = opts.traceEvery ?? (n <= 5000 ? 1 : Math.ceil(n / 5000));
  const chunk = opts.chunk ?? 1000;
  const sims = [], trace = [];
  let hits = 0;
  for (let i = 0; i < n; i++) {
    const one = simulateOne(params, rng, i < keep ? mode : "td");
    if (one.td) hits++;
    if (i < keep) sims.push(one);
    if ((i + 1) % every === 0 || i === n - 1) trace.push(hits / (i + 1));
    if ((i + 1) % chunk === 0) {
      if (opts.onProgress) opts.onProgress({ i: i + 1, n, p_td: hits / (i + 1) });
      await new Promise((r) => setTimeout(r, 0));
    }
  }
  if (opts.onProgress) opts.onProgress({ i: n, n, p_td: hits / n });
  return { simulated: true, label: params.simulated_label, cols: COLS, id: params.id, n, seed: opts.seed ?? 1,
    p_td: hits / n, p_model: params.p_td, sims, trace, trace_every: every };
}

export default { COLS, setModel, paramsFor, simulateGame, simulateGameAsync, simulateOne, makeRng };
