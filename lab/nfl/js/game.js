/*
 * Lathe Sports — full-game NFL simulator (worker G1). Dependency-free, seeded ES module.
 * Every play is SIMULATED from real nflverse rates (play-by-play 2023-2026, FTN charting, usage);
 * nothing here is footage or tracking.
 *
 * ---------------------------------------------------------------- API (stable) --
 *   import * as G from './js/game.js';
 *   G.setGameParams(gameJson, wpJson?)   // app/data/games/2026_15_NE_KC.json (+ app/data/wp.json)
 *   G.setWPModel(wpJson)                 // optional, if wp.json loads separately
 *   G.simulateGame({seed, sit:[ids], activate:[ids], anchor:false|true, qb:{NE:id}|id, record:true})
 *     sit: questionable/active players to sit; activate: reserve-list players (status "RES") to add (small, data-implied share)
 *     -> {simulated:true, label, seed, teams:{home,away}, final:{home,away}, winner, ot,
 *         plays:[PlayRecord], drives:[Drive], box:{passing, rushing, receiving, kicking, punting, team},
 *         scoring:[{q,clk,team,type,desc,score}], qb:{home,away}}
 *   G.simulateMany(n, opts, onProgress?)  // synchronous; onProgress(done, n) every 250 games
 *   G.simulateManyAsync(n, opts, onProgress?) -> Promise (yields to the UI between chunks)
 *     -> {n, home_win, away_win, tie, mean:{home,away}, median:{home,away}, sd:{home,away},
 *         margin:{hist:[[v,count]...], mean}, total:{hist, mean}, market:{spread_home,total,home_cover,away_cover,push_spread,over,under,push_total},
 *         players:{id:{id,name,short,team,pos, pass_yds|rush_yds|rec_yds|rec : {mean,q10,q25,q50,q75,q90, p_over:{line:prob}}, td: anytime TD prob}},
 *         team_rates:{home:{...}, away:{...}} per-game averages (plays, pass rate, sacks, ...)}
 *   G.getRoster() -> {home:{team, qbs, players, k, p}, away:{...}}  // ids, names, statuses for toggles
 *   G.homeWP(state) -> home win probability for a state {pos:'KC'|'NE', yl, d, tg, q, clk, score:[home,away], to:[home,away]}
 *   G.COLS  // PlaySpec column order (SPEC.md)
 *
 * PlayRecord: {i, q, clk, pos, d, tg, yl, type, qb, player, name, ppos, yds, res, td, to, pen, score:[home,away], wp,
 *              drive, desc, spec, sim:true, timeout?:{team,left}, twomin?:true, first?:true, scoring?:'TD'|'FG'|'XP'|'2PT'|'SAF'}
 *   type: "P" pass, "R" run, "S" sack, "SC" scramble, "K" kneel, "SPK" spike, "PUNT", "FG", "XP", "2PT", "KO", "ONS", "PEN"
 *   res:  C/I/X (pass), R (run/scramble/kneel), SACK, FUM (lost fumble), GOOD/NOGOOD (kicks), TB/RET/FC/OOB/DOWNED (kicks),
 *         REC (onside recovered by kicking team), PEN (no play)
 *   spec: PlaySpec row (SPEC.md cols) for P/R/S/SC; S rows use k "P", res "S" (sack, not drawn as a throw); SC rows are k "R".
 *   clk = seconds left in the quarter at the snap; yl = yardline_100 for the team with the ball at the snap.
 * Drive: {n, team, q, clk, start_yl, end_yl, plays, yds (net yards start->end incl. penalties), result, end_q, end_clk, top (s), points}
 * Kick records (KO/ONS): pos = kicking team, yl = kicking team yardline_100 at the kick (65 = own 35; 80 = own 20 after a safety).
 * Nullified plays (accepted fouls, "No Play") are type PEN and never count as attempts/targets/carries in the box score.
 * params.validation: summary of the 2026 weeks 8-15 back-test and realism table (see reports/game_engine.md).
 */

export const COLS = ['s', 'w', 'opp', 'd', 'tg', 'yl', 'k', 'rt', 'ay', 'pl', 'cv', 'mz', 'bx', 'pr', 'bl', 'fm', 'pe', 'res', 'yds', 'yac', 'td', 'epa', 'ca', 'ct', 'cr', 'dr', 'gap'];
const LABEL = 'Simulated from real 2026 rates (nflverse play-by-play, FTN charting); not footage or tracking.';

let PAR = null, WP = null, ANCH = null;

export function setGameParams(json, wp) {
  PAR = json;
  if (wp) WP = wp; else if (json && json.wp) WP = json.wp;
  ANCH = json && json.anchor ? json.anchor : null;
  _ctxCache.clear();
}
export function setWPModel(wp) { WP = wp; }

/* ------------------------------------------------------------------ rng ---- */
function makeRng(seed) {
  let a = (seed >>> 0) ^ 0x9e3779b9, b = 0x243f6a88, c = 0xb7e15162, d = (seed * 2654435761) >>> 0;
  const f = () => {
    a >>>= 0; b >>>= 0; c >>>= 0; d >>>= 0;
    let t = (a + b) | 0; a = b ^ (b >>> 9); b = (c + (c << 3)) | 0; c = (c << 21) | (c >>> 11);
    d = (d + 1) | 0; t = (t + d) | 0; c = (c + t) | 0;
    return (t >>> 0) / 4294967296;
  };
  for (let i = 0; i < 12; i++) f();
  return f;
}
export { makeRng };

const sigm = (x) => 1 / (1 + Math.exp(-x));
const logit = (p) => Math.log(p / (1 - p));
const clamp = (x, a, b) => (x < a ? a : x > b ? b : x);
function qs(q, u) { // 41-point quantile function, linear interpolation
  const n = q.length - 1, x = clamp(u, 0, 1) * n, i = Math.floor(x);
  if (i >= n) return q[n];
  return q[i] + (q[i + 1] - q[i]) * (x - i);
}
function ds(d, u) { // discrete integer-yard distribution {lo, c:[cumulative]}: inverse CDF
  const c = d.c; let lo = 0, hi = c.length - 1;
  if (u < 1e-9) u = 1e-9; // zero-probability yardages at the bottom are never drawn
  while (lo < hi) { const m = (lo + hi) >> 1; if (c[m] < u) lo = m + 1; else hi = m; }
  return d.lo + lo;
}
function pickCum(cum, u) { // cum: Float64Array of cumulative weights
  const t = u * cum[cum.length - 1];
  let lo = 0, hi = cum.length - 1;
  while (lo < hi) { const m = (lo + hi) >> 1; if (cum[m] < t) lo = m + 1; else hi = m; }
  return lo;
}
function pickObj(obj, u) { let tot = 0; for (const k in obj) tot += obj[k]; let t = u * tot; for (const k in obj) { t -= obj[k]; if (t <= 0) return k; } return Object.keys(obj)[0]; }
// efficiency offset as a bounded quantile tilt: u -> u^exp(-0.15 z) (z < 0 moves outcomes down, z > 0 up; never piles mass on the extremes)
function tilt(u, z) { return z ? Math.pow(u, Math.exp(-0.15 * z)) : u; }
function cumOf(arr, f) { const c = new Float64Array(arr.length); let s = 0; for (let i = 0; i < arr.length; i++) { s += Math.max(0, f(arr[i])); c[i] = s; } return c; }

/* ------------------------------------------------------------- compile ---- */
const _ctxCache = new Map();
const AY_EDGES = [-15, -3, 0, 3, 6, 10, 15, 20, 25, 30, 40, 70];
function ayBin(ay) { let i = 0; while (i < AY_EDGES.length - 2 && ay >= AY_EDGES[i + 1]) i++; return i; }
const ROUTE_SIDE_ONLY = new Set(['OUT', 'DEEP_OUT', 'CORNER', 'GO', 'FLAT', 'WHEEL', 'SWING', 'SCREEN']);
const MAN_COV = new Set(['C0', 'C1', '2M']);

function compile(opts) {
  if (!PAR) throw new Error('game.js: call setGameParams(json) first');
  const sit = new Set(opts.sit || []);
  const act = new Set(opts.activate || []); // reserve-list players (status RES) to activate
  const qbOpt = opts.qb || {};
  const W = resolveWeather(opts.weather);
  const key = JSON.stringify([[...sit].sort(), [...act].sort(), qbOpt, !!opts.anchor, opts.z || null, !!opts.raw, W.key]);
  if (_ctxCache.has(key)) return _ctxCache.get(key);
  const L = PAR.league;
  const all = [];
  const T = [PAR.home, PAR.away].map((tp, ti) => {
    // v2 game files carry the opponent defence's position tilt: how much more (or less) it is targeted by WR/TE/RB
    const oppDef = (ti === 0 ? PAR.away : PAR.home).def || {}; const pt = oppDef.pos_tgt || null;
    // QB
    let qbId = null;
    if (typeof qbOpt === 'string') { if (tp.qbs.some((q) => q.id === qbOpt)) qbId = qbOpt; }
    else if (qbOpt[tp.team]) qbId = qbOpt[tp.team];
    let qb = tp.qbs.find((q) => q.id === qbId) || tp.qbs.find((q) => !sit.has(q.id) && q.status !== 'OUT') || tp.qbs[0];
    const players = tp.players.filter((p) => p.status !== 'OUT' && p.status !== 'D' && !sit.has(p.id) && (p.status !== 'RES' || act.has(p.id)));
    const mk = (p, pos) => {
      const o = { ...p, pos: pos || p.pos, team: tp.team, ti, gi: all.length };
      all.push(o); return o;
    };
    const qbo = mk(qb, 'QB');
    const pl = players.map((p) => mk(p));
    const rec = pl.filter((p) => p.tgt > 0);
    const rus = pl.filter((p) => p.car > 0);
    const rusAll = [qbo, ...rus];
    const posAy = L.ay_pos;
    for (const r of rec) {
      const pa = posAy[r.pos] || posAy.WR;
      r.ayW = r.ay_q ? r.ay_n / (r.ay_n + 30) : 0; // mixing weight player vs position (SHRINK.ay_player_tgt)
      r.ayPos = pa;
      r.routesArr = r.routes ? Object.entries(r.routes).map(([k, v]) => ({ k, n: v[0], ay: v[1], rz: v[2] })) : null;
    }
    for (const r of rusAll) {
      r.runD = r.run_d || null;
      r.runW = r.run_d ? r.run_n / (r.run_n + (r.pos === 'QB' ? 30 : 60)) : 0;
      r.runPosD = (L.run_d && (L.run_d[r.pos] || L.run_d.RB)) || null;
    }
    const d = tp.def;
    const covOf = (m) => (m ? m : { C1: 0.25, C2: 0.2, C3: 0.3, C4: 0.12, C6: 0.05, C0: 0.03, '2M': 0.02, OTH: 0.03 });
    return {
      ti, team: tp.team, off: tp.off, def: d, qb: qbo, players: pl, rec, rus: rusAll, k: tp.k, p: tp.p, form: tp.form || {},
      recW: cumOf(rec, (p) => p.tgt * (pt ? (pt[p.pos] || 1) : 1)), recWrz: cumOf(rec, (p) => (p.rz_tgt + 0.15 * p.tgt) * (pt ? (pt[p.pos] || 1) : 1)),
      rusW: cumOf(rusAll, (p) => p.car), rusWrz: cumOf(rusAll, (p) => p.rz_car + 0.1 * p.car), rusWgl: cumOf(rusAll, (p) => p.gl_car + 0.1 * p.rz_car),
      cov: covOf(d.cov), rzcov: covOf(d.rz_cov || d.cov), mz: d.mz || { M: 0.4, Z: 0.6 },
      defenders: tp.defenders || [], ret: tp.ret || {},
      z: 0,
    };
  });
  // scoring calibration: one efficiency offset z per offence (precomputed in params.z, see the report).
  //  pure-data mode: z makes mean simulated points match the data-implied target (EPA-based, params.target);
  //  anchor mode:    z makes mean simulated points match the market implied team totals.
  //  opts.raw: no calibration (engine distributions only).  opts.z overrides.
  const Z = PAR.z || {};
  // anchor mode: the market total already prices in the forecast, so with the forecast weather on, use the offsets
  // calibrated with weather (Z.anchor_wx) and the market still sets the level; weather then changes only the shape.
  let zz = opts.z || (opts.raw ? null : (opts.anchor ? ((W.on && Z.anchor_wx) || Z.anchor) : Z.pure)) || { home: 0, away: 0 };
  T[0].z = zz.home || 0; T[1].z = zz.away || 0;
  if (!opts.z && !opts.raw && !opts.anchor && Z.alt) {
    for (const t of T) { const dflt = (t.ti === 0 ? PAR.home : PAR.away).qbs[0].id; if (t.qb.id !== dflt && Z.alt[t.qb.id] != null) t.z = Z.alt[t.qb.id]; }
  }
  const ctx = { L, T, all, key, market: PAR.market || null, game: PAR.game || {}, W };
  // pre-split defenders by group for tackler names
  for (const t of T) {
    t.dg = { CB: [], S: [], LB: [], EDGE: [], DL: [] };
    for (const p of t.defenders) (t.dg[p.grp] || (t.dg[p.grp] = [])).push(p);
  }
  _ctxCache.set(key, ctx);
  return ctx;
}

