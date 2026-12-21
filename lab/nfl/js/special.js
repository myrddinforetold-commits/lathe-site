/*
 * Lathe Sports — special-teams and no-snap-detail animations for the game simulator.
 * Same visual language as field.js: drawn on top of field.js drawField (its cached field, theme and View).
 * Dependency-free ES module, no network, text via textContent only.
 *
 * Exports
 *   sceneFor(rec, prev, next, teams)  -> scene description from game.js play records (kicks, kneels, spikes, penalties, sacks without a PlaySpec)
 *   animateSpecial(container, scene, opts) -> controller {play, pause, toggle, seek, setSpeed, destroy, duration, playing, onEnd}
 *     opts: theme ('dark'|'light' or a field.js theme override such as {base:'dark', off, offRing, def, defRing}), label, simulated, speed (0.25..4), autoplay, reducedMotion, aspect, maxHeight, orient, flip (kicking team attacks right-to-left), onEnd({api})
 *
 * Coordinates follow field.js: yards, x 0..120 incl. end zones, the kicking (or possession) team attacks +x,
 * its own goal line at x = 10, the opponent's at x = 110; y 0..53.3. Everything drawn is a schematic of a simulated play.
 */
import { drawField, THEMES } from './field.js';

const WID = 53.333, MID = WID / 2;
const FONT = '"Inter", "SF Pro Text", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
function hash(s) { let h = 2166136261; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); } return h >>> 0; }
function rng(seed) { let a = seed >>> 0; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }
const hasDOM = () => typeof document !== 'undefined';
const KICKS = new Set(['KO', 'ONS', 'PUNT', 'FG', 'XP']);

/* ------------------------------------------------------------------ scene from records */
const other = (t, teams) => (teams && t === teams[0] ? teams[1] : teams && t === teams[1] ? teams[0] : null);
function retYards(rec) {
  for (const k of ['ret', 'ret_yds', 'return_yds']) if (isNum(rec[k])) return rec[k];
  const m = /return(?:ed|s)?\s+(?:for\s+)?(-?\d+)\s+yards?/i.exec(rec.desc || '');
  return m ? +m[1] : null;
}
/** x (kicking-team frame) of a spot given as yardline_100 for team `t`. */
function xFor(t, yl, K) { return t === K ? 110 - yl : 10 + yl; }

function kickDist(desc, verb) { const m = new RegExp(`${verb}\\s+(-?\\d+)\\s+yards?`, 'i').exec(desc || ''); return m ? +m[1] : null; }
export function sceneFor(rec, prev, next, teams, prev2) {
  const type = String(rec.type || '').toUpperCase();
  const seed = hash(`${rec.i}|${rec.desc || ''}`);
  const r = rng(seed);
  const res = String(rec.res || '').toUpperCase();
  const base = { type, seed, rec, name: rec.name || '', td: !!rec.td };
  if (type === 'KO' || type === 'ONS') {
    const K = rec.kt || rec.kick_team || rec.pos;
    const R = other(K, teams) || 'REC';
    let from = isNum(rec.yl) ? xFor(rec.pos, rec.yl, K) : 45;
    if (from > 62) from = 120 - from; // yardline given from the other team's side: a kickoff is from the kicking team's own half
    const fm = /from\s+([A-Z]{2,3})\s+(\d{1,2})\b/.exec(rec.desc || ''); // e.g. a free kick from the 20 after a safety
    if (fm) from = fm[1] === K ? 10 + +fm[2] : 110 - +fm[2];
    from = clamp(from, 20, 62);
    const onside = type === 'ONS' || /ONS/.test(res);
    let end = null, recK = false;
    if (rec.td) end = rec.pos === K && onside ? 111.5 : 4;
    else if (next && isNum(next.yl) && next.pos) { end = xFor(next.pos, next.yl, K); recK = next.pos === K; }
    const tb = /TB|TOUCHBACK/.test(res);
    if (onside) {
      const land = from + 10 + r() * 4;
      if (end == null) end = land + 1;
      return { ...base, kind: 'ONS', K, R, from, land, end, recK: recK || /REC|K/.test(res) && !/RET/.test(res), y: MID + (r() - 0.5) * 14 };
    }
    let land;
    const kd = kickDist(rec.desc, 'kicks');
    if (end == null) end = 75;
    if (tb) land = isNum(kd) && from + kd > 110 ? Math.min(119, from + kd) : 110 + 2 + r() * 6;
    else {
      const ry = retYards(rec);
      land = isNum(kd) ? clamp(from + kd, 60, 119) : rec.td ? clamp(98 + r() * 9, 92, 109) : isNum(ry) ? clamp(end + ry, 92, 109.5) : clamp(end + 18 + r() * 8, 92, 109.5);
      if (!rec.td && !recK && land < end) land = end;
    }
    return { ...base, kind: 'KO', K, R, from, land, end, tb, lost: recK && !rec.td, y: MID + (r() - 0.5) * 12 };
  }
  if (type === 'PUNT') {
    const K = rec.pos, R = other(K, teams) || 'REC';
    const los = 110 - (isNum(rec.yl) ? rec.yl : 60);
    let end = null, recK = false;
    if (rec.td) end = 4;
    else if (next && isNum(next.yl) && next.pos) { end = xFor(next.pos, next.yl, K); recK = next.pos === K; }
    const tb = /TB|TOUCHBACK/.test(res), fc = /FC|FAIR/.test(res), blocked = /BLK|BLOCK/.test(res);
    if (end == null) end = clamp(los + 40, 20, 90);
    if (blocked) return { ...base, kind: 'PUNT', K, R, los, land: los - 8, end, blocked: true, y: MID };
    let land;
    const pd = kickDist(rec.desc, 'punts');
    if (isNum(pd) && !tb) land = clamp(los + pd, los + 5, 119);
    else if (tb) land = isNum(pd) && los + pd > 110 ? Math.min(119, los + pd) : 110 + 1 + r() * 5;
    else if (fc || /DOWN|OOB|OUT/.test(res) || recK) land = recK ? Math.max(end + 1, los + 25) : end;
    else { const ry = retYards(rec); land = clamp(end + (isNum(ry) ? ry : 6 + r() * 6), los + 15, 109.5); }
    return { ...base, kind: 'PUNT', K, R, los, land, end, tb, fc, downed: /DOWN|OOB|OUT/.test(res), recK, y: clamp(MID + (r() - 0.5) * 22, 8, WID - 8) };
  }
  if (type === 'FG' || type === 'XP') {
    const K = rec.pos, R = other(K, teams) || 'DEF';
    const yl = isNum(rec.yl) ? rec.yl : 15;
    const los = 110 - yl;
    const good = /GOOD|MADE|^G$/.test(res) && !/NO/.test(res);
    const blocked = /BLK|BLOCK/.test(res);
    const dist = Math.round(yl + 17);
    const missSide = r() < 0.5 ? 1 : -1;
    const d = String(rec.desc || '');
    let short = !good && !blocked && (dist >= 52 ? r() < 0.55 : r() < 0.15);
    let side = missSide;
    if (!good && /short/i.test(d)) short = true;
    if (!good && /wide left/i.test(d)) { short = false; side = 1; }
    if (!good && /wide right/i.test(d)) { short = false; side = -1; }
    if (!good && /hits? the (left|right)? ?upright|doink/i.test(d)) { short = false; }
    const m = /(\d+) yard field goal/i.exec(d);
    return { ...base, kind: type, K, R, los, dist: m ? +m[1] : dist, good, blocked, short, missSide: side };
  }
  // no PlaySpec: kneel, spike, penalty, sack, scramble, 2-point try, anything else
  const K = rec.pos, R = other(K, teams) || 'DEF';
  const yl = isNum(rec.yl) ? rec.yl : 50;
  const los = 110 - yl;
  const yds = isNum(rec.yds) ? rec.yds : 0;
  let kind = 'SPOT';
  if (type === 'K') kind = 'KNEEL';
  else if (type === 'SPK') kind = 'SPIKE';
  else if (type === 'PEN') kind = 'PEN';
  else if (type === 'S') kind = 'SACK';
  else if (type === 'SC' || type === 'R' || type === '2PT') kind = 'RUN';
  else if (type === 'P') kind = 'PASS';
  const pen = rec.pen && typeof rec.pen === 'object' ? rec.pen : null;
  let move = yds;
  if (kind === 'PEN' && pen && isNum(pen.yds)) move = pen.team === K ? -Math.abs(pen.yds) : Math.abs(pen.yds);
  return { ...base, kind, K, R, los, end: clamp(los + move, -0.5, 120.5), yds: move, pen };
}