/* ------------------------------------------------------------- weather --- */
// Fitted on 2016-2025 nflverse play-by-play, outdoor and open-roof games (1,793 games with weather; reports/weather.md).
// Wind is the game's sustained wind in mph as in nflverse (the game-day report), not gusts. Each effect is a hinge:
// nothing up to 8 mph, then linear per mph above (wx = wind - 8). Cold means below 25 F. Coefficients are shrunk
// towards zero by b^2/(b^2+se^2). Effects the data did not clearly support (sacks, interceptions, yards per carry,
// yards after catch, kickoffs, air-yard length, punt distance in wind) are left out.
export const WX_FIT = {
  knot: 8,
  fg: -0.0156,        // FG make, logit per mph above 8 (raw -0.0203, se 0.0112; 6,812 attempts)
  xp: -0.0288,        // extra point make, logit per mph (raw -0.0327, se 0.0119; 8,222 tries)
  fgChoice: -0.0383,  // 4th down in FG range: logit of choosing the kick, per mph per 10 yards beyond a 40-yard kick (raw -0.0407, se 0.0102)
  cmp: -0.0101,       // completion | air-yard bucket, logit per mph (raw -0.0104, se 0.0018; 121,152 throws)
  cmpDeep: -0.0059,   // extra on throws of 20+ air yards (raw -0.0086, se 0.0057)
  pass: -0.0106,      // dropback rate in neutral game states, logit per mph (raw -0.0109, se 0.0020; 90,087 plays)
  coldCmp: -0.078,    // completion below 25 F (raw -0.091, se 0.037)
  coldPass: -0.065,   // dropback rate below 25 F (raw -0.082, se 0.042)
  coldPunt: -2.28,    // punt gross yards below 25 F (raw -2.36, se 0.44)
  // Rain and snow (added 25 Dec 2026): from the game-day weather text, 117 rain and 26 snow games of 1,793, holding wind
  // and cold fixed (pipeline/w/w6_precip.py). Effects with no clear support (rain: INTs, sacks, fumbles, yards per carry,
  // XP; snow: YAC, yards per carry, INTs) are left out. In rain games teams also passed ~27 fewer yards each and the
  // games went 5.7 points under the dry average (4.0 under the market total).
  rainCmp: -0.107,    // completion | air-yard bucket, logit (raw -0.112, se 0.026)
  rainPass: -0.147,   // dropback rate in neutral states, logit (raw -0.152, se 0.027)
  rainYac: -0.38,     // yards after catch per completion (raw -0.40, se 0.10)
  rainFg: -0.185,     // FG make, logit (raw -0.241, se 0.132)
  rainPunt: -0.43,    // punt gross yards (raw -0.55, se 0.28)
  snowCmp: -0.201,    // completion, logit (raw -0.214, se 0.054)
  snowPass: -0.149,   // dropback rate, logit (raw -0.167, se 0.058)
  snowSack: 0.214,    // sack rate, logit (raw 0.243, se 0.089)
  snowFg: -0.377,     // FG make, logit (raw -0.524, se 0.327)
  snowPunt: -1.60,    // punt gross yards (raw -1.79, se 0.61)
};
// Wet or dry is drawn per simulated game from the forecast's chance of precipitation, using a hash of the game's seed
// (not the play-by-play random stream), so dry games replay exactly as they did before rain was modelled.
function wetDraw(seed) {
  let x = (seed ^ 0x9e3779b9) >>> 0;
  x = Math.imul(x ^ (x >>> 16), 0x85ebca6b) >>> 0; x = Math.imul(x ^ (x >>> 13), 0xc2b2ae35) >>> 0; x = (x ^ (x >>> 16)) >>> 0;
  return x / 4294967296;
}
const WX_ZERO = { fg: 0, xp: 0, fgChoice: 0, cmp: 0, cmpDeep: 0, pass: 0, puntRy: 0, sack: 0, yac: 0, wet: false };
const WX_OFF = { on: false, key: 'off', ...WX_ZERO, p: 0, dry: WX_ZERO, wetW: WX_ZERO, info: { on: false } };
// opts.weather: undefined -> the game's forecast (params.weather); false -> off; { wind, gust, temp, precip } -> those inputs
function resolveWeather(o) {
  const base = (PAR && PAR.weather) || null;
  const off = { ...WX_OFF, info: { on: false, forecast: base } }; // the forecast stays available to show when it is switched off
  if (o === false || (o && o.on === false)) return off;
  const src = o && typeof o === 'object' ? { ...(base || {}), ...o } : base;
  if (!src || !Number.isFinite(+src.wind)) return off;
  const wind = +src.wind, temp = Number.isFinite(+src.temp) ? +src.temp : null;
  const wx = Math.max(0, wind - WX_FIT.knot), cold = temp != null && temp < 25 ? 1 : 0;
  // chance of precipitation during the game (forecast %, 0-100) and its type (snow if the label says so)
  const pPct = Number.isFinite(+src.precip) ? Math.max(0, Math.min(100, +src.precip)) : 0;
  const ptype = /snow|flurr|sleet|wintry/i.test(src.label || '') || src.ptype === 'snow' ? 'snow' : 'rain';
  const p = pPct / 100;
  const dry = {
    fg: WX_FIT.fg * wx, xp: WX_FIT.xp * wx, fgChoice: WX_FIT.fgChoice * wx,
    cmp: WX_FIT.cmp * wx + WX_FIT.coldCmp * cold, cmpDeep: WX_FIT.cmpDeep * wx, pass: WX_FIT.pass * wx + WX_FIT.coldPass * cold,
    puntRy: WX_FIT.coldPunt * cold, sack: 0, yac: 0, wet: false,
  };
  const sn = ptype === 'snow';
  const wetW = {
    ...dry, wet: true,
    cmp: dry.cmp + (sn ? WX_FIT.snowCmp : WX_FIT.rainCmp), pass: dry.pass + (sn ? WX_FIT.snowPass : WX_FIT.rainPass),
    fg: dry.fg + (sn ? WX_FIT.snowFg : WX_FIT.rainFg), puntRy: dry.puntRy + (sn ? WX_FIT.snowPunt : WX_FIT.rainPunt),
    sack: sn ? WX_FIT.snowSack : 0, yac: sn ? 0 : WX_FIT.rainYac,
  };
  const W = { on: true, key: `w${wind}|t${temp}|p${pPct}${ptype[0]}`, ...dry, p, ptype, dry, wetW };
  const pp = (lo, p0) => +(100 * (sigm(logit(p0) + lo) - p0)).toFixed(1); // percentage-point change at a typical base rate
  W.info = {
    on: true, wind, gust: Number.isFinite(+src.gust) ? +src.gust : null, temp, precip: Number.isFinite(+src.precip) ? +src.precip : null,
    dir: src.dir || null, label: src.label || null, source: src.source || null, as_of: src.as_of || null,
    effects: { // change v a calm game, at typical rates
      fg_40yd_pp: pp(W.fg, 0.89), fg_50yd_pp: pp(W.fg, 0.74), xp_pp: pp(W.xp, 0.94), completion_pp: pp(W.cmp, 0.64), deep_completion_pp: pp(W.cmp + W.cmpDeep, 0.36),
      dropback_rate_pp: pp(W.pass, 0.54), fg_try_53yd_pp: pp(W.fgChoice * 1.3, 0.42), punt_gross_yds: +W.puntRy.toFixed(1),
    },
    precip_pct: pPct, precip_type: p > 0 ? ptype : null,
    wet_effects: p > 0 ? { // in the share of games that play wet, change v a calm dry game
      completion_pp: pp(wetW.cmp, 0.64), dropback_rate_pp: pp(wetW.pass, 0.54), fg_40yd_pp: pp(wetW.fg, 0.89),
      yac_yds: +wetW.yac.toFixed(2), sack_pp: pp(wetW.sack, 0.065), punt_gross_yds: +wetW.puntRy.toFixed(1),
    } : null,
  };
  return W;
}

/* ------------------------------------------------------------- helpers ---- */
function fmtClock(s) { s = Math.max(0, Math.round(s)); const m = Math.floor(s / 60), x = s % 60; return `${m < 10 ? '0' : ''}${m}:${x < 10 ? '0' : ''}${x}`; }
function spotText(team, opp, yl) { // yl = yardline_100 for team with the ball
  const y = Math.round(yl);
  if (y === 50) return '50';
  return y > 50 ? `${team} ${100 - y}` : `${opp} ${y}`;
}
const ORD = ['', '1', '2', '3', '4'];
function dist(d, tg, yl) { return `${ORD[d]}-${tg >= yl ? 'G' : Math.max(1, Math.round(tg))}`; }

/* ------------------------------------------------------------ the game ---- */
const HALF_TO = 3, OT_TO = 2;

function newState(ctx, rng, rec) {
  return {
    ctx, rng, rec, L: ctx.L, T: ctx.T,
    q: 1, clk: 900, pos: 0, yl: 70, d: 1, tg: 10, sc: [0, 0], to: [HALF_TO, HALF_TO],
    recv1: 0, twoMin: false, over: false, running: false, pending: 'KO', kicker: 0, freeKickSafety: false,
    plays: rec ? [] : null, drives: rec ? [] : null, scoring: rec ? [] : null, drive: null, nDrive: 0, i: 0,
    ot: null, firstDownAt: 0,
    // per-player stat arrays (indexed by gi)
    st: makeStats(ctx.all.length),
    tm: [teamStats(), teamStats()],
  };
}
function makeStats(n) {
  return {
    pa: new Int16Array(n), pc: new Int16Array(n), py: new Int16Array(n), ptd: new Int16Array(n), pint: new Int16Array(n), sk: new Int16Array(n), sky: new Int16Array(n),
    ra: new Int16Array(n), ry: new Int16Array(n), rtd: new Int16Array(n), rlong: new Int16Array(n),
    tg: new Int16Array(n), rc: new Int16Array(n), rcy: new Int16Array(n), rctd: new Int16Array(n), rclong: new Int16Array(n), fum: new Int16Array(n),
  };
}
function teamStats() {
  return { plays: 0, db: 0, runs: 0, sacks: 0, ints: 0, fuml: 0, pen: 0, penY: 0, punts: 0, fga: 0, fgm: 0, xpa: 0, xpm: 0, tpa: 0, tpm: 0,
    top: 0, kneels: 0, spikes: 0, fd: 0, td: 0, scr: 0, d3a: 0, d3c: 0, d4a: 0, d4c: 0, to_used: 0, yds: 0, rz: 0, rztd: 0, ons: 0 };
}

function gsr(S) { return S.q <= 4 ? (4 - S.q) * 900 + S.clk : S.clk; }
function hsr(S) { return S.q <= 2 ? (2 - S.q) * 900 + S.clk : S.q <= 4 ? (4 - S.q) * 900 + S.clk : S.clk; }

function startDrive(S, team, how) {
  S.nDrive++;
  S.curDriveRZ = false;
  if (!S.rec) { S.drive = { n: S.nDrive, team, start: S.yl, plays: 0, top: 0 }; return; }
  S.drive = { n: S.nDrive, team: S.T[team].team, ti: team, q: S.q, clk: Math.round(S.clk), start_yl: Math.round(S.yl), how, plays: 0, yds: 0, top: 0, result: null, points: 0 };
  S.drives.push(S.drive);
}
function endDrive(S, result, pts) {
  const d = S.drive; if (!d || d.result) return;
  d.result = result; d.points = pts || 0;
  if (S.rec) { d.end_q = S.q; d.end_clk = Math.round(S.clk); d.end_yl = Math.round(S.yl); d.top = Math.round(d.top); d.yds = d.start_yl - d.end_yl; }
  if (S.ot) { const t = d.ti != null ? d.ti : d.team; S.ot.done[t]++; }
}

function rec(S, o) { // append a play record (record mode)
  o.i = S.i++; o.drive = S.drive ? S.drive.n : 0; o.score = [S.sc[0], S.sc[1]]; o.sim = true;
  S.plays.push(o);
  return o;
}

// clock consumption ----------------------------------------------------------
function tempoOf(S, ti) {
  // same definitions as the clock tables fitted from nflverse (fitlib.clock_tables)
  const sd = S.sc[ti] - S.sc[1 - ti], g = gsr(S), h = hsr(S);
  if (S.q === 5) return sd <= 0 ? 'hurry' : 'norm';
  if (h <= 120 && sd <= 0 && (S.q === 2 || S.q === 4)) return 'hurry';
  if (S.q === 4 && ((g <= 300 && sd < 0) || (g <= 600 && sd <= -9))) return 'hurry';
  if (S.q === 4 && sd > 0 && g <= 720) return 'milk';
  return 'norm';
}
function clkQ(S, tempo, kind) { const c = S.L.clock; return c[`${tempo}|${kind}`] || c[`norm|${kind}`] || c['norm|run']; }
function sampleClk(S, tempo, kind) { const q = clkQ(S, tempo, kind); return qs11(q, S.rng()); }
function qs11(q, u) { const n = q.length - 1, x = u * n, i = Math.floor(x); return i >= n ? q[n] : q[i] + (q[i + 1] - q[i]) * (x - i); }
function playDur(S) { return clamp(sampleClk(S, 'norm', 'inc') + 1, 3, 9); }

/* consume time after a play.  running: clock keeps running after the play.  */
function consume(S, ti, kind, running, extra) {
  if (running && S.pos === ti && S.d > 4) running = false; // turnover on downs: change of possession stops the clock
  const tempo = tempoOf(S, ti);
  const dur = playDur(S);
  let total = running ? Math.max(dur, sampleClk(S, tempo, kind)) : dur;
  if (running && S.pos === ti && S.to[ti] === 0 && S.yl + 18 <= 58 && S.clk - dur <= 30 && S.pending == null) {
    const sdO = S.sc[ti] - S.sc[1 - ti];
    if (S.q === 2 || ((S.q === 4 || S.q === 5) && sdO >= -3 && sdO <= 0)) total = Math.max(dur, sampleClk(S, S.L.clock['rush|run'] ? 'rush' : 'hurry', 'run')); // rush to spike / field-goal unit (league end-of-half data)
  }
  if (extra) total += extra;
  // timeouts: only matter when the clock would run
  let toTeam = -1;
  if (running && S.q !== 0) toTeam = timeoutDecision(S, ti, dur);
  if (toTeam >= 0) {
    // clock runs from the end of the play until the timeout is called (nflverse timeout rows)
    const lag = sampleClk(S, 'to', hsr(S) > 150 ? 'early' : 'late');
    total = Math.min(total, dur + lag, Math.max(dur, S.clk - 1)); S.to[toTeam]--; S.tm[toTeam].to_used++;
    if (S.rec && S.plays.length) { const lp = S.plays[S.plays.length - 1]; lp.timeout = { team: S.T[toTeam].team, left: S.to[toTeam] }; lp.desc += ` Timeout #${(S.q === 5 ? OT_TO : HALF_TO) - S.to[toTeam]} by ${S.T[toTeam].team} at ${fmtClock(Math.max(0, S.clk - total))}.`; }
  }
  advance(S, total, dur);
  if (S.drive) S.drive.top += total;
  S.tm[ti].top += total;
}
function advance(S, total, dur) {
  // two-minute warning
  if ((S.q === 2 || S.q === 4) && !S.twoMin && S.clk > 120 && S.clk - total <= 120) {
    S.twoMin = true;
    S.clk = S.clk - dur <= 120 ? Math.max(0, S.clk - dur) : 120;
    if (S.rec && S.plays.length) { const lp = S.plays[S.plays.length - 1]; lp.twomin = true; lp.desc += ' Two-Minute Warning.'; }
    return;
  }
  S.clk = Math.max(0, S.clk - total);
}
function timeoutDecision(S, offTi, dur) {
  const g = gsr(S), defTi = 1 - offTi;
  const sdO = S.sc[offTi] - S.sc[defTi];
  const left = S.clk - dur;
  if (left <= 0) return -1;
  // defence trailing late in Q4: stop the clock
  if (S.q === 4 && sdO > 0 && sdO <= 16 && S.to[defTi] > 0 && g - dur <= 150 + 40 * (S.to[defTi] - 1) && S.pending !== 'PAT') {
    if (S.rng() < 0.92) return defTi;
  }
  // offence hurry-up: end of half / trailing late
  if (S.to[offTi] > 0 && S.pending == null) {
    if (S.q === 2 && left <= 50 && S.yl <= 60) return S.yl <= 40 || S.rng() < 0.85 ? offTi : -1;
    if ((S.q === 4 || S.q === 5) && sdO <= 0 && left <= (sdO < -8 ? 150 : 100)) return S.rng() < 0.85 ? offTi : -1;
  }
  // defence at end of first half wanting the ball back (opponent backed up)
  if (S.q === 2 && left <= 110 && left > 40 && S.to[defTi] > 0 && S.yl >= 65 && S.d >= 2 && S.rng() < 0.15) return defTi;
  // non-critical timeouts (half seconds left > 150): league rate per snap, split evenly between offence and defence,
  // scaled to running-clock snaps (~62% of snaps)
  const te = S.L.to_early;
  if (te && hsr(S) > 150) {
    const p = (te.off + te.def) / 0.62 / 2, u = S.rng();
    if (u < p && S.to[offTi] >= 2) return offTi;
    if (u >= p && u < 2 * p && S.to[defTi] >= 2) return defTi;
  }
  return -1;
}

// scoring ------------------------------------------------------------------
function score(S, ti, pts, type, desc) {
  S.sc[ti] += pts;
  if (S.rec) S.scoring.push({ q: S.q, clk: Math.round(S.clk), team: S.T[ti].team, type, pts, desc, score: [S.sc[0], S.sc[1]] });
}

function changePoss(S, newTi, yl, how, result, pts) {
  endDrive(S, result, pts);
  S.pos = newTi; S.yl = clamp(yl, 1, 99); S.d = 1; S.tg = Math.min(10, S.yl); S.pending = null; S.running = false;
  if (!checkOTEnd(S)) startDrive(S, newTi, how);
}
function touchdown(S, ti, how) {
  // ti scored a TD; PAT pending
  if (S.pos === ti && (how === 'RUSH' || how === 'PASS')) { if (S.d === 3) S.tm[ti].d3c++; if (S.d === 4) S.tm[ti].d4c++; S.yl = 0; }
  score(S, ti, 6, 'TD', how);
  S.tm[ti].td++;
  endDrive(S, how === 'RUSH' || how === 'PASS' ? 'TD' : `${how} TD`, 6); // return TDs: 'INT TD', 'FUM TD', 'KR TD', 'PR TD'
  S.pos = ti; S.pending = 'PAT'; S.yl = 15;
}
function safety(S, defTi) {
  score(S, defTi, 2, 'SAF', 'Safety');
  endDrive(S, 'SAFETY', 0);
  S.pending = 'KO'; S.kicker = 1 - defTi; S.freeKickSafety = true;
}

function checkOTEnd(S) {
  if (!S.ot || S.over) return false;
  const a = S.ot.first, b = 1 - a, diff = S.sc[0] - S.sc[1];
  if (diff === 0) return false;
  const lead = diff > 0 ? 0 : 1;
  if (S.ot.done[a] >= 1 && S.ot.done[b] >= 1) { S.over = true; return true; }
  if (lead === b) { S.over = true; return true; } // second team leads (during its possession or a defensive score)
  return false;
}

// quarter / half / game transitions -------------------------------------------
function endOfPeriod(S) {
  if (S.clk > 0 || S.over || S.pending === 'PAT') return;
  if (S.q === 1 || S.q === 3) { S.q++; S.clk = 900; if (S.q === 4) S.twoMin = false; return; }
  if (S.q === 2) {
    endDrive(S, 'END HALF', 0);
    S.q = 3; S.clk = 900; S.to = [HALF_TO, HALF_TO]; S.twoMin = false;
    S.pending = 'KO'; S.kicker = S.recv1; S.drive = null;
    return;
  }
  if (S.q === 4) {
    endDrive(S, 'END GAME', 0);
    if (S.sc[0] !== S.sc[1]) { S.over = true; return; }
    S.q = 5; S.clk = 600; S.to = [OT_TO, OT_TO];
    const recv = S.rng() < 0.5 ? 0 : 1;
    S.ot = { first: recv, done: [0, 0] };
    S.pending = 'KO'; S.kicker = 1 - recv; S.drive = null;
    return;
  }
  if (S.q === 5) { endDrive(S, 'END GAME', 0); S.over = true; }
}

/* ------------------------------------------------------------- kicks ------ */
function kickoff(S) {
  const kt = S.kicker, rt = 1 - kt, K = S.T[kt], R = S.T[rt], L = S.L, rng = S.rng;
  const sdK = S.sc[kt] - S.sc[rt];
  const onside = S.q === 4 && sdK < 0 && sdK >= -16 && !S.freeKickSafety && (gsr(S) <= 150 || (gsr(S) <= 300 && sdK <= -9));
  const clkAt = S.clk;
  let desc, res, yds = 0, recYl;
  S.freeKickSafety && (S.freeKickSafety = false, S._sfk = true);
  if (onside) {
    S.tm[kt].ons++;
    const got = rng() < L.onside_rec;
    if (got) {
      res = 'REC'; desc = `${K.k.short} onside kick recovered by ${K.team} at ${spotText(K.team, R.team, 53)}.`;
      S.pos = kt; S.yl = 53;
    } else {
      res = 'RET'; desc = `${K.k.short} onside kick to ${spotText(K.team, R.team, 55)}, recovered by ${R.team} at ${spotText(R.team, K.team, 46)}.`;
      S.pos = rt; S.yl = 46;
    }
    S.clk = Math.max(0, S.clk - 4);
    if (S.rec) rec(S, { q: S.q, clk: Math.round(clkAt), pos: K.team, d: null, tg: null, yl: 65, type: 'ONS', qb: null, player: K.k.id, name: K.k.short, ppos: 'K', yds: 10, res, td: 0, to: 0, pen: null, desc: `(${fmtClock(clkAt)}) ${desc}`, spec: null });
    S.d = 1; S.tg = 10; S.pending = null; S._sfk = false;
    startDrive(S, S.pos, 'Onside');
    return;
  }
  const sfk = S._sfk; S._sfk = false;
  const kyl = sfk ? 80 : 65; // kicking team's yardline_100 at the kick
  const u = rng();
  const kr = R.ret.kr || 'returner';
  if (u < L.ko_ret_td && !sfk) {
    res = 'RET'; S.clk = Math.max(0, S.clk - 12);
    desc = `${K.k.short} kicks 64 yards from ${K.team} 35 to ${R.team} 1. ${kr} for 99 yards, TOUCHDOWN.`;
    if (S.rec) rec(S, { q: S.q, clk: Math.round(clkAt), pos: K.team, d: null, tg: null, yl: kyl, type: 'KO', qb: null, player: K.k.id, name: K.k.short, ppos: 'K', yds: 64, res, td: 1, to: 0, pen: null, desc: `(${fmtClock(clkAt)}) ${desc}`, spec: null });
    S.pos = rt; S.drive = null; startDrive(S, rt, 'Kickoff');
    touchdown(S, rt, 'KR');
    return;
  }
  if (!sfk && rng() < L.ko_tb) { res = 'TB'; recYl = 65; desc = `${K.k.short} kicks 65 yards from ${K.team} 35 to end zone, Touchback to the ${R.team} 35.`; }
  else {
    recYl = Math.round(qs(L.ko_start_q, 0.025 + 0.975 * rng()));
    if (sfk) recYl = Math.max(30, recYl - 15);
    recYl = clamp(recYl, 1, 99);
    // kick spot in the receiving team's yardline_100 frame: 35 (kicking team's 35) or 20 after a safety
    const spot = sfk ? 20 : 35;
    const g = sfk ? 45 + Math.floor(rng() * 10) : 58 + Math.floor(rng() * 9);
    const land = Math.max(recYl + 1, Math.min(109, spot + g));
    const retY = Math.min(land, 100) - recYl + (land > 100 ? land - 100 : 0);
    res = 'RET';
    desc = `${K.k.short} kicks ${land - spot} yards from ${K.team} ${spot} to ${land >= 100 ? (land === 100 ? R.team + ' 0' : R.team + ' end zone') : spotText(R.team, K.team, land)}. ${kr} to ${spotText(R.team, K.team, recYl)} for ${retY} yards (${tackler(S, kt, 'ST')}).`;
    advance(S, 6, 6);
    if (rng() < L.ko_lost / Math.max(1e-6, 1 - L.ko_tb)) {
      res = 'FUM';
      desc += ` FUMBLES, recovered by ${K.team}.`;
      if (S.rec) rec(S, { q: S.q, clk: Math.round(clkAt), pos: K.team, d: null, tg: null, yl: kyl, type: 'KO', qb: null, player: K.k.id, name: K.k.short, ppos: 'K', yds: 60, res, td: 0, to: 1, pen: null, desc: `(${fmtClock(clkAt)}) ${desc}`, spec: null });
      S.pos = kt; S.yl = 100 - recYl; S.d = 1; S.tg = Math.min(10, S.yl); S.pending = null;
      startDrive(S, kt, 'Kickoff fumble');
      return;
    }
  }
  if (S.rec) rec(S, { q: S.q, clk: Math.round(clkAt), pos: K.team, d: null, tg: null, yl: kyl, type: 'KO', qb: null, player: K.k.id, name: K.k.short, ppos: 'K', yds: 65, res, td: 0, to: 0, pen: null, desc: `(${fmtClock(clkAt)}) ${desc}`, spec: null });
  S.pos = rt; S.yl = recYl; S.d = 1; S.tg = 10; S.pending = null;
  startDrive(S, rt, 'Kickoff');
}

function fgProb(S, ti, yl) {
  const c = S.L.fg_coef, z = (yl + 18 - 40) / 10;
  return sigm(c[0] + c[1] * z + c[2] * z * z + (S.T[ti].k.fg_lo || 0) + S.wx.fg);
}
function fieldGoal(S) {
  const ti = S.pos, O = S.T[ti], D = S.T[1 - ti], rng = S.rng;
  const dist = Math.round(S.yl + 18), p = fgProb(S, ti, S.yl), clkAt = S.clk;
  const good = rng() < p;
  S.tm[ti].fga++;
  const descPre = `(${fmtClock(clkAt)}) ${dist4(S)}: `;
  const snap = { q: S.q, clk: Math.round(clkAt), pos: O.team, d: S.d, tg: S.tg, yl: S.yl, type: 'FG', qb: null, player: O.k.id, name: O.k.short, ppos: 'K', yds: dist, td: 0, to: 0, pen: null, spec: null };
  advance(S, 5, 5); if (S.drive) S.drive.top += 5;
  if (good) {
    S.tm[ti].fgm++;
    if (S.rec) rec(S, { ...snap, res: 'GOOD', scoring: 'FG', desc: descPre + `${O.k.short} ${dist} yard field goal is GOOD.` });
    score(S, ti, 3, 'FG', `${O.k.short} ${dist} yd FG`);
    if (S.rec) S.plays[S.plays.length - 1].score = [S.sc[0], S.sc[1]];
    endDrive(S, 'FG', 3);
    S.pending = 'KO'; S.kicker = ti;
    checkOTEnd(S);
  } else {
    const blocked = rng() < S.L.fg_block / Math.max(0.05, 1 - p);
    const why = blocked ? `BLOCKED by ${tackler(S, 1 - ti, 'DL')}` : ['wide right', 'wide left', 'short'][Math.floor(rng() * (dist >= 50 ? 3 : 2))];
    if (S.rec) rec(S, { ...snap, res: 'NOGOOD', desc: descPre + `${O.k.short} ${dist} yard field goal is No Good, ${why}.` });
    const spot = S.yl + 7;
    changePoss(S, 1 - ti, spot <= 20 ? 80 : 100 - spot, 'Missed FG', 'MISSED FG', 0);
  }
}
function dist4(S) { const O = S.T[S.pos], D = S.T[1 - S.pos]; return `${dist(S.d, S.tg, S.yl)} ${spotText(O.team, D.team, S.yl)}`; }

function punt(S) {
  const ti = S.pos, O = S.T[ti], D = S.T[1 - ti], L = S.L, rng = S.rng, clkAt = S.clk;
  S.tm[ti].punts++;
  const pre = `(${fmtClock(clkAt)}) ${dist4(S)}: `;
  const base = { q: S.q, clk: Math.round(clkAt), pos: O.team, d: S.d, tg: S.tg, yl: S.yl, type: 'PUNT', qb: null, player: O.p.id, name: O.p.short, ppos: 'P', td: 0, pen: null, spec: null };
  advance(S, 8, 8); if (S.drive) S.drive.top += 8;
  const u = rng();
  const pr = D.ret.pr || 'returner';
  if (u < L.punt_block) {
    const ry = clamp(100 - S.yl - 8, 1, 99);
    if (S.rec) rec(S, { ...base, yds: 0, res: 'BLOCK', to: 1, desc: pre + `${O.p.short} punt is BLOCKED by ${tackler(S, 1 - ti, 'EDGE')}, recovered by ${D.team} at ${spotText(D.team, O.team, ry)}.` });
    changePoss(S, 1 - ti, ry, 'Blocked punt', 'PUNT', 0); return;
  }
  if (u < L.punt_block + L.punt_ret_td) {
    if (S.rec) rec(S, { ...base, yds: 45, res: 'RET', to: 0, desc: pre + `${O.p.short} punts 45 yards. ${pr} returns for a TOUCHDOWN.` });
    endDrive(S, 'PUNT', 0);
    S.pos = 1 - ti; startDrive(S, 1 - ti, 'Punt');
    touchdown(S, 1 - ti, 'PR'); return;
  }
  // receiving team yardline_100
  const E = L.punt_edges; let b = 0; while (b < E.length - 2 && S.yl > E[b + 1]) b++;
  let q = L.punt_recv_q[b]; for (let k = 1; !q && k < 6; k++) q = L.punt_recv_q[b - k] || L.punt_recv_q[b + k];
  let ry = Math.round(qs(q, rng()) + S.wx.puntRy); // weather: shorter punts in the cold (receiving team starts nearer the kicker's goal)
  ry = clamp(ry, 1, 99);
  const net = ry + S.yl - 100;
  let res, txt;
  if (ry === 80 && S.yl < 62 && rng() < 0.6) { res = 'TB'; txt = `${O.p.short} punts ${net + 20} yards to end zone, Center-${O.team}, Touchback.`; }
  else if (ry >= 85 || rng() < 0.42) { res = 'FC'; txt = `${O.p.short} punts ${Math.max(10, net)} yards to ${spotText(D.team, O.team, ry)}, fair catch by ${pr}.`; }
  else {
    const ret = Math.round(Math.max(0, Math.min(25, -Math.log(1 - rng()) * 8)));
    const gross = Math.max(net + ret, 15);
    res = 'RET'; txt = `${O.p.short} punts ${gross} yards to ${spotText(D.team, O.team, Math.min(99, ry + ret))}. ${pr} to ${spotText(D.team, O.team, ry)} for ${ret} yards (${tackler(S, ti, 'ST')}).`;
  }
  if (rng() < L.punt_muff_lost) {
    if (S.rec) rec(S, { ...base, yds: net, res: 'FUM', to: 1, desc: pre + txt + ` MUFFS catch, recovered by ${O.team}.` });
    endDrive(S, 'PUNT', 0);
    S.yl = clamp(100 - ry, 1, 99); S.d = 1; S.tg = Math.min(10, S.yl); startDrive(S, ti, 'Muffed punt');
    return;
  }
  if (S.rec) rec(S, { ...base, yds: net, res, to: 0, desc: pre + txt });
  changePoss(S, 1 - ti, ry, 'Punt', 'PUNT', 0);
}