/* ------------------------------------------------------------------ keyframe paths */
// actor: {team:'K'|'R', kf:[[t,x,y],...], role}
function at(kf, t) {
  if (t <= kf[0][0]) return [kf[0][1], kf[0][2]];
  for (let i = 1; i < kf.length; i++) {
    if (t <= kf[i][0]) {
      const a = kf[i - 1], b = kf[i];
      const u = (t - a[0]) / Math.max(1e-6, b[0] - a[0]);
      const e = b[3] === 'lin' ? u : smooth(u);
      return [lerp(a[1], b[1], e), lerp(a[2], b[2], e)];
    }
  }
  const z = kf[kf.length - 1];
  return [z[1], z[2]];
}

function build(sc) {
  const r = rng(sc.seed ^ 0x9e3779b9);
  const A = []; // actors
  const S = { actors: A, ball: null, marks: [], tEnd: 4, key: {}, phases: [] };
  const K = (role, kf, o = {}) => { const a = { team: 'K', role, kf, ...o }; A.push(a); return a; };
  const D = (role, kf, o = {}) => { const a = { team: 'R', role, kf, ...o }; A.push(a); return a; };
  const lanes = (n, lo = 5, hi = WID - 5) => Array.from({ length: n }, (_, i) => lerp(lo, hi, n === 1 ? 0.5 : i / (n - 1)));
  if (sc.kind === 'KO' || sc.kind === 'ONS') {
    const tK = 1.0;
    const onside = sc.kind === 'ONS';
    const hang = onside ? 1.4 : sc.tb ? clamp(3.4 + (sc.land - sc.from) / 60, 3.6, 4.4) : clamp(2.6 + (sc.land - sc.from) / 40, 3.4, 4.3);
    const tL = tK + hang;
    const covX = onside ? sc.from + 0.5 : 70;
    const kickY = MID;
    K('K', [[0, sc.from - 7, kickY + 3], [tK, sc.from - 0.6, kickY + 0.3], [tL, sc.from + 6, kickY]]);
    const retX = sc.end;
    const tRet = sc.tb ? 0 : onside ? 0 : Math.abs(sc.land - retX) / 7.6 + 0.35;
    const tE = onside ? tL + 1.4 : sc.tb ? tL + 1.2 : tL + tRet;
    const covLanes = lanes(10, 3.5, WID - 3.5).filter((_, i) => true);
    covLanes.forEach((y, i) => {
      const tgtY = lerp(y, sc.y, onside ? 0.8 : 0.55 + 0.35 * r());
      const tgtX = onside ? sc.land + (r() - 0.5) * 4 : sc.tb ? 92 + r() * 8 : retX - 0.8 - Math.abs(y - sc.y) * 0.18 - r() * 4 + (i % 4 === 0 ? 2.2 : 0);
      K('C', [[0, covX, y], [onside ? tK + 0.2 : tL, covX, y], [tE, tgtX, tgtY]]);
    });
    // receiving team: 9 in the setup zone (receiving 30-35 = x 75..80), 1-2 returners deep
    const setupLanes = lanes(9, 6, WID - 6);
    setupLanes.forEach((y, i) => {
      const x0 = onside ? sc.from + 12 + (i % 2) * 2 : 76 + (i % 3) * 1.6;
      const tgtX = onside ? sc.land + 1 + (r() - 0.5) * 4 : sc.tb ? x0 + 3 : retX - 1.5 - r() * 5;
      const tgtY = lerp(y, sc.y, onside ? 0.75 : 0.35);
      D('B', [[0, x0, y], [onside ? tK + 0.2 : tL, x0, y], [tE, tgtX, tgtY]]);
    });
    const ret0 = onside ? [sc.from + 22, sc.y] : [104, MID + (sc.y > MID ? 4 : -4)];
    const retKf = [[0, ...ret0], [tL, onside ? sc.land + 1.2 : clamp(sc.land, 90, 110.5), sc.y]];
    if (!onside && !sc.tb) retKf.push([tE, retX, clamp(sc.y + (r() - 0.5) * 16, 4, WID - 4), 'lin']);
    const ret = D('R', retKf, { carrier: !onside && !sc.tb });
    D('R2', [[0, 104, MID + (sc.y > MID ? -9 : 9)], [tL, 100, MID + (sc.y > MID ? -6 : 6)], [tE, Math.max(retX - 4, 60), MID]]);
    // ball
    const bkf = [];
    const peak = onside ? 1.2 : clamp((sc.land - sc.from) * 0.32, 12, 22);
    S.ball = (t) => {
      if (t < tK) return { x: sc.from, y: kickY, h: 0.3 };
      if (t < tL) { const u = (t - tK) / hang; if (onside) { const b = Math.abs(Math.sin(u * Math.PI * 2.5)) * peak * (1 - u); return { x: lerp(sc.from, sc.land, u), y: lerp(kickY, sc.y, u), h: b }; } return { x: lerp(sc.from, sc.land, u), y: lerp(kickY, sc.y, u), h: 4 * peak * u * (1 - u) + 0.3 }; }
      if (onside || sc.tb) { const p = at(ret.kf, Math.min(t, tL)); return { x: onside ? sc.land + 0.6 : p[0], y: p[1], h: 0.9 }; }
      const p = at(ret.kf, t); return { x: p[0], y: p[1], h: 0.9 };
    };
    S.key = { kick: tK, land: tL, end: tE, td: sc.td && !onside ? tE - 0.15 : null };
    S.tEnd = tE + (sc.td ? 2.2 : 1.3);
    S.phases = [[0, 'KICKOFF'], [tK, onside ? 'ONSIDE' : 'IN THE AIR'], [tL, onside ? 'SCRUM' : sc.tb ? 'TOUCHBACK' : 'RETURN'], [tE, onside ? (sc.recK ? 'RECOVERED' : 'RECOVERED') : sc.tb ? 'TOUCHBACK' : sc.td ? 'TOUCHDOWN' : 'DOWN']];
    S.endX = sc.end; S.cam = [Math.min(sc.from - 9, sc.end - 4), Math.max(onside ? sc.land + 25 : 115, sc.land + 4)];
    S.result = onside ? (sc.recK ? 'Onside kick recovered by the kicking team' : 'Onside kick recovered by the receiving team')
      : sc.tb ? 'Touchback' : sc.td ? 'Returned for a touchdown' : `Returned ${Math.round(Math.max(0, sc.land - sc.end))} yards`;
    S.pill = onside ? (sc.recK ? 'RECOVERED' : 'NOT RECOVERED') : sc.tb ? 'TOUCHBACK' : sc.td ? null : sc.lost ? 'FUMBLE, LOST' : `${Math.round(Math.max(0, sc.land - sc.end))} YD RETURN`;
    S.pillAt = onside ? [sc.land, sc.y] : sc.tb ? [sc.land, sc.y] : null;
    S.retActor = ret;
    return S;
  }
  if (sc.kind === 'PUNT') {
    const L = sc.los, tSnap = 0.0, tCatchP = 0.75, tK = 1.9;
    const blocked = sc.blocked;
    const hang = blocked ? 0.8 : clamp(3.2 + (sc.land - (L - 14)) / 45, 3.6, 4.8);
    const tL = tK + hang;
    const ret = !blocked && !sc.fc && !sc.tb && !sc.downed && !sc.recK;
    const tRet = ret ? Math.abs(sc.land - sc.end) / 7.4 + 0.3 : 0.8;
    const tE = tL + tRet;
    K('P', [[0, L - 14, MID], [tK, L - 12.5, MID], [tE, L - 6, MID]]);
    K('LS', [[0, L - 0.6, MID], [tK + 0.6, L + 2, MID], [tE, lerp(L, sc.end, 0.7), MID]]);
    K('PP', [[0, L - 5, MID + 1], [tK + 0.6, L - 2, MID], [tE, lerp(L, sc.end, 0.6), MID + 6]]);
    lanes(6, MID - 8, MID + 8).filter((y) => Math.abs(y - MID) > 0.8).concat([MID - 2.4, MID + 2.4]).slice(0, 6).forEach((y, i) => {
      K('L', [[0, L - 0.6, y], [tK + 0.6, L + 1.5, y], [tE, sc.end - 3 - r() * 6 + (blocked ? -10 : 0), lerp(y, sc.y, 0.5)]]);
    });
    const gY = [3, WID - 3];
    gY.forEach((y, i) => K('G', [[0, L - 0.6, y], [tL - 0.4, Math.min(sc.land - 3, L + 40), lerp(y, sc.y, 0.85)], [tE, sc.end - 1.2 - i, sc.y + (i ? 1.4 : -1.4)]]));
    // receiving team
    lanes(6, MID - 7, MID + 7).forEach((y) => D('RU', [[0, L + 1.2, y], [tK, L - 1.5, y], [tE, lerp(L + 6, sc.end - 6, 0.6), lerp(y, sc.y, 0.4)]]));
    gY.forEach((y) => D('J', [[0, L + 1.4, y + (y < MID ? 1.2 : -1.2)], [tL, Math.min(sc.land - 6, L + 36), lerp(y, sc.y, 0.7)], [tE, sc.end - 5, lerp(y, sc.y, 0.8)]]));
    D('M', [[0, L + 12, MID - 7], [tE, sc.end - 3, sc.y - 4]]);
    const retKf = [[0, Math.min(sc.land + 4, 112), sc.y + 3], [tL, sc.land, sc.y]];
    if (ret) retKf.push([tE, sc.end, clamp(sc.y + (r() - 0.5) * 14, 4, WID - 4), 'lin']);
    const retA = D('R', retKf, { carrier: ret });
    const peak = blocked ? 2 : clamp((sc.land - L) * 0.4, 12, 22);
    S.ball = (t) => {
      if (t < tCatchP) return { x: lerp(L, L - 14, t / tCatchP), y: MID, h: 0.8 };
      if (t < tK) return { x: L - 14 + (t - tCatchP) / (tK - tCatchP) * 1.5, y: MID, h: 1 };
      if (t < tL) { const u = (t - tK) / hang; return { x: lerp(L - 12.5, sc.land, u), y: lerp(MID, sc.y, u), h: 4 * peak * u * (1 - u) + 1 }; }
      if (ret) { const p = at(retA.kf, t); return { x: p[0], y: p[1], h: 0.9 }; }
      if (sc.tb || sc.downed) { const u = clamp((t - tL) / 0.9, 0, 1); return { x: lerp(sc.land, sc.tb ? Math.max(sc.land, 112) : sc.end, easeOut(u)), y: sc.y, h: 0.25 }; }
      const p = at(retA.kf, t); return { x: p[0], y: p[1], h: 0.9 };
    };
    S.key = { snap: tSnap, kick: tK, land: tL, end: tE, td: sc.td ? tE - 0.15 : null };
    S.tEnd = tE + (sc.td ? 2.2 : 1.3);
    S.phases = [[0, 'SNAP'], [tK, blocked ? 'BLOCKED' : 'PUNT'], [tL, sc.fc ? 'FAIR CATCH' : sc.tb ? 'TOUCHBACK' : sc.downed ? 'DOWNED' : ret ? 'RETURN' : 'LOOSE BALL'], [tE, sc.td ? 'TOUCHDOWN' : 'WHISTLE']];
    S.cam = [Math.min(L - 18, sc.end - 4), Math.max(sc.land + 5, L + 10)];
    const net = Math.round(sc.end - L), gross = Math.round(sc.land - L);
    S.result = blocked ? 'Punt blocked' : sc.tb ? `${gross}-yard punt, touchback` : sc.fc ? `${gross}-yard punt, fair catch` : sc.downed ? `${gross}-yard punt, downed` : sc.td ? 'Punt returned for a touchdown' : `${gross}-yard punt, ${Math.round(sc.land - sc.end)}-yard return, net ${net}`;
    S.pill = blocked ? 'BLOCKED' : sc.recK ? 'MUFFED, LOST' : sc.fc ? 'FAIR CATCH' : sc.tb ? 'TOUCHBACK' : sc.td ? null : `NET ${net} YDS`;
    S.pillAt = sc.fc || sc.tb ? [sc.land, sc.y] : null;
    S.retActor = retA;
    return S;
  }
  if (sc.kind === 'FG' || sc.kind === 'XP') {
    const L = sc.los, hold = L - 7, tSnap = 0.45, tK = 1.25;
    const dur = 0.85 + sc.dist / 42;
    const tA = tK + dur;
    K('H', [[0, hold - 0.4, MID - 0.4]]);
    K('K', [[0, hold - 3.2, MID + 2.4], [tSnap, hold - 2.6, MID + 1.9], [tK, hold - 0.5, MID + 0.6], [tA, hold + 1.2, MID + 0.2]]);
    K('LS', [[0, L - 0.5, MID]]);
    [-4.2, -2.8, -1.4, 1.4, 2.8, 4.2].forEach((dy) => K('L', [[0, L - 0.6, MID + dy], [tK, L - 1.1, MID + dy * 1.05]]));
    [-6, 6].forEach((dy) => K('W', [[0, L - 1.6, MID + dy], [tK, L - 2, MID + dy * 1.1]]));
    [-5.6, -3.5, -1.4, 0.7, 2.1, 3.5, 5.6, -7.4, 7.4].forEach((dy, i) => D('RU', [[0, L + 1.0, MID + dy], [tK, L - (sc.blocked && i === 3 ? 5 : 0.4 + (i % 2) * 0.6), MID + dy * 0.8]]));
    D('S', [[0, L + 9, MID - 6]]); D('S', [[0, L + 9, MID + 6]]);
    const aimY = sc.good ? MID + (rng(sc.seed)() - 0.5) * 2.4 : MID + sc.missSide * (3.08 + 1.2 + rng(sc.seed)() * 2.5);
    const endX = sc.short ? 114 + rng(sc.seed + 3)() * 4 : 123;
    const peak = sc.blocked ? 1.5 : clamp(sc.dist * 0.22, 6, 13);
    S.ball = (t) => {
      if (t < tSnap) return { x: lerp(L, hold, t / tSnap), y: MID, h: 0.6 };
      if (t < tK) return { x: hold, y: MID, h: 0.4 };
      if (sc.blocked) { const u = clamp((t - tK) / 0.9, 0, 1); return { x: hold + 3 * u, y: MID + u * 4, h: Math.sin(u * Math.PI) * 1.5 }; }
      const u = clamp((t - tK) / dur, 0, 1);
      const x = lerp(hold, endX, u), y = lerp(MID, aimY, u);
      const h = sc.short ? Math.max(0, 4 * peak * u * (1 - u * 0.92)) : 4 * peak * u * (1 - u) + u * 3.2;
      return { x, y, h };
    };
    S.key = { snap: tSnap, kick: tK, arrive: tA, end: tA };
    S.tEnd = tA + 1.6;
    const word = sc.kind === 'XP' ? 'EXTRA POINT' : `${sc.dist} YD FIELD GOAL`;
    S.phases = [[0, sc.kind === 'XP' ? 'EXTRA POINT' : 'FIELD GOAL'], [tK, sc.blocked ? 'BLOCKED' : 'KICK'], [tA, sc.good ? 'GOOD' : 'NO GOOD']];
    S.cam = [hold - 8, 122.6];
    S.result = sc.blocked ? `${word.toLowerCase()} blocked` : `${sc.kind === 'XP' ? 'Extra point' : `${sc.dist}-yard field goal`} ${sc.good ? 'is good' : sc.short ? 'is short' : `is wide ${sc.missSide > 0 ? 'left' : 'right'}`}`;
    S.goal = { good: sc.good, at: tA, word };
    return S;
  }
  // generic spot / kneel / spike / penalty / sack / run without detail
  const L = sc.los, E = sc.end;
  K('C', [[0, L - 0.6, MID], [0.6, L - 0.6, MID]]);
  [-2.8, -1.4, 1.4, 2.8].forEach((dy) => K('L', [[0, L - 0.6, MID + dy], [1, L - 1, MID + dy]]));
  [-14, 14, -20].forEach((dy, i) => K('W', [[0, L - 0.8, MID + dy], [1.6, L + (sc.kind === 'KNEEL' || sc.kind === 'SPIKE' ? 0 : 4), MID + dy * 0.9]]));
  [-3, -1, 1, 3].forEach((dy) => D('DL', [[0, L + 1, MID + dy], [1, L + 0.3, MID + dy]]));
  [-6, 0, 6, -16, 16, -9, 9].forEach((dy, i) => D('DB', [[0, L + (i < 3 ? 5 : 8), MID + dy], [1.6, L + (i < 3 ? 3 : 6), MID + dy * 0.9]]));
  let qbKf, tE;
  if (sc.kind === 'KNEEL') { qbKf = [[0, L - 1.6, MID], [0.6, L - 1.6, MID], [1.1, L - 2.3, MID]]; tE = 1.2; }
  else if (sc.kind === 'SPIKE') { qbKf = [[0, L - 1.2, MID], [0.6, L - 1.2, MID], [0.9, L - 1.4, MID]]; tE = 1.0; }
  else if (sc.kind === 'PEN') { qbKf = [[0, L - 5, MID]]; tE = 1.4; }
  else if (sc.kind === 'SACK') { qbKf = [[0, L - 5, MID], [0.9, L - 7, MID], [2.0, E, MID + 1.5]]; tE = 2.0; D('RU', [[0, L + 1, MID + 4], [1.0, L - 2, MID + 3], [2.0, E + 0.8, MID + 2.1]]); }
  else { qbKf = [[0, L - 5, MID], [0.8, L - 4, MID + 1], [0.9 + Math.abs(E - L) / 7 + 0.4, E, MID + 3]]; tE = qbKf[2][0]; }
  const qb = K('QB', qbKf, { carrier: sc.kind === 'SACK' || sc.kind === 'RUN' || sc.kind === 'PASS' });
  S.ball = (t) => {
    if (sc.kind === 'SPIKE' && t > 0.6) { const u = clamp((t - 0.6) / 0.25, 0, 1); return { x: L - 1.2 + u * 0.6, y: MID, h: (1 - u) * 1.2 }; }
    if (sc.kind === 'PEN') return { x: t < 1.4 ? L : lerp(L, E, smooth((t - 1.4) / 0.9)), y: MID, h: 0.2 };
    const tc = 0.25; if (t < tc) return { x: lerp(L, qbKf[0][1], t / tc), y: MID, h: 0.6 };
    const p = at(qb.kf, t); return { x: p[0], y: p[1], h: 0.8 };
  };
  S.key = { end: tE };
  S.tEnd = tE + (sc.kind === 'PEN' ? 1.9 : 1.1);
  const ph = { KNEEL: 'KNEEL', SPIKE: 'SPIKE', PEN: 'FLAG', SACK: 'SACK', RUN: 'SCRAMBLE', PASS: 'PASS', SPOT: 'PLAY' }[sc.kind] || 'PLAY';
  S.phases = [[0, 'SNAP'], [tE * 0.6, ph]];
  S.cam = [Math.min(L, E) - 14, Math.max(L, E) + 14];
  if (sc.kind === 'PEN') S.flag = { x: L + 1, y: MID + 6, t: 0.5 };
  const y = Math.round(sc.yds);
  S.pill = sc.kind === 'KNEEL' ? 'KNEEL' : sc.kind === 'SPIKE' ? 'SPIKE' : sc.kind === 'PEN' ? `PENALTY ${y > 0 ? '+' : ''}${y}` : `${y > 0 ? '+' : ''}${y} YDS`;
  S.pillAt = null; S.retActor = qb;
  S.result = '';
  return S;
}