function pat(S) {
  const ti = S.pos, O = S.T[ti], D = S.T[1 - ti], rng = S.rng, L = S.L;
  const sd = S.sc[ti] - S.sc[1 - ti]; // after the 6
  let go2 = false;
  const late = S.q === 4 || (S.q === 3 && S.clk < 300);
  if (S.ot) go2 = sd === -1 ? rng() < 0.5 : false;
  else if (late) go2 = [-2, -5, -9, -10, -12, -16, 1, 5, 12].includes(sd) && !(sd === 12 && gsr(S) > 600);
  else go2 = rng() < L.two_early_rate;
  if (S.q === 4 && gsr(S) <= 0 && sd > 0) { S.pending = null; finishPAT(S); return; } // walk-off, no PAT needed
  const clk = Math.round(S.clk);
  if (go2) {
    S.tm[ti].tpa++;
    const ok = rng() < L.two_rate;
    const pass = rng() < 0.62;
    const who = pass ? pickRec(S, O, true) : pickRusher(S, O, 2);
    if (ok) { S.tm[ti].tpm++; score(S, ti, 2, '2PT', 'two-point conversion'); }
    const txt = pass ? `TWO-POINT CONVERSION ATTEMPT. ${O.qb.short} pass to ${who.short} is ${ok ? 'complete' : 'incomplete'}. ATTEMPT ${ok ? 'SUCCEEDS' : 'FAILS'}.`
      : `TWO-POINT CONVERSION ATTEMPT. ${who.short} rushes up the middle. ATTEMPT ${ok ? 'SUCCEEDS' : 'FAILS'}.`;
    if (S.rec) rec(S, { q: S.q, clk, pos: O.team, d: null, tg: 2, yl: 2, type: '2PT', qb: O.qb.id, player: who.id, name: who.short, ppos: who.pos, yds: ok ? 2 : 0, res: ok ? 'GOOD' : 'NOGOOD', td: 0, to: 0, pen: null, scoring: ok ? '2PT' : null, desc: `(${fmtClock(clk)}) ${txt}`, spec: null });
  } else {
    S.tm[ti].xpa++;
    const ok = rng() < sigm(logit(L.xp_rate) + (O.k.xp_lo || 0) + S.wx.xp);
    if (ok) { S.tm[ti].xpm++; score(S, ti, 1, 'XP', 'extra point'); }
    if (S.rec) rec(S, { q: S.q, clk, pos: O.team, d: null, tg: null, yl: 15, type: 'XP', qb: null, player: O.k.id, name: O.k.short, ppos: 'K', yds: 33, res: ok ? 'GOOD' : 'NOGOOD', td: 0, to: 0, pen: null, scoring: ok ? 'XP' : null, desc: `(${fmtClock(clk)}) ${O.k.short} extra point is ${ok ? 'GOOD' : 'No Good, wide ' + (rng() < 0.5 ? 'right' : 'left')}.`, spec: null });
  }
  finishPAT(S);
}
function finishPAT(S) {
  S.pending = 'KO'; S.kicker = S.pos;
  if (S.ot) checkOTEnd(S);
  if (S.q === 4 && S.clk <= 0) { S.pending = null; endOfPeriod(S); }
  else if (S.clk <= 0) { S.pending = S.q === 2 || S.q === 4 ? null : 'KO'; if (S.pending == null) endOfPeriod(S); }
}

/* --------------------------------------------------------- personnel ------ */
function pickRec(S, O, rz) { return O.rec[pickCum(rz ? O.recWrz : O.recW, S.rng())] || O.qb; }
function pickRusher(S, O, yl) { return O.rus[pickCum(yl <= 5 ? O.rusWgl : yl <= 20 ? O.rusWrz : O.rusW, S.rng())] || O.qb; }
function tackler(S, defTi, kind) {
  if (!S.rec) return '';
  const D = S.T[defTi], g = D.dg, r = S.rng();
  let pool;
  if (kind === 'DL') pool = r < 0.5 ? g.EDGE : g.DL;
  else if (kind === 'EDGE') pool = r < 0.65 ? g.EDGE : r < 0.85 ? g.DL : g.LB;
  else if (kind === 'RUN') pool = r < 0.45 ? g.LB : r < 0.65 ? g.S : r < 0.85 ? g.DL : g.CB;
  else if (kind === 'PASS') pool = r < 0.42 ? g.CB : r < 0.72 ? g.S : g.LB;
  else if (kind === 'INT') pool = r < 0.55 ? g.CB : r < 0.85 ? g.S : g.LB;
  else pool = D.defenders.filter((p) => p.r === 2);
  if (!pool || !pool.length) pool = D.defenders;
  if (!pool.length) return D.team;
  const starters = pool.filter((p) => p.r === 1);
  const pp = starters.length && S.rng() < 0.8 ? starters : pool;
  return pp[Math.floor(S.rng() * pp.length)].short;
}

/* ------------------------------------------------------------ plays ------- */
function safetyRate(S, kind) { // league safeties per snap by field position (explicit, so backed-up outcomes match real rates)
  const t = S.L.safety_by_yl; if (!t || S.yl < 80) return 0;
  for (const r of t) if (S.yl >= r[0] && S.yl <= r[1]) return kind === 'pass' ? r[2] : r[3];
  return 0;
}
function bucketOf(d, tg) { if (d === 1) return 'd1'; if (d === 4) return 'd4'; return `d${d}${tg <= 3 ? 's' : tg <= 7 ? 'm' : 'l'}`; }

function passProb(S, O) {
  const c = S.L.pass_coef, d = S.d, tg = clamp(S.tg, 1, 20), yl = S.yl;
  const sd = clamp(S.sc[O.ti] - S.sc[1 - O.ti], -28, 28), g = gsr(S), h = hsr(S), q = S.q;
  const tf = 1 - clamp(g, 0, 3600) / 3600;
  let x = c.c + (d === 2) * c.d2 + (d === 3) * c.d3 + (d === 4) * c.d4 + c.tg * tg / 10 + c.tg_d2 * (d === 2) * tg / 10 + c.tg_d34 * (d >= 3) * tg / 10 + c.tg_short * (tg <= 2)
    + c.yl * yl / 100 + c.gtg * (tg >= yl) + c.gl5 * (yl <= 5) + c.sd * sd / 14 + c.sd_tf * sd / 14 * tf + c.hs * (q <= 4 ? h : 0) / 1800
    + c.two_trail * (h <= 120 && sd <= 0) + c.two_lead * (h <= 120 && sd > 0) + c.q4_trail5 * (q >= 4 && g <= 300 && sd < 0) + c.q4_lead5 * (q >= 4 && g <= 300 && sd > 0)
    + c.big_trail * (q >= 3 && sd <= -14) + c.big_lead * (q >= 3 && sd >= 14)
    + (c.tg1 || 0) * (tg === 1) + (c.tg1_d34 || 0) * (tg === 1 && d >= 3) + (c.short_d34 || 0) * (tg <= 3 && d >= 3) + (c.ltg || 0) * Math.log(tg);
  x += O.off.proe || 0;
  x += S.wx.pass; // weather: fewer dropbacks in wind and cold
  return sigm(x);
}

function scrimmageSnap(S) {
  const ti = S.pos, O = S.T[ti], D = S.T[1 - ti], rng = S.rng;
  const sd = S.sc[ti] - S.sc[1 - ti], g = gsr(S), h = hsr(S);
  // victory formation
  if (shouldKneel(S, sd, g)) { kneel(S); return; }
  // end of half / game: last snap
  const lastSnap = (S.q === 2 || S.q === 4 || S.q === 5) && S.clk <= 6;
  if (lastSnap) {
    const fgOk = S.yl + 18 <= 60 && fgProb(S, ti, S.yl) > 0.3;
    if (fgOk && (S.q === 2 || sd >= -3)) { fieldGoal(S); return; }
    if (S.q === 2 && (S.yl > 55 || !fgOk && S.yl > 45)) { kneel(S); return; }
    if (sd < 0 || S.q === 2) { hailMary(S); return; }
  }
  // spike to stop the clock
  if (S.running && tempoOf(S, ti) === 'hurry' && S.to[ti] === 0 && S.clk <= 40 && S.d < 4 && S.clk > 6 && rng() < 0.6) { spike(S); return; }
  // 4th down
  if (S.d === 4) {
    const dec = fourthDecision(S, sd, g);
    if (dec === 'P') { punt(S); return; }
    if (dec === 'F') { fieldGoal(S); return; }
  }
  // in Q2 / Q4 final ~20 s in FG range on early downs: take the points
  if ((S.q === 2 || (S.q >= 4 && sd >= -2 && sd <= 0)) && S.clk <= 20 && S.yl + 18 <= 55 && !S.running && (S.to[ti] === 0 || S.clk <= 10 || S.d >= 3)) { fieldGoal(S); return; }
  // pre-snap penalty
  const pen = S.L.pen;
  const u0 = rng();
  const pO = pen.PRE_O.all * (O.off.pen_mult || 1), pD = pen.PRE_D.all * (D.def.pen_mult || 1);
  if (u0 < pO + pD) { preSnapPenalty(S, u0 < pO ? ti : 1 - ti); return; }
  S.tm[ti].plays++;
  if (S.d === 3) S.tm[ti].d3a++;
  if (S.d === 4) S.tm[ti].d4a++;
  if (S.drive) S.drive.plays++;
  const isPass = rng() < passProb(S, O);
  if (isPass) passPlay(S, O, D); else runPlay(S, O, D);
}

function shouldKneel(S, sd, g) {
  if (sd <= 0 && !(S.q === 2)) {
    // tied at end of regulation in own territory: kneel to overtime
    if (S.q === 4 && sd === 0 && S.clk <= 25 && S.yl >= 70) return true;
    return false;
  }
  if (S.q === 2) return S.clk <= 30 && S.yl >= 60 && !(S.running === false && S.to[S.pos] > 0 && S.yl <= 75 && S.clk > 20);
  if (S.q !== 4) return false;
  if (S.d === 4) return S.clk <= 4;
  const k = 4 - S.d, dto = Math.min(S.to[1 - S.pos], k);
  // each kneel burns ~42 s unless the trailing defence calls a timeout (~2 s); the two-minute warning is a free stoppage
  let burn = 42 * (k - dto) + 2 * dto;
  if (!S.twoMin && S.clk > 120) burn -= 40;
  return S.clk <= burn;
}
function kneel(S) {
  const ti = S.pos, O = S.T[ti], D = S.T[1 - ti], clkAt = S.clk;
  S.tm[ti].kneels++; S.tm[ti].plays++; if (S.drive) S.drive.plays++;
  const d = S.d, tg = S.tg, yl = S.yl;
  S.yl = Math.min(99, S.yl + 1);
  if (S.rec) rec(S, { q: S.q, clk: Math.round(clkAt), pos: O.team, d, tg, yl, type: 'K', qb: O.qb.id, player: O.qb.id, name: O.qb.short, ppos: 'QB', yds: -1, res: 'R', td: 0, to: 0, pen: null, desc: `(${fmtClock(clkAt)}) ${dist(d, tg, yl)} ${spotText(O.team, D.team, yl)}: ${O.qb.short} kneels to ${spotText(O.team, D.team, S.yl)} for -1 yards.`, spec: null });
  S.d++; S.tg++;
  const dto = S.to[1 - ti];
  const sdO = S.sc[ti] - S.sc[1 - ti];
  if (S.q === 4 && sdO > 0 && sdO <= 16 && dto > 0 && S.clk > 3) { // trailing defence burns a timeout
    S.to[1 - ti]--; S.tm[1 - ti].to_used++;
    if (S.rec) S.plays[S.plays.length - 1].desc += ` Timeout #${HALF_TO - S.to[1 - ti]} by ${D.team}.`;
    advance(S, 2, 2);
  } else advance(S, Math.max(2, 40 + (S.rng() - 0.5) * 4), 2);
  S.running = true;
  if (S.d > 4 && S.clk > 0) changePoss(S, 1 - ti, 100 - S.yl, 'Downs', 'DOWNS', 0);
}
function spike(S) {
  const ti = S.pos, O = S.T[ti], D = S.T[1 - ti], clkAt = S.clk;
  S.tm[ti].spikes++; S.tm[ti].plays++; if (S.drive) S.drive.plays++;
  if (S.rec) rec(S, { q: S.q, clk: Math.round(clkAt), pos: O.team, d: S.d, tg: S.tg, yl: S.yl, type: 'SPK', qb: O.qb.id, player: O.qb.id, name: O.qb.short, ppos: 'QB', yds: 0, res: 'I', td: 0, to: 0, pen: null, desc: `(${fmtClock(clkAt)}) ${dist4(S)}: ${O.qb.short} spiked the ball to stop the clock.`, spec: null });
  S.d++;
  advance(S, 2 + Math.round(S.rng()), 2); S.running = false;
  if (S.d > 4) changePoss(S, 1 - ti, 100 - S.yl, 'Downs', 'DOWNS', 0);
}
function hailMary(S) {
  const ti = S.pos, O = S.T[ti], D = S.T[1 - ti], rng = S.rng;
  S.tm[ti].plays++; S.tm[ti].db++; if (S.drive) S.drive.plays++;
  const clkAt = S.clk, d = S.d, tg = S.tg, yl = S.yl;
  const r = pickRec(S, O, false);
  const ay = Math.min(yl, 60);
  const reach = yl <= 60;
  const u = rng();
  // Hail Mary outcomes (league history): ~6% TD from midfield range, ~10% intercepted
  const td = reach && u < (yl <= 45 ? 0.1 : 0.05);
  const int = !td && u < 0.16;
  const st = S.st;
  st.pa[O.qb.gi]++; st.tg[r.gi]++;
  let res = td ? 'C' : int ? 'X' : 'I';
  const txt = `(${fmtClock(clkAt)}) ${dist(d, tg, yl)} ${spotText(O.team, D.team, yl)}: (Shotgun) ${O.qb.short} pass deep middle intended for ${r.short} ` + (td ? `is caught for ${yl} yards, TOUCHDOWN.` : int ? `INTERCEPTED by ${tackler(S, 1 - ti, 'INT')} in the end zone.` : 'is incomplete, knocked down in the end zone.');
  S.clk = 0;
  if (td) { st.pc[O.qb.gi]++; st.py[O.qb.gi] += yl; st.ptd[O.qb.gi]++; st.rc[r.gi]++; st.rcy[r.gi] += yl; st.rctd[r.gi]++; }
  if (int) { st.pint[O.qb.gi]++; S.tm[ti].ints++; }
  if (S.rec) rec(S, { q: S.q, clk: Math.round(clkAt), pos: O.team, d, tg, yl, type: 'P', qb: O.qb.id, player: r.id, name: r.short, ppos: r.pos, yds: td ? yl : 0, res, td: td ? 1 : 0, to: int ? 1 : 0, pen: null, desc: txt, spec: S.rec ? specRow(S, O, D, { k: 'P', rt: 'GO', ay: Math.min(yl + 2, 60), pl: 'M', res, yds: td ? yl : 0, yac: 0, td: td ? 1 : 0 }) : null });
  if (td) touchdown(S, ti, 'PASS');
  else endDrive(S, int ? 'INT' : 'END ' + (S.q === 2 ? 'HALF' : 'GAME'), 0);
}

function fourthDecision(S, sd, g) {
  const L = S.L, F = L.fourth, O = S.T[S.pos], yl = S.yl, tg = S.tg, rng = S.rng;
  let i = 0; while (i < F.yl_edges.length - 2 && yl > F.yl_edges[i + 1]) i++;
  let j = 0; while (j < F.tg_edges.length - 2 && tg > F.tg_edges[j + 1]) j++;
  let [pg, pf, pp] = F.gfp[i][j];
  const fgDist = yl + 18;
  const fgp = fgDist <= 66 ? fgProb(S, S.pos, yl) : 0;
  // team aggressiveness (logit shift on go vs not)
  const lo = O.off.fourth_lo || 0;
  if (lo) { const ng = sigm(logit(clamp(pg, 0.005, 0.995)) + lo); const r = (1 - ng) / Math.max(1e-6, pf + pp); pf *= r; pp *= r; pg = ng; }
  // weather: in wind, teams try fewer long kicks (the shift grows with distance beyond 40 yards); the share moves to go/punt
  const wch = S.wx.fgChoice * Math.max(0, (fgDist - 40) / 10);
  if (wch && pf > 0) {
    const tot = pg + pf + pp, nf = sigm(logit(clamp(pf / tot, 0.001, 0.999)) + wch) * tot, cut = pf - nf;
    if (pg + pp > 0) { const k = cut / (pg + pp); pg += pg * k; pp += pp * k; } else if (yl > 40) pp += cut; else pg += cut;
    pf = nf;
  }
  // never punt inside the opponent's 35; FG beyond ~60 yards only as a last resort
  if (yl <= 35 && pp > 0) { if (fgDist <= 55) pf += pp; else pg += pp; pp = 0; }
  if (fgDist > 60 || fgp < 0.2) { pp += pf * (yl > 40 ? 1 : 0); pg += pf * (yl > 40 ? 0 : 1); pf = 0; }
  // late-game overrides (explicit rules: documented in the report)
  const q = S.q, trail = sd < 0, lead = sd > 0;
  if (q === 5) {
    const second = S.ot && S.ot.done[1 - S.pos] >= 1;
    if (second && trail) return sd >= -3 && fgp > 0.4 ? 'F' : 'G';
    if (second && sd === 0 && fgp > 0.5) return 'F';
  }
  if (q === 4) {
    if (trail) {
      const need = -sd;
      if (need <= 3 && fgp > 0.45 && fgDist <= (g <= 30 ? 63 : 58) && (g <= 120 || tg > 3)) return 'F';
      if ((g <= 150) || (need > 8 && g <= 360) || (need > 16 && g <= 600) || (need > 3 && g <= 240)) return 'G';
    }
    if (sd === 0 && g <= 120 && fgp > 0.35 && fgDist <= 62) return 'F';
    if (lead && g <= 150 && pg > 0) { pp += pg * 0.7; pg *= 0.3; }
  }
  if (q === 2 && S.clk <= 20) { if (fgp > 0.35 && fgDist <= 63) return 'F'; if (yl > 45) return 'P'; return 'G'; }
  // never punt inside the opponent's 35 (applied last)
  if (yl <= 35 && pp > 0) { if (fgDist <= 55 && fgp > 0.5) pf += pp; else pg += pp; pp = 0; }
  const u = rng() * (pg + pf + pp);
  return u < pg ? 'G' : u < pg + pf ? 'F' : 'P';
}

function preSnapPenalty(S, offender) {
  const ti = S.pos, O = S.T[ti], D = S.T[1 - ti], clkAt = S.clk, rng = S.rng;
  S.tm[offender].pen++;
  let txt, yds;
  const d = S.d, tg = S.tg, yl = S.yl;
  if (offender === ti) {
    yds = Math.min(5, Math.floor((100 - S.yl) / 2));
    const nm = pickObj({ 'False Start': 584, 'Delay of Game': 182, 'Illegal Formation': 79, 'Illegal Shift': 63 }, rng());
    txt = `PENALTY on ${O.team}, ${nm}, ${yds} yards, enforced at ${spotText(O.team, D.team, S.yl)} - No Play.`;
    S.yl += yds; S.tg += yds;
  } else {
    yds = Math.min(5, Math.floor(S.yl / 2));
    const nm = pickObj({ 'Defensive Offside': 145, 'Neutral Zone Infraction': 92, 'Encroachment': 34 }, rng());
    txt = `PENALTY on ${D.team}, ${nm}, ${yds} yards, enforced at ${spotText(O.team, D.team, S.yl)} - No Play.`;
    S.yl -= yds; S.tg -= yds;
    if (S.tg <= 0) { S.d = 1; S.tg = Math.min(10, S.yl); }
  }
  S.tm[offender].penY += yds;
  if (S.rec) rec(S, { q: S.q, clk: Math.round(clkAt), pos: O.team, d, tg, yl, type: 'PEN', qb: null, player: null, name: null, ppos: null, yds: offender === ti ? -yds : yds, res: 'PEN', td: 0, to: 0, pen: { team: S.T[offender].team, yds, desc: txt }, desc: `(${fmtClock(clkAt)}) ${dist(d, tg, yl)} ${spotText(O.team, D.team, yl)}: ${txt}`, spec: null });
  const win = (S.q === 2 && S.clk <= 120) || (S.q >= 4 && S.clk <= 300);
  const el = S.running && !win ? sampleClk(S, 'pen', 'run') : 0;
  advance(S, el, 0);
  if (S.drive) S.drive.top += el; S.tm[ti].top += el;
}

// in-play penalty draw: returns null or {cat, side}
function inPlayPenalty(S, O, D, kind) {
  const P = S.L.pen, mo = O.off.pen_mult || 1, md = D.def.pen_mult || 1, u = S.rng();
  let acc = 0;
  const list = kind === 'pass'
    ? [['HOLD_O', P.HOLD_O.pass * mo], ['OPI', P.OPI.pass * mo], ['IDP_O', P.IDP_O.pass * mo], ['PF_O', P.PF_O.pass * mo], ['DPI', P.DPI.pass * md], ['DHOLD', P.DHOLD.pass * md], ['PF_D', P.PF_D.pass * md]]
    : [['HOLD_O', P.HOLD_O.run * mo], ['PF_O', P.PF_O.run * mo], ['PF_D', P.PF_D.run * md]];
  for (const [c, r] of list) { acc += r; if (u < acc) return c; }
  return null;
}
const PEN_NAME = { HOLD_O: 'Offensive Holding', OPI: 'Offensive Pass Interference', IDP_O: 'Ineligible Downfield Pass', PF_O: 'Unnecessary Roughness', DPI: 'Defensive Pass Interference', DHOLD: 'Defensive Holding', PF_D: 'Roughing the Passer' };

/* apply an offensive in-play foul (play nullified); returns true if applied */
function applyOffFoul(S, O, D, cat, preText, snap) {
  const ti = S.pos;
  const yds = cat === 'IDP_O' ? 5 : cat === 'PF_O' ? 15 : 10;
  const y = Math.min(yds, Math.floor((100 - S.yl) / 2));
  S.tm[ti].pen++; S.tm[ti].penY += y; S.tm[ti].plays--; if (S.d === 3) S.tm[ti].d3a--; if (S.d === 4) S.tm[ti].d4a--;
  const txt = `PENALTY on ${O.team}, ${PEN_NAME[cat]}, ${y} yards, enforced at ${spotText(O.team, D.team, S.yl)} - No Play.`;
  S.yl += y; S.tg += y;
  if (S.rec) rec(S, { ...snap, type: 'PEN', yds: -y, res: 'PEN', td: 0, to: 0, pen: { team: O.team, yds: y, desc: txt }, desc: preText + ' ' + txt, spec: null });
  advance(S, playDur(S), 0); S.running = false;
  return true;
}

function sampleRun(S, r, D, z) {
  // documented 50/50 mix: rusher's own distribution (itself mixed with his position by n/(n+60)) and the defence's
  // allowed distribution (shrunk to league by n/(n+200)); exact empirical integer-yard distributions.
  // Short yardage (togo <= 2): league short-yardage tilt by yardage bin (rejection sampling).
  const rng = S.rng, L = S.L;
  const draw = () => {
    const u = tilt(rng(), z);
    if (rng() < 0.5 && D.def.run_d) {
      const w = D.def.run_n / (D.def.run_n + 200);
      return ds(rng() < w ? D.def.run_d : L.run_d.RB, u);
    }
    return ds(r.runD && rng() < r.runW ? r.runD : r.runPosD, u);
  };
  if (!(S.tg <= 2 && S.yl > 10 && L.run_short_tilt)) return draw();
  const T = L.run_short_tilt, mx = Math.max(...T.r);
  for (let k = 0; k < 25; k++) {
    const y = draw();
    let b = 0; while (b < T.r.length - 1 && y > T.edges[b + 1]) b++;
    if (rng() * mx < T.r[b]) return y;
  }
  return draw();
}

function runPlay(S, O, D) {
  const ti = S.pos, rng = S.rng, L = S.L, st = S.st;
  const r = pickRusher(S, O, S.yl);
  const clkAt = S.clk, d = S.d, tg = S.tg, yl = S.yl;
  const snap = { q: S.q, clk: Math.round(clkAt), pos: O.team, d, tg, yl, qb: O.qb.id, player: r.id, name: r.short, ppos: r.pos };
  const pre = S.rec ? `(${fmtClock(clkAt)}) ${dist(d, tg, yl)} ${spotText(O.team, D.team, yl)}:` : '';
  S.tm[ti].runs++;
  const pc = inPlayPenalty(S, O, D, 'run');
  let yds;
  if (yl <= 10) {
    const p = sigm(logit(L.gl_run_td[Math.max(1, Math.round(yl)) - 1]) + (O.off.gl_lo || 0) + (D.def.gl_lo || 0) + 0.3 * O.z);
    if (rng() < p) yds = yl;
    else { yds = Math.round(sampleRun(S, r, D, O.z)); let k = 0; while (yds >= yl && k++ < 5) yds = Math.round(sampleRun(S, r, D, O.z)); if (yds >= yl) yds = yl - 1; }
  } else if (yl >= 93 && L.run_d_backed && rng() < 0.5) yds = ds(L.run_d_backed, rng());
  else yds = Math.round(sampleRun(S, r, D, O.z));
  if (yds > yl) yds = yl;
  if (yl >= 80) { if (rng() < safetyRate(S, 'run')) yds = yl - 100; else if (yl - yds > 99) yds = yl - 99; }
  if (pc === 'HOLD_O' || pc === 'PF_O') {
    if (!(yds <= 0)) { const gap = pickObj(L.gap_mix, rng()); applyOffFoul(S, O, D, pc, pre + ` ${r.short} ${GAPTXT[gap]} for ${yds} yards.`, snap); return; }
  }
  const gap = pickObj(L.gap_mix, rng());
  const td = yds >= yl;
  // fumble
  const fum = !td && rng() < L.run_fum_lost;
  st.ra[r.gi]++; st.ry[r.gi] += yds; if (yds > st.rlong[r.gi]) st.rlong[r.gi] = yds;
  S.tm[ti].yds += yds;
  let pf = pc === 'PF_D' ? 15 : 0;
  const newYl = yl - yds;
  const oob = !td && rng() < L.oob.run;
  let txt = `${r.short} ${GAPTXT[gap]} ${td ? 'for ' + yds + ' yards, TOUCHDOWN.' : `${oob ? 'ran ob at' : 'to'} ${spotText(O.team, D.team, Math.max(0, newYl))} for ${yds === 0 ? 'no gain' : yds + ' yards'}${oob ? '' : ` (${tackler(S, 1 - ti, 'RUN')})`}.`}`;
  const spec = S.rec ? specRow(S, O, D, { k: 'R', res: 'R', yds, td: td ? 1 : 0, gap }) : null;
  if (td) {
    st.rtd[r.gi]++;
    if (S.rec) rec(S, { ...snap, type: 'R', yds, res: 'R', td: 1, to: 0, pen: null, scoring: 'TD', desc: `${pre} ${txt}`, spec });
    S.tm[ti].fd++;
    touchdown(S, ti, 'RUSH');
    if (S.rec) S.plays[S.plays.length - 1].score = [S.sc[0], S.sc[1]];
    consume(S, ti, 'inc', false);
    return;
  }
  if (newYl >= 100) { // safety
    if (S.rec) rec(S, { ...snap, type: 'R', yds, res: 'R', td: 0, to: 0, pen: null, scoring: 'SAF', desc: `${pre} ${r.short} ${GAPTXT[gap]} tackled in the end zone for ${yds} yards, SAFETY.`, spec });
    safety(S, 1 - ti); consume(S, ti, 'inc', false); return;
  }
  if (fum) {
    st.fum[r.gi]++; S.tm[ti].fuml++;
    const rtd = rng() < L.run_fum_ret_td;
    txt += ` FUMBLES (${tackler(S, 1 - ti, 'RUN')}), RECOVERED by ${D.team}${rtd ? ' and returned for a TOUCHDOWN' : ''}.`;
    if (S.rec) rec(S, { ...snap, type: 'R', yds, res: 'FUM', td: 0, to: 1, pen: null, desc: `${pre} ${txt}`, spec });
    consume(S, ti, 'inc', false);
    if (rtd) { endDrive(S, 'FUMBLE', 0); S.pos = 1 - ti; startDrive(S, 1 - ti, 'Fumble'); touchdown(S, 1 - ti, 'FUM'); }
    else changePoss(S, 1 - ti, 100 - newYl, 'Fumble', 'FUMBLE', 0);
    return;
  }
  let penObj = null;
  if (pf) {
    const y = Math.min(15, Math.floor(newYl / 2));
    S.tm[1 - ti].pen++; S.tm[1 - ti].penY += y;
    penObj = { team: D.team, yds: y, desc: `PENALTY on ${D.team}, Unnecessary Roughness, ${y} yards, enforced at ${spotText(O.team, D.team, newYl)}.` };
    txt += ' ' + penObj.desc;
  }
  const ylAfter = newYl - (penObj ? penObj.yds : 0);
  const o = S.rec ? rec(S, { ...snap, type: 'R', yds, res: 'R', td: 0, to: 0, pen: penObj, desc: `${pre} ${txt}`, spec }) : null;
  moveChains(S, ti, yl - ylAfter, !!penObj, o);
  const stopWin = (S.q === 2 && S.clk <= 120) || (S.q >= 4 && S.clk <= 300);
  if (S.pending) { consume(S, ti, 'inc', false); return; }
  if (penObj) consume(S, ti, 'inc', false);
  else if (oob && stopWin) { S.running = false; consume(S, ti, 'oob_stop', false); }
  else { S.running = true; consume(S, ti, oob ? 'oob' : 'run', true); }
  if (S.pos === ti && S.d > 4) changePoss(S, 1 - ti, 100 - S.yl, 'Downs', 'DOWNS', 0);
}
const GAPTXT = { LE: 'left end', LT: 'left tackle', LG: 'left guard', M: 'up the middle', RG: 'right guard', RT: 'right tackle', RE: 'right end' };