/* ------------------------------------------------------------------ drawing */
function dot(ctx, view, th, team, x, y, R, o = {}) {
  const sx = view.X(x, y), sy = view.Y(x, y);
  ctx.beginPath(); ctx.arc(sx + R * 0.18, sy + R * 0.28, R * 1.02, 0, Math.PI * 2); ctx.fillStyle = th.shadow; ctx.fill();
  if (team === 'R') {
    const [ux, uy] = view.ux; const fx = -ux, fy = -uy; const nx = -fy, ny = fx; const r = R * 1.18;
    ctx.beginPath();
    ctx.moveTo(sx + fx * r, sy + fy * r);
    ctx.lineTo(sx - fx * r * 0.62 + nx * r * 0.95, sy - fy * r * 0.62 + ny * r * 0.95);
    ctx.lineTo(sx - fx * r * 0.62 - nx * r * 0.95, sy - fy * r * 0.62 - ny * r * 0.95);
    ctx.closePath(); ctx.lineJoin = 'round';
    ctx.fillStyle = o.hl ? th.highlight : th.def; ctx.fill();
    ctx.lineWidth = Math.max(1, R * 0.22); ctx.strokeStyle = o.hl ? th.def : th.defRing; ctx.stroke();
    if (o.carrier) { ctx.beginPath(); ctx.arc(sx, sy, R * 1.75, 0, Math.PI * 2); ctx.lineWidth = 1.5; ctx.strokeStyle = th.highlight; ctx.stroke(); }
    return;
  }
  if (o.focus) {
    ctx.beginPath(); ctx.arc(sx, sy, R * 1.9, 0, Math.PI * 2); ctx.fillStyle = th.focusRing; ctx.globalAlpha = 0.16; ctx.fill(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(sx, sy, R * 1.2, 0, Math.PI * 2); ctx.fillStyle = th.focus; ctx.fill();
    ctx.lineWidth = Math.max(1.6, R * 0.34); ctx.strokeStyle = th.focusRing; ctx.stroke();
    return;
  }
  ctx.beginPath(); ctx.arc(sx, sy, R, 0, Math.PI * 2);
  ctx.fillStyle = o.ol ? th.ol : th.off; ctx.fill();
  ctx.lineWidth = Math.max(1, R * 0.2); ctx.strokeStyle = th.offRing; ctx.stroke();
  if (o.carrier) { ctx.beginPath(); ctx.arc(sx, sy, R * 1.55, 0, Math.PI * 2); ctx.lineWidth = 1.5; ctx.strokeStyle = th.highlight; ctx.stroke(); }
}
function ball(ctx, view, th, b, dir) {
  const sx = view.X(b.x, b.y), sy = view.Y(b.x, b.y);
  const lift = b.h * view.s * 0.42;
  const L = Math.max(4.2, view.s * 0.42), Wd = L * 0.62;
  ctx.beginPath(); ctx.ellipse(sx, sy, L * 0.8, Wd * 0.6, 0, 0, Math.PI * 2); ctx.fillStyle = th.shadow; ctx.globalAlpha = clamp(0.9 - b.h * 0.05, 0.2, 0.9); ctx.fill(); ctx.globalAlpha = 1;
  const ang = Math.atan2(view.Y(b.x + dir[0], b.y + dir[1]) - sy, view.X(b.x + dir[0], b.y + dir[1]) - sx);
  const sc = 1 + Math.min(b.h, 20) * 0.03;
  ctx.save(); ctx.translate(sx, sy - lift); ctx.rotate(ang);
  ctx.beginPath(); ctx.ellipse(0, 0, L * sc, Wd * sc, 0, 0, Math.PI * 2); ctx.fillStyle = th.ball; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-L * 0.35 * sc, 0); ctx.lineTo(L * 0.35 * sc, 0); ctx.strokeStyle = th.ballLace; ctx.lineWidth = Math.max(0.8, Wd * 0.18); ctx.stroke();
  ctx.restore();
}
function roundRect(ctx, x, y, w, h, r) { ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r); ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath(); }
function pill(ctx, th, text, cx, cy, o = {}) {
  const fs = o.size || 10.5;
  ctx.save();
  ctx.font = `${o.weight || 700} ${fs}px ${FONT}`;
  const w = ctx.measureText(text).width + 16, h = fs + 10;
  let x = cx - w / 2, y = cy - h / 2;
  if (o.bounds) { x = clamp(x, 4, o.bounds.W - w - 4); y = clamp(y, 4, o.bounds.H - h - 4); }
  ctx.globalAlpha *= o.alpha ?? 1;
  roundRect(ctx, x, y, w, h, h / 2); ctx.fillStyle = th.panel; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = o.stroke || th.border; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke(); ctx.setLineDash([]);
  ctx.fillStyle = o.color || th.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
  return { x, y, w, h };
}