function moveChains(S, ti, gain, autoFirst, o) {
  S.yl -= gain;
  const d0 = S.d;
  if (autoFirst || gain >= S.tg) {
    S.d = 1; S.tg = Math.min(10, S.yl); S.tm[ti].fd++;
    if (d0 === 3) S.tm[ti].d3c++; if (d0 === 4) S.tm[ti].d4c++;
    if (o) o.first = true;
  } else { S.d++; S.tg -= gain; }
  if (S.yl <= 20 && !S.curDriveRZ) { S.curDriveRZ = true; S.tm[ti].rz++; }
}

function passPlay(S, O, D) {
  const ti = S.pos, rng = S.rng, L = S.L, st = S.st, qb = O.qb, z = O.z;
  const clkAt = S.clk, d = S.d, tg = S.tg, yl = S.yl;
  const pre = S.rec ? `(${fmtClock(clkAt)}) ${dist(d, tg, yl)} ${spotText(O.team, D.team, yl)}: (Shotgun)` : '';
  S.tm[ti].db++;
  const b = bucketOf(d, tg);
  let pSack = sigm(logit(L.sack_rate[b]) + (qb.sack_lo || 0) + (D.def.sack_lo || 0) + S.wx.sack); // sacks: QB + defence effects only (not the scoring offset); more in snow
  if (yl >= 93 && L.backed) pSack *= L.backed.sack_mult;
  const pScr = sigm(logit(L.scr_rate[b]) + (qb.scr_lo || 0));
  const forcedSaf = yl >= 80 && rng() < safetyRate(S, 'pass');
  const u = forcedSaf ? 0 : rng();
  const snapB = { q: S.q, clk: Math.round(clkAt), pos: O.team, d, tg, yl, qb: qb.id };
  if (u < pSack) { // ---------------------------------------------------- sack
    let y = ds(yl >= 93 && L.backed && L.backed.sack_d ? L.backed.sack_d : L.sack_d, rng());
    let loss = Math.max(0, -y);
    if (forcedSaf) loss = 100 - yl; else if (yl + loss >= 100) loss = 99 - yl; // safeties come only from the league rate
    S.tm[ti].sacks++; st.sk[qb.gi]++; st.sky[qb.gi] += loss;
    const newYl = yl + loss;
    const spec = S.rec ? specRow(S, O, D, { k: 'P', rt: null, ay: null, pl: null, res: 'S', yds: -loss, yac: null, td: 0 }) : null;
    const snap = { ...snapB, type: 'S', player: qb.id, name: qb.short, ppos: 'QB' };
    if (newYl >= 100) {
      if (S.rec) rec(S, { ...snap, yds: -loss, res: 'SACK', td: 0, to: 0, pen: null, scoring: 'SAF', desc: `${pre} ${qb.short} sacked in the end zone (${tackler(S, 1 - ti, 'EDGE')}), SAFETY.`, spec });
      safety(S, 1 - ti); consume(S, ti, 'inc', false); return;
    }
    if (rng() < L.sack_fum_lost) {
      st.fum[qb.gi]++; S.tm[ti].fuml++;
      if (S.rec) rec(S, { ...snap, yds: -loss, res: 'FUM', td: 0, to: 1, pen: null, desc: `${pre} ${qb.short} sacked at ${spotText(O.team, D.team, newYl)} for -${loss} yards (${tackler(S, 1 - ti, 'EDGE')}). FUMBLES, RECOVERED by ${D.team}.`, spec });
      consume(S, ti, 'inc', false);
      changePoss(S, 1 - ti, 100 - newYl, 'Fumble', 'FUMBLE', 0); return;
    }
    const o = S.rec ? rec(S, { ...snap, yds: -loss, res: 'SACK', td: 0, to: 0, pen: null, desc: `${pre} ${qb.short} sacked at ${spotText(O.team, D.team, newYl)} for ${loss ? '-' + loss + ' yards' : 'no gain'} (${tackler(S, 1 - ti, 'EDGE')}).`, spec }) : null;
    moveChains(S, ti, -loss, false, o);
    S.running = true; consume(S, ti, 'sack', true);
    if (S.pos === ti && S.d > 4) changePoss(S, 1 - ti, 100 - S.yl, 'Downs', 'DOWNS', 0);
    return;
  }
  if (u < pSack + pScr) { // ------------------------------------------- scramble
    S.tm[ti].scr++;
    let y = ds(L.scr_d, rng());
    if (y > yl) y = yl;
    if (yl - y > 99) y = yl - 99;
    const td = y >= yl;
    st.ra[qb.gi]++; st.ry[qb.gi] += y; if (y > st.rlong[qb.gi]) st.rlong[qb.gi] = y;
    S.tm[ti].yds += y;
    const side = rng() < 0.5 ? 'left' : 'right';
    const snap = { ...snapB, type: 'SC', player: qb.id, name: qb.short, ppos: 'QB' };
    const spec = S.rec ? specRow(S, O, D, { k: 'R', res: 'R', yds: y, td: td ? 1 : 0, gap: side === 'left' ? 'LE' : 'RE', fm: 'SHOTGUN' }) : null;
    if (td) {
      st.rtd[qb.gi]++;
      if (S.rec) rec(S, { ...snap, yds: y, res: 'R', td: 1, to: 0, pen: null, scoring: 'TD', desc: `${pre} ${qb.short} scrambles ${side} end for ${y} yards, TOUCHDOWN.`, spec });
      S.tm[ti].fd++; touchdown(S, ti, 'RUSH'); if (S.rec) S.plays[S.plays.length - 1].score = [S.sc[0], S.sc[1]];
      consume(S, ti, 'inc', false); return;
    }
    const oob = rng() < L.oob.scr;
    const o = S.rec ? rec(S, { ...snap, yds: y, res: 'R', td: 0, to: 0, pen: null, desc: `${pre} ${qb.short} scrambles ${side} end ${oob ? 'ran ob ' : ''}at ${spotText(O.team, D.team, yl - y)} for ${y} yards${oob ? '' : ` (${tackler(S, 1 - ti, 'PASS')})`}.`, spec }) : null;
    moveChains(S, ti, y, false, o);
    const stopWin = (S.q === 2 && S.clk <= 120) || (S.q >= 4 && S.clk <= 300);
    if (oob && stopWin) { S.running = false; consume(S, ti, 'oob_stop', false); }
    else { S.running = true; consume(S, ti, oob ? 'oob' : 'run', true); }
    if (S.pos === ti && S.d > 4) changePoss(S, 1 - ti, 100 - S.yl, 'Downs', 'DOWNS', 0);
    return;
  }
  // ----------------------------------------------------------------- attempt
  const r = pickRec(S, O, yl <= 20);
  let ay;
  if (yl > 20) {
    const ua = rng();
    ay = rng() < r.ayW ? qs(r.ay_q, ua) : qs(r.ayPos.open, ua);
    // down/distance quantile shift (league 3rd-and-long throws travel further than early-down throws)
    const sk = d === 1 ? 'd1' : d === 2 ? 'd2' : tg <= 3 ? 'd34s' : tg <= 7 ? 'd34m' : tg <= 12 ? 'd34l' : 'd34x';
    if (L.ay_sit && L.ay_sit[sk]) ay += qs(L.ay_sit[sk], ua);
    if (ay > 0) ay *= qb.adot_f || 1;
    ay = Math.round(ay);
    if (ay > yl) ay = yl; // end-zone throw (nflverse records end-zone air yards to the goal line)
  } else {
    const key = yl <= 3 ? 'g3' : yl <= 7 ? 'g7' : yl <= 12 ? 'g12' : 'g20';
    const rz = r.ayPos.rz[key];
    ay = Math.round(qs(rz, rng()) * yl);
    if (ay > yl) ay = yl;
  }
  if (ay < -10) ay = -10;
  if (yl - ay > 99) ay = yl - 99; // cannot catch behind his own goal line
  const ez = ay >= yl;
  const ab = ayBin(ay);
  const pInt = L.int_bin[ab] * (qb.int_mult || 1) * (D.def.int_mult || 1) * Math.exp(-0.3 * z);
  const base = ez ? L.cp_ez_bin[ab] : L.cp_bin[ab];
  const pc = sigm(logit(base) + ((qb.cpoe || 0) + (D.def.cpoe || 0)) / 100 / Math.max(0.12, base * (1 - base)) + (r.catch_lo || 0) + ((D.def.pos_cmp && D.def.pos_cmp[r.pos]) || 0) + 0.25 * z
    + S.wx.cmp + (ay >= 20 ? S.wx.cmpDeep : 0)); // weather: lower completion in wind, more so deep, and in the cold
  const pen = inPlayPenalty(S, O, D, 'pass');
  const u2 = rng();
  st.pa[qb.gi]++; st.tg[r.gi]++;
  const loc = pickLoc(S, ay);
  const dirTxt = `${ay >= 15 ? 'deep' : 'short'} ${loc === 'L' ? 'left' : loc === 'R' ? 'right' : 'middle'}`;
  const snap = { ...snapB, type: 'P', player: r.id, name: r.short, ppos: r.pos };
  // defensive fouls on throws that fail
  if (u2 < pInt) { // ------------------------------------------------ interception
    if (pen === 'DPI' || pen === 'DHOLD' || pen === 'PF_D') { defPassFoul(S, O, D, pen, ay, r, snap, pre, dirTxt, true); return; }
    st.pint[qb.gi]++; S.tm[ti].ints++;
    const spotYl = yl - ay; // from offence view
    let defYl, tb = false;
    const pick6 = rng() < L.int_ret_td;
    let ret = 0;
    if (ez && rng() < 0.6) { tb = true; defYl = 80; }
    else { ret = Math.round(qs(L.int_ret_q, rng())); defYl = clamp(100 - spotYl - ret, 1, 99); if (defYl <= 0) defYl = 1; }
    const who = tackler(S, 1 - ti, 'INT');
    const txt = `${pre} ${qb.short} pass ${dirTxt} intended for ${r.short} INTERCEPTED by ${who} at ${ez ? D.team + ' end zone' : spotText(O.team, D.team, spotYl)}. ` + (tb ? 'Touchback.' : pick6 ? `${who} for ${100 - (100 - spotYl)} yards, TOUCHDOWN.` : `${who} to ${spotText(D.team, O.team, defYl)} for ${ret} yards.`);
    const spec = S.rec ? specRow(S, O, D, { k: 'P', r, ay, pl: loc, res: 'X', yds: 0, yac: null, td: 0 }) : null;
    if (S.rec) rec(S, { ...snap, yds: 0, res: 'X', td: 0, to: 1, pen: null, desc: txt, spec });
    consume(S, ti, 'inc', false);
    if (pick6) { endDrive(S, 'INT', 0); S.pos = 1 - ti; startDrive(S, 1 - ti, 'Interception'); touchdown(S, 1 - ti, 'INT'); }
    else changePoss(S, 1 - ti, defYl, 'Interception', 'INT', 0);
    return;
  }
  const comp = u2 < pInt + (1 - pInt) * pc;
  if (!comp) { // ---------------------------------------------------- incomplete
    if (pen === 'DPI' || pen === 'DHOLD' || pen === 'PF_D') { defPassFoul(S, O, D, pen, ay, r, snap, pre, dirTxt, false); return; }
    if ((pen === 'HOLD_O' || pen === 'IDP_O' || pen === 'PF_O' || pen === 'OPI') && d < 3) { st.pa[qb.gi]--; st.tg[r.gi]--; applyOffFoul(S, O, D, pen === 'OPI' ? 'HOLD_O' : pen, `${pre} ${qb.short} pass incomplete ${dirTxt} to ${r.short}.`, snap); return; }
    const spec = S.rec ? specRow(S, O, D, { k: 'P', r, ay, pl: loc, res: 'I', yds: 0, yac: null, td: 0 }) : null;
    const o = S.rec ? rec(S, { ...snap, yds: 0, res: 'I', td: 0, to: 0, pen: null, desc: `${pre} ${qb.short} pass incomplete ${dirTxt} to ${r.short}${rng() < 0.35 ? ` (${tackler(S, 1 - ti, 'PASS')})` : ''}.`, spec }) : null;
    moveChains(S, ti, 0, false, o);
    S.running = false; consume(S, ti, 'inc', false);
    if (S.pos === ti && S.d > 4) changePoss(S, 1 - ti, 100 - S.yl, 'Downs', 'DOWNS', 0);
    return;
  }
  // ------------------------------------------------------------------ complete
  let yac = 0, yds;
  if (ez) yds = yl;
  else {
    const uq = tilt(rng(), z);
    yac = ds(L.yac_d[ab], Math.min(uq, 0.99999));
    const shift = ((r.yac_oe || 0) + (D.def.yac_oe || 0)) * (0.5 + uq);
    if (yac > 0) yac = Math.max(0, Math.round(yac + shift)); // receiver/defence YAC-over-expected shifts positive YAC only
    if (S.wx.yac && yac > 0) { const f = Math.floor(S.wx.yac); yac = Math.max(0, yac + f + (rng() < S.wx.yac - f ? 1 : 0)); } // rain: shorter YAC (wet games only, so dry games keep their random stream)
    if (yl <= 20 && yac > 0) yac = Math.round(yac * (S.L.rz_yac_scale || 1));
    yds = ay + yac;
    if (yds > yl) { yds = yl; yac = yl - ay; }
    if (yl - yds > 99) { yds = yl - 99; yac = yds - ay; } // tackled at the 1 (safeties come from the league rate)
  }
  if ((pen === 'HOLD_O' || pen === 'OPI' || pen === 'IDP_O' || pen === 'PF_O') && yds > 0) { st.pa[qb.gi]--; st.tg[r.gi]--; applyOffFoul(S, O, D, pen === 'OPI' ? 'OPI' : pen, `${pre} ${qb.short} pass ${dirTxt} to ${r.short} for ${yds} yards.`, snap); return; }
  const td = yds >= yl;
  st.pc[qb.gi]++; st.py[qb.gi] += yds; st.rc[r.gi]++; st.rcy[r.gi] += yds; if (yds > st.rclong[r.gi]) st.rclong[r.gi] = yds;
  S.tm[ti].yds += yds;
  const spec = S.rec ? specRow(S, O, D, { k: 'P', r, ay, pl: loc, res: 'C', yds, yac, td: td ? 1 : 0 }) : null;
  if (td) {
    st.ptd[qb.gi]++; st.rctd[r.gi]++;
    if (S.rec) rec(S, { ...snap, yds, res: 'C', td: 1, to: 0, pen: null, scoring: 'TD', desc: `${pre} ${qb.short} pass ${dirTxt} to ${r.short} for ${yds} yards, TOUCHDOWN.`, spec });
    S.tm[ti].fd++; touchdown(S, ti, 'PASS'); if (S.rec) S.plays[S.plays.length - 1].score = [S.sc[0], S.sc[1]];
    consume(S, ti, 'inc', false); return;
  }
  const newYl = yl - yds;
  if (newYl >= 100) {
    if (S.rec) rec(S, { ...snap, yds, res: 'C', td: 0, to: 0, pen: null, scoring: 'SAF', desc: `${pre} ${qb.short} pass ${dirTxt} to ${r.short} for ${yds} yards, tackled in the end zone, SAFETY.`, spec });
    safety(S, 1 - ti); consume(S, ti, 'inc', false); return;
  }
  if (rng() < L.rec_fum_lost) {
    st.fum[r.gi]++; S.tm[ti].fuml++;
    if (S.rec) rec(S, { ...snap, yds, res: 'FUM', td: 0, to: 1, pen: null, desc: `${pre} ${qb.short} pass ${dirTxt} to ${r.short} to ${spotText(O.team, D.team, newYl)} for ${yds} yards. FUMBLES (${tackler(S, 1 - ti, 'PASS')}), RECOVERED by ${D.team}.`, spec });
    consume(S, ti, 'inc', false); changePoss(S, 1 - ti, 100 - newYl, 'Fumble', 'FUMBLE', 0); return;
  }
  let penObj = null;
  if (pen === 'PF_D') {
    const y = Math.min(15, Math.floor(newYl / 2));
    S.tm[1 - ti].pen++; S.tm[1 - ti].penY += y;
    penObj = { team: D.team, yds: y, desc: `PENALTY on ${D.team}, Unnecessary Roughness, ${y} yards, enforced at ${spotText(O.team, D.team, newYl)}.` };
  }
  const hurry = tempoOf(S, ti) === 'hurry';
  const oob = rng() < (hurry ? L.oob.comp_hurry * 1.5 : L.oob.comp) * (loc === 'M' ? 0.3 : 1.3);
  const o = S.rec ? rec(S, { ...snap, yds, res: 'C', td: 0, to: 0, pen: penObj, desc: `${pre} ${qb.short} pass ${dirTxt} to ${r.short} ${oob ? 'ran ob ' : ''}to ${spotText(O.team, D.team, newYl)} for ${yds} yards${oob ? '' : ` (${tackler(S, 1 - ti, 'PASS')})`}.${penObj ? ' ' + penObj.desc : ''}`, spec }) : null;
  moveChains(S, ti, yds + (penObj ? penObj.yds : 0), !!penObj, o);
  const stopWin = (S.q === 2 && S.clk <= 120) || (S.q >= 4 && S.clk <= 300);
  if (penObj) { S.running = false; consume(S, ti, 'inc', false); }
  else if (oob && stopWin) { S.running = false; consume(S, ti, 'oob_stop', false); }
  else { S.running = true; consume(S, ti, oob ? 'oob' : 'run', true); }
  if (S.pos === ti && S.d > 4) changePoss(S, 1 - ti, 100 - S.yl, 'Downs', 'DOWNS', 0);
}

function defPassFoul(S, O, D, pen, ay, r, snap, pre, dirTxt, wasInt) {
  const ti = S.pos, yl = S.yl;
  let y;
  if (pen === 'DPI') y = clamp(Math.max(1, ay > 0 ? ay : Math.round(qs(S.L.pen.DPI_yds_q, S.rng()))), 1, yl - 1);
  else if (pen === 'DHOLD') y = Math.min(5, Math.floor(yl / 2));
  else y = Math.min(15, Math.floor(yl / 2));
  if (y < 1) y = 1;
  if (yl - y < 1) y = yl - 1;
  S.tm[1 - ti].pen++; S.tm[1 - ti].penY += y;
  const txt = `${pre} ${qb(S, O).short} pass ${dirTxt} intended for ${r.short}. PENALTY on ${D.team}, ${PEN_NAME[pen]}, ${y} yards, enforced at ${spotText(O.team, D.team, yl)}.${pen === 'DPI' ? '' : ''}`;
  S.st.pa[O.qb.gi]--; S.st.tg[r.gi]--; // no attempt on accepted foul
  S.tm[ti].plays--; if (S.d === 3) S.tm[ti].d3a--; if (S.d === 4) S.tm[ti].d4a--;
  const o = S.rec ? rec(S, { ...snap, type: 'PEN', yds: y, res: 'PEN', td: 0, to: 0, pen: { team: D.team, yds: y, desc: `${PEN_NAME[pen]}, ${y} yards` }, desc: txt, spec: null }) : null;
  moveChains(S, ti, y, true, o);
  S.running = false; consume(S, ti, 'inc', false);
}
function qb(S, O) { return O.qb; }

function pickLoc(S, ay) {
  const p = S.L.loc_by_ab[ayBin(ay)], u = S.rng();
  return u < p[0] ? 'L' : u < p[0] + p[1] ? 'M' : 'R';
}

/* PlaySpec row (SPEC.md order) for animation */
function specRow(S, O, D, x) {
  const rng = S.rng, rz = S.yl <= 20;
  let rt = x.rt === undefined ? null : x.rt, cv = null, mz = null;
  if (x.k === 'P' || x.res === 'S') {
    cv = pickObj(rz ? D.rzcov : D.cov, rng());
    mz = MAN_COV.has(cv) ? 'M' : cv === 'OTH' ? (rng() < (D.mz.M || 0.4) ? 'M' : 'Z') : 'Z';
    if (x.r && rt === null && x.ay != null) rt = pickRoute(S, x.r, x.ay, rz);
  }
  let pl = x.pl || null;
  if (pl === 'M' && rt && ROUTE_SIDE_ONLY.has(rt)) pl = rng() < 0.5 ? 'L' : 'R';
  const run = x.k === 'R';
  const box = Math.round((run ? D.def.box_run || 6.6 : D.def.box_pass || 6.3) + (rng() - 0.5) * 1.6);
  let prs = null, bl = null;
  if (!run) {
    const blitz = rng() < (D.def.blitz || 0.28);
    prs = blitz ? 5 + (rng() < 0.2 ? 1 : 0) : 4 - (rng() < 0.08 ? 1 : 0);
    bl = blitz ? prs - 4 : 0;
  }
  const fm = x.fm || pickObj((O.form[run ? 'run' : 'pass'] || {}).fm || { SHOTGUN: 1 }, rng());
  const pe = pickObj((O.form[run ? 'run' : 'pass'] || {}).pe || { '1 RB, 1 TE, 3 WR': 1 }, rng());
  let ay = x.ay == null ? null : x.ay;
  if (ay != null && x.td && ay >= S.yl) ay = S.yl + 1 + Math.floor(rng() * 6); // visual end-zone depth for the drawing
  return [2026, (PAR.game && PAR.game.week) || 15, D.team, S.d, S.tg, S.yl, x.k, run ? null : rt, run ? null : ay, run ? null : x.pl === null ? null : pl, cv, mz, box, prs, bl, fm, pe,
    x.res, x.yds, x.yac == null ? null : x.yac, x.td || 0, null, null, null, null, null, run ? (x.gap || 'M') : null];
}
function pickRoute(S, r, ay, rz) {
  const arr = r.routesArr || defaultRoutes(r.pos);
  let tot = 0;
  const w = arr.map((o) => { const sd = 4 + 0.35 * Math.abs(o.ay); const v = (rz ? o.rz + 0.5 : o.n) * Math.exp(-0.5 * ((ay - o.ay) / sd) ** 2); tot += v; return v; });
  if (tot <= 0) return ay >= 20 ? 'GO' : ay <= 0 ? 'SCREEN' : 'HITCH';
  let t = S.rng() * tot;
  for (let i = 0; i < arr.length; i++) { t -= w[i]; if (t <= 0) return arr[i].k; }
  return arr[arr.length - 1].k;
}
const DEF_ROUTES = {
  WR: [['HITCH', 20, 7], ['OUT', 12, 8], ['SLANT', 10, 7], ['IN', 9, 11], ['CROSS', 12, 6], ['POST', 7, 19], ['GO', 10, 28], ['CORNER', 5, 19], ['SCREEN', 6, -2], ['DEEP_OUT', 4, 14]],
  TE: [['HITCH', 18, 5], ['OUT', 12, 5], ['FLAT', 14, 1], ['CROSS', 16, 6], ['IN', 10, 9], ['CORNER', 6, 14], ['POST', 4, 15], ['SCREEN', 5, -2], ['GO', 5, 20]],
  RB: [['FLAT', 30, 0], ['SCREEN', 25, -3], ['SWING', 12, -1], ['ANGLE', 10, 4], ['HITCH', 6, 3], ['WHEEL', 4, 15], ['CROSS', 6, 3]],
};
function defaultRoutes(pos) { return (DEF_ROUTES[pos] || DEF_ROUTES.WR).map(([k, n, ay]) => ({ k, n, ay, rz: n / 5 })); }

/* -------------------------------------------------------------- WP -------- */
export function homeWP(st) {
  if (!WP || !PAR) return null;
  const home = PAR.home.team;
  const posHome = st.pos === home || st.pos === 0;
  const sc = st.score; const sd = clamp(posHome ? sc[0] - sc[1] : sc[1] - sc[0], -40, 40);
  const g = st.q <= 4 ? (4 - st.q) * 900 + st.clk : 0;
  if (st.final) return sc[0] > sc[1] ? 1 : sc[0] < sc[1] ? 0 : 0.5;
  const t = clamp(g, 0, 3600) / 3600, s1 = 1 / Math.sqrt(t * 60 + 1);
  const spread = (PAR.market && PAR.market.spread_home) || 0;
  const sp = posHome ? spread : -spread;
  const fp = (50 - st.yl) / 50;
  const to = st.to || [3, 3];
  const tod = ((posHome ? to[0] - to[1] : to[1] - to[0])) / 3;
  const r2h = st.q <= 2 ? (st.r2hHome === undefined ? 0 : (posHome ? +st.r2hHome : +!st.r2hHome)) : 0;
  const f = [sd / 14, sd / 14 * s1 * 4, sp / 14 * t, fp, fp * s1 * 2, st.d === 3 ? 1 : 0, st.d === 4 ? 1 : 0, clamp(st.tg || 10, 1, 30) / 10, tod, tod * s1, r2h, sd === 0 ? s1 : 0];
  let x = WP.intercept; for (let i = 0; i < f.length; i++) x += WP.coef[i] * f[i];
  let p = sigm(x);
  if (st.q === 5) { // overtime: use the in-possession model with ~half the remaining-time scale
    const tt = st.clk / 3600, s2 = 1 / Math.sqrt(tt * 60 + 1);
    const f2 = [sd / 14, sd / 14 * s2 * 4, 0, fp, fp * s2 * 2, f[5], f[6], f[7], tod, tod * s2, 0, sd === 0 ? s2 : 0];
    x = WP.intercept; for (let i = 0; i < f2.length; i++) x += WP.coef[i] * f2[i];
    p = sigm(x);
  }
  return posHome ? p : 1 - p;
}
function wpAfter(S) {
  if (!WP) return null;
  const home = S.T[0].team;
  if (S.over) return S.sc[0] > S.sc[1] ? 1 : S.sc[0] < S.sc[1] ? 0 : 0.5;
  let pos = S.pos, yl = S.yl, d = S.d, tg = S.tg, sc = [S.sc[0], S.sc[1]];
  if (S.pending === 'PAT') { sc[S.pos] += 1; pos = 1 - S.pos; yl = 72; d = 1; tg = 10; }
  else if (S.pending === 'KO') { pos = 1 - S.kicker; yl = 72; d = 1; tg = 10; }
  return Math.round(1000 * homeWP({ pos: pos === 0 ? home : S.T[1].team, yl, d, tg, q: S.q, clk: S.clk, score: sc, to: S.to, r2hHome: S.recv1 === 1 })) / 1000;
}

/* --------------------------------------------------------- one game ------- */
function playGame(ctx, seed, record) {
  const rng = makeRng(seed >>> 0);
  const S = newState(ctx, rng, record);
  const W = ctx.W; S.wx = W.p > 0 && wetDraw(seed >>> 0) < W.p ? W.wetW : (W.dry || W);
  S.recv1 = rng() < 0.5 ? 0 : 1;
  S.kicker = 1 - S.recv1; S.pending = 'KO'; S.running = false;
  let guard = 0;
  while (!S.over && guard++ < 600) {
    const n0 = record ? S.plays.length : 0;
    if (S.pending === 'KO') { S.running = false; kickoff(S); }
    else if (S.pending === 'PAT') { S.running = false; pat(S); }
    else scrimmageSnap(S);
    if (!S.over && S.pending !== 'PAT') endOfPeriod(S);
    if (S.ot && !S.over) checkOTEnd(S);
    if (record) for (let k = n0; k < S.plays.length; k++) { S.plays[k].score = k === S.plays.length - 1 ? [S.sc[0], S.sc[1]] : S.plays[k].score; }
    if (record && S.plays.length > n0) S.plays[S.plays.length - 1].wp = wpAfter(S);
  }
  if (S.drive && !S.drive.result) endDrive(S, 'END GAME', 0);
  return S;
}