function render(ctx, view, th, sc, S, t, o) {
  const s = view.s;
  const R = clamp(s * 0.6, 3.6, 10);
  const B = { W: view.W, H: view.H };
  // landing / spot markers
  if (S.key.land != null && t >= (S.key.kick ?? 0) && sc.kind !== 'ONS') {
    const u = smooth((t - (S.key.kick ?? 0)) / 0.5);
    const lx = view.X(sc.land, sc.y ?? MID), ly = view.Y(sc.land, sc.y ?? MID);
    ctx.save(); ctx.globalAlpha = 0.55 * u * (t > S.key.land + 0.6 ? 0.5 : 1);
    ctx.beginPath(); ctx.arc(lx, ly, R * 2.2, 0, Math.PI * 2); ctx.setLineDash([3, 3]); ctx.lineWidth = 1.2; ctx.strokeStyle = th.dim; ctx.stroke(); ctx.setLineDash([]);
    ctx.restore();
  }
  // carrier trail
  const ra = S.retActor;
  if (ra && ra.carrier && S.key.land != null && t > S.key.land) {
    ctx.save(); ctx.beginPath();
    const t0 = S.key.land, t1 = Math.min(t, S.key.end ?? t);
    for (let k = 0; k <= 24; k++) { const tt = lerp(t0, t1, k / 24); const p = at(ra.kf, tt); const X = view.X(p[0], p[1]), Y = view.Y(p[0], p[1]); if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
    ctx.strokeStyle = th.def; ctx.globalAlpha = 0.5; ctx.lineWidth = Math.max(1.4, s * 0.22); ctx.lineCap = 'round'; ctx.stroke(); ctx.restore();
  }
  // ball flight trace
  if (S.key.kick != null && t > S.key.kick && S.ball) {
    const t1 = Math.min(t, S.key.land ?? S.key.arrive ?? t);
    ctx.save(); ctx.beginPath();
    for (let k = 0; k <= 30; k++) { const tt = lerp(S.key.kick, t1, k / 30); const b = S.ball(tt); const X = view.X(b.x, b.y), Y = view.Y(b.x, b.y) - b.h * s * 0.42; if (k) ctx.lineTo(X, Y); else ctx.moveTo(X, Y); }
    ctx.strokeStyle = th.offTrail; ctx.setLineDash([2, 4]); ctx.lineWidth = 1.4; ctx.stroke(); ctx.setLineDash([]); ctx.restore();
  }
  // players: receiving team below, kicking team above
  for (const pass of ['R', 'K']) {
    for (const a of S.actors) {
      if (a.team !== pass) continue;
      const p = at(a.kf, t);
      dot(ctx, view, th, a.team, p[0], p[1], R, { carrier: a.carrier && t >= (S.key.land ?? 0), ol: a.role === 'L' || a.role === 'LS', focus: a.team === 'K' && (a.role === 'K' || a.role === 'P') && sc.kind !== 'SPOT' && sc.kind !== 'PEN' || (a.role === 'QB' && a.carrier) });
    }
  }
  // flag
  if (S.flag && t >= S.flag.t) {
    const u = smooth((t - S.flag.t) / 0.4);
    const fx = view.X(S.flag.x, S.flag.y), fy = view.Y(S.flag.x, S.flag.y) - (1 - u) * 18;
    ctx.save(); ctx.fillStyle = th.fd; ctx.beginPath(); ctx.moveTo(fx - 4, fy - 4); ctx.lineTo(fx + 5, fy - 2); ctx.lineTo(fx + 3, fy + 5); ctx.lineTo(fx - 5, fy + 3); ctx.closePath(); ctx.fill(); ctx.restore();
  }
  // ball
  if (S.ball) {
    const b = S.ball(t); const b2 = S.ball(t + 0.05);
    const dir = [b2.x - b.x || 1, b2.y - b.y];
    ball(ctx, view, th, b, dir);
  }
  // end-of-play spot line (next line of scrimmage)
  if (S.endX != null && S.key.end != null && t >= S.key.end + 0.2 && !sc.td) {
    const u = smooth((t - S.key.end - 0.2) / 0.4);
    ctx.save(); ctx.globalAlpha = u; ctx.beginPath(); ctx.moveTo(view.X(S.endX, 0), view.Y(S.endX, 0)); ctx.lineTo(view.X(S.endX, WID), view.Y(S.endX, WID));
    ctx.strokeStyle = th.los; ctx.lineWidth = Math.max(1.6, s * 0.24); ctx.stroke(); ctx.restore();
  }
  // goal-post result
  if (S.goal && t >= S.goal.at - 0.05) {
    const u = o.reduced ? 1 : easeOut((t - S.goal.at) / 0.35);
    const gx = view.X(116, MID), gy = view.Y(116, MID);
    ctx.save(); ctx.globalAlpha = u;
    const txt = S.goal.good ? 'GOOD' : 'NO GOOD';
    const fsz = clamp(s * 2.1, 13, 24);
    ctx.font = `800 ${fsz}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(fsz * 0.16).toFixed(1)}px`;
    ctx.fillStyle = S.goal.good ? th.td : th.inc;
    ctx.translate(gx, gy); if (view.o === 'h') ctx.rotate(-Math.PI / 2);
    ctx.fillText(txt, 0, 0);
    ctx.restore();
  }
  // touchdown banner (return TD: receiving team scores at the kicking team's end, x < 10)
  if (sc.td && S.key.td != null && t >= S.key.td) {
    const u = o.reduced ? 1 : easeOut((t - S.key.td) / 0.45);
    const fsz = clamp(s * 2.3, 13, 26) * (0.86 + 0.14 * u);
    const ex = S.endX != null && S.endX > 60 ? 116.4 : 3.6;
    const cx = view.X(ex, MID), cy = view.Y(ex, MID);
    ctx.save(); ctx.globalAlpha = u;
    ctx.font = `800 ${fsz}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(fsz * 0.18).toFixed(1)}px`;
    ctx.fillStyle = th.td; ctx.translate(cx, cy); if (view.o === 'h') ctx.rotate(-Math.PI / 2);
    ctx.fillText('TOUCHDOWN', 0, 0); ctx.restore();
  }
  // outcome pill at the end
  const tEndKey = S.key.end ?? S.tEnd;
  if (S.pill && t >= tEndKey) {
    const u = o.reduced ? 1 : smooth((t - tEndKey) / 0.3);
    let px, py;
    if (S.pillAt) { px = view.X(S.pillAt[0], S.pillAt[1]); py = view.Y(S.pillAt[0], S.pillAt[1]); }
    else if (ra) { const p = at(ra.kf, t); px = view.X(p[0], p[1]); py = view.Y(p[0], p[1]); }
    else { px = view.W / 2; py = view.H / 2; }
    const g = R * 2.4 + 10; const [ux, uy] = view.uy;
    pill(ctx, th, S.pill, px + ux * g, py + uy * g, { bounds: B, alpha: u, stroke: th.highlight });
  }
  // simulated label, bottom-left
  if (o.label) {
    ctx.save(); ctx.font = `650 9.5px ${FONT}`;
    const txt = o.label.toUpperCase(); const w = ctx.measureText(txt).width + 18;
    pill(ctx, th, txt, 8 + w / 2, view.H - 8 - 9.75, { size: 9.5, color: th.dim, stroke: o.simulated ? th.accentHi : th.border, dash: o.simulated ? [3, 2] : null, weight: 650, bounds: B });
    ctx.restore();
  }
  // phase readout, top-right
  let ph = S.phases.length ? S.phases[0][1] : '';
  for (const [pt, name] of S.phases) if (t >= pt) ph = name;
  ctx.save(); ctx.font = `650 9.5px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
  if ('letterSpacing' in ctx) ctx.letterSpacing = '0.8px';
  ctx.fillStyle = th.dim; ctx.fillText(`${ph} ${Math.max(0, t).toFixed(1)}s`, view.W - 9, 8);
  ctx.restore();
}

/* ------------------------------------------------------------------ controller */
const Ticker = {
  set: new Set(), raf: 0, last: 0,
  add(i) { this.set.add(i); if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(Ticker.tick); } },
  remove(i) { this.set.delete(i); },
  tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - Ticker.last) / 1000)); Ticker.last = now;
    for (const i of Array.from(Ticker.set)) i._step(dt);
    Ticker.raf = Ticker.set.size ? requestAnimationFrame(Ticker.tick) : 0;
  },
};
function el(tag, cls, text) { const e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = String(text); return e; }

export function animateSpecial(container, scene, opts = {}) {
  if (container.__lfSpecial) container.__lfSpecial.destroy();
  const th = !opts.theme ? THEMES.dark : typeof opts.theme === 'string' ? (THEMES[opts.theme] || THEMES.dark) : { ...(THEMES[opts.theme.base] || THEMES.dark), ...opts.theme };
  const S = build(scene);
  const mq = hasDOM() && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const reduced = opts.reducedMotion != null ? !!opts.reducedMotion : !!(mq && mq.matches);
  const st = { t: reduced ? S.tEnd : 0, playing: false, speed: clamp(+opts.speed || 1, 0.1, 4), ended: false, view: null, snap: null, fieldApi: null };
  const root = el('div', 'lf-root lf-play lf-special');
  const head = el('div', 'lf-head');
  const row1 = el('div', 'lf-head-row');
  const pillEl = el('span', `lf-pill${opts.simulated ? ' lf-sim' : ''}`); pillEl.append(el('i'), el('span', null, opts.label || 'Simulated play'));
  const resEl = el('span', 'lf-res', opts.result || S.result || '');
  row1.append(pillEl, resEl);
  const row2 = el('div', 'lf-head-row');
  row2.append(el('span', 'lf-sit', opts.situation || ''), el('span', 'lf-meta', opts.meta || ''));
  head.append(row1, row2);
  if (opts.hud === false) head.style.display = 'none';
  const stage = el('div', 'lf-special-stage');
  root.append(head, stage);
  container.append(root);

  const draw = () => {
    if (!st.fieldApi) return;
    const c = st.fieldApi.canvas; const v = st.view; if (!v || !st.snap) return;
    const ctx = c.getContext('2d');
    const dpr = c.width / v.W;
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(st.snap, 0, 0);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    try { render(ctx, v, th, scene, S, st.t, { reduced, label: opts.label, simulated: opts.simulated }); } catch (e) { setTimeout(() => { throw e; }); }
  };
  const layout = () => {
    const W = Math.max(200, Math.floor(stage.clientWidth || container.clientWidth || 360));
    const orient = opts.orient === 'h' || opts.orient === 'v' ? opts.orient : W >= 700 ? 'h' : 'v';
    const H = Math.round(clamp(W * (opts.aspect || (orient === 'h' ? 0.56 : 1.2)), 220, opts.maxHeight || 620));
    let [x0, x1] = S.cam || [0, 120];
    x0 = clamp(x0, -2.6, 118); x1 = clamp(x1, x0 + 20, 122.6);
    // widen the window to the stage's own shape so the field fills it
    const cross = WID + 3.4;
    const s = orient === 'h' ? Math.min(W / (x1 - x0), H / cross) : Math.min(W / cross, H / (x1 - x0));
    const span = (orient === 'h' ? W : H) / s; const cx = (x0 + x1) / 2;
    x0 = cx - span / 2; x1 = cx + span / 2;
    if (x0 < -2.6) { x1 += -2.6 - x0; x0 = -2.6; }
    if (x1 > 122.6) { x0 -= x1 - 122.6; x1 = 122.6; }
    const fo = { view: 'full', orient, x0, x1, height: H, theme: opts.theme || 'dark', numbers: true, flip: !!opts.flip,
      yl: scene.kind === 'KO' || scene.kind === 'ONS' ? undefined : isNum(scene.los) ? 110 - scene.los : undefined,
      tg: isNum(opts.tg) ? opts.tg : undefined,
      onDraw: (ctx, view) => {
        st.view = view;
        const c = ctx.canvas;
        if (!st.snap) st.snap = document.createElement('canvas');
        if (st.snap.width !== c.width || st.snap.height !== c.height) { st.snap.width = c.width; st.snap.height = c.height; }
        const sctx = st.snap.getContext('2d'); sctx.setTransform(1, 0, 0, 1, 0, 0); sctx.clearRect(0, 0, c.width, c.height); sctx.drawImage(c, 0, 0);
        const dpr = c.width / view.W;
        ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
        try { render(ctx, view, th, scene, S, st.t, { reduced, label: opts.label, simulated: opts.simulated }); } catch (e) { setTimeout(() => { throw e; }); }
      } };
    if (st.fieldApi) st.fieldApi.redraw(fo); else st.fieldApi = drawField(stage, fo);
    st.fieldApi.canvas.setAttribute('aria-label', `${opts.label || 'Simulated play'}: ${opts.situation || ''}. ${opts.result || S.result || ''}`);
    st.fieldApi.canvas.tabIndex = 0;
  };
  const fire = () => { try { if (api.onEnd) api.onEnd({ api }); } catch (e) { setTimeout(() => { throw e; }); } };
  const api = {
    root,
    onEnd: typeof opts.onEnd === 'function' ? opts.onEnd : null,
    get duration() { return S.tEnd; },
    get time() { return st.t; },
    get playing() { return st.playing; },
    get reduced() { return reduced; },
    play() {
      if (reduced) { st.t = S.tEnd; st.playing = false; st.ended = true; draw(); fire(); return api; }
      if (st.t >= S.tEnd - 1e-6) st.t = 0;
      st.playing = true; st.ended = false; Ticker.add(api); return api;
    },
    pause() { st.playing = false; Ticker.remove(api); draw(); return api; },
    toggle() { return st.playing ? api.pause() : api.play(); },
    seek(t) { st.t = clamp(+t || 0, 0, S.tEnd); draw(); return api; },
    setSpeed(x) { st.speed = clamp(+x || 1, 0.1, 4); return api; },
    destroy() { Ticker.remove(api); if (ro) ro.disconnect(); if (st.fieldApi) st.fieldApi.destroy(); root.remove(); if (container.__lfSpecial === api) container.__lfSpecial = null; },
    _step(dt) {
      if (!st.playing) return;
      st.t = Math.min(S.tEnd, st.t + dt * st.speed);
      draw();
      if (st.t >= S.tEnd) { st.playing = false; st.ended = true; Ticker.remove(api); fire(); }
    },
  };
  layout();
  let rq = 0, lastW = 0;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    cancelAnimationFrame(rq);
    rq = requestAnimationFrame(() => { const w = Math.floor(stage.clientWidth); if (Math.abs(w - lastW) < 2) return; lastW = w; layout(); });
  }) : null;
  if (ro) { lastW = Math.floor(stage.clientWidth); ro.observe(stage); }
  if (stage.__lfField) stage.__lfField.canvas.addEventListener('click', () => api.toggle());
  container.__lfSpecial = api;
  if (reduced) { draw(); setTimeout(fire, 0); }
  else if (opts.autoplay !== false) api.play();
  else draw();
  return api;
}

export const isSpecial = (rec) => !rec.spec || KICKS.has(String(rec.type || '').toUpperCase());