function boxScore(S) {
  const ctx = S.ctx, st = S.st;
  const passing = [], rushing = [], receiving = [], kicking = [], punting = [];
  for (const p of ctx.all) {
    const i = p.gi;
    if (st.pa[i] || st.sk[i]) passing.push({ id: p.id, name: p.short, team: p.team, att: st.pa[i], cmp: st.pc[i], yds: st.py[i], td: st.ptd[i], int: st.pint[i], sacks: st.sk[i], sack_yds: st.sky[i] });
    if (st.ra[i]) rushing.push({ id: p.id, name: p.short, team: p.team, car: st.ra[i], yds: st.ry[i], td: st.rtd[i], long: st.rlong[i], fum_lost: st.fum[i] });
    if (st.tg[i]) receiving.push({ id: p.id, name: p.short, team: p.team, tgt: st.tg[i], rec: st.rc[i], yds: st.rcy[i], td: st.rctd[i], long: st.rclong[i] });
  }
  for (let t = 0; t < 2; t++) {
    const T = S.T[t], m = S.tm[t];
    kicking.push({ id: T.k.id, name: T.k.short, team: T.team, fg_att: m.fga, fg_made: m.fgm, xp_att: m.xpa, xp_made: m.xpm });
    punting.push({ id: T.p.id, name: T.p.short, team: T.team, punts: m.punts });
  }
  const by = (a, k) => a.sort((x, y) => y[k] - x[k]);
  return { passing: by(passing, 'att'), rushing: by(rushing, 'yds'), receiving: by(receiving, 'yds'), kicking, punting, team: { [S.T[0].team]: S.tm[0], [S.T[1].team]: S.tm[1] } };
}

export function simulateGame(opts = {}) {
  const ctx = compile(opts);
  const seed = opts.seed == null ? 1 : opts.seed;
  const S = playGame(ctx, seed, opts.record !== false);
  const H = ctx.T[0].team, A = ctx.T[1].team;
  return {
    simulated: true, label: LABEL, seed, teams: { home: H, away: A },
    final: { home: S.sc[0], away: S.sc[1] }, winner: S.sc[0] > S.sc[1] ? H : S.sc[0] < S.sc[1] ? A : null, ot: !!S.ot,
    plays: S.plays, drives: S.drives, scoring: S.scoring, box: boxScore(S),
    qb: { home: ctx.T[0].qb.id, away: ctx.T[1].qb.id }, anchor: !!opts.anchor, weather: ctx.W.info,
  };
}

/* --------------------------------------------------------- many games ----- */
function newAgg(ctx, n) {
  const np = ctx.all.length;
  return {
    n: 0, ctx, hs: new Int16Array(n), as: new Int16Array(n), ot: 0,
    py: new Float32Array(n * np), ry: new Float32Array(n * np), rcy: new Float32Array(n * np), rc: new Float32Array(n * np), td: new Uint8Array(n * np), np,
    tm: [{}, {}], plays: 0,
    // running sums per player for the average box score, and each game's overtime flag (seeds are recomputed from seed0)
    sum: Object.fromEntries(BOX_KEYS.map((key) => [key, new Float64Array(np)])), otk: new Uint8Array(n), seed0: 1,
  };
}
const BOX_KEYS = ['pa', 'pc', 'py', 'ptd', 'pint', 'sk', 'ra', 'ry', 'rtd', 'tg', 'rc', 'rcy', 'rctd'];
export const manySeed = (seed0, k) => (seed0 * 100003 + k * 7919) >>> 0; // the seed simulateMany gives game k
function addGame(A, S) {
  const k = A.n++, st = S.st, np = A.np;
  A.hs[k] = S.sc[0]; A.as[k] = S.sc[1]; if (S.ot) { A.ot++; A.otk[k] = 1; }
  for (const key of BOX_KEYS) { const src = st[key], dst = A.sum[key]; for (let i = 0; i < np; i++) dst[i] += src[i]; }
  for (let i = 0; i < np; i++) {
    const o = k * np + i;
    A.py[o] = st.py[i]; A.ry[o] = st.ry[i]; A.rcy[o] = st.rcy[i]; A.rc[o] = st.rc[i]; A.td[o] = (st.rtd[i] + st.rctd[i]) > 0 ? 1 : 0;
  }
  for (let t = 0; t < 2; t++) { const m = S.tm[t], a = A.tm[t]; for (const key in m) a[key] = (a[key] || 0) + m[key]; }
}
function quant(arr, qsArr) {
  const s = Float64Array.from(arr).sort();
  return qsArr.map((q) => { const x = q * (s.length - 1), i = Math.floor(x); return i >= s.length - 1 ? s[s.length - 1] : s[i] + (s[i + 1] - s[i]) * (x - i); });
}
function finishAgg(A) {
  const n = A.n, ctx = A.ctx, H = ctx.T[0].team, Aw = ctx.T[1].team;
  let hw = 0, aw = 0, tie = 0, sh = 0, sa = 0, sh2 = 0, sa2 = 0;
  const mh = new Map(), th = new Map();
  const mk = ctx.market;
  let hc = 0, ac = 0, ps = 0, ov = 0, un = 0, pt = 0;
  for (let k = 0; k < n; k++) {
    const h = A.hs[k], a = A.as[k];
    if (h > a) hw++; else if (a > h) aw++; else tie++;
    sh += h; sa += a; sh2 += h * h; sa2 += a * a;
    mh.set(h - a, (mh.get(h - a) || 0) + 1); th.set(h + a, (th.get(h + a) || 0) + 1);
    if (mk) {
      const m = h - a - mk.spread_home; if (m > 0) hc++; else if (m < 0) ac++; else ps++;
      const t = h + a - mk.total; if (t > 0) ov++; else if (t < 0) un++; else pt++;
    }
  }
  const hist = (m) => [...m.entries()].sort((x, y) => x[0] - y[0]);
  const players = {};
  const qv = [0.1, 0.25, 0.5, 0.75, 0.9];
  for (const p of ctx.all) {
    const i = p.gi, col = (arr) => { const o = new Float32Array(n); for (let k = 0; k < n; k++) o[k] = arr[k * A.np + i]; return o; };
    const summ = (v, lines) => { let s = 0; for (const x of v) s += x; const q = quant(v, qv); const o = { mean: +(s / n).toFixed(2), q10: q[0], q25: q[1], q50: q[2], q75: q[3], q90: q[4] }; if (lines) { o.p_over = {}; for (const L of lines) { let c = 0; for (const x of v) if (x > L) c++; o.p_over[L] = +(c / n).toFixed(4); } } return o; };
    const rec = { id: p.id, name: p.name, short: p.short, team: p.team, pos: p.pos };
    if (p.pos === 'QB') rec.pass_yds = summ(col(A.py), [174.5, 199.5, 224.5, 249.5, 274.5]);
    rec.rush_yds = summ(col(A.ry), p.pos === 'QB' ? [9.5, 19.5, 29.5] : [29.5, 49.5, 69.5, 89.5]);
    if (p.pos !== 'QB') { rec.rec_yds = summ(col(A.rcy), [19.5, 39.5, 59.5, 79.5]); rec.rec = summ(col(A.rc), [1.5, 2.5, 3.5, 4.5, 5.5]); }
    let t = 0; for (let k = 0; k < n; k++) t += A.td[k * A.np + i];
    rec.td = +(t / n).toFixed(4);
    players[p.id] = rec;
  }
  const rate = (t) => {
    const m = A.tm[t], g = n, sn = m.plays || 1;
    return {
      points: +((t === 0 ? sh : sa) / g).toFixed(2), plays: +(m.plays / g).toFixed(1), dropbacks: +(m.db / g).toFixed(1), runs: +(m.runs / g).toFixed(1),
      pass_rate: +(m.db / Math.max(1, m.db + m.runs)).toFixed(3), sacks: +(m.sacks / g).toFixed(2), ints: +(m.ints / g).toFixed(2), fum_lost: +(m.fuml / g).toFixed(2),
      penalties: +(m.pen / g).toFixed(2), pen_yds: +(m.penY / g).toFixed(1), punts: +(m.punts / g).toFixed(2), fga: +(m.fga / g).toFixed(2), fg_pct: +(m.fgm / Math.max(1, m.fga)).toFixed(3),
      xp_pct: +(m.xpm / Math.max(1, m.xpa)).toFixed(3), two_pt_att: +(m.tpa / g).toFixed(3), td: +(m.td / g).toFixed(2), yards: +(m.yds / g).toFixed(1), first_downs: +(m.fd / g).toFixed(1),
      third_down_pct: +(m.d3c / Math.max(1, m.d3a)).toFixed(3), fourth_att: +(m.d4a / g).toFixed(2), fourth_pct: +(m.d4c / Math.max(1, m.d4a)).toFixed(3),
      top_min: +(m.top / g / 60).toFixed(1), kneels: +(m.kneels / g).toFixed(2), spikes: +(m.spikes / g).toFixed(3), timeouts: +(m.to_used / g).toFixed(2),
      rz_trips: +(m.rz / g).toFixed(2), scrambles: +(m.scr / g).toFixed(2), onside: +(m.ons / g).toFixed(3),
    };
  };
  const med = (arr) => quant(arr, [0.5])[0];
  // average box score: per-player means over the n games (players with real volume only)
  const avg_box = { [H]: { passing: [], rushing: [], receiving: [] }, [Aw]: { passing: [], rushing: [], receiving: [] } };
  for (const p of ctx.all) {
    const i = p.gi, m = (key) => A.sum[key][i] / Math.max(1, n), B = avg_box[p.team]; if (!B) continue;
    const base = { id: p.id, name: p.name, short: p.short, pos: p.pos };
    const td = players[p.id] ? players[p.id].td : null;
    if (m('pa') >= 1) B.passing.push({ ...base, att: m('pa'), cmp: m('pc'), yds: m('py'), td: m('ptd'), int: m('pint'), sacks: m('sk') });
    if (m('ra') >= 0.3) B.rushing.push({ ...base, car: m('ra'), yds: m('ry'), td: m('rtd'), any_td: td });
    if (m('tg') >= 0.3) B.receiving.push({ ...base, tgt: m('tg'), rec: m('rc'), yds: m('rcy'), td: m('rctd'), any_td: td });
  }
  for (const t of [H, Aw]) { avg_box[t].passing.sort((x, y) => y.att - x.att); avg_box[t].rushing.sort((x, y) => y.yds - x.yds); avg_box[t].receiving.sort((x, y) => y.yds - x.yds); }
  // example games to replay: nearest the typical score when the favourite wins, the typical underdog win, and a
  // one-score finish. Targets come from this run; each example is found by replaying this run's seeds with the
  // play-by-play recorded (recording draws extra random numbers for the wording), so simulateGame({ ...opts, seed })
  // gives exactly the score shown.
  const favHome = hw >= aw;
  const kinds = [
    ['typical', (h, a) => (favHome ? h > a : a > h)],
    ['upset', (h, a) => (favHome ? a > h : h > a)],
    ['close', (h, a, ot) => h !== a && (Math.abs(h - a) <= 3 || ot === 1)],
  ];
  const examples = []; const used = new Set();
  for (const [kind, ok] of kinds) {
    const ks = []; for (let k = 0; k < n; k++) if (ok(A.hs[k], A.as[k], A.otk[k])) ks.push(k);
    if (!ks.length) continue;
    const tgtH = med(ks.map((k) => A.hs[k])), tgtA = med(ks.map((k) => A.as[k]));
    let best = null, bd = Infinity;
    for (let k = 0; k < Math.min(n, 700); k++) { // a recorded game costs about 1 ms; stop once one is within about 2 points of the target
      const seed = manySeed(A.seed0, k); if (used.has(seed)) continue;
      const S = playGame(ctx, seed, true); const h = S.sc[0], a = S.sc[1];
      if (!ok(h, a, S.ot ? 1 : 0)) continue;
      const dd = (h - tgtH) ** 2 + (a - tgtA) ** 2;
      if (dd < bd) { bd = dd; best = { kind, seed, home: h, away: a, ot: !!S.ot, share: +(ks.length / n).toFixed(4) }; if (dd <= 5) break; }
    }
    if (best) { examples.push(best); used.add(best.seed); }
  }
  return {
    simulated: true, label: LABEL, n, teams: { home: H, away: Aw },
    home_win: +(hw / n).toFixed(4), away_win: +(aw / n).toFixed(4), tie: +(tie / n).toFixed(4), ot_rate: +(A.ot / n).toFixed(4),
    mean: { home: +(sh / n).toFixed(2), away: +(sa / n).toFixed(2) }, median: { home: med(A.hs), away: med(A.as) },
    sd: { home: +Math.sqrt(sh2 / n - (sh / n) ** 2).toFixed(2), away: +Math.sqrt(sa2 / n - (sa / n) ** 2).toFixed(2) },
    margin: { mean: +((sh - sa) / n).toFixed(2), hist: hist(mh) }, total: { mean: +((sh + sa) / n).toFixed(2), hist: hist(th) },
    market: mk ? { spread_home: mk.spread_home, total: mk.total, home_cover: +(hc / n).toFixed(4), away_cover: +(ac / n).toFixed(4), push_spread: +(ps / n).toFixed(4), over: +(ov / n).toFixed(4), under: +(un / n).toFixed(4), push_total: +(pt / n).toFixed(4) } : null,
    players, team_rates: { home: rate(0), away: rate(1) }, avg_box, examples,
  };
}

export function simulateMany(n = 1000, opts = {}, onProgress) {
  const ctx = compile(opts);
  const A = newAgg(ctx, n);
  const seed0 = opts.seed == null ? 1 : opts.seed; A.seed0 = seed0;
  for (let k = 0; k < n; k++) {
    const S = playGame(ctx, manySeed(seed0, k), false);
    addGame(A, S);
    if (onProgress && (k + 1) % 250 === 0) onProgress(k + 1, n);
  }
  const r = finishAgg(A); r.anchor = !!opts.anchor; r.seed = seed0; r.qb = { home: ctx.T[0].qb.id, away: ctx.T[1].qb.id }; r.weather = ctx.W.info;
  return r;
}
export function simulateManyAsync(n = 1000, opts = {}, onProgress) {
  const ctx = compile(opts);
  const A = newAgg(ctx, n);
  const seed0 = opts.seed == null ? 1 : opts.seed; A.seed0 = seed0;
  let k = 0;
  return new Promise((resolve) => {
    const step = () => {
      const end = Math.min(n, k + 200);
      for (; k < end; k++) addGame(A, playGame(ctx, manySeed(seed0, k), false));
      if (onProgress) onProgress(k, n);
      if (k < n) setTimeout(step, 0);
      else { const r = finishAgg(A); r.anchor = !!opts.anchor; r.seed = seed0; r.qb = { home: ctx.T[0].qb.id, away: ctx.T[1].qb.id }; r.weather = ctx.W.info; resolve(r); }
    };
    step();
  });
}

export function getRoster() {
  if (!PAR) return null;
  const f = (t) => ({ team: t.team, qbs: t.qbs.map((q) => ({ id: q.id, name: q.name, short: q.short, status: q.status, prior: q.prior })),
    players: t.players.map((p) => ({ id: p.id, name: p.name, short: p.short, pos: p.pos, status: p.status, tgt: p.tgt, car: p.car })), k: t.k, p: t.p });
  return { home: f(PAR.home), away: f(PAR.away), assumptions: PAR.assumptions || [], market: PAR.market || null };
}

export default { COLS, setGameParams, setWPModel, simulateGame, simulateMany, simulateManyAsync, getRoster, homeWP, makeRng, manySeed, WX_FIT };
