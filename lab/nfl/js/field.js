/*
 * Lathe Sports — field & play animation engine.
 * Dependency-free ES module: Canvas 2D (retina-crisp via devicePixelRatio), ResizeObserver,
 * prefers-reduced-motion, no network requests, text set only via textContent.
 *
 * Exports
 *   drawField(container, {view:'full'|'redzone'|'half', theme, orient, yl, tg, x0, x1, flip, onDraw})
 *   animatePlay(container, playSpec, opts) -> controller {play, pause, toggle, seek, setSpeed, frame, load, destroy, onEnd, ...}
 *   buildPlay(playSpec, opts)              -> pure scene model (testable in node)
 *   drawRouteTree(container, plays, opts) / drawTargetMap(container, plays, opts) / drawHeat(container, plays, opts)
 *   THEMES, COLS, toPlay, parsePersonnel, COVERAGE_NAMES, situationText
 *
 * Field coordinates (yards): x 0..120 incl. end zones, offence attacks +x, offensive goal line x=110,
 * LOS x = 110 - yardline_100; y 0..53.3 with the offence's left sideline at y=53.3.
 * Everything drawn is a schematic reconstruction from PlaySpec fields — never tracking data.
 */
import {
  FIELD, ROUTE_CODES, ROUTE_NAMES, DEFAULT_DEPTH, PL_BANDS, INSIDE_BREAK, TOP_SPEED,
  routePath, pathFromWaypoints, routeShape,
} from './routes.js';

export { ROUTE_CODES, ROUTE_NAMES };

/* ================================================================== */
/* Constants & utilities                                               */
/* ================================================================== */

export const COLS = ['s', 'w', 'opp', 'd', 'tg', 'yl', 'k', 'rt', 'ay', 'pl', 'cv', 'mz', 'bx', 'pr', 'bl', 'fm', 'pe', 'res', 'yds', 'yac', 'td', 'epa', 'ca', 'ct', 'cr', 'dr', 'gap'];
export const COVERAGES = ['C0', 'C1', 'C2', 'C3', 'C4', 'C6', 'C9', '2M', 'PRE', 'OTH'];
export const COVERAGE_NAMES = {
  C0: 'Cover 0', C1: 'Cover 1', C2: 'Cover 2', C3: 'Cover 3', C4: 'Cover 4', C6: 'Cover 6',
  C9: 'Cover 9', '2M': '2-Man', PRE: 'Prevent', OTH: 'Combo / other',
};
const GAP_Y = { LE: 5.3, LT: 2.15, LG: 0.72, M: 0, RG: -0.72, RT: -2.15, RE: -5.3 };
const GAP_NAMES = { LE: 'left end', LT: 'left tackle', LG: 'left guard', M: 'middle', RG: 'right guard', RT: 'right tackle', RE: 'right end' };
const FORMATIONS = ['SHOTGUN', 'SINGLEBACK', 'I_FORM', 'EMPTY', 'PISTOL', 'JUMBO', 'WILDCAT'];
const FORMATION_NAMES = { SHOTGUN: 'Shotgun', SINGLEBACK: 'Singleback', I_FORM: 'I-form', EMPTY: 'Empty', PISTOL: 'Pistol', JUMBO: 'Jumbo', WILDCAT: 'Wildcat' };

const DT = 0.05;          // simulation step (s)
const PRESNAP = 0.9;      // pre-snap hold (s)
const MY = 1.7;           // sideline margin (yd)
const MX = 2.6;           // margin beyond the end lines (yd)
const WID = FIELD.WID;
const MID = FIELD.MID;

const FONT = '"Inter", "SF Pro Text", system-ui, -apple-system, "Segoe UI", Roboto, "Helvetica Neue", Arial, sans-serif';
const FONT_NUM = '"Inter Display", "Inter", "SF Pro Display", system-ui, -apple-system, "Segoe UI", Roboto, Arial, sans-serif';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (t) => { t = clamp(t, 0, 1); return t * t * (3 - 2 * t); };
const easeOut = (t) => 1 - (1 - clamp(t, 0, 1)) ** 3;
const easeInOut = (t) => { t = clamp(t, 0, 1); return t < 0.5 ? 4 * t * t * t : 1 - (-2 * t + 2) ** 3 / 2; };
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y);
const sgnSide = (s) => (s === 'L' ? 1 : -1);
const otherSide = (s) => (s === 'L' ? 'R' : 'L');

function mulberry32(a) {
  return function rand() {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hashStr(s) {
  let h = 2166136261;
  for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 16777619); }
  return h >>> 0;
}
const hasDOM = () => typeof document !== 'undefined' && typeof window !== 'undefined';

/* ================================================================== */
/* Themes                                                              */
/* ================================================================== */

export const THEMES = {
  dark: {
    name: 'dark',
    ground: '#16181A', band: 'rgba(255,255,255,0.017)', outside: '#111315',
    line: 'rgba(201,203,206,0.20)', line10: 'rgba(201,203,206,0.30)', lineStrong: 'rgba(201,203,206,0.55)',
    tick: 'rgba(201,203,206,0.22)', num: 'rgba(201,203,206,0.26)', endzone: 'rgba(30,63,174,0.20)',
    hatch: 'rgba(201,203,206,0.045)', goalpost: 'rgba(201,203,206,0.40)',
    accent: '#1E3FAE', accentHi: '#5A7BF6', highlight: '#F3F2EE',
    text: '#F3F2EE', dim: 'rgba(243,242,238,0.64)', faint: 'rgba(243,242,238,0.40)',
    los: '#5A7BF6', fd: '#D9B44E',
    off: '#2446C8', offRing: 'rgba(243,242,238,0.80)', ol: '#1C3699', offTrail: 'rgba(118,146,250,0.55)',
    focus: '#F3F2EE', focusRing: '#5A7BF6',
    def: '#D06A40', defRing: 'rgba(17,19,21,0.92)',
    zoneFill: 'rgba(208,106,64,0.075)', zoneStroke: 'rgba(208,106,64,0.45)', manLink: 'rgba(208,106,64,0.55)',
    ball: '#C98852', ballLace: '#F3F2EE', shadow: 'rgba(0,0,0,0.42)',
    td: '#E8C15A', catch: '#6A88F7', inc: '#7D838C', int: '#E0703F',
    panel: 'rgba(17,19,21,0.88)', border: 'rgba(201,203,206,0.16)', track: 'rgba(201,203,206,0.22)', chipOn: 'rgba(90,123,246,0.16)',
    heat: [[30, 63, 174, 0], [36, 70, 200, 0.42], [90, 123, 246, 0.62], [243, 242, 238, 0.78], [232, 193, 90, 0.92]],
  },
  light: {
    name: 'light',
    ground: '#F3F2EE', band: 'rgba(22,24,26,0.022)', outside: '#E7E6E1',
    line: 'rgba(22,24,26,0.16)', line10: 'rgba(22,24,26,0.25)', lineStrong: 'rgba(22,24,26,0.55)',
    tick: 'rgba(22,24,26,0.20)', num: 'rgba(22,24,26,0.20)', endzone: 'rgba(30,63,174,0.10)',
    hatch: 'rgba(22,24,26,0.05)', goalpost: 'rgba(22,24,26,0.40)',
    accent: '#1E3FAE', accentHi: '#1E3FAE', highlight: '#16181A',
    text: '#16181A', dim: 'rgba(22,24,26,0.64)', faint: 'rgba(22,24,26,0.42)',
    los: '#1E3FAE', fd: '#B8901F',
    off: '#1E3FAE', offRing: 'rgba(255,255,255,0.95)', ol: '#4A62B8', offTrail: 'rgba(30,63,174,0.42)',
    focus: '#16181A', focusRing: '#1E3FAE',
    def: '#C2552C', defRing: 'rgba(255,255,255,0.95)',
    zoneFill: 'rgba(194,85,44,0.07)', zoneStroke: 'rgba(194,85,44,0.42)', manLink: 'rgba(194,85,44,0.55)',
    ball: '#8A5428', ballLace: '#FFFFFF', shadow: 'rgba(22,24,26,0.22)',
    td: '#B07D12', catch: '#1E3FAE', inc: '#8D9299', int: '#C2552C',
    panel: 'rgba(243,242,238,0.94)', border: 'rgba(22,24,26,0.14)', track: 'rgba(22,24,26,0.18)', chipOn: 'rgba(30,63,174,0.10)',
    heat: [[30, 63, 174, 0], [90, 123, 246, 0.35], [30, 63, 174, 0.6], [176, 125, 18, 0.75], [150, 70, 20, 0.88]],
  },
};
function resolveTheme(t) {
  if (!t) return THEMES.dark;
  if (typeof t === 'string') return THEMES[t] || THEMES.dark;
  const base = THEMES[t.base] || THEMES.dark;
  return { ...base, ...t };
}

/* ================================================================== */
/* PlaySpec helpers                                                    */
/* ================================================================== */

/** Convert a PlaySpec array row (cols order) or object into an object. */
export function toPlay(row, cols = COLS) {
  if (Array.isArray(row)) {
    const o = {};
    for (let i = 0; i < cols.length; i++) o[cols[i]] = row[i] === undefined ? null : row[i];
    return o;
  }
  return row ? { ...row } : {};
}

/** "1 RB, 1 TE, 3 WR" -> {RB:1, TE:1, WR:3, OL:5} (eligibles normalised to 5, or 4 with a 6th OL). */
export function parsePersonnel(pe) {
  const out = { RB: 1, TE: 1, WR: 3, OL: 5 };
  if (typeof pe === 'string' && pe.trim()) {
    const found = { RB: 0, TE: 0, WR: 0, OL: 0 };
    let any = false;
    const re = /(\d+)\s*(RB|TE|WR|OL|FB|HB)/gi;
    let m;
    while ((m = re.exec(pe))) {
      const k = m[2].toUpperCase();
      const key = k === 'FB' || k === 'HB' ? 'RB' : k;
      found[key] += +m[1]; any = true;
    }
    if (any) {
      out.RB = found.RB; out.TE = found.TE; out.WR = found.WR; out.OL = Math.max(5, found.OL || 5);
    }
  } else if (typeof pe === 'string' || pe == null) {
    return out;
  }
  const slots = out.OL >= 6 ? 4 : 5;
  let tot = out.RB + out.TE + out.WR;
  while (tot > slots) { if (out.WR > 0) out.WR--; else if (out.TE > 0) out.TE--; else out.RB--; tot--; }
  while (tot < slots) { out.WR++; tot++; }
  return out;
}

function normalizeSpec(input) {
  const o = toPlay(input);
  const up = (v) => (typeof v === 'string' ? v.trim().toUpperCase() : v);
  o.k = up(o.k) === 'R' || up(o.res) === 'R' ? 'R' : 'P';
  let rt = up(o.rt);
  if (rt === 'DEEP OUT') rt = 'DEEP_OUT';
  o.rt = o.k === 'P' ? (ROUTE_CODES.includes(rt) ? rt : 'OTHER') : null;
  o.pl = ['L', 'M', 'R'].includes(up(o.pl)) ? up(o.pl) : null;
  const res = up(o.res);
  o.res = o.k === 'R' ? 'R' : ['C', 'I', 'X'].includes(res) ? res : 'I';
  o.td = o.td === 1 || o.td === true || o.td === '1' ? 1 : 0;
  o.yl = isNum(o.yl) ? clamp(o.yl, 0.5, 99.5) : 25;
  o.gap = Object.prototype.hasOwnProperty.call(GAP_Y, up(o.gap)) ? up(o.gap) : 'M';
  const cv = up(o.cv);
  o.cv = COVERAGES.includes(cv) ? cv : cv === 'COVER_0' ? 'C0' : cv === 'COVER_1' ? 'C1' : null;
  o.mz = up(o.mz) === 'M' || up(o.mz) === 'MAN' ? 'M' : up(o.mz) === 'Z' || up(o.mz) === 'ZONE' ? 'Z' : null;
  o.fm = FORMATIONS.includes(up(o.fm)) ? up(o.fm) : null;
  for (const k of ['d', 'tg', 'ay', 'bx', 'pr', 'bl', 'yds', 'yac', 'epa', 'ca', 'ct', 'cr', 'dr', 's', 'w']) {
    if (o[k] != null && !isNum(o[k])) { const n = +o[k]; o[k] = Number.isFinite(n) ? n : null; }
  }
  if (o.k === 'P' && o.td && !isNum(o.yds) && isNum(o.yl)) o.yds = o.yl;
  if (o.k === 'R' && o.td && !isNum(o.yds)) o.yds = o.yl;
  return o;
}

function ordinal(d) { return ['', '1st', '2nd', '3rd', '4th'][d] || ''; }
/** "3rd & 6 · DAL 14" */
export function situationText(spec) {
  const sp = spec && spec.yl != null && spec.k ? spec : normalizeSpec(spec);
  const yl = sp.yl;
  const goal = isNum(sp.tg) && sp.tg >= yl - 0.01;
  const dist = goal ? 'Goal' : isNum(sp.tg) ? String(Math.round(sp.tg)) : '';
  const spot = yl > 50 ? `OWN ${Math.round(100 - yl)}` : Math.round(yl) === 50 ? 'Midfield' : `${sp.opp || 'OPP'} ${Math.round(yl)}`;
  const dd = isNum(sp.d) && dist ? `${ordinal(sp.d)} & ${dist}` : '';
  return [dd, spot].filter(Boolean).join(' · ');
}
function fmt1(v) { return isNum(v) ? (Math.round(v * 10) / 10).toString() : ''; }
function coverageText(sp) {
  if (sp.k === 'R') return isNum(sp.bx) ? `${Math.round(sp.bx)} in the box` : 'Box count n/a';
  const parts = [];
  if (sp.cv && sp.cv !== 'OTH') parts.push(COVERAGE_NAMES[sp.cv] + (sp.mz ? ` (${sp.mz === 'M' ? 'man' : 'zone'})` : ''));
  else if (sp.cv === 'OTH') parts.push(`Combo coverage${sp.mz ? ` (${sp.mz === 'M' ? 'man' : 'zone'})` : ''}`);
  else if (sp.mz) parts.push(sp.mz === 'M' ? 'Man (shell n/a)' : 'Zone (shell n/a)');
  else parts.push('Coverage not charted');
  if (isNum(sp.pr)) parts.push(`${Math.round(sp.pr)} rush`);
  if (isNum(sp.bl) && sp.bl > 0) parts.push(`${Math.round(sp.bl)} blitz`);
  return parts.join(' · ');
}
function resultText(sp) {
  if (sp.k === 'R') {
    const y = isNum(sp.yds) ? `${sp.yds > 0 ? '+' : ''}${fmt1(sp.yds)} yds` : '';
    return [`Run ${GAP_NAMES[sp.gap]}`, y, sp.td ? 'TD' : ''].filter(Boolean).join(' · ');
  }
  const rn = ROUTE_NAMES[sp.rt] || 'Route';
  const ay = isNum(sp.ay) ? `${fmt1(sp.ay)} air yds` : '';
  if (sp.res === 'C') {
    const y = isNum(sp.yds) ? `${sp.yds > 0 ? '+' : ''}${fmt1(sp.yds)} yds` : '';
    const yac = isNum(sp.yac) ? `${fmt1(sp.yac)} YAC` : '';
    return [rn, ay, 'complete', y, yac, sp.td ? 'TD' : ''].filter(Boolean).join(' · ');
  }
  if (sp.res === 'X') return [rn, ay, 'intercepted'].filter(Boolean).join(' · ');
  return [rn, ay, sp.dr === 1 ? 'dropped' : 'incomplete', sp.ct === 1 ? 'contested' : ''].filter(Boolean).join(' · ');
}
function formationText(sp, pers) {
  const fm = sp.fm ? FORMATION_NAMES[sp.fm] : 'Formation n/a';
  const pc = pers ? `${pers.RB}${pers.TE} personnel` : '';
  return [fm, pc].filter(Boolean).join(' · ');
}

/* ================================================================== */
/* Offence planning                                                    */
/* ================================================================== */

function normPos(p, isRun) {
  const s = typeof p === 'string' ? p.toUpperCase() : '';
  if (s === 'WR' || s === 'TE' || s === 'RB') return s;
  if (s === 'FB' || s === 'HB') return 'RB';
  return isRun ? 'RB' : 'WR';
}

function focusSideFor(rt, pl, pos, rng) {
  if (!pl || pl === 'M') return rng() < 0.5 ? 'L' : 'R';
  const crossLike = rt === 'CROSS' || ((pos === 'RB' || pos === 'TE') && INSIDE_BREAK.has(rt));
  return crossLike ? otherSide(pl) : pl;
}
function focusTypeFor(rt, pl, rng, ay) {
  if (pl === 'M') return rt === 'IN' || (rt === 'POST' && !(ay < 14)) ? 'wide' : rt === 'SLANT' || rt === 'POST' || rt === 'CROSS' || rt === 'ANGLE' ? 'slot' : 'tight';
  if (['CROSS', 'WHEEL', 'FLAT', 'SWING', 'ANGLE'].includes(rt)) return 'slot';
  if (rt === 'CORNER') return rng() < 0.5 ? 'slot' : 'wide';
  return 'wide';
}

function complementRoute(fRt, fAy, r, focus) {
  if (fRt === 'SCREEN') return r.pos === 'RB' && r.role !== 'wide' && r.role !== 'slot' ? ['BLOCK'] : ['STALK'];
  const deepF = (isNum(fAy) ? fAy : DEFAULT_DEPTH[fRt]) >= 12;
  if (r.role === 'inline' || r.role === 'wing') return deepF ? ['CROSS', 3] : ['SEAM', 14];
  if (r.role === 'back' || r.role === 'fb') return ['CHECK', 1];
  const same = r.side === focus.side;
  if (same) {
    const outer = Math.abs(r.y - MID) > Math.abs(focus.y - MID);
    if (outer) return fRt === 'CORNER' ? ['HITCH', 6] : fRt === 'GO' ? ['HITCH', 7] : ['GO', 22];
    switch (fRt) {
      case 'GO': return ['OUT', 5];
      case 'HITCH': case 'SLANT': return ['FLAT', 1];
      case 'OUT': return ['SEAM', 15];
      case 'DEEP_OUT': return ['IN', 8];
      case 'POST': return ['CROSS', 4];
      case 'CORNER': return ['FLAT', 2];
      case 'IN': return ['SEAM', 16];
      default: return ['HITCH', 6];
    }
  }
  if (r.role === 'wide') return deepF || fRt === 'CROSS' ? ['IN', 12] : ['GO', 22];
  return fRt === 'CROSS' ? ['CROSS', 6] : deepF ? ['CROSS', 4] : ['SEAM', 15];
}

function planOffense(ctx) {
  const { sp, rng, isRun, L, focusPos } = ctx;
  const c = MID;
  const pers = parsePersonnel(sp.pe);
  if (focusPos === 'TE' && pers.TE < 1) { pers.TE = 1; if (pers.WR > 0) pers.WR--; else if (pers.RB > 1) pers.RB--; }
  if (focusPos === 'RB' && pers.RB < 1) { pers.RB = 1; if (pers.WR > 0) pers.WR--; else if (pers.TE > 0) pers.TE--; }
  if (focusPos === 'WR' && pers.WR < 1) { pers.WR = 1; if (pers.TE > 1) pers.TE--; else if (pers.RB > 1) pers.RB--; else if (pers.TE > 0) pers.TE--; else pers.RB = Math.max(0, pers.RB - 1); }
  let fm = sp.fm || (pers.RB === 0 ? 'EMPTY' : 'SHOTGUN');
  if (fm === 'WILDCAT') fm = 'SHOTGUN';
  if (fm === 'EMPTY' && isRun) fm = 'SHOTGUN';
  if (fm !== 'EMPTY' && pers.RB === 0 && !isRun && focusPos !== 'RB') fm = fm === 'SHOTGUN' || fm === 'PISTOL' ? 'EMPTY' : fm;
  const empty = fm === 'EMPTY';
  const under = fm === 'SINGLEBACK' || fm === 'I_FORM' || fm === 'JUMBO';
  const rz = L >= 96;

  const players = [];
  let nid = 0;
  const add = (o) => { o.id = `o${nid++}`; o.team = 'O'; players.push(o); return o; };

  const qb = add({ pos: 'QB', role: 'qb', x: under ? L - 1.0 : fm === 'PISTOL' ? L - 4.0 : L - 5.0, y: c, eligible: false });
  const ol = [2.85, 1.42, 0, -1.42, -2.85].map((dy, i) => add({ pos: 'OL', role: 'ol', x: L - 0.55, y: c + dy, idx: i - 2, eligible: false }));

  const rt = sp.rt;
  let fs, ftype = null;
  const jet = isRun && focusPos === 'WR';
  if (isRun) {
    const gy = GAP_Y[sp.gap];
    fs = gy > 0 ? 'L' : gy < 0 ? 'R' : rng() < 0.5 ? 'L' : 'R';
  } else {
    fs = focusSideFor(rt, sp.pl, focusPos, rng);
    if (focusPos === 'WR') ftype = focusTypeFor(rt, sp.pl, rng, sp.ay);
  }

  const sides = { L: [], R: [] };
  const inline = { L: [], R: [] };
  const backs = [];
  const mk = (pos, extra = {}) => ({ pos, eligible: true, ...extra });
  let focus;
  if (focusPos === 'WR') {
    // jet sweep: the WR aligns in the slot on the far side and motions across
    const s = jet ? otherSide(fs) : fs;
    focus = mk('WR', { focus: true, want: jet ? 'slot' : ftype });
    sides[s].push(focus);
  } else if (focusPos === 'TE') {
    focus = mk('TE', { focus: true });
    if (isRun) backs.push(focus);
    else if (empty) sides[fs].push(focus);
    else inline[fs].push(focus);
  } else {
    focus = mk('RB', { focus: true });
    if (empty) sides[fs].push(focus); else backs.push(focus);
  }

  let wr = pers.WR - (focusPos === 'WR' ? 1 : 0);
  const fSide = focusPos === 'WR' ? (jet ? otherSide(fs) : fs) : fs;
  if (focusPos === 'WR' && (focus.want === 'slot' || focus.want === 'tight') && wr > 0) { sides[fSide].unshift(mk('WR')); wr--; }
  const weight = (s) => sides[s].length + 0.6 * inline[s].length;
  while (wr-- > 0) {
    const a = weight('L'), b = weight('R');
    const s = a < b ? 'L' : b < a ? 'R' : otherSide(fSide);
    sides[s].push(mk('WR'));
  }
  let te = pers.TE - (focusPos === 'TE' ? 1 : 0);
  while (te-- > 0) {
    if (empty) { const s = sides.L.length <= sides.R.length ? 'L' : 'R'; sides[s].push(mk('TE')); continue; }
    const s = inline.L.length !== inline.R.length ? (inline.L.length < inline.R.length ? 'L' : 'R')
      : sides.L.length < sides.R.length ? 'L' : sides.R.length < sides.L.length ? 'R' : otherSide(fSide);
    inline[s].push(mk('TE'));
  }
  for (let i = 5; i < pers.OL; i++) {
    const s = inline.L.length <= inline.R.length ? 'L' : 'R';
    inline[s].push({ pos: 'OL', eligible: false, extraOL: true });
  }
  let rb = pers.RB - (focusPos === 'RB' ? 1 : 0);
  while (rb-- > 0) {
    if (empty) { const s = sides.L.length <= sides.R.length ? 'L' : 'R'; sides[s].push(mk('RB')); }
    else if (backs.length < 2) backs.push(mk('RB'));
    else { const s = inline.L.length <= inline.R.length ? 'L' : 'R'; inline[s].push(mk('RB')); }
  }
  // order the focus inside its side
  const fl = sides[fSide];
  const fi = fl.indexOf(focus);
  if (fi >= 0) {
    if (focus.want === 'wide' && fi > 0) { fl.splice(fi, 1); fl.unshift(focus); }
    if (focus.want === 'slot' && fi === 0 && fl.length > 1) { fl.splice(0, 1); fl.splice(1, 0, focus); }
    const tightF = !isRun && sp.pl === 'M' && !['IN', 'POST', 'SLANT', 'CROSS', 'ANGLE'].includes(rt) && focus.want !== 'wide' && focus.want !== 'slot';
    if (tightF && fl.length > 1 && fi !== fl.length - 1) { fl.splice(fi, 1); fl.push(focus); }
  }

  const wideOff = rz ? 18.3 : 19.8;
  const offs = (n) => (n <= 1 ? [wideOff] : n === 2 ? [wideOff, rz ? 10.6 : 11.6] : n === 3 ? [wideOff, rz ? 12.6 : 13.6, rz ? 8.2 : 8.8] : [wideOff + 0.6, 15.2, 10.8, 7.2]);
  for (const s of ['L', 'R']) {
    const sg = sgnSide(s);
    const o = offs(sides[s].length);
    sides[s].forEach((p, i) => {
      p.side = s; p.role = i === 0 ? 'wide' : 'slot'; p.slot = i;
      p.y = c + sg * o[Math.min(i, o.length - 1)];
      p.x = i === 0 ? L - 0.6 : L - 1.4;
      const tight = p.focus && !isRun && sp.pl === 'M' && !['IN', 'POST', 'SLANT', 'CROSS', 'ANGLE'].includes(rt) && p.want !== 'wide' && p.want !== 'slot';
      if (tight && (i === sides[s].length - 1)) { p.y = c + sg * (inline[s].length ? 6.6 : 6.0); p.role = 'slot'; p.x = L - 1.2; }
      add(p);
    });
    inline[s].forEach((p, i) => {
      p.side = s;
      if (i === 0) { p.role = p.pos === 'OL' ? 'ol' : 'inline'; p.x = L - 0.55; p.y = c + sg * 4.25; }
      else { p.role = p.pos === 'OL' ? 'ol' : 'wing'; p.x = L - 1.5; p.y = c + sg * (4.25 + 1.45 * i); }
      add(p);
    });
  }
  // backfield
  let rbSide = fs;
  if (isRun && (fm === 'SHOTGUN' || fm === 'PISTOL')) rbSide = sp.gap === 'LE' || sp.gap === 'RE' ? fs : otherSide(fs);
  if (backs.length) {
    const sg = sgnSide(rbSide);
    // the focus back is the deepest one in two-back sets
    backs.sort((a, b) => (b.focus ? 1 : 0) - (a.focus ? 1 : 0));
    if (fm === 'SHOTGUN' || fm === 'EMPTY') {
      backs[0].x = L - 5.1; backs[0].y = c + sg * 1.9; backs[0].role = 'back';
      if (backs[1]) { backs[1].x = L - 5.1; backs[1].y = c - sg * 1.9; backs[1].role = 'back'; }
    } else if (fm === 'PISTOL') {
      backs[0].x = L - 7.0; backs[0].y = c; backs[0].role = 'back';
      if (backs[1]) { backs[1].x = L - 4.6; backs[1].y = c - sg * 1.8; backs[1].role = 'fb'; }
    } else if (fm === 'I_FORM' || backs.length > 1) {
      backs[0].x = L - 7.2; backs[0].y = c; backs[0].role = 'back';
      if (backs[1]) { backs[1].x = L - 4.3; backs[1].y = fm === 'I_FORM' ? c : c + sg * 1.6; backs[1].role = 'fb'; }
    } else {
      backs[0].x = L - 7.0; backs[0].y = c; backs[0].role = 'back';
    }
    if (backs[0].pos === 'TE' && backs[0].focus) { backs[0].x = L - 4.3; backs[0].role = 'fb'; }
    backs.forEach((b) => { b.side = rbSide; add(b); });
  }

  /* ---- tasks ---- */
  const pr = sp.pr, bl = sp.bl;
  const heavyRush = (isNum(pr) && pr >= 5) || (isNum(bl) && bl >= 1);
  for (const p of players) {
    if (p.pos === 'QB') { p.task = { type: 'qb' }; continue; }
    if (p.pos === 'OL') { p.task = { type: 'block' }; continue; }
    if (isRun) {
      if (p.focus) p.task = { type: 'carry' };
      else if (p.role === 'wide' || p.role === 'slot') p.task = { type: 'stalk' };
      else if (p.role === 'fb' || p.role === 'back') p.task = { type: 'lead' };
      else p.task = { type: 'block' };
      continue;
    }
    if (p.focus) {
      const side = p.role === 'back' || p.role === 'fb' ? fs : p.side;
      p.task = { type: 'route', code: rt, depth: isNum(sp.ay) ? sp.ay : DEFAULT_DEPTH[rt], side };
      continue;
    }
    if (rt !== 'SCREEN' && (p.role === 'back' || p.role === 'fb') && heavyRush) { p.task = { type: 'pro' }; continue; }
    if (rt !== 'SCREEN' && (p.role === 'inline' || p.role === 'wing') && isNum(pr) && pr >= 6) { p.task = { type: 'pro' }; continue; }
    const [code, depth] = complementRoute(rt, sp.ay, p, focus);
    if (code === 'BLOCK') { p.task = { type: 'pro' }; continue; }
    if (code === 'STALK') { p.task = { type: 'stalk' }; continue; }
    let side = p.side;
    if (p.role === 'back' || p.role === 'fb') side = p.y >= c ? 'L' : 'R';
    if (code === 'CHECK') side = focus.side === side && backs.length < 2 ? otherSide(side) : side;
    const room = 119.2 - L;
    p.task = { type: 'route', code, depth: Math.max(Math.min(depth, room), code === 'CHECK' || code === 'FLAT' ? 0.5 : 1), side, wait: code === 'CHECK' ? 0.9 : 0 };
  }
  return { players, qb, ol, focus, backs, fm, under, empty, pers, fs, rbSide, jet };
}

/* ================================================================== */
/* Defence planning                                                    */
/* ================================================================== */

const DEEP_COUNT = { C0: 0, C1: 1, C3: 1, C9: 1, C2: 2, C4: 2, C6: 2, '2M': 2, PRE: 3, UNK: 2 };
const Z = (id, kind, d, y, rx, ry, label) => ({ id, kind, d, y, rx, ry, label });

function zoneTemplate(shell, fieldSide) {
  const c = MID;
  switch (shell) {
    case 'C3': case 'C9': return [
      Z('d3L', 'deep', 16, 44.6, 6, 8.4, 'Deep 1/3'), Z('d3M', 'deep', 17, c, 6, 8.4, 'Deep 1/3'), Z('d3R', 'deep', 16, 8.7, 6, 8.4, 'Deep 1/3'),
      Z('cfL', 'under', 6.5, 43.5, 3.2, 5.6, 'Curl-flat'), Z('hkL', 'under', 8.5, 33.4, 3, 4.6, 'Hook'),
      Z('hkR', 'under', 8.5, 19.9, 3, 4.6, 'Hook'), Z('cfR', 'under', 6.5, 9.8, 3.2, 5.6, 'Curl-flat'),
    ];
    case 'C2': return [
      Z('d2L', 'deep', 15, 40, 7, 12.5, 'Deep 1/2'), Z('d2R', 'deep', 15, 13.3, 7, 12.5, 'Deep 1/2'),
      Z('flL', 'under', 4.5, 47.3, 3, 5.4, 'Flat'), Z('cuL', 'under', 8.5, 37, 3, 4.5, 'Curl'),
      Z('hkM', 'under', 9, c, 3, 4.5, 'Hook'), Z('cuR', 'under', 8.5, 16.3, 3, 4.5, 'Curl'), Z('flR', 'under', 4.5, 6, 3, 5.4, 'Flat'),
    ];
    case 'C6': {
      const q = fieldSide === 'L';
      const deep = q
        ? [Z('d4a', 'deep', 13, 46.5, 5.5, 6.4, 'Deep 1/4'), Z('d4b', 'deep', 14, 33.4, 5.5, 6.4, 'Deep 1/4'), Z('d2R', 'deep', 15, 13.3, 7, 12.5, 'Deep 1/2')]
        : [Z('d2L', 'deep', 15, 40, 7, 12.5, 'Deep 1/2'), Z('d4c', 'deep', 14, 19.9, 5.5, 6.4, 'Deep 1/4'), Z('d4d', 'deep', 13, 6.8, 5.5, 6.4, 'Deep 1/4')];
      const under = q
        ? [Z('cfL', 'under', 6.5, 42, 3, 5.6, 'Curl-flat'), Z('hkM', 'under', 8.5, c, 3, 4.6, 'Hook'), Z('cuR', 'under', 8.5, 16.3, 3, 4.5, 'Curl'), Z('flR', 'under', 4.5, 6, 3, 5.4, 'Flat')]
        : [Z('flL', 'under', 4.5, 47.3, 3, 5.4, 'Flat'), Z('cuL', 'under', 8.5, 37, 3, 4.5, 'Curl'), Z('hkM', 'under', 8.5, c, 3, 4.6, 'Hook'), Z('cfR', 'under', 6.5, 11.3, 3, 5.6, 'Curl-flat')];
      return [...deep, ...under];
    }
    case 'PRE': return [
      Z('pL', 'deep', 22, 45, 6, 8, 'Deep'), Z('pM', 'deep', 25, c, 6, 8, 'Deep'), Z('pR', 'deep', 22, 8.3, 6, 8, 'Deep'),
      Z('mL', 'deep', 16, 37, 5, 6, 'Mid'), Z('mR', 'deep', 16, 16.3, 5, 6, 'Mid'),
      Z('uL', 'under', 10, 42, 3.5, 6, 'Under'), Z('uM', 'under', 10, c, 3.5, 6, 'Under'), Z('uR', 'under', 10, 11.3, 3.5, 6, 'Under'),
    ];
    case 'C4': case 'UNK': default: return [
      Z('d4a', 'deep', 13, 46.5, 5.5, 6.4, 'Deep 1/4'), Z('d4b', 'deep', 14, 33.4, 5.5, 6.4, 'Deep 1/4'),
      Z('d4c', 'deep', 14, 19.9, 5.5, 6.4, 'Deep 1/4'), Z('d4d', 'deep', 13, 6.8, 5.5, 6.4, 'Deep 1/4'),
      Z('cfL', 'under', 6.5, 42, 3, 5.6, 'Curl-flat'), Z('hkM', 'under', 8.5, c, 3, 4.6, 'Hook'), Z('cfR', 'under', 6.5, 11.3, 3, 5.6, 'Curl-flat'),
    ];
  }
}
const UNDER_PRIORITY = ['hkM', 'cfL', 'cfR', 'hkL', 'hkR', 'flL', 'flR', 'cuL', 'cuR', 'uM', 'uL', 'uR'];

function planDefense(ctx, O) {
  const { sp, isRun, L } = ctx;
  const c = MID;
  const room = 119.3 - L;
  const rzTight = L >= 100;
  const eligibles = O.players.filter((p) => p.eligible);
  const detached = eligibles.filter((p) => p.role === 'wide' || p.role === 'slot');
  const runners = eligibles.filter((p) => p.task && p.task.type === 'route');

  let shell;
  if (isRun) shell = 'RUN';
  else if (sp.cv && sp.cv !== 'OTH') shell = sp.cv;
  else if (sp.mz === 'M') shell = 'C1';
  else if (sp.mz === 'Z') shell = 'C3';
  else shell = 'UNK';
  const manShell = shell === 'C0' || shell === 'C1' || shell === '2M';
  const strength = (() => {
    const w = (s) => eligibles.filter((p) => p.side === s && p.role !== 'back' && p.role !== 'fb').length;
    return w('L') >= w('R') ? 'L' : 'R';
  })();

  let box = isNum(sp.bx) ? Math.round(sp.bx) : isRun ? (sp.yl <= 3 ? 8 : 7) : shell === 'C0' ? 7 : 6;
  box = clamp(box, 4, 9);
  let nDeep = isRun ? (box >= 9 ? 0 : box >= 7 ? 1 : 2) : DEEP_COUNT[shell];
  nDeep = Math.max(0, Math.min(nDeep, 11 - 2 - box));
  const nOver = 11 - 2 - nDeep - box;
  const nLine = box >= 9 ? 5 : box <= 5 ? 3 : 4;
  const nLB = box - nLine;

  const D = [];
  let nid = 0;
  const add = (pos, x, y, extra = {}) => { const d = { id: `d${nid++}`, team: 'D', pos, x, y, ...extra }; D.push(d); return d; };
  const cap = (d, keep = 0.6) => Math.max(0.6, Math.min(d, room - keep));

  // defensive line
  const dlY = { 3: [3.3, 0, -3.3], 4: [4.1, 1.0, -1.9, -4.1], 5: [4.7, 2.1, 0, -2.1, -4.7] }[nLine];
  const teL = O.players.some((p) => (p.role === 'inline') && p.side === 'L');
  const teR = O.players.some((p) => (p.role === 'inline') && p.side === 'R');
  dlY.forEach((dy, i) => {
    let y = c + dy;
    if (i === 0 && teL) y += 1.1;
    if (i === dlY.length - 1 && teR) y -= 1.1;
    add('DL', L + 0.75, y);
  });
  // linebackers (and box safeties beyond three)
  const lbY = { 0: [], 1: [0], 2: [2.3, -2.3], 3: [4.2, 0, -4.2], 4: [5.6, 1.9, -1.9, -5.6], 5: [6.8, 3.4, 0, -3.4, -6.8] }[nLB] || [];
  const lbDepth = cap(L >= 106 ? 2.5 : rzTight ? 3.6 : 4.6, 1.5);
  const shift = sgnSide(strength) * 0.7;
  lbY.forEach((dy, i) => {
    const isS = nLB >= 4 && (i === 0 || i === lbY.length - 1);
    add(isS ? 'S' : 'LB', L + (isS ? cap(lbDepth + 1.6, 1.2) : lbDepth), c + dy + shift, { box: true });
  });
  // corners
  const cbDepth = manShell ? (rzTight ? 1.0 : 1.4) : ({ C2: 4.5, C3: 7, C9: 6.5, C4: 7.5, C6: 6.5, PRE: 11, UNK: 6.5, RUN: 6 }[shell] ?? 6);
  const sideList = (s) => detached.filter((p) => p.side === s).sort((a, b) => Math.abs(b.y - c) - Math.abs(a.y - c));
  const corners = {};
  for (const s of ['L', 'R']) {
    const sg = sgnSide(s);
    const w = sideList(s)[0];
    const outside = shell === 'C2' || (shell === 'C6' && s !== strength);
    const shade = outside ? 0.9 : -0.7;
    const y = w ? w.y + sg * shade : c + sg * 17;
    corners[s] = add('CB', L + cap(rzTight ? Math.min(cbDepth, 3) : cbDepth, 1.5), clamp(y, 1.5, WID - 1.5), { side: s, over: w || null });
  }
  // overhang / nickel defenders over slots
  const slots = detached.filter((p) => p.role === 'slot').sort((a, b) => (a.side === strength ? -1 : 1) - (b.side === strength ? -1 : 1) || Math.abs(b.y - c) - Math.abs(a.y - c));
  for (let i = 0; i < nOver; i++) {
    const sl = slots[i];
    if (sl) {
      const sg = sgnSide(sl.side);
      if (manShell) add('NB', L + cap(1.6, 1.5), sl.y - sg * 0.5, { over: sl });
      else add('NB', L + cap(5.2, 2), (sl.y + c + sg * 4.25) / 2, { over: sl });
    } else {
      const s = i % 2 === 0 ? strength : otherSide(strength);
      add('NB', L + cap(5.5, 2), c + sgnSide(s) * 8.8);
    }
  }
  // deep safeties
  if (nDeep === 1) add('S', L + cap(rzTight ? room - 1.2 : 13.5), c + sgnSide(strength) * 1.2, { deep: true });
  else if (nDeep === 2) { add('S', L + cap(rzTight ? room - 1.4 : 12), c + 9.6, { deep: true }); add('S', L + cap(rzTight ? room - 1.4 : 12), c - 9.6, { deep: true }); }
  else if (nDeep === 3) { add('S', L + cap(20), c + 14, { deep: true }); add('S', L + cap(21.5), c, { deep: true }); add('S', L + cap(20), c - 14, { deep: true }); }

  for (const d of D) {
    d.x0 = d.x; d.y0 = d.y; d.team = 'D';
    d.vmax = { CB: 8.9, S: 8.7, NB: 8.7, LB: 8.0, DL: 6.4 }[d.pos];
    d.acc = { CB: 11, S: 10.5, NB: 10.5, LB: 9, DL: 7 }[d.pos];
    d.react = { CB: 0.12, S: 0.2, NB: 0.15, LB: 0.22, DL: 0.06 }[d.pos];
  }

  const out = { players: D, shell, manShell, box, nDeep, nLine, nLB, nOver, strength, zones: [], manLinks: [], rushers: [] };
  if (isRun) {
    D.forEach((d) => { d.job = d.pos === 'DL' ? 'runDL' : d.pos === 'LB' || d.box ? 'fill' : 'support'; });
    return out;
  }

  /* ---- pass coverage ---- */
  let rush = isNum(sp.pr) ? clamp(Math.round(sp.pr), 2, 8) : isNum(sp.bl) ? nLine + Math.round(sp.bl) : shell === 'C0' ? Math.max(nLine, 11 - runners.length) : shell === 'PRE' ? 3 : nLine;
  rush = clamp(rush, 2, 8);
  const dls = D.filter((d) => d.pos === 'DL');
  const rushers = [];
  dls.slice(0, Math.min(rush, dls.length)).forEach((d) => { d.job = 'rush'; rushers.push(d); });
  const droppedDL = dls.slice(Math.min(rush, dls.length));
  let extra = rush - rushers.length;
  if (extra > 0) {
    const pool = D.filter((d) => !d.job && !d.deep && d.pos !== 'CB')
      .sort((a, b) => ({ LB: 0, NB: 1, S: 2 }[a.pos] - { LB: 0, NB: 1, S: 2 }[b.pos]) || Math.abs(a.y - c) - Math.abs(b.y - c));
    if (shell === 'C0') pool.push(...D.filter((d) => !d.job && d.deep));
    for (const d of pool) { if (extra <= 0) break; d.job = 'blitz'; d.blitz = true; rushers.push(d); extra--; }
  }
  out.rushers = rushers;

  if (manShell) {
    const deepKeep = shell === 'C1' ? 1 : shell === '2M' ? 2 : 0;
    const deepers = D.filter((d) => !d.job && d.deep).sort((a, b) => b.x - a.x).slice(0, deepKeep);
    if (shell === 'C1' && deepers[0]) { deepers[0].job = 'zone'; deepers[0].zone = Z('fs', 'deep', 17, c, 6, 9, 'Deep middle'); }
    if (shell === '2M') {
      const sorted = deepers.sort((a, b) => b.y - a.y);
      if (sorted[0]) { sorted[0].job = 'zone'; sorted[0].zone = Z('d2L', 'deep', 15, 40, 7, 12.5, 'Deep 1/2'); }
      if (sorted[1]) { sorted[1].job = 'zone'; sorted[1].zone = Z('d2R', 'deep', 15, 13.3, 7, 12.5, 'Deep 1/2'); }
    }
    const order = runners.slice().sort((a, b) => {
      const rank = (p) => (p.role === 'wide' ? 0 : p.role === 'slot' ? 1 : p.role === 'inline' || p.role === 'wing' ? 2 : 3);
      return rank(a) - rank(b);
    });
    for (const r of order) {
      let best = null, bc = Infinity;
      for (const d of D) {
        if (d.job) continue;
        let cost = Math.hypot(d.x - r.x, d.y - r.y);
        if (r.role === 'wide' && d.pos !== 'CB') cost += d.pos === 'NB' || d.pos === 'S' ? 4 : 10;
        if ((r.role === 'back' || r.role === 'fb') && d.pos === 'CB') cost += 6;
        if (d.pos === 'DL') cost += 30;
        if (cost < bc) { bc = cost; best = d; }
      }
      if (!best) break;
      best.job = 'man'; best.mark = r; out.manLinks.push([best.id, r.id]);
    }
    for (const d of D) {
      if (d.job) continue;
      if (shell === 'C0') { d.job = 'blitz'; d.blitz = true; rushers.push(d); }
      else { d.job = 'zone'; d.zone = Z('rat', 'under', 9.5, c, 2.6, 3.6, 'Rat'); }
    }
    for (const d of droppedDL) { d.job = 'zone'; d.zone = Z('rat', 'under', 6, c, 2.6, 3.6, 'Rat'); }
  } else {
    const fieldSide = strength;
    let zones = zoneTemplate(shell, fieldSide);
    const droppers = D.filter((d) => !d.job);
    const nDrop = droppers.length;
    const deepZ = zones.filter((z) => z.kind === 'deep');
    let underZ = zones.filter((z) => z.kind === 'under');
    while (deepZ.length + underZ.length > nDrop && underZ.length) {
      // drop the least important underneath zone
      let worst = underZ.reduce((w, z) => (UNDER_PRIORITY.indexOf(z.id) > UNDER_PRIORITY.indexOf(w.id) ? z : w), underZ[0]);
      underZ = underZ.filter((z) => z !== worst);
    }
    while (deepZ.length > nDrop) deepZ.pop();
    while (deepZ.length + underZ.length < nDrop) underZ.push(Z(`rat${underZ.length}`, 'under', 10, c, 2.6, 3.6, 'Rat'));
    const assign = (zs, eligibleFn, penalty) => {
      const pairs = [];
      for (const z of zs) for (const d of droppers) if (!d.zone && eligibleFn(d)) pairs.push([Math.abs(d.y - z.y) + 0.35 * Math.abs(d.x - (L + z.d)) + penalty(d, z), d, z]);
      pairs.sort((a, b) => a[0] - b[0]);
      const used = new Set();
      for (const [, d, z] of pairs) { if (d.zone || used.has(z)) continue; d.zone = z; d.job = 'zone'; used.add(z); }
      return zs.filter((z) => !used.has(z));
    };
    let left = assign(deepZ, (d) => d.pos === 'CB' || d.pos === 'S', (d, z) => (d.pos === 'S' && Math.abs(z.y - c) < 9 ? -3 : 0) + (d.pos === 'CB' && Math.abs(z.y - c) < 9 ? 6 : 0));
    if (left.length) left = assign(left, (d) => d.pos !== 'DL', (d) => (d.pos === 'LB' ? 8 : 0));
    let leftU = assign(underZ, (d) => d.pos !== 'DL', (d) => (d.pos === 'CB' && shell !== 'C2' && shell !== 'C6' ? 4 : 0));
    if (leftU.length) assign(leftU, () => true, () => 0);
    for (const d of droppers) if (!d.zone) { d.job = 'zone'; d.zone = Z('rat', 'under', 9, c, 2.6, 3.6, 'Rat'); }
  }
  // cap zone depths to the space left on the field
  for (const d of D) {
    if (!d.zone) continue;
    const z = { ...d.zone };
    if (room < 22) {
      if (z.kind === 'deep') z.d = Math.max(Math.min(z.d, room - 1.2), Math.min(room - 1.2, 4));
      else z.d = clamp(z.d * room / 22, 2.2, Math.max(2.2, room - 5));
      z.rx = Math.min(z.rx, Math.max(2, room / 4));
    }
    d.zone = z;
  }
  // which zones are drawn
  const charted = !!sp.cv && sp.cv !== 'OTH';
  if (charted) for (const d of D) if (d.zone) out.zones.push({ ...d.zone, def: d.id });
  if (!charted) out.manLinks = sp.mz === 'M' ? out.manLinks : [];
  return out;
}

/* ================================================================== */
/* Track / agent machinery                                             */
/* ================================================================== */

function newTrack(N) { return { x: new Float32Array(N), y: new Float32Array(N) }; }
function steer(a, tg, dt) {
  let dvx = -a.vx, dvy = -a.vy;
  let acc = a.acc;
  if (tg) {
    const dx = tg.x - a.px, dy = tg.y - a.py, d = Math.hypot(dx, dy);
    const vcap = Math.min(tg.v ?? a.vmax, a.vmax);
    const want = Math.min(vcap, d * (tg.k ?? 2.4));
    const wx = d > 1e-6 ? (dx / d) * want : 0, wy = d > 1e-6 ? (dy / d) * want : 0;
    dvx = wx - a.vx; dvy = wy - a.vy;
  } else acc *= 0.75;
  const dv = Math.hypot(dvx, dvy), amax = acc * dt;
  if (dv > amax) { dvx *= amax / dv; dvy *= amax / dv; }
  a.vx += dvx; a.vy += dvy;
  a.px += a.vx * dt; a.py += a.vy * dt;
  a.px = clamp(a.px, -1.0, 120.9); a.py = clamp(a.py, -0.7, WID + 0.7);
}
const clampAgent = (a) => { a.px = clamp(a.px, -1.0, 120.9); a.py = clamp(a.py, -0.7, WID + 0.7); };
/** shift a track so it hits (tx,ty) exactly at index k, blending over w steps; optionally hold the offset after k */
function blendTo(trk, k, tx, ty, w, hold) {
  tx = clamp(tx, -1.0, 120.9); ty = clamp(ty, -0.7, WID + 0.7);
  const ex = tx - trk.x[k], ey = ty - trk.y[k];
  const k0 = Math.max(0, k - Math.max(1, w));
  for (let j = k0; j <= k; j++) { const f = smooth((j - k0) / Math.max(1, k - k0)); trk.x[j] += ex * f; trk.y[j] += ey * f; }
  if (hold) for (let j = k + 1; j < trk.x.length; j++) { trk.x[j] += ex; trk.y[j] += ey; }
}
const flightTime = (d) => 0.18 + d / 23 + Math.max(0, d - 18) / 45;

/* ================================================================== */
/* buildPlay                                                           */
/* ================================================================== */

/**
 * Reconstruct one play as a scene (pure, no DOM). opts: {focus:{pos,name}, sep, seed, pa}
 * Returns tracks sampled every 0.05 s from t0 = -0.9 s (pre-snap) to tEnd, key times, zones, etc.
 */
export function buildPlay(input, opts = {}) {
  const sp = normalizeSpec(input);
  const seedSrc = COLS.map((k) => (sp[k] == null ? '' : String(sp[k]))).join('|');
  const rng = mulberry32((hashStr(seedSrc) ^ (opts.seed | 0)) >>> 0);
  const isRun = sp.k === 'R';
  const L = 110 - sp.yl;
  const focusPos = normPos(opts.focus && opts.focus.pos, isRun);
  const ctx = { sp, rng, isRun, L, focusPos };
  const O = planOffense(ctx);
  const D = planDefense(ctx, O);
  const sc = isRun ? simulateRun(ctx, O, D, opts) : simulatePass(ctx, O, D, opts);
  sc.spec = sp;
  sc.L = L;
  sc.fdX = isNum(sp.tg) && L + sp.tg < 110 - 0.01 ? L + sp.tg : null;
  sc.goalToGo = sc.fdX == null;
  sc.pers = O.pers;
  sc.fm = O.fm;
  sc.shell = D.shell;
  sc.manShell = D.manShell;
  sc.box = D.box;
  sc.zones = D.zones;
  sc.manLinks = D.manLinks;
  sc.rushers = D.rushers.map((d) => d.id);
  sc.focusPos = focusPos;
  sc.text = { situation: situationText(sp), formation: formationText(sp, O.pers), coverage: coverageText(sp), result: resultText(sp) };
  // bounds for the camera
  let xMin = L - 8.6, xMax = L + 8;
  for (const p of sc.players) {
    if (p.team === 'D') xMax = Math.max(xMax, p.trk.x[0] + 2.2);
  }
  const consider = (trk, k1) => { for (let k = 0; k <= Math.min(k1, trk.x.length - 1); k++) { xMax = Math.max(xMax, trk.x[k] + 4.5); xMin = Math.min(xMin, trk.x[k] - 2.5); } };
  const focusP = sc.players.find((p) => p.focus);
  if (focusP) consider(focusP.trk, sc.N - 1);
  consider(sc.ball, sc.N - 1);
  if (sc.carrier) { const cp = sc.players.find((p) => p.id === sc.carrier); if (cp) consider(cp.trk, sc.N - 1); }
  xMax = Math.min(xMax, 120 + MX);
  if (xMax > 101) xMax = 120 + MX;
  xMin = Math.max(-MX, xMin);
  sc.bounds = { xMin, xMax };
  return sc;
}

function makeScene(t0, tEnd) {
  const N = Math.ceil((tEnd - t0) / DT) + 1;
  return { t0, tEnd: t0 + (N - 1) * DT, N, DT, players: [], key: {}, events: [] };
}

/* ------------------------------ pass ------------------------------ */
function simulatePass(ctx, O, D, opts) {
  const { sp, rng, L } = ctx;
  const c = MID;
  const focus = O.focus;
  const res = sp.res;
  const td = !!sp.td;
  const pa = !!(opts.pa ?? sp.pa) && focus.pos !== 'RB' && O.backs.length > 0;
  const speedOf = (p) => (p.pos === 'WR' ? TOP_SPEED.WR : p.pos === 'TE' ? TOP_SPEED.TE : TOP_SPEED.RB) * (p.focus ? 1 : 0.97);
  const mkRoute = (p, wait) => routePath(p.task.code, {
    x: p.x, y: p.y, los: L, depth: p.task.depth, side: p.task.side, speed: speedOf(p),
    pl: p.focus ? sp.pl : null, wait: wait || 0,
  });

  // --- QB plan ---
  let fp = mkRoute(focus, 0);
  const shotgun = !O.under;
  const rbSideSg = sgnSide(O.rbSide || 'L');
  const q0 = { x: O.qb.x, y: c };
  let qset, tSet, ready, tSnap, fake = null;
  if (shotgun) {
    tSnap = O.fm === 'PISTOL' ? 0.27 : 0.33;
    qset = { x: q0.x - (pa ? 2.0 : 1.2), y: c };
    tSet = pa ? 1.35 : 0.85; ready = pa ? 1.25 : 0.5;
    if (pa) fake = { x: q0.x + 0.1, y: c + rbSideSg * 0.7, t: 0.75 };
  } else {
    tSnap = 0.06;
    if (pa) { fake = { x: L - 3.0, y: c + rbSideSg * 1.0, t: 0.62 }; qset = { x: L - 7.5, y: c }; tSet = 1.6; ready = 1.45; }
    else if (fp.tCatch <= 2.0) { qset = { x: L - 4.3, y: c }; tSet = 0.85; ready = 0.75; }
    else { qset = { x: L - 7.0, y: c }; tSet = 1.3; ready = 1.2; }
  }
  // throw timing
  const C0 = fp.catch;
  let flight = flightTime(dist(qset, C0));
  let tThrow = fp.tCatch - flight;
  let waitF = 0;
  if (tThrow < ready) { waitF = ready - tThrow; }
  {
    // put the catch exactly on the simulation grid so every track agrees at that instant
    const tc0 = fp.tCatch + waitF;
    const tg = -PRESNAP + Math.ceil((tc0 + PRESNAP) / DT - 1e-9) * DT;
    waitF += tg - tc0;
    if (waitF > 1e-9) fp = mkRoute(focus, waitF);
    tThrow = fp.tCatch - flight;
  }
  const tC = fp.tCatch;
  const C = { x: fp.catch.x, y: fp.catch.y };
  const stepUp = { x: qset.x + 0.5, y: c };
  const qbAt = (t, out) => {
    if (t <= tSnap) { out.x = q0.x; out.y = q0.y; return out; }
    if (fake && t <= fake.t) { const u = easeInOut((t - tSnap) / (fake.t - tSnap)); out.x = lerp(q0.x, fake.x, u); out.y = lerp(q0.y, fake.y, u); return out; }
    if (t <= tSet) {
      const a = fake || q0, ta = fake ? fake.t : tSnap;
      const u = easeOut((t - ta) / (tSet - ta)); out.x = lerp(a.x, qset.x, u); out.y = lerp(a.y, qset.y, u); return out;
    }
    if (t <= tThrow) { const u = easeInOut((t - tSet) / Math.max(0.2, tThrow - tSet)); out.x = lerp(qset.x, stepUp.x, u); out.y = c; return out; }
    const u = easeOut((t - tThrow) / 0.4);
    const dx = C.x - stepUp.x, dy = C.y - stepUp.y, dn = Math.hypot(dx, dy) || 1;
    out.x = stepUp.x + (dx / dn) * 0.35 * u; out.y = c + (dy / dn) * 0.35 * u; return out;
  };
  const release = { x: stepUp.x + 0.4, y: c };
  flight = tC - tThrow;

  // --- outcome planning ---
  let tEndPlay, yac = null, ret = null, tTD = null;
  const vC = fp.speedAt(tC);
  const dirC = fp.dirAt(tC);
  if (res === 'C') {
    const ay = isNum(sp.ay) ? sp.ay : C.x - L;
    let yacY = isNum(sp.yac) ? sp.yac : isNum(sp.yds) ? sp.yds - ay : 3;
    let ex = isNum(sp.yds) ? L + sp.yds : C.x + yacY;
    if (td) ex = Math.max(ex, 110) + (C.x >= 110 ? 0.8 : 1.6);
    ex = clamp(ex, Math.min(C.x, ex), 119.2);
    const len = ex - C.x;
    if (td && C.x >= 110) {
      const fx = clamp(C.x + Math.max(0.6, dirC.x * 1.2 + 0.4), 110.6, 119.4);
      yac = pathFromWaypoints([{ x: C.x, y: C.y }, { x: fx, y: clamp(C.y + dirC.y * 1.0, 1, WID - 1) }], { speed: 8.5, v0: Math.min(vC, 4), vEnd: 1.2, decel: 10 });
    } else if (Math.abs(len) < 0.7 && !td) {
      const fy = C.y + (Math.abs(dirC.y) > 0.3 ? Math.sign(dirC.y) : 1) * 0.45;
      yac = pathFromWaypoints([{ x: C.x, y: C.y }, { x: ex, y: clamp(fy, 1, WID - 1) }], { speed: 8.5, v0: Math.min(vC, 3), vEnd: 0, decel: 18 });
    } else {
      // lateral drift: away from the sideline when close, else a small cut
      const toMid = C.y > c ? -1 : 1;
      const nearSide = Math.min(C.y, WID - C.y) < 8;
      const drift = clamp(Math.abs(len) * 0.22, 0.5, 6) * (nearSide ? toMid : rng() < 0.5 ? 1 : -1);
      const ey = clamp(C.y + drift, 1.6, WID - 1.6);
      const turn = { x: C.x + dirC.x * Math.min(1.5, vC * 0.18) + Math.max(0, len) * 0.08, y: clamp(C.y + dirC.y * Math.min(1.5, vC * 0.18), 1, WID - 1), r: 1.8 };
      const mid = { x: C.x + len * 0.55, y: lerp(C.y, ey, 0.4), r: 3 };
      const W = [{ x: C.x, y: C.y }];
      if (len > 2.5) W.push(turn);
      if (len > 5) W.push(mid);
      W.push({ x: ex, y: ey });
      yac = pathFromWaypoints(W, { speed: speedOf(focus) * 0.96, v0: Math.min(vC, 7.5), vEnd: td ? 3.5 : 0, decel: td ? 8 : 15 });
    }
    tEndPlay = tC + yac.T;
    if (td) {
      if (C.x >= 110) tTD = tC;
      else {
        for (let i = 1; i < yac.xs.length; i++) if (yac.xs[i] >= 110) { tTD = tC + yac.ts[i]; break; }
        if (tTD == null) tTD = tEndPlay;
      }
    }
  } else if (res === 'X') {
    tEndPlay = tC + 1.6; // refined after the defender is known
  } else {
    tEndPlay = tC + 0.85;
  }
  const tail = td ? 2.4 : res === 'X' ? 1.2 : 1.1;
  const sc = makeScene(-PRESNAP, (res === 'X' ? tC + 3.4 : tEndPlay) + tail);
  const N = sc.N;
  const kOf = (t) => clamp(Math.round((t - sc.t0) / DT), 0, N - 1);
  const tAt = (k) => sc.t0 + k * DT;
  const kC = kOf(tC);
  const kThrow = kOf(tThrow);

  const all = [...O.players, ...D.players];
  for (const p of all) p.trk = newTrack(N);
  const tmp = { x: 0, y: 0 };

  // --- deterministic offence ---
  const routes = new Map();
  for (const p of O.players) {
    if (p.task.type === 'route') routes.set(p.id, p.focus ? fp : mkRoute(p, p.task.wait || 0));
  }
  const olAt = (p, t, out) => {
    const k = p.idx ?? (p.y > c ? -2.5 : 2.5);
    const a = Math.abs(k), sg = Math.sign(p.y - c) || 0;
    const set = { x: L - 1.45 - 0.3 * a, y: p.y + sg * 0.35 * a };
    const u = easeOut((t - 0.08) / 0.7);
    let x = lerp(p.x, set.x, u), y = lerp(p.y, set.y, u);
    if (t > 0.8) x -= Math.min(0.9, (Math.min(t, tThrow + 0.3) - 0.8) * 0.28);
    out.x = x; out.y = y; return out;
  };
  for (let k = 0; k < N; k++) {
    const t = tAt(k);
    for (const p of O.players) {
      if (t < 0) { p.trk.x[k] = p.x; p.trk.y[k] = p.y; continue; }
      if (p.pos === 'QB') { qbAt(t, tmp); }
      else if (p.pos === 'OL' || p.task.type === 'block') { olAt(p, t, tmp); }
      else if (p.task.type === 'route') { routes.get(p.id).at(t, tmp); }
      else continue; // agents
      p.trk.x[k] = tmp.x; p.trk.y[k] = tmp.y;
    }
  }

  // --- agents ---
  const pos = (p, k) => ({ x: p.trk.x[k], y: p.trk.y[k] });
  const runners = O.players.filter((p) => p.task.type === 'route');
  const blockers = O.players.filter((p) => p.task.type === 'pro' || p.task.type === 'stalk');
  // DL -> OL matching
  const ols = O.players.filter((p) => p.pos === 'OL' || p.task.type === 'block');
  const taken = new Map();
  for (const d of D.players.filter((d) => d.job === 'rush' && d.pos === 'DL').sort((a, b) => Math.abs(a.y - c) - Math.abs(b.y - c))) {
    let best = null, bc = Infinity;
    for (const o of ols) { const n = taken.get(o.id) || 0; const cst = Math.abs(o.y - d.y) + n * 3; if (cst < bc) { bc = cst; best = o; } }
    if (best && bc < 6) { d.vsOL = best; taken.set(best.id, (taken.get(best.id) || 0) + 1); d.lat = clamp(d.y - best.y, -0.8, 0.8) * 0.5; }
  }
  // pass-pro blockers pick up blitzers
  const blitzers = D.players.filter((d) => d.job === 'blitz');
  const pros = blockers.filter((b) => b.task.type === 'pro');
  pros.forEach((b, i) => { const bz = blitzers.slice().sort((a, b2) => Math.abs(a.y - b.y) - Math.abs(b2.y - b.y))[i] || null; if (bz) { b.pick = bz; bz.blocker = b; } });

  // primary defender for the focus receiver
  let primary = D.players.find((d) => d.job === 'man' && d.mark === focus);
  if (!primary) {
    let bc = Infinity;
    for (const d of D.players) {
      if (d.job !== 'zone' && d.job !== 'man') continue;
      const lm = d.zone ? { x: L + d.zone.d, y: d.zone.y } : { x: d.x, y: d.y };
      const cost = Math.hypot(lm.x - C.x, (lm.y - C.y) * 0.8) + (d.job === 'man' ? 4 : 0);
      if (cost < bc) { bc = cost; primary = d; }
    }
  }
  if (!primary) primary = D.players.find((d) => d.pos !== 'DL') || D.players[0];
  primary.primary = true;
  const sepGiven = isNum(opts.sep) ? clamp(opts.sep, 0.2, 15) : null;

  const qbK = (k) => pos(O.qb, k);
  const agents = [];
  const mkAgent = (p, vmax, acc, react, fn) => {
    const a = { p, px: p.x, py: p.y, vx: 0, vy: 0, vmax, acc, react, fn };
    agents.push(a); return a;
  };
  for (const d of D.players) mkAgent(d, d.vmax, d.acc, d.react, null);
  for (const b of blockers) mkAgent(b, b.pos === 'WR' ? 7 : 6.5, 9, 0.05, null);

  const C_ = C;
  let thrown = false;
  const defTargetA = (a, t, k) => {
    const d = a.p;
    if (t < a.react) return null;
    if (d.job === 'rush' || d.job === 'blitz') {
      if (t > tThrow + 0.25) return null;
      if (d.vsOL) { const o = pos(d.vsOL, k); return { x: o.x + 1.25, y: o.y + (d.lat || 0), v: 6.4, k: 3 }; }
      const q = qbK(k);
      if (d.blocker && d.engaged) { const b = pos(d.blocker, k); const ux = a.px - b.x, uy = a.py - b.y, n = Math.hypot(ux, uy) || 1; return { x: b.x + (ux / n) * 1.25, y: b.y + (uy / n) * 1.25, v: 3, k: 3 }; }
      let ux = a.px - q.x, uy = a.py - q.y; ux = Math.max(ux, 0.6 * Math.abs(uy) + 0.2); const n = Math.hypot(ux, uy) || 1;
      return { x: q.x + (ux / n) * 1.5, y: q.y + (uy / n) * 1.5, v: 7.0, k: 3 };
    }
    if (d.primary && thrown) {
      if (res === 'X') {
        const ux = release.x - C_.x, uy = release.y - C_.y, n = Math.hypot(ux, uy) || 1;
        const s = sepGiven ?? 0.9;
        return { x: C_.x + (ux / n) * s, y: C_.y + (uy / n) * s, v: d.vmax, k: 3.2 };
      }
      const ux = a.px - C_.x, uy = a.py - C_.y, n = Math.hypot(ux, uy) || 1;
      const s = sepGiven ?? clamp(n, 0.9, 4.5);
      return { x: C_.x + (ux / n) * s, y: C_.y + (uy / n) * s, v: d.vmax, k: 3.2 };
    }
    if (d.job === 'man') {
      const r = d.mark; const rp = pos(r, k);
      const tt = Math.max(0, t);
      const lx = lerp(d.x0 - r.x, -0.7, smooth((tt - 0.1) / 1.5));
      const inside = rp.y > c ? -0.55 : 0.55;
      const ly = lerp(d.y0 - r.y, inside, smooth(tt / 0.8));
      let tx = rp.x + lx;
      if (tt < 0.6) tx = Math.max(tx, d.x0 - 0.25);
      return { x: tx, y: rp.y + ly, v: d.vmax, k: 4.5 };
    }
    if (d.job === 'zone') {
      const z = d.zone;
      let tx = L + z.d, ty = z.y;
      if (thrown && t >= tThrow + 0.12) {
        const dc = Math.hypot(a.px - C_.x, a.py - C_.y);
        if (dc < 13) {
          const ux = a.px - C_.x, uy = a.py - C_.y, n = Math.hypot(ux, uy) || 1;
          const ring = (sepGiven ?? 2) + 1.4 + (d.id.charCodeAt(1) % 3) * 0.6;
          return { x: C_.x + (ux / n) * ring, y: C_.y + (uy / n) * ring, v: d.vmax, k: 2.5 };
        }
        return { x: a.px + (C_.x - a.px) * 0.25, y: a.py + (C_.y - a.py) * 0.25, v: 4, k: 2 };
      }
      let best = null, bd = 1;
      for (const r of runners) {
        const rp = pos(r, k);
        const nx = (rp.x - tx) / (z.rx * 1.3), ny = (rp.y - ty) / (z.ry * 1.3);
        const q = nx * nx + ny * ny;
        if (q < bd) { bd = q; best = rp; }
      }
      if (best) {
        const w = 0.55 * (1 - bd);
        tx = lerp(tx, best.x + (z.kind === 'deep' ? 2.2 : -0.6), w);
        ty = lerp(ty, best.y, w);
        if (z.kind === 'deep') tx = Math.max(tx, L + z.d - 2.5);
      }
      return { x: Math.min(tx, 119.4), y: ty, v: z.kind === 'deep' ? 7.4 : 6.2, k: 2.0 };
    }
    return null;
  };
  const offTargetA = (a, t, k) => {
    const p = a.p;
    if (t < 0) return null;
    if (p.task.type === 'stalk') {
      const cb = D.players.filter((d) => d.pos === 'CB' || d.pos === 'NB').sort((x, y) => Math.abs(x.trk.y[k] - p.y) - Math.abs(y.trk.y[k] - p.y))[0];
      if (!cb) return null;
      return { x: Math.min(cb.trk.x[k] - 1.25, L + 4), y: cb.trk.y[k], v: 6, k: 3 };
    }
    // pass pro
    if (pa && t < 0.9 && (p.role === 'back' || p.role === 'fb')) return { x: L - 1.6, y: c + rbSideSg * 1.6, v: 6, k: 3 };
    if (p.pick) {
      const bz = pos(p.pick, k), q = qbK(k);
      const ux = q.x - bz.x, uy = q.y - bz.y, n = Math.hypot(ux, uy) || 1;
      return { x: bz.x + (ux / n) * 1.25, y: bz.y + (uy / n) * 1.25, v: 6.5, k: 3.5 };
    }
    return { x: L - 2.8, y: p.y + (p.y > c ? 0.8 : -0.8), v: 4, k: 2 };
  };

  const stepAgents = (k, phase) => {
    const t = tAt(k);
    for (const a of agents) {
      let tg;
      if (a.p.team === 'D') tg = phase === 'A' ? defTargetA(a, t, k - 1) : a.fnB(a, t, k - 1);
      else tg = phase === 'A' ? offTargetA(a, t, k - 1) : a.fnB(a, t, k - 1);
      steer(a, tg, DT);
    }
    // spacing: agents keep ~1 yd from everyone (engaged pairs excepted)
    for (const a of agents) {
      for (const p of all) {
        if (p === a.p) continue;
        const px = p.trk.x[k - 1], py = p.trk.y[k - 1];
        const dx = a.px - px, dy = a.py - py, d = Math.hypot(dx, dy);
        const minD = p.team === a.p.team ? 1.05 : 0.95;
        if (d < minD && d > 1e-6) { const f = (minD - d) * 0.5; a.px += (dx / d) * f; a.py += (dy / d) * f; }
      }
      clampAgent(a);
      if (a.p.blocker && !a.p.engaged) {
        const b = a.p.blocker; if (Math.hypot(a.px - b.trk.x[k - 1], a.py - b.trk.y[k - 1]) < 1.45) a.p.engaged = true;
      }
    }
    for (const a of agents) { a.p.trk.x[k] = a.px; a.p.trk.y[k] = a.py; }
  };
  // initial samples
  for (const a of agents) for (let k = 0; k < N; k++) { a.p.trk.x[k] = a.p.x; a.p.trk.y[k] = a.p.y; }
  const kStart = kOf(0);
  for (let k = kStart + 1; k <= kC; k++) { if (k >= kThrow) thrown = true; stepAgents(k, 'A'); }

  // --- corrections at the catch ---
  const fP = pos(focus, kC);
  let sepUsed = null;
  {
    const pp = pos(primary, kC);
    let ux = pp.x - fP.x, uy = pp.y - fP.y, n = Math.hypot(ux, uy);
    if (res === 'X') { ux = release.x - fP.x; uy = release.y - fP.y; n = Math.hypot(ux, uy); }
    if (n < 0.3) { const dv = fp.dirAt(tC); ux = -dv.x; uy = -dv.y; n = 1; }
    const s = res === 'X' ? (sepGiven ?? 0.9) : sepGiven ?? clamp(n, 0.9, 5);
    sepUsed = s;
    blendTo(primary.trk, kC, fP.x + (ux / n) * s, fP.y + (uy / n) * s, Math.round(0.9 / DT), false);
    const clear = (res === 'X' ? 0 : s) + 0.85;
    for (const d of D.players) {
      if (d === primary) continue;
      const dp = pos(d, kC);
      const dx = dp.x - fP.x, dy = dp.y - fP.y, dd = Math.hypot(dx, dy);
      if (dd < clear) {
        const nx = dd > 1e-3 ? dx / dd : 1, ny = dd > 1e-3 ? dy / dd : 0;
        blendTo(d.trk, kC, fP.x + nx * (clear + 0.15), fP.y + ny * (clear + 0.15), Math.round(0.6 / DT), false);
      }
    }
  }
  // re-seed agent state from corrected samples
  for (const a of agents) {
    a.px = a.p.trk.x[kC]; a.py = a.p.trk.y[kC];
    a.vx = (a.p.trk.x[kC] - a.p.trk.x[kC - 1]) / DT; a.vy = (a.p.trk.y[kC] - a.p.trk.y[kC - 1]) / DT;
  }

  // --- phase B ---
  let carrier = null, carrierPath = null, carrierT0 = tC;
  if (res === 'C') { carrier = focus; carrierPath = yac; }
  if (res === 'X') {
    carrier = primary;
    const start = pos(primary, kC);
    const back = 4 + Math.floor(rng() * 8);
    const ex = clamp(start.x - back, 1, 119);
    const ey = clamp(start.y + (start.y > c ? -1 : 1) * back * 0.3, 2, WID - 2);
    ret = pathFromWaypoints([{ x: start.x, y: start.y }, { x: start.x - 0.6, y: start.y + (ey - start.y) * 0.15, r: 1.5 }, { x: ex, y: ey }], { speed: 8.4, v0: 2, vEnd: 0, decel: 14 });
    carrierPath = ret;
    tEndPlay = tC + ret.T;
  }
  // receivers that keep running get agent state too
  const offB = O.players.filter((p) => p.task.type === 'route' && p !== carrier);
  for (const p of offB) {
    const a = mkAgent(p, p.pos === 'WR' ? 8.2 : 7.5, 9, 0, null);
    a.px = p.trk.x[kC]; a.py = p.trk.y[kC];
    a.vx = (p.trk.x[kC] - p.trk.x[kC - 1]) / DT; a.vy = (p.trk.y[kC] - p.trk.y[kC - 1]) / DT;
  }
  // carrier track
  if (carrier) {
    // remove carrier from the agent list (deterministic path)
    for (let i = agents.length - 1; i >= 0; i--) if (agents[i].p === carrier) agents.splice(i, 1);
    for (let k = kC; k < N; k++) { carrierPath.at(tAt(k) - carrierT0, tmp); carrier.trk.x[k] = tmp.x; carrier.trk.y[k] = tmp.y; }
  }
  const kEnd = kOf(tEndPlay);
  const kTD = tTD != null ? kOf(tTD) : null;
  const carrierPos = (k) => ({ x: carrier.trk.x[clamp(k, 0, N - 1)], y: carrier.trk.y[clamp(k, 0, N - 1)] });
  for (const a of agents) {
    const p = a.p;
    a.fnB = (ag, t, k) => {
      if (!carrier) {
        // incompletion: everyone eases off
        if (p.team === 'D' && t < tC + 0.35) return { x: ag.px + ag.vx * 0.15, y: ag.py + ag.vy * 0.15, v: 5, k: 2 };
        return null;
      }
      const onCarrierTeam = p.team === carrier.team;
      const cp = carrierPos(k);
      if (k >= kEnd && !td) return null;
      if (onCarrierTeam) {
        if (td && kTD != null && k >= kTD) {
          const dd = Math.hypot(ag.px - cp.x, ag.py - cp.y);
          if (dd > 16 || p.pos === 'OL') return null;
          const ux = ag.px - cp.x, uy = ag.py - cp.y, n = Math.hypot(ux, uy) || 1;
          return { x: cp.x + (ux / n) * 1.8, y: cp.y + (uy / n) * 1.8, v: 5.5, k: 2 };
        }
        if (p.task && (p.task.type === 'pro' || p.pos === 'OL')) return null;
        const lead = carrierPos(k + 10);
        const ux = ag.px - lead.x, uy = ag.py - lead.y, n = Math.hypot(ux, uy) || 1;
        return { x: lead.x + (ux / n) * 3, y: lead.y + (uy / n) * 3, v: 6.5, k: 2 };
      }
      // pursuit
      if (td && kTD != null && k >= kTD) return null;
      if (p.job === 'rush' || p.job === 'blitz') {
        if (t < tC + 0.3) return null;
        const lead = carrierPos(k + 8); return { x: lead.x, y: lead.y, v: 5.2, k: 2 };
      }
      const dd = Math.hypot(ag.px - cp.x, ag.py - cp.y);
      const lk = Math.round(clamp(dd / (ag.vmax * 1.6), 0, 0.6) / DT);
      const lead = carrierPos(k + lk);
      return { x: lead.x, y: lead.y, v: ag.vmax, k: 4 };
    };
  }
  for (let k = kC + 1; k < N; k++) {
    stepAgents(k, 'B');
    if (carrier) {
      const cp = carrierPos(k);
      const keep = td ? 1.5 : 1.15;
      for (const a of agents) {
        if (a.p.team === carrier.team) continue;
        if (k > kEnd && !td) continue;
        const dx = a.p.trk.x[k] - cp.x, dy = a.p.trk.y[k] - cp.y, d = Math.hypot(dx, dy);
        if (d < keep) {
          const nx = d > 1e-3 ? dx / d : -1, ny = d > 1e-3 ? dy / d : 0;
          a.px = cp.x + nx * keep; a.py = cp.y + ny * keep; clampAgent(a); a.p.trk.x[k] = a.px; a.p.trk.y[k] = a.py;
        }
      }
    }
  }
  // tackle: closest pursuer makes contact at the end
  let tackler = null;
  if (carrier && !td) {
    const cp = carrierPos(kEnd);
    let bd = Infinity;
    const pool = res === 'X' ? O.players.filter((p) => p.pos !== 'OL') : D.players;
    for (const p of pool) {
      if (p === carrier) continue;
      const d = Math.hypot(p.trk.x[kEnd] - cp.x, p.trk.y[kEnd] - cp.y) + (p.pos === 'DL' || p.pos === 'OL' ? 2 : 0);
      if (d < bd) { bd = d; tackler = p; }
    }
    if (tackler) {
      const tx = tackler.trk.x[kEnd] - cp.x, ty = tackler.trk.y[kEnd] - cp.y, n = Math.hypot(tx, ty) || 1;
      const w = Math.round(clamp(bd / 4, 0.45, 1.5) / DT);
      blendTo(tackler.trk, kEnd, cp.x + (tx / n) * 0.85, cp.y + (ty / n) * 0.85, Math.min(w, kEnd - kC), true);
    }
  }

  // --- ball ---
  const ball = { x: new Float32Array(N), y: new Float32Array(N), h: new Float32Array(N) };
  const holderAt = [];
  const center = { x: L + 0.05, y: c };
  let ballTarget = { x: C.x, y: C.y };
  if (res === 'X') ballTarget = pos(primary, kC);
  if (res === 'I') {
    const dd = { x: C.x - release.x, y: C.y - release.y }; const n = Math.hypot(dd.x, dd.y) || 1;
    if (sp.dr === 1) ballTarget = { x: C.x, y: C.y };
    else if (sp.ct === 1) { const pp = pos(primary, kC); ballTarget = { x: lerp(C.x, pp.x, 0.45), y: lerp(C.y, pp.y, 0.45) }; }
    else ballTarget = { x: C.x + (dd.x / n) * 1.3, y: C.y + (dd.y / n) * 1.3 };
  }
  const dFl = dist(release, ballTarget);
  const apex = clamp(0.45 + dFl * 0.1, 0.5, 7);
  const fdir = { x: (ballTarget.x - release.x) / (dFl || 1), y: (ballTarget.y - release.y) / (dFl || 1) };
  const holderId = res === 'C' ? focus.id : res === 'X' ? primary.id : null;
  const holderP = holderId ? all.find((p) => p.id === holderId) : null;
  for (let k = 0; k < N; k++) {
    const t = tAt(k);
    if (t < 0) { ball.x[k] = center.x; ball.y[k] = center.y; ball.h[k] = 0.12; holderAt[k] = null; continue; }
    if (t < tSnap) { const u = t / tSnap; const q = pos(O.qb, kOf(tSnap)); ball.x[k] = lerp(center.x, q.x + 0.3, u); ball.y[k] = lerp(center.y, q.y, u); ball.h[k] = lerp(0.3, 1.1, u); holderAt[k] = null; continue; }
    if (t < tThrow) { const q = pos(O.qb, k); ball.x[k] = q.x + 0.3; ball.y[k] = q.y; ball.h[k] = 1.1; holderAt[k] = O.qb.id; continue; }
    if (t <= tC) {
      const u = clamp((t - tThrow) / (tC - tThrow), 0, 1);
      ball.x[k] = lerp(release.x, ballTarget.x, u); ball.y[k] = lerp(release.y, ballTarget.y, u);
      ball.h[k] = lerp(1.9, 1.4, u) + 4 * apex * u * (1 - u); holderAt[k] = 'air'; continue;
    }
    if (holderP) { ball.x[k] = holderP.trk.x[k]; ball.y[k] = holderP.trk.y[k]; ball.h[k] = 1.0; holderAt[k] = holderP.id; continue; }
    // incompletion: falls past the target and rolls
    const u = t - tC;
    const pop = sp.dr === 1 ? 0.6 : sp.ct === 1 ? 0.9 : 0;
    const travel = (sp.dr === 1 ? 0.8 : sp.ct === 1 ? 1.4 : 1.9) * easeOut(u / 0.45) + 0.7 * easeOut(clamp((u - 0.45) / 0.6, 0, 1));
    const dirx = sp.ct === 1 ? -fdir.y : fdir.x, diry = sp.ct === 1 ? fdir.x : fdir.y;
    ball.x[k] = ballTarget.x + dirx * travel; ball.y[k] = clamp(ballTarget.y + diry * travel, 0.3, WID - 0.3);
    ball.h[k] = u < 0.45 ? (1.4 + pop * Math.sin(Math.PI * clamp(u / 0.45, 0, 1))) * (1 - u / 0.45) : 0.05;
    holderAt[k] = 'loose';
  }

  // trim the clip to the real end of the play (+ tail)
  const N2 = Math.min(N, Math.round((Math.min(sc.tEnd, tEndPlay + tail) - sc.t0) / DT) + 1);
  if (N2 < N) {
    for (const p of all) { p.trk.x = p.trk.x.subarray(0, N2); p.trk.y = p.trk.y.subarray(0, N2); }
    ball.x = ball.x.subarray(0, N2); ball.y = ball.y.subarray(0, N2); ball.h = ball.h.subarray(0, N2);
    holderAt.length = N2;
    sc.N = N2; sc.tEnd = sc.t0 + (N2 - 1) * DT;
  }
  sc.players = all;
  sc.ball = ball;
  sc.holderAt = holderAt;
  sc.isRun = false;
  sc.outcome = res;
  sc.td = td;
  sc.focusId = focus.id;
  sc.carrier = carrier ? carrier.id : null;
  sc.primaryId = primary.id;
  sc.tacklerId = tackler ? tackler.id : null;
  sc.sep = sepGiven;
  sc.sepUsed = sepUsed;
  sc.catchPt = { x: C.x, y: C.y };
  sc.catchDef = pos(primary, kC);
  sc.release = release;
  sc.ballTarget = ballTarget;
  sc.apex = apex;
  sc.route = fp;
  sc.routes = routes;
  sc.yac = res === 'C' ? yac : null;
  sc.ret = ret;
  sc.carrierPath = carrierPath;
  sc.carrierT0 = carrierT0;
  sc.key = { start: sc.t0, snap: 0, throw: tThrow, catch: tC, end: Math.min(tEndPlay, sc.tEnd), td: tTD };
  sc.keyFrame = tC;
  return sc;
}

/* ------------------------------ run ------------------------------- */
function simulateRun(ctx, O, D, opts) {
  const { sp, rng, L } = ctx;
  const c = MID;
  const focus = O.focus;
  const td = !!sp.td;
  const yds = isNum(sp.yds) ? sp.yds : 3;
  let gy = GAP_Y[sp.gap];
  const gapSide = gy > 0 ? 1 : gy < 0 ? -1 : 0;
  if ((sp.gap === 'LE' && O.players.some((p) => p.role === 'inline' && p.side === 'L')) || (sp.gap === 'RE' && O.players.some((p) => p.role === 'inline' && p.side === 'R'))) gy += gapSide * 1.2;
  const gapY = c + gy;
  const under = O.under;
  const jet = O.jet;
  let endX = L + yds;
  if (td) endX = Math.max(endX, 110) + 1.3;
  endX = clamp(endX, 1, 119.2);
  const outside = sp.gap === 'LE' || sp.gap === 'RE';
  const driftDir = outside ? gapSide : (rng() < 0.5 ? 1 : -1);
  const endY = clamp(gapY + clamp(Math.max(0, yds) * 0.2, 0, 6) * driftDir * (outside ? 1 : 0.6), 1.5, WID - 1.5);
  const start = { x: focus.x, y: focus.y };
  let W;
  let mesh;
  const sg = gapSide || (start.y > c ? -1 : 1);
  if (jet) {
    // pre-snap jet motion across the formation, handoff on the move
    mesh = { x: under ? L - 1.6 : L - 3.0, y: c + sg * 0.3 };
    W = [start, { x: lerp(start.x, mesh.x, 0.7), y: lerp(start.y, mesh.y, 0.7), r: 1.5 }, { ...mesh, r: 1.5 }, { x: L - 0.8, y: clamp(gapY + sg * 1.5, 1.5, WID - 1.5), r: 3 }];
    if (endX > L + 1) W.push({ x: Math.min(endX, L + 2), y: clamp(gapY + sg * 2.5, 1.5, WID - 1.5), r: 3 });
    W.push({ x: endX, y: clamp(endY + sg * 2, 1.5, WID - 1.5) });
  } else {
    const shot = !under;
    mesh = shot ? { x: L - 4.3, y: c + (start.y - c) * 0.1 } : { x: L - 3.4, y: lerp(start.y, gapY, 0.25) };
    W = [start, { ...mesh, r: 1.0 }];
    if (yds < 0.8) {
      W.push({ x: Math.min(L - 0.6, endX + 0.6), y: lerp(mesh.y, gapY, 0.85), r: 1.2 });
      W.push({ x: endX, y: gapY + (rng() - 0.5) * 0.8 });
    } else {
      W.push({ x: L - 0.7, y: gapY, r: 2.0 });
      if (endX > L + 2) W.push({ x: L + 1.2, y: gapY + (endY - gapY) * 0.12, r: 2.5 });
      W.push({ x: endX, y: endY });
    }
  }
  const run = pathFromWaypoints(W, { speed: (focus.pos === 'WR' ? TOP_SPEED.WR : TOP_SPEED.RB), vEnd: td ? 3.5 : 0, decel: td ? 8 : 15, aLat: 16 });
  // time at the mesh point
  let im = 0, bm = Infinity;
  for (let i = 0; i < run.xs.length; i++) { const d = Math.hypot(run.xs[i] - mesh.x, run.ys[i] - mesh.y); if (d < bm) { bm = d; im = i; } }
  let runT0;
  if (jet) runT0 = Math.max(-4, (under ? 0.22 : 0.42) - run.ts[im]);
  else runT0 = Math.max(0, (under ? 0.55 : 0.5) - run.ts[im]);
  const tMesh = runT0 + run.ts[im];
  const tEndPlay = runT0 + run.T;
  let tLos = null, tTD = null;
  for (let i = 0; i < run.xs.length; i++) { if (tLos == null && run.xs[i] >= L) tLos = runT0 + run.ts[i]; if (td && tTD == null && run.xs[i] >= 110) tTD = runT0 + run.ts[i]; }
  if (tLos == null) tLos = tEndPlay;
  if (td && tTD == null) tTD = tEndPlay;

  const tail = td ? 2.4 : 1.1;
  const sc = makeScene(Math.min(-PRESNAP, Math.floor((runT0 - 0.45) / DT) * DT), tEndPlay + tail);
  const N = sc.N;
  const kOf = (t) => clamp(Math.round((t - sc.t0) / DT), 0, N - 1);
  const tAt = (k) => sc.t0 + k * DT;
  const all = [...O.players, ...D.players];
  for (const p of all) p.trk = newTrack(N);
  const tmp = { x: 0, y: 0 };
  const playDir = gapSide;

  // QB: hands off beside the mesh point, then carries out a fake away from the play
  const q0 = { x: O.qb.x, y: c };
  const qMesh = jet ? { x: mesh.x - 0.8, y: mesh.y - sg * 0.2 }
    : under ? { x: mesh.x + 0.15, y: mesh.y - sg * 0.75 }
      : { x: q0.x, y: q0.y - (start.y > c ? -0.15 : 0.15) };
  const qbAt = (t, out) => {
    if (t <= 0.06) { out.x = q0.x; out.y = q0.y; return out; }
    if (t <= tMesh) { const u = easeOut((t - 0.06) / Math.max(0.1, tMesh - 0.06)); out.x = lerp(q0.x, qMesh.x, u); out.y = lerp(q0.y, qMesh.y, u); return out; }
    const u = easeOut((t - tMesh) / 1.1);
    out.x = qMesh.x - 1.2 * u; out.y = qMesh.y - sg * 2.6 * u; return out;
  };
  const fbs = O.players.filter((p) => p.task.type === 'lead');
  const leadPaths = new Map();
  for (const f of fbs) {
    const W2 = [{ x: f.x, y: f.y }, { x: L - 0.4, y: gapY + gapSide * 0.6, r: 1.5 }, { x: L + 1.6, y: gapY + gapSide * 0.9 }];
    leadPaths.set(f.id, pathFromWaypoints(W2, { speed: 7.6, vEnd: 0, decel: 12 }));
  }
  const blockAt = (p, t, out) => {
    const u = easeOut((t - 0.05) / 0.75);
    const fwd = 1.05 + Math.min(0.9, Math.max(0, t - 0.8) * 0.3);
    out.x = p.x + fwd * u; out.y = p.y + playDir * 0.55 * u; return out;
  };
  for (let k = 0; k < N; k++) {
    const t = tAt(k);
    for (const p of O.players) {
      if (p === focus) {
        if (t < runT0) { tmp.x = p.x; tmp.y = p.y; } else run.at(t - runT0, tmp);
      } else if (t < 0) { tmp.x = p.x; tmp.y = p.y; }
      else if (p.pos === 'QB') qbAt(t, tmp);
      else if (p.task.type === 'block') blockAt(p, t, tmp);
      else if (p.task.type === 'lead') leadPaths.get(p.id).at(t, tmp);
      else continue;
      p.trk.x[k] = tmp.x; p.trk.y[k] = tmp.y;
    }
  }
  const carrierPos = (k) => ({ x: focus.trk.x[clamp(k, 0, N - 1)], y: focus.trk.y[clamp(k, 0, N - 1)] });
  const kEnd = kOf(tEndPlay), kLos = kOf(tLos), kTD = tTD != null ? kOf(tTD) : null;
  // agents
  const agents = [];
  const mk = (p, vmax, acc, react) => { const a = { p, px: p.x, py: p.y, vx: 0, vy: 0, vmax, acc, react }; agents.push(a); return a; };
  for (const d of D.players) mk(d, d.vmax, d.acc, d.react + (d.pos === 'CB' ? 0.35 : d.deep ? 0.25 : 0));
  const stalkers = O.players.filter((p) => p.task.type === 'stalk');
  for (const s of stalkers) mk(s, 6.5, 9, 0.05);
  const ols = O.players.filter((p) => p.task.type === 'block');
  const pairs = new Map();
  for (const d of D.players.filter((d) => d.pos === 'DL')) {
    let best = null, bc = Infinity;
    for (const o of ols) { const cst = Math.abs(o.y - d.y) + (pairs.get(o.id) || 0) * 2.5; if (cst < bc) { bc = cst; best = o; } }
    if (best) { d.vsOL = best; pairs.set(best.id, (pairs.get(best.id) || 0) + 1); }
  }
  for (const s of stalkers) {
    const cb = D.players.filter((d) => d.pos === 'CB' || d.pos === 'NB').sort((a, b) => Math.abs(a.y - s.y) - Math.abs(b.y - s.y))[0];
    s.vsDB = cb || null;
  }
  const target = (a, t, k) => {
    const p = a.p;
    if (t < a.react) return null;
    const cp = carrierPos(k);
    if (td && kTD != null && k >= kTD) {
      if (p.team === 'O') { const ux = a.px - cp.x, uy = a.py - cp.y, n = Math.hypot(ux, uy) || 1; if (n > 16) return null; return { x: cp.x + (ux / n) * 1.8, y: cp.y + (uy / n) * 1.8, v: 5, k: 2 }; }
      return null;
    }
    if (k >= kEnd) return null;
    if (p.team === 'O') {
      if (!p.vsDB) return null;
      const db = p.vsDB; return { x: Math.min(db.trk.x[k] - 1.25, L + 6), y: db.trk.y[k], v: 6, k: 3 };
    }
    const passedLos = k >= kLos - 2;
    const dd = Math.hypot(a.px - cp.x, a.py - cp.y);
    if (p.pos === 'DL') {
      if (passedLos && dd < 6) { const lead = carrierPos(k + 6); return { x: lead.x, y: lead.y, v: 5.2, k: 3 }; }
      if (p.vsOL) { const o = { x: p.vsOL.trk.x[k], y: p.vsOL.trk.y[k] }; return { x: o.x + 1.25, y: o.y + (gapY - o.y) * 0.08, v: 5.5, k: 3 }; }
      const lead = carrierPos(k + 6); return { x: lead.x, y: lead.y, v: 6, k: 3 };
    }
    if (!passedLos && (p.pos === 'LB' || p.box)) {
      return { x: L + 1.3 + Math.abs(p.y0 - gapY) * 0.05, y: gapY + (p.y0 - gapY) * 0.35, v: 6.5, k: 2.5 };
    }
    if (!passedLos && t < 0.75) return { x: p.x0 + 0.5, y: p.y0, v: 2.5, k: 2 };
    const lk = Math.round(clamp(dd / (a.vmax * 1.5), 0, 0.7) / DT);
    const lead = carrierPos(k + lk);
    return { x: lead.x, y: lead.y, v: a.vmax, k: 4 };
  };
  for (const a of agents) for (let k = 0; k < N; k++) { a.p.trk.x[k] = a.p.x; a.p.trk.y[k] = a.p.y; }
  for (let k = kOf(0) + 1; k < N; k++) {
    const t = tAt(k);
    for (const a of agents) steer(a, target(a, t, k - 1), DT);
    for (const a of agents) {
      for (const p of all) {
        if (p === a.p) continue;
        const dx = a.px - p.trk.x[k - 1], dy = a.py - p.trk.y[k - 1], d = Math.hypot(dx, dy);
        const minD = p.team === a.p.team ? 1.05 : 0.95;
        if (d < minD && d > 1e-6) { const f = (minD - d) * 0.5; a.px += (dx / d) * f; a.py += (dy / d) * f; }
      }
      if (a.p.team === 'D' && (k <= kEnd || td)) {
        const cp = carrierPos(k);
        const keep = td ? 1.45 : 1.1;
        const dx = a.px - cp.x, dy = a.py - cp.y, d = Math.hypot(dx, dy);
        if (d < keep) { const nx = d > 1e-3 ? dx / d : 1, ny = d > 1e-3 ? dy / d : 0; a.px = cp.x + nx * keep; a.py = cp.y + ny * keep; }
      }
      clampAgent(a);
    }
    for (const a of agents) { a.p.trk.x[k] = a.px; a.p.trk.y[k] = a.py; }
  }
  let tackler = null;
  if (!td) {
    const cp = carrierPos(kEnd);
    let bd = Infinity;
    for (const d of D.players) { const dd = Math.hypot(d.trk.x[kEnd] - cp.x, d.trk.y[kEnd] - cp.y); if (dd < bd) { bd = dd; tackler = d; } }
    if (tackler) {
      const tx = tackler.trk.x[kEnd] - cp.x, ty = tackler.trk.y[kEnd] - cp.y, n = Math.hypot(tx, ty) || 1;
      blendTo(tackler.trk, kEnd, cp.x + (tx / n) * 0.85, cp.y + (ty / n) * 0.85, Math.round(clamp(bd / 4, 0.45, 1.4) / DT), true);
    }
  }
  // ball: snap -> QB -> handoff -> carrier
  const ball = { x: new Float32Array(N), y: new Float32Array(N), h: new Float32Array(N) };
  const holderAt = [];
  const tSnap = under ? 0.06 : 0.3;
  for (let k = 0; k < N; k++) {
    const t = tAt(k);
    if (t < 0) { ball.x[k] = L + 0.05; ball.y[k] = c; ball.h[k] = 0.12; holderAt[k] = null; continue; }
    if (t < tSnap) { const u = t / tSnap; ball.x[k] = lerp(L + 0.05, O.qb.trk.x[k] + 0.3, u); ball.y[k] = lerp(c, O.qb.trk.y[k], u); ball.h[k] = 0.9; holderAt[k] = null; continue; }
    if (t < tMesh) { ball.x[k] = O.qb.trk.x[k] + 0.3; ball.y[k] = O.qb.trk.y[k]; ball.h[k] = 1.0; holderAt[k] = O.qb.id; continue; }
    ball.x[k] = focus.trk.x[k]; ball.y[k] = focus.trk.y[k]; ball.h[k] = 1.0; holderAt[k] = focus.id;
  }
  sc.players = all;
  sc.ball = ball;
  sc.holderAt = holderAt;
  sc.isRun = true;
  sc.outcome = 'R';
  sc.td = td;
  sc.focusId = focus.id;
  sc.carrier = focus.id;
  sc.tacklerId = tackler ? tackler.id : null;
  sc.sep = null;
  sc.gapY = gapY;
  sc.run = run;
  sc.runT0 = runT0;
  sc.carrierPath = run;
  sc.carrierT0 = runT0;
  sc.key = { start: sc.t0, snap: 0, handoff: tMesh, los: tLos, end: tEndPlay, td: tTD };
  sc.keyFrame = clamp(tLos + 0.15, 0, tEndPlay);
  return sc;
}

/* ================================================================== */
/* View & field rendering                                              */
/* ================================================================== */

class View {
  // flip: draw the field rotated 180 degrees (the offence attacks right-to-left, or top-to-bottom); cx stays the field x at the screen centre
  constructor(o, s, W, H, cx = 60, flip = false) { this.o = o; this.s = s; this.W = W; this.H = H; this.cx = cx; this.flip = !!flip; }
  X(x, y) { if (this.flip) { x = 120 - x; y = WID - y; } const c = this.flip ? 120 - this.cx : this.cx; return this.o === 'v' ? this.W / 2 + (MID - y) * this.s : this.W / 2 + (x - c) * this.s; }
  Y(x, y) { if (this.flip) { x = 120 - x; y = WID - y; } const c = this.flip ? 120 - this.cx : this.cx; return this.o === 'v' ? this.H / 2 - (x - c) * this.s : this.H / 2 + (MID - y) * this.s; }
  span() { return (this.o === 'v' ? this.H : this.W) / this.s; }
  /** screen unit vector of field +x */
  get ux() { const f = this.flip ? -1 : 1; return this.o === 'v' ? [0, -f] : [f, 0]; }
  get uy() { const f = this.flip ? -1 : 1; return this.o === 'v' ? [-f, 0] : [0, -f]; }
}

function fieldRectPath(ctx, v, x0, y0, x1, y1) {
  const ax = v.X(x0, y0), ay = v.Y(x0, y0), bx = v.X(x1, y1), by = v.Y(x1, y1);
  ctx.rect(Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
}
function lineXY(ctx, v, x0, y0, x1, y1) { ctx.moveTo(v.X(x0, y0), v.Y(x0, y0)); ctx.lineTo(v.X(x1, y1), v.Y(x1, y1)); }

function paintField(ctx, v, th, o = {}) {
  const s = v.s;
  ctx.fillStyle = th.outside; ctx.fillRect(0, 0, v.W, v.H);
  ctx.beginPath(); fieldRectPath(ctx, v, 0, 0, 120, WID); ctx.fillStyle = th.ground; ctx.fill();
  // mowing bands
  ctx.beginPath();
  for (let x = 10; x < 110; x += 10) fieldRectPath(ctx, v, x, 0, x + 5, WID);
  ctx.fillStyle = th.band; ctx.fill();
  // end zones
  for (const [a, b] of [[0, 10], [110, 120]]) {
    ctx.save();
    ctx.beginPath(); fieldRectPath(ctx, v, a, 0, b, WID); ctx.fillStyle = th.endzone; ctx.fill(); ctx.clip();
    ctx.beginPath();
    const step = 1.6;
    for (let k = -WID; k < 10 + WID; k += step) lineXY(ctx, v, a + k, 0, a + k + WID * 0.55, WID);
    ctx.strokeStyle = th.hatch; ctx.lineWidth = Math.max(0.6, s * 0.12); ctx.stroke();
    ctx.restore();
  }
  const px = (w) => Math.max(0.75, w);
  // yard lines
  ctx.lineCap = 'butt';
  for (let x = 15; x <= 105; x += 5) {
    ctx.beginPath(); lineXY(ctx, v, x, 0.15, x, WID - 0.15);
    ctx.strokeStyle = x % 10 === 0 ? th.line10 : th.line; ctx.lineWidth = px(s * 0.13); ctx.stroke();
  }
  // goal lines, end lines, sidelines
  ctx.beginPath(); lineXY(ctx, v, 10, 0, 10, WID); lineXY(ctx, v, 110, 0, 110, WID);
  ctx.strokeStyle = th.lineStrong; ctx.lineWidth = px(s * 0.2); ctx.stroke();
  ctx.beginPath(); fieldRectPath(ctx, v, 0, 0, 120, WID);
  ctx.strokeStyle = th.lineStrong; ctx.lineWidth = px(s * 0.22); ctx.stroke();
  // ticks (1-yd) at sidelines and hashes
  if (s >= 2.4) {
    ctx.beginPath();
    const tl = 0.66;
    for (let x = 11; x < 110; x++) {
      if (x % 5 === 0) continue;
      lineXY(ctx, v, x, 0.3, x, 0.3 + tl); lineXY(ctx, v, x, WID - 0.3 - tl, x, WID - 0.3);
      lineXY(ctx, v, x, FIELD.HASH_R - tl / 2, x, FIELD.HASH_R + tl / 2); lineXY(ctx, v, x, FIELD.HASH_L - tl / 2, x, FIELD.HASH_L + tl / 2);
    }
    ctx.strokeStyle = th.tick; ctx.lineWidth = px(s * 0.1); ctx.stroke();
    // hash marks on the 5s too (short)
    ctx.beginPath();
    for (let x = 15; x <= 105; x += 5) { lineXY(ctx, v, x, FIELD.HASH_R - 0.5, x, FIELD.HASH_R + 0.5); lineXY(ctx, v, x, FIELD.HASH_L - 0.5, x, FIELD.HASH_L + 0.5); }
    ctx.strokeStyle = th.line10; ctx.lineWidth = px(s * 0.14); ctx.stroke();
    // try lines
    ctx.beginPath(); lineXY(ctx, v, 12, MID - 0.5, 12, MID + 0.5); lineXY(ctx, v, 108, MID - 0.5, 108, MID + 0.5);
    ctx.strokeStyle = th.line10; ctx.lineWidth = px(s * 0.14); ctx.stroke();
  }
  // numbers & direction arrows
  if (o.numbers !== false && s * 2 >= 7.5) {
    const fpx = (2 * s) / 0.72;
    ctx.fillStyle = th.num;
    ctx.font = `600 ${fpx.toFixed(1)}px ${FONT_NUM}`;
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    for (let k = 1; k <= 9; k++) {
      const x = 10 + k * 10;
      const label = String(k <= 5 ? k * 10 : (10 - k) * 10);
      for (const yc of [WID - 8, 8]) {
        const sx = v.X(x, yc), sy = v.Y(x, yc);
        const tx = v.X(x, MID) - sx, ty = v.Y(x, MID) - sy, tn = Math.hypot(tx, ty) || 1;
        const ang = Math.atan2(tx / tn, -ty / tn);
        ctx.save(); ctx.translate(sx, sy); ctx.rotate(ang);
        ctx.fillText(label, 0, 0);
        if (k !== 5) {
          // arrow toward the nearer goal line, beside the number on that side, near its top
          const toward = k < 5 ? -1 : 1; // field x direction
          const ax = v.X(x + toward * 2.05, yc + (yc > MID ? -0.55 : 0.55)) - sx, ay = v.Y(x + toward * 2.05, yc + (yc > MID ? -0.55 : 0.55)) - sy;
          ctx.rotate(-ang);
          const dx = v.X(x + toward, yc) - v.X(x, yc), dy = v.Y(x + toward, yc) - v.Y(x, yc), dn = Math.hypot(dx, dy) || 1;
          const ex = dx / dn, ey = dy / dn, nx = -ey, ny = ex, a = s * 0.42;
          ctx.beginPath(); ctx.moveTo(ax + ex * a, ay + ey * a); ctx.lineTo(ax - ex * a * 0.6 + nx * a * 0.7, ay - ey * a * 0.6 + ny * a * 0.7); ctx.lineTo(ax - ex * a * 0.6 - nx * a * 0.7, ay - ey * a * 0.6 - ny * a * 0.7); ctx.closePath(); ctx.fill();
        }
        ctx.restore();
      }
    }
  }
  // goal posts (crossbar behind each end line, 6.17 yd wide)
  ctx.beginPath(); lineXY(ctx, v, -0.9, MID - 3.08, -0.9, MID + 3.08); lineXY(ctx, v, 120.9, MID - 3.08, 120.9, MID + 3.08);
  ctx.strokeStyle = th.goalpost; ctx.lineWidth = px(s * 0.18); ctx.stroke();
  ctx.beginPath();
  for (const gx of [-0.9, 120.9]) for (const gy of [MID - 3.08, MID + 3.08]) { const sx = v.X(gx, gy), sy = v.Y(gx, gy); ctx.moveTo(sx + Math.max(1.2, s * 0.2), sy); ctx.arc(sx, sy, Math.max(1.2, s * 0.2), 0, Math.PI * 2); }
  ctx.fillStyle = th.goalpost; ctx.fill();
}

const fieldCache = new Map();
function getFieldCache(th, orient, s, dpr, numbers = true) {
  const key = `${th.name}|${th.ground}|${orient}|${s.toFixed(4)}|${dpr}|${numbers}`;
  if (fieldCache.has(key)) { const e = fieldCache.get(key); fieldCache.delete(key); fieldCache.set(key, e); return e; }
  const along = (120 + 2 * MX) * s, cross = (WID + 2 * MY) * s;
  const W = orient === 'v' ? cross : along, H = orient === 'v' ? along : cross;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil(W * dpr); cv.height = Math.ceil(H * dpr);
  const ctx = cv.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  const v = new View(orient, s, W, H, 60);
  paintField(ctx, v, th, { numbers });
  const e = { canvas: cv, W, H, dpr };
  fieldCache.set(key, e);
  while (fieldCache.size > 8) fieldCache.delete(fieldCache.keys().next().value);
  return e;
}
function blitField(ctx, cache, view, th) {
  const dpr = cache.dpr;
  let sx, sy;
  const cx = view.flip ? 120 - view.cx : view.cx; // the field picture is 180-degree symmetric, so a flipped view reuses the cache
  if (view.o === 'v') { sx = cache.W / 2 - view.W / 2; sy = cache.H / 2 - view.H / 2 + (60 - cx) * view.s; }
  else { sx = cache.W / 2 - view.W / 2 + (cx - 60) * view.s; sy = cache.H / 2 - view.H / 2; }
  sx = Math.round(sx * dpr) / dpr; sy = Math.round(sy * dpr) / dpr;
  ctx.fillStyle = th.outside; ctx.fillRect(0, 0, view.W, view.H);
  let dx = 0, dy = 0, sw = view.W, sh = view.H;
  if (sx < 0) { dx = -sx; sw += sx; sx = 0; }
  if (sy < 0) { dy = -sy; sh += sy; sy = 0; }
  sw = Math.min(sw, cache.W - sx); sh = Math.min(sh, cache.H - sy);
  if (sw <= 0 || sh <= 0) return;
  ctx.drawImage(cache.canvas, sx * dpr, sy * dpr, sw * dpr, sh * dpr, dx, dy, sw, sh);
}
/** snap the camera to whole device pixels so the cached field and live drawing align */
function snapCam(view, dpr) {
  const off = Math.round((60 - view.cx) * view.s * dpr);
  view.cx = 60 - off / (view.s * dpr);
}

/* ================================================================== */
/* DOM helpers & styles                                                */
/* ================================================================== */

function el(tag, cls, text) {
  const e = document.createElement(tag);
  if (cls) e.className = cls;
  if (text != null) e.textContent = String(text);
  return e;
}
const SVGNS = 'http://www.w3.org/2000/svg';
function icon(kind) {
  const s = document.createElementNS(SVGNS, 'svg');
  s.setAttribute('viewBox', '0 0 16 16'); s.setAttribute('width', '14'); s.setAttribute('height', '14'); s.setAttribute('aria-hidden', 'true');
  const p = document.createElementNS(SVGNS, 'path');
  p.setAttribute('fill', 'currentColor');
  p.setAttribute('d', kind === 'pause' ? 'M4 2.5h3v11H4zM9 2.5h3v11H9z' : kind === 'replay' ? 'M8 2.5a5.5 5.5 0 1 1-5.2 7.3l1.5-.5A4 4 0 1 0 8 4v2.2L4.7 3.3 8 .5z' : 'M4.5 2.4v11.2L13.2 8z');
  s.append(p);
  return s;
}
const CSS = `
.lf-root{font-family:${FONT};color:var(--lf-text);-webkit-tap-highlight-color:transparent;min-width:0}
.lf-root *{box-sizing:border-box}
.lf-head{display:flex;flex-wrap:wrap;align-items:center;gap:6px 10px;margin:0 0 8px;font-size:12px;line-height:1.35}
.lf-head-row{display:flex;flex-wrap:wrap;align-items:center;gap:4px 10px;width:100%}
.lf-pill{display:inline-flex;align-items:center;gap:6px;height:20px;padding:0 9px;border-radius:999px;border:1px solid var(--lf-accentHi);font-size:10px;font-weight:650;letter-spacing:.08em;text-transform:uppercase;white-space:nowrap;max-width:100%;overflow:hidden;text-overflow:ellipsis}
.lf-pill.lf-sim{border-style:dashed}
.lf-pill i{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--lf-accentHi);flex:none}
.lf-sit{font-weight:650;font-variant-numeric:tabular-nums;letter-spacing:.01em}
.lf-meta{color:var(--lf-dim)}
.lf-res{color:var(--lf-text);font-weight:600}
.lf-stage{position:relative;border-radius:10px;overflow:hidden;background:var(--lf-outside);box-shadow:inset 0 0 0 1px var(--lf-border)}
.lf-stage canvas{display:block;width:100%;outline:none;touch-action:pan-y}
.lf-stage canvas:focus-visible{box-shadow:inset 0 0 0 2px var(--lf-accentHi)}
.lf-ctrl{display:flex;align-items:center;gap:8px;margin-top:8px;min-height:30px}
.lf-btn{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;justify-content:center;gap:4px;border:1px solid var(--lf-border);background:transparent;color:var(--lf-text);border-radius:8px;height:30px;min-width:30px;padding:0 8px;font:600 11px/1 ${FONT};cursor:pointer;font-variant-numeric:tabular-nums}
.lf-btn:hover{border-color:var(--lf-accentHi)}
.lf-btn:focus-visible{outline:2px solid var(--lf-accentHi);outline-offset:2px}
.lf-scrub{position:relative;flex:1 1 auto;min-width:60px;height:30px;display:flex;align-items:center}
.lf-range{-webkit-appearance:none;appearance:none;width:100%;height:30px;background:transparent;margin:0;cursor:pointer}
.lf-range:focus-visible{outline:2px solid var(--lf-accentHi);outline-offset:2px;border-radius:6px}
.lf-range::-webkit-slider-runnable-track{height:3px;border-radius:2px;background:linear-gradient(to right,var(--lf-accentHi) var(--lf-p,0%),var(--lf-track) var(--lf-p,0%))}
.lf-range::-webkit-slider-thumb{-webkit-appearance:none;width:14px;height:14px;border-radius:50%;background:var(--lf-text);border:2px solid var(--lf-accentHi);margin-top:-5.5px}
.lf-range::-moz-range-track{height:3px;border-radius:2px;background:var(--lf-track)}
.lf-range::-moz-range-progress{height:3px;border-radius:2px;background:var(--lf-accentHi)}
.lf-range::-moz-range-thumb{width:11px;height:11px;border-radius:50%;background:var(--lf-text);border:2px solid var(--lf-accentHi)}
.lf-ticks{position:absolute;left:7px;right:7px;top:50%;height:0;pointer-events:none}
.lf-tick{position:absolute;top:4px;width:1px;height:5px;background:var(--lf-faint)}
.lf-tick.lf-k{background:var(--lf-td)}
.lf-time{min-width:40px;text-align:right;font-size:11px;color:var(--lf-dim);font-variant-numeric:tabular-nums}
.lf-legend{display:flex;flex-wrap:wrap;gap:6px;margin-top:10px;font-size:11px}
.lf-chip{appearance:none;-webkit-appearance:none;display:inline-flex;align-items:center;gap:6px;border:1px solid var(--lf-border);background:transparent;color:var(--lf-text);border-radius:999px;height:26px;padding:0 10px;font:500 11px/1 ${FONT};cursor:pointer;font-variant-numeric:tabular-nums;white-space:nowrap}
.lf-chip b{font-weight:650}
.lf-chip .lf-sub{color:var(--lf-dim)}
.lf-chip[aria-pressed="true"]{border-color:var(--lf-accentHi);background:var(--lf-chipOn)}
.lf-chip:focus-visible{outline:2px solid var(--lf-accentHi);outline-offset:2px}
.lf-key{display:inline-flex;align-items:center;gap:6px;color:var(--lf-dim);margin-right:10px;font-size:11px;white-space:nowrap}
.lf-sw{display:inline-block;width:9px;height:9px;border-radius:50%;flex:none}
.lf-sw.lf-d{border-radius:1px;transform:rotate(45deg);width:8px;height:8px}
.lf-sw.lf-o{background:transparent!important;border:1.5px solid currentColor}
.lf-keys{display:flex;flex-wrap:wrap;gap:4px 0;margin:0 0 8px;font-size:11px}
.lf-note{font-size:10.5px;color:var(--lf-faint);margin-top:8px;line-height:1.45}
.lf-title{font-size:12px;font-weight:650;letter-spacing:.06em;text-transform:uppercase;margin:0 0 8px;color:var(--lf-text)}
.lf-grad{display:inline-block;width:72px;height:8px;border-radius:4px;vertical-align:middle;margin:0 6px}
`;
function injectCSS() {
  if (!hasDOM() || document.getElementById('lf-style')) return;
  const s = document.createElement('style');
  s.id = 'lf-style';
  s.textContent = CSS;
  document.head.append(s);
}
function applyVars(root, th) {
  const v = { text: th.text, dim: th.dim, faint: th.faint, accent: th.accent, accentHi: th.accentHi, border: th.border, outside: th.outside, track: th.track, chipOn: th.chipOn, td: th.td, panel: th.panel };
  for (const k in v) root.style.setProperty(`--lf-${k}`, v[k]);
}
function prefersReduced() {
  return hasDOM() && typeof window.matchMedia === 'function' && window.matchMedia('(prefers-reduced-motion: reduce)').matches;
}

/* shared animation ticker (one rAF for every live instance) */
const Ticker = {
  set: new Set(), raf: 0, last: 0,
  add(i) { this.set.add(i); if (!this.raf) { this.last = performance.now(); this.raf = requestAnimationFrame(Ticker.tick); } },
  remove(i) { this.set.delete(i); },
  tick(now) {
    const dt = Math.min(0.05, Math.max(0, (now - Ticker.last) / 1000));
    Ticker.last = now;
    for (const i of Array.from(Ticker.set)) i._step(dt);
    Ticker.raf = Ticker.set.size ? requestAnimationFrame(Ticker.tick) : 0;
  },
};

/* ================================================================== */
/* drawField                                                           */
/* ================================================================== */

function staticViewFor(viewName, W, o) {
  const orientDefault = viewName === 'full' ? 'h' : viewName === 'half' ? (W >= 700 ? 'h' : 'v') : 'v';
  const orient = o.orient === 'h' || o.orient === 'v' ? o.orient : orientDefault;
  let x0 = isNum(o.x0) ? o.x0 : viewName === 'full' ? -MX : viewName === 'half' ? 57.5 : 86;
  let x1 = isNum(o.x1) ? o.x1 : 120 + MX;
  const along = x1 - x0, cross = WID + 2 * MY;
  const maxH = o.maxHeight || 760;
  let s, H;
  if (orient === 'v') { s = W / cross; H = along * s; if (H > maxH) { s = maxH / along; H = maxH; } }
  else { s = W / along; H = cross * s; if (H > maxH) { s = maxH / cross; H = maxH; } }
  if (isNum(o.height)) { H = o.height; s = orient === 'v' ? Math.min(W / cross, H / along) : Math.min(W / along, H / cross); }
  const v = new View(orient, s, W, H, (x0 + x1) / 2, !!o.flip);
  return v;
}

/**
 * drawField(container, {view:'full'|'redzone'|'half', theme:'dark'|'light'|{...}, orient:'h'|'v', flip (rotate 180°: offence attacks right-to-left),
 *   yl (yardline_100 for the LOS), tg (yards to go), x0, x1, height, maxHeight, numbers, onDraw(ctx, view, theme)})
 */
export function drawField(container, opts = {}) {
  injectCSS();
  if (container.__lfField) container.__lfField.destroy();
  const state = { opts: { view: 'full', ...opts } };
  const root = el('div', 'lf-root lf-field');
  const stage = el('div', 'lf-stage');
  const canvas = el('canvas');
  canvas.setAttribute('role', 'img');
  stage.append(canvas); root.append(stage); container.append(root);
  let view = null;
  const draw = () => {
    const o = state.opts;
    const th = resolveTheme(o.theme);
    applyVars(root, th);
    const W = Math.max(120, Math.floor(stage.clientWidth || container.clientWidth || 360));
    view = staticViewFor(o.view, W, o);
    const dpr = Math.min(3, (hasDOM() && window.devicePixelRatio) || 1);
    snapCam(view, dpr);
    canvas.width = Math.round(view.W * dpr); canvas.height = Math.round(view.H * dpr);
    canvas.style.height = `${view.H}px`;
    const ctx = canvas.getContext('2d');
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const cache = getFieldCache(th, view.o, view.s, dpr, o.numbers !== false);
    blitField(ctx, cache, view, th);
    if (isNum(o.yl)) {
      const L = 110 - clamp(o.yl, 0.5, 99.5);
      drawScrimmage(ctx, view, th, L, isNum(o.tg) && L + o.tg < 110 ? L + o.tg : null, 1);
    }
    canvas.setAttribute('aria-label', `Football field, ${o.view} view${isNum(o.yl) ? `, line of scrimmage at the ${o.yl > 50 ? 'own ' + Math.round(100 - o.yl) : Math.round(o.yl)}` : ''}`);
    if (typeof o.onDraw === 'function') o.onDraw(ctx, view, th);
  };
  let rq = 0;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => { cancelAnimationFrame(rq); rq = requestAnimationFrame(draw); }) : null;
  if (ro) ro.observe(stage);
  draw();
  const api = {
    root, canvas,
    get view() { return view; },
    toScreen(x, y) { return view ? [view.X(x, y), view.Y(x, y)] : [0, 0]; },
    redraw(newOpts) { if (newOpts) state.opts = { ...state.opts, ...newOpts }; draw(); },
    destroy() { if (ro) ro.disconnect(); root.remove(); if (container.__lfField === api) container.__lfField = null; },
  };
  container.__lfField = api;
  return api;
}

function drawScrimmage(ctx, view, th, L, fdX, alpha) {
  ctx.save();
  ctx.globalAlpha = alpha;
  ctx.lineCap = 'butt';
  const lw = Math.max(1.6, view.s * 0.24);
  ctx.beginPath(); lineXY(ctx, view, L, 0, L, WID);
  ctx.strokeStyle = th.los; ctx.globalAlpha = alpha * 0.18; ctx.lineWidth = lw * 3.2; ctx.stroke();
  ctx.globalAlpha = alpha; ctx.lineWidth = lw; ctx.stroke();
  if (fdX != null) {
    ctx.beginPath(); lineXY(ctx, view, fdX, 0, fdX, WID);
    ctx.strokeStyle = th.fd; ctx.globalAlpha = alpha * 0.16; ctx.lineWidth = lw * 3; ctx.stroke();
    ctx.globalAlpha = alpha * 0.95; ctx.lineWidth = lw; ctx.stroke();
  } else {
    ctx.beginPath(); lineXY(ctx, view, 110, 0, 110, WID);
    ctx.strokeStyle = th.fd; ctx.globalAlpha = alpha * 0.85; ctx.lineWidth = lw; ctx.stroke();
  }
  ctx.restore();
}

/* ================================================================== */
/* Scene rendering                                                     */
/* ================================================================== */

function sampleTrk(sc, trk, t, out) {
  let u = (t - sc.t0) / DT;
  const n = trk.x.length - 1;
  if (u <= 0) { out.x = trk.x[0]; out.y = trk.y[0]; return out; }
  if (u >= n) { out.x = trk.x[n]; out.y = trk.y[n]; return out; }
  const i = u | 0, f = u - i;
  out.x = trk.x[i] + (trk.x[i + 1] - trk.x[i]) * f;
  out.y = trk.y[i] + (trk.y[i + 1] - trk.y[i]) * f;
  return out;
}
function sampleArr(sc, arr, t) {
  let u = (t - sc.t0) / DT; const n = arr.length - 1;
  if (u <= 0) return arr[0]; if (u >= n) return arr[n];
  const i = u | 0, f = u - i; return arr[i] + (arr[i + 1] - arr[i]) * f;
}

function strokePathPts(ctx, view, xs, ys, i0, i1, extra) {
  ctx.beginPath();
  ctx.moveTo(view.X(xs[i0], ys[i0]), view.Y(xs[i0], ys[i0]));
  for (let i = i0 + 1; i <= i1; i++) ctx.lineTo(view.X(xs[i], ys[i]), view.Y(xs[i], ys[i]));
  if (extra) ctx.lineTo(view.X(extra.x, extra.y), view.Y(extra.x, extra.y));
  ctx.stroke();
}
function arrowHead(ctx, view, x, y, dx, dy, size) {
  const sx = view.X(x, y), sy = view.Y(x, y);
  const ex = view.X(x + dx, y + dy) - sx, ey = view.Y(x + dx, y + dy) - sy, n = Math.hypot(ex, ey) || 1;
  const ux = ex / n, uy = ey / n, nx = -uy, ny = ux;
  ctx.beginPath();
  ctx.moveTo(sx + ux * size, sy + uy * size);
  ctx.lineTo(sx - ux * size * 0.55 + nx * size * 0.62, sy - uy * size * 0.55 + ny * size * 0.62);
  ctx.lineTo(sx - ux * size * 0.55 - nx * size * 0.62, sy - uy * size * 0.55 - ny * size * 0.62);
  ctx.closePath(); ctx.fill();
}
function roundRect(ctx, x, y, w, h, r) {
  ctx.beginPath();
  ctx.moveTo(x + r, y); ctx.lineTo(x + w - r, y); ctx.arcTo(x + w, y, x + w, y + r, r);
  ctx.lineTo(x + w, y + h - r); ctx.arcTo(x + w, y + h, x + w - r, y + h, r);
  ctx.lineTo(x + r, y + h); ctx.arcTo(x, y + h, x, y + h - r, r);
  ctx.lineTo(x, y + r); ctx.arcTo(x, y, x + r, y, r); ctx.closePath();
}
function overlapArea(a, b, pad = 2) {
  const w = Math.min(a.x + a.w + pad, b.x + b.w) - Math.max(a.x - pad, b.x);
  const h = Math.min(a.y + a.h + pad, b.y + b.h) - Math.max(a.y - pad, b.y);
  return w > 0 && h > 0 ? w * h : 0;
}
/**
 * Rounded label. o.cands = [[dx, dy, ax, ay], ...]: candidate centres (cx+dx+ax*w/2, cy+dy+ay*h/2);
 * the first one that stays inside o.bounds and clear of o.occ wins (and is added to o.occ).
 */
function pill(ctx, th, text, cx, cy, o = {}) {
  const fs = o.size || 11;
  ctx.font = `${o.weight || 600} ${fs}px ${FONT}`;
  const w = ctx.measureText(text).width + (o.padX ?? 8) * 2, h = fs + (o.padY ?? 5) * 2;
  const cands = o.cands || [[0, 0, 0, 0]];
  let best = null, bestScore = Infinity;
  for (const c of cands) {
    let x = cx + c[0] + (c[2] || 0) * w / 2 - w / 2, y = cy + c[1] + (c[3] || 0) * h / 2 - h / 2;
    let clip = 0;
    if (o.bounds) {
      const nx = clamp(x, 4, o.bounds.W - w - 4), ny = clamp(y, 4, o.bounds.H - h - 4);
      clip = Math.abs(nx - x) + Math.abs(ny - y); x = nx; y = ny;
    }
    const r = { x, y, w, h };
    let score = clip * 4;
    if (o.occ) for (const q of o.occ) score += overlapArea(r, q) * (q.soft ? 1.3 : 1);
    if (score < bestScore - 1e-6) { best = r; bestScore = score; }
    if (score === 0) break;
  }
  const { x, y } = best;
  ctx.save();
  ctx.globalAlpha *= o.alpha ?? 1;
  roundRect(ctx, x, y, w, h, h / 2);
  ctx.fillStyle = o.bg || th.panel; ctx.fill();
  if (o.stroke !== false) { ctx.lineWidth = 1; ctx.strokeStyle = o.stroke || th.border; if (o.dash) ctx.setLineDash(o.dash); ctx.stroke(); ctx.setLineDash([]); }
  ctx.fillStyle = o.color || th.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
  ctx.fillText(text, x + w / 2, y + h / 2 + 0.5);
  ctx.restore();
  if (o.occ && !o.noOcc) o.occ.push(best);
  return best;
}

function drawPlayerDot(ctx, view, th, p, x, y, R, o) {
  const sx = view.X(x, y), sy = view.Y(x, y);
  // contact shadow
  ctx.beginPath(); ctx.arc(sx + R * 0.18, sy + R * 0.28, R * 1.02, 0, Math.PI * 2); ctx.fillStyle = th.shadow; ctx.fill();
  if (p.team === 'D') {
    // chevron-like rounded triangle pointing at the offence
    const [ux, uy] = view.ux; const fx = -ux, fy = -uy; const nx = -fy, ny = fx; const r = R * 1.18;
    ctx.beginPath();
    ctx.moveTo(sx + fx * r, sy + fy * r);
    ctx.lineTo(sx - fx * r * 0.62 + nx * r * 0.95, sy - fy * r * 0.62 + ny * r * 0.95);
    ctx.lineTo(sx - fx * r * 0.62 - nx * r * 0.95, sy - fy * r * 0.62 - ny * r * 0.95);
    ctx.closePath();
    ctx.lineJoin = 'round';
    ctx.fillStyle = o.hl ? th.highlight : th.def; ctx.fill();
    ctx.lineWidth = Math.max(1, R * 0.22); ctx.strokeStyle = o.hl ? th.def : th.defRing; ctx.stroke();
    return;
  }
  if (o.focus) {
    ctx.beginPath(); ctx.arc(sx, sy, R * 1.9, 0, Math.PI * 2); ctx.fillStyle = th.focusRing; ctx.globalAlpha = 0.16; ctx.fill(); ctx.globalAlpha = 1;
    ctx.beginPath(); ctx.arc(sx, sy, R * 1.2, 0, Math.PI * 2); ctx.fillStyle = th.focus; ctx.fill();
    ctx.lineWidth = Math.max(1.6, R * 0.34); ctx.strokeStyle = th.focusRing; ctx.stroke();
    return;
  }
  ctx.beginPath(); ctx.arc(sx, sy, p.pos === 'OL' ? R * 0.92 : R, 0, Math.PI * 2);
  ctx.fillStyle = p.pos === 'OL' ? th.ol : th.off; ctx.fill();
  ctx.lineWidth = Math.max(1, R * 0.2); ctx.strokeStyle = th.offRing; ctx.stroke();
  if (p.pos === 'QB') { ctx.beginPath(); ctx.arc(sx, sy, R * 0.34, 0, Math.PI * 2); ctx.fillStyle = th.offRing; ctx.fill(); }
  if (o.carrier) { ctx.beginPath(); ctx.arc(sx, sy, R * 1.55, 0, Math.PI * 2); ctx.lineWidth = 1.5; ctx.strokeStyle = th.highlight; ctx.stroke(); }
}
function drawBall(ctx, view, th, x, y, h, dirx, diry, R) {
  const sx = view.X(x, y), sy = view.Y(x, y);
  const lift = h * view.s * 0.42;
  const L = Math.max(4.2, view.s * 0.42), Wd = L * 0.62;
  // shadow
  ctx.beginPath(); ctx.ellipse(sx, sy, L * 0.8, Wd * 0.6, 0, 0, Math.PI * 2); ctx.fillStyle = th.shadow; ctx.globalAlpha = clamp(0.9 - h * 0.08, 0.25, 0.9); ctx.fill(); ctx.globalAlpha = 1;
  const bx = sx, by = sy - lift;
  const ex = view.X(x + dirx, y + diry) - sx, ey = view.Y(x + dirx, y + diry) - sy;
  const ang = Math.atan2(ey, ex);
  const sc = 1 + h * 0.06;
  ctx.save(); ctx.translate(bx, by); ctx.rotate(ang);
  ctx.beginPath(); ctx.ellipse(0, 0, L * sc, Wd * sc, 0, 0, Math.PI * 2);
  ctx.fillStyle = th.ball; ctx.fill();
  ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.35)'; ctx.stroke();
  ctx.beginPath(); ctx.moveTo(-L * 0.35 * sc, 0); ctx.lineTo(L * 0.35 * sc, 0); ctx.strokeStyle = th.ballLace; ctx.lineWidth = Math.max(0.8, Wd * 0.18); ctx.stroke();
  ctx.restore();
}

function renderScene(ctx, sc, view, th, t, o) {
  const s = view.s;
  const R = clamp(s * 0.6, 3.6, 10);
  const full = o.fullRoutes;
  const tmp = { x: 0, y: 0 };
  const sp = sc.spec;
  // scrimmage lines
  drawScrimmage(ctx, view, th, sc.L, sc.fdX, 1);
  // TD end-zone glow
  if (sc.td && sc.key.td != null && t >= sc.key.td) {
    const u = clamp((t - sc.key.td) / 0.6, 0, 1);
    const pulse = o.reduced ? 0.7 : 0.55 + 0.45 * (1 - u) + 0.12 * Math.sin((t - sc.key.td) * 5);
    ctx.save();
    ctx.beginPath(); fieldRectPath(ctx, view, 110, 0, 120, WID);
    ctx.fillStyle = th.td; ctx.globalAlpha = 0.07; ctx.fill();
    const ins = 0.25;
    ctx.beginPath(); fieldRectPath(ctx, view, 110 + ins, ins, 120 - ins, WID - ins);
    ctx.strokeStyle = th.td; ctx.globalAlpha = clamp(pulse, 0, 1) * 0.8; ctx.lineWidth = Math.max(1.5, s * 0.2); ctx.stroke();
    ctx.beginPath(); lineXY(ctx, view, 110, 0, 110, WID); ctx.globalAlpha = clamp(pulse, 0, 1) * 0.25; ctx.lineWidth = Math.max(5, s * 0.9); ctx.stroke();
    ctx.restore();
  }
  // run: box & gap arrow (pre-snap)
  if (sc.isRun) {
    const a = o.reduced ? 0.8 : 1 - smooth((t - 0.15) / 0.5);
    if (a > 0.01) {
      ctx.save(); ctx.globalAlpha = a;
      const boxD = sc.players.filter((p) => p.team === 'D' && (p.pos === 'DL' || p.pos === 'LB' || p.box));
      if (boxD.length) {
        let x0 = Infinity, x1 = -Infinity, y0 = Infinity, y1 = -Infinity;
        for (const p of boxD) { x0 = Math.min(x0, p.trk.x[0]); x1 = Math.max(x1, p.trk.x[0]); y0 = Math.min(y0, p.trk.y[0]); y1 = Math.max(y1, p.trk.y[0]); }
        ctx.beginPath(); fieldRectPath(ctx, view, x0 - 0.9, y0 - 1.1, x1 + 1.1, y1 + 1.1);
        ctx.setLineDash([4, 4]); ctx.strokeStyle = th.zoneStroke; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
        const lx = view.X(x1 + 1.1, (y0 + y1) / 2), ly = view.Y(x1 + 1.1, (y0 + y1) / 2);
        const [ux, uy] = view.ux;
        pill(ctx, th, isNum(sp.bx) ? `BOX ${Math.round(sp.bx)}` : `BOX ${boxD.length}`, lx + ux * 12, ly + uy * 12, { size: 9.5, color: th.def, stroke: th.zoneStroke, bounds: view });
      }
      ctx.restore();
    }
    // run path ghost
    const rp = sc.run;
    ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = th.highlight; ctx.globalAlpha = 0.3; ctx.lineWidth = 1.4;
    strokePathPts(ctx, view, rp.xs, rp.ys, 0, rp.xs.length - 1); ctx.restore();
    ctx.fillStyle = th.highlight; ctx.globalAlpha = 0.35; const n = rp.xs.length - 1;
    arrowHead(ctx, view, rp.xs[n], rp.ys[n], rp.xs[n] - rp.xs[n - 1], rp.ys[n] - rp.ys[n - 1], 6); ctx.globalAlpha = 1;
  }
  // zones
  if (!sc.isRun && o.showZones !== false && sc.zones.length) {
    const tThrow = sc.key.throw;
    const a = full ? 0.9 : smooth((t - 0.1) / 0.6) * (1 - smooth((t - tThrow - 0.35) / 0.6)) * 0.95;
    if (a > 0.01) {
      ctx.save(); ctx.globalAlpha = a;
      const zl = [];
      for (const z of sc.zones) {
        const zx = sc.L + z.d, zy = z.y;
        const sx = view.X(zx, zy), sy = view.Y(zx, zy);
        const rA = z.rx * s, rC = z.ry * s;
        const [rxp, ryp] = view.o === 'v' ? [rC, rA] : [rA, rC];
        ctx.beginPath(); ctx.ellipse(sx, sy, rxp, ryp, 0, 0, Math.PI * 2);
        ctx.fillStyle = th.zoneFill; ctx.fill();
        ctx.setLineDash([3, 3]); ctx.strokeStyle = th.zoneStroke; ctx.lineWidth = 1; ctx.stroke(); ctx.setLineDash([]);
        if (o.zoneLabels !== false) {
          ctx.font = `650 ${clamp(s * 0.95, 8, 10)}px ${FONT}`;
          const txt = z.label.toUpperCase(); const tw = ctx.measureText(txt).width;
          const ly = sy - Math.min(ryp * 0.5, 11);
          const r = { x: sx - tw / 2, y: ly - 6, w: tw, h: 12 };
          if (tw < rxp * 1.7 && !zl.some((q) => overlapArea(q, r, 3) > 0)) {
            zl.push(r);
            ctx.fillStyle = th.zoneStroke; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
            ctx.fillText(txt, sx, ly);
          }
        }
      }
      ctx.restore();
    }
  }
  // man links
  if (!sc.isRun && sc.manLinks.length && (full || (t > 0 && t < sc.key.throw + 0.5))) {
    const a = full ? 0.6 : smooth(t / 0.3) * (1 - smooth((t - sc.key.throw) / 0.5));
    ctx.save(); ctx.globalAlpha = a * 0.9; ctx.setLineDash([2, 3]); ctx.strokeStyle = th.manLink; ctx.lineWidth = 1;
    const map = sc.byId || (sc.byId = new Map(sc.players.map((p) => [p.id, p])));
    const tt = full ? Math.min(t, sc.key.throw) : t;
    const a1 = { x: 0, y: 0 }, b1 = { x: 0, y: 0 };
    ctx.beginPath();
    for (const [di, oi] of sc.manLinks) {
      sampleTrk(sc, map.get(di).trk, tt, a1); sampleTrk(sc, map.get(oi).trk, tt, b1);
      ctx.moveTo(view.X(a1.x, a1.y), view.Y(a1.x, a1.y)); ctx.lineTo(view.X(b1.x, b1.y), view.Y(b1.x, b1.y));
    }
    ctx.stroke(); ctx.restore();
  }
  // routes: others
  if (!sc.isRun) {
    const tC = sc.key.catch;
    for (const p of sc.players) {
      if (p.team !== 'O' || p.focus) continue;
      const r = sc.routes.get(p.id);
      if (!r) continue;
      const tt = full ? r.T : Math.min(t, tC + 0.25);
      if (tt <= r.ts[0]) continue;
      const i = r.indexAt(tt);
      r.at(tt, tmp);
      ctx.save(); ctx.strokeStyle = th.offTrail; ctx.lineWidth = 1.4; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      strokePathPts(ctx, view, r.xs, r.ys, 0, i, tmp);
      if (full || tt >= r.T - 0.01) { ctx.fillStyle = th.offTrail; const n = r.xs.length - 1; arrowHead(ctx, view, r.xs[n], r.ys[n], r.dirEnd.x, r.dirEnd.y, 5); }
      ctx.restore();
    }
    // focus route: ghost + trail
    const fp = sc.route;
    const ci = fp.ci >= 0 ? fp.ci : fp.xs.length - 1;
    if (o.ghost !== false) {
      ctx.save(); ctx.setLineDash([3, 4]); ctx.strokeStyle = th.highlight; ctx.globalAlpha = 0.32; ctx.lineWidth = 1.4;
      strokePathPts(ctx, view, fp.xs, fp.ys, 0, ci); ctx.restore();
    }
    const tt = full ? Math.max(t, tC) : t;
    if (tt > fp.ts[0]) {
      const lastI = Math.min(fp.indexAt(Math.min(tt, tC)), ci);
      fp.at(Math.min(tt, tC), tmp);
      ctx.save(); ctx.strokeStyle = th.highlight; ctx.lineWidth = Math.max(2, s * 0.26); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      strokePathPts(ctx, view, fp.xs, fp.ys, 0, lastI, tmp);
      ctx.restore();
    }
    // YAC / return trail
    const cpth = sc.carrierPath;
    if (cpth && t > tC) {
      const ti = t - sc.carrierT0;
      const i = cpth.indexAt(ti); cpth.at(ti, tmp);
      ctx.save(); ctx.strokeStyle = sc.outcome === 'X' ? th.int : sc.td ? th.td : th.highlight; ctx.globalAlpha = 0.9;
      ctx.setLineDash([5, 4]); ctx.lineWidth = Math.max(1.8, s * 0.22); ctx.lineCap = 'round';
      strokePathPts(ctx, view, cpth.xs, cpth.ys, 0, i, tmp); ctx.restore();
    }
  } else {
    // run trail
    const rp = sc.run;
    const ti = (full ? Math.max(t, sc.keyFrame) : t) - sc.runT0;
    if (ti > 0) {
      const i = rp.indexAt(ti); rp.at(ti, tmp);
      ctx.save(); ctx.strokeStyle = sc.td ? th.td : th.highlight; ctx.lineWidth = Math.max(2, s * 0.26); ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      strokePathPts(ctx, view, rp.xs, rp.ys, 0, i, tmp); ctx.restore();
    }
  }
  // air-yards bracket (line only; its label is placed with the other labels)
  if (!sc.isRun && isNum(sp.ay) && (full || t >= sc.key.throw)) {
    const a = full ? 1 : smooth((t - sc.key.throw) / 0.35);
    const C = sc.catchPt;
    const yb = C.y >= MID ? WID + 0.85 : -0.85;
    ctx.save(); ctx.globalAlpha = a * 0.9; ctx.strokeStyle = th.dim; ctx.lineWidth = 1;
    ctx.beginPath(); lineXY(ctx, view, sc.L, yb, C.x, yb);
    const [nx, ny] = view.uy; const tk = 4;
    for (const xx of [sc.L, C.x]) { const sx = view.X(xx, yb), sy = view.Y(xx, yb); ctx.moveTo(sx - nx * tk, sy - ny * tk); ctx.lineTo(sx + nx * tk, sy + ny * tk); }
    ctx.stroke();
    // dimension text centred on the bracket, rotated with it
    const txt = `${fmt1(sp.ay)} AY`;
    ctx.font = `700 9px ${FONT}`;
    const tw = ctx.measureText(txt).width;
    const len = Math.abs(C.x - sc.L) * s;
    let mx = view.X((sc.L + C.x) / 2, yb), my = view.Y((sc.L + C.x) / 2, yb);
    if (len < tw + 12) { const ex = C.x + Math.sign(C.x - sc.L || 1) * (tw / 2 + 8) / s; mx = view.X(ex, yb); my = view.Y(ex, yb); }
    ctx.translate(mx, my); if (view.o === 'v') ctx.rotate(-Math.PI / 2);
    ctx.globalAlpha = a; ctx.fillStyle = th.outside; ctx.fillRect(-tw / 2 - 3, -6, tw + 6, 12);
    ctx.fillStyle = th.text; ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.fillText(txt, 0, 0.5);
    ctx.restore();
  }
  // ball flight arc ghost
  if (!sc.isRun && t >= sc.key.throw && t <= sc.key.catch + 0.05 && !o.reduced) {
    ctx.save(); ctx.setLineDash([1.5, 4]); ctx.strokeStyle = th.dim; ctx.lineWidth = 1.2; ctx.beginPath();
    const steps = 18; const u1 = clamp((t - sc.key.throw) / (sc.key.catch - sc.key.throw), 0, 1);
    for (let i = 0; i <= steps; i++) {
      const u = (i / steps) * u1;
      const x = lerp(sc.release.x, sc.ballTarget.x, u), y = lerp(sc.release.y, sc.ballTarget.y, u), h = lerp(1.9, 1.4, u) + 4 * sc.apex * u * (1 - u);
      const sx = view.X(x, y), sy = view.Y(x, y) - h * s * 0.42;
      if (i === 0) ctx.moveTo(sx, sy); else ctx.lineTo(sx, sy);
    }
    ctx.stroke(); ctx.restore();
  }
  // players
  const kNow = clamp(Math.round((t - sc.t0) / DT), 0, sc.holderAt.length - 1);
  const holder = sc.holderAt[kNow];
  const draw = (filter) => {
    for (const p of sc.players) {
      if (!filter(p)) continue;
      sampleTrk(sc, p.trk, t, tmp);
      drawPlayerDot(ctx, view, th, p, tmp.x, tmp.y, R, { focus: p.focus, carrier: !p.focus && holder === p.id && p.team === 'O' && p.pos !== 'QB', hl: p.team === 'D' && holder === p.id });
    }
  };
  draw((p) => p.team === 'D');
  draw((p) => p.team === 'O' && !p.focus);
  const occ = [];
  // separation ring (fixed at the catch point)
  let ring = null;
  if (!sc.isRun && (full || t >= sc.key.catch - 0.02) && sc.outcome !== 'X') {
    const C = sc.catchPt, Dp = sc.catchDef;
    const sx = view.X(C.x, C.y), sy = view.Y(C.x, C.y);
    const sep = sc.sepUsed;
    const grow = full || o.reduced ? 1 : easeOut((t - sc.key.catch) / 0.3);
    const fade = full || o.reduced ? 1 : 1 - 0.5 * smooth((t - sc.key.catch - 1.4) / 0.8);
    const rr = sep * s * grow;
    ctx.save(); ctx.globalAlpha = fade;
    ctx.beginPath(); ctx.arc(sx, sy, Math.max(rr, 1), 0, Math.PI * 2);
    ctx.fillStyle = th.highlight; ctx.globalAlpha = fade * 0.08; ctx.fill();
    ctx.globalAlpha = fade; ctx.lineWidth = 1.5; ctx.strokeStyle = th.highlight; ctx.setLineDash(sc.sep == null ? [3, 3] : []); ctx.stroke(); ctx.setLineDash([]);
    const dx = view.X(Dp.x, Dp.y), dy = view.Y(Dp.x, Dp.y);
    ctx.beginPath(); ctx.moveTo(sx, sy); ctx.lineTo(lerp(sx, dx, grow), lerp(sy, dy, grow)); ctx.strokeStyle = th.dim; ctx.lineWidth = 1; ctx.stroke();
    ctx.beginPath(); ctx.arc(dx, dy, R * 1.45, 0, Math.PI * 2); ctx.strokeStyle = th.def; ctx.globalAlpha = fade * 0.75; ctx.lineWidth = 1.2; ctx.stroke();
    ctx.restore();
    ring = { sx, sy, rr: Math.max(rr, R * 1.6), dx, dy, grow, fade };
    occ.push({ x: sx - ring.rr, y: sy - ring.rr, w: ring.rr * 2, h: ring.rr * 2 });
  }
  // focus last (on top)
  draw((p) => p.focus);
  // ball
  {
    const hAt = holder;
    const bx = sampleArr(sc, sc.ball.x, t), by = sampleArr(sc, sc.ball.y, t), bh = sampleArr(sc, sc.ball.h, t);
    const bx2 = sampleArr(sc, sc.ball.x, t + 0.05), by2 = sampleArr(sc, sc.ball.y, t + 0.05);
    let dxv = bx2 - bx, dyv = by2 - by;
    if (Math.hypot(dxv, dyv) < 1e-4) { dxv = 1; dyv = 0; }
    if (hAt === 'air' || hAt === 'loose' || hAt == null) drawBall(ctx, view, th, bx, by, bh, dxv, dyv, R);
    else {
      const [ux, uy] = view.ux;
      const sx = view.X(bx, by) + ux * R * 0.95, sy = view.Y(bx, by) + uy * R * 0.95;
      ctx.save(); ctx.translate(sx, sy); ctx.rotate(Math.atan2(uy, ux));
      ctx.beginPath(); ctx.ellipse(0, 0, Math.max(3, R * 0.5), Math.max(2, R * 0.32), 0, 0, Math.PI * 2);
      ctx.fillStyle = th.ball; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = 'rgba(0,0,0,0.4)'; ctx.stroke();
      ctx.restore();
    }
  }
  /* ---------- labels (collision-aware) ---------- */
  const B = { W: view.W, H: view.H };
  for (const p of sc.players) {
    if (p.focus) continue;
    sampleTrk(sc, p.trk, t, tmp);
    const px = view.X(tmp.x, tmp.y), py = view.Y(tmp.x, tmp.y);
    occ.push({ x: px - R * 1.1, y: py - R * 1.1, w: R * 2.2, h: R * 2.2, soft: true });
  }
  const [ux, uy] = view.ux;            // screen direction of "downfield"
  const tdOn = sc.td && sc.key.td != null && t >= sc.key.td;
  // persistent label (simulated / reconstruction) — always on the canvas, bottom-left
  if (o.label) {
    ctx.save();
    ctx.font = `650 9.5px ${FONT}`;
    const txt = o.label.toUpperCase();
    let t2 = txt; while (ctx.measureText(t2).width + 18 > view.W * 0.62 && t2.length > 8) t2 = t2.slice(0, -2);
    if (t2 !== txt) t2 = t2.trimEnd() + '…';
    const w = ctx.measureText(t2).width + 18;
    const r = pill(ctx, th, t2, 8 + w / 2, view.H - 8 - 9.75, { size: 9.5, color: th.dim, stroke: o.simulated ? th.accentHi : th.border, dash: o.simulated ? [3, 2] : null, weight: 650, padY: 5 });
    occ.push(r);
    ctx.restore();
  }
  // phase readout, top-right
  if (o.phase !== false) {
    const k = sc.key;
    let ph = 'PRE-SNAP';
    if (t >= 0) ph = 'SNAP';
    if (sc.isRun) { if (t >= k.handoff) ph = 'HANDOFF'; if (t >= k.los) ph = 'CARRY'; }
    else { if (t >= k.throw) ph = 'THROW'; if (t >= k.catch) ph = sc.outcome === 'C' ? 'CATCH' : sc.outcome === 'X' ? 'INT' : 'INC'; if (sc.outcome === 'C' && t >= k.catch + 0.25) ph = 'YAC'; }
    if (k.td != null && t >= k.td) ph = 'TOUCHDOWN';
    else if (t >= k.end + 0.05) ph = sc.outcome === 'I' ? 'INCOMPLETE' : 'WHISTLE';
    const tt = t < 0 ? '' : ` ${t.toFixed(1)}s`;
    ctx.save(); ctx.font = `650 9.5px ${FONT}`; ctx.textAlign = 'right'; ctx.textBaseline = 'top';
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0.8px';
    const txt = ph + tt; const w = ctx.measureText(txt).width;
    ctx.fillStyle = th.dim; ctx.fillText(txt, view.W - 9, 8);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.restore();
    occ.push({ x: view.W - 12 - w, y: 4, w: w + 8, h: 18 });
  }
  // touchdown banner in the back half of the end zone
  if (tdOn) {
    const u = o.reduced ? 1 : easeOut((t - sc.key.td) / 0.45);
    const fsz = clamp(s * 2.3, 13, 26) * (0.86 + 0.14 * u);
    const cx = view.X(116.4, MID), cy = view.Y(116.4, MID);
    ctx.save(); ctx.globalAlpha = u;
    ctx.font = `800 ${fsz}px ${FONT}`; ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    if ('letterSpacing' in ctx) ctx.letterSpacing = `${(fsz * 0.18).toFixed(1)}px`;
    const tw = ctx.measureText('TOUCHDOWN').width;
    ctx.fillStyle = th.td;
    ctx.translate(cx, cy);
    if (view.o === 'h') ctx.rotate(-Math.PI / 2);
    ctx.fillText('TOUCHDOWN', 0, 0);
    if ('letterSpacing' in ctx) ctx.letterSpacing = '0px';
    ctx.restore();
    occ.push(view.o === 'h' ? { x: cx - fsz * 0.7, y: cy - tw / 2, w: fsz * 1.4, h: tw } : { x: cx - tw / 2, y: cy - fsz * 0.7, w: tw, h: fsz * 1.4 });
  }
  // focus name tag
  const fpP = sc.players.find((p) => p.focus);
  if (fpP && o.focusLabel) {
    sampleTrk(sc, fpP.trk, t, tmp);
    const sx = view.X(tmp.x, tmp.y), sy = view.Y(tmp.x, tmp.y);
    const g = R * 1.35 + 5;
    const up = [0, -g, 0, -1], down = [0, g, 0, 1], right = [g, 0, 1, 0], left = [-g, 0, -1, 0];
    const upL = [R, -g, -1, -1], upR = [-R, -g, 1, -1], dnL = [R, g, -1, 1], dnR = [-R, g, 1, 1];
    const cands = tdOn ? [down, dnL, dnR, right, left, up, upL, upR] : [up, upL, upR, right, left, down, dnL, dnR];
    pill(ctx, th, o.focusLabel, sx, sy, { size: 10.5, color: th.text, stroke: th.focusRing, bounds: B, weight: 650, cands, occ });
  }
  // separation label around the ring
  if (ring && sc.sep != null) {
    const base = Math.atan2(ring.dy - ring.sy, ring.dx - ring.sx);
    const cands = [];
    for (const da of [Math.PI, Math.PI * 0.75, -Math.PI * 0.75, Math.PI * 0.5, -Math.PI * 0.5, Math.PI * 0.25, -Math.PI * 0.25, 0]) {
      const a = base + da; const r = ring.rr + 6;
      cands.push([Math.cos(a) * r, Math.sin(a) * r, Math.cos(a), Math.sin(a)]);
    }
    ctx.save(); ctx.globalAlpha = ring.fade;
    pill(ctx, th, `${fmt1(sc.sep)} yd sep`, ring.sx, ring.sy, { size: 10, color: th.text, stroke: th.highlight, bounds: B, alpha: ring.grow, cands, occ });
    ctx.restore();
  }
  // outcome callouts
  const tEnd = sc.key.end;
  const around = (g) => [[ux * g, uy * g, ux, uy], [-uy * g, ux * g, -uy, ux], [uy * g, -ux * g, uy, -ux], [-ux * g, -uy * g, -ux, -uy]];
  if (!tdOn && sc.outcome === 'I' && t >= sc.key.catch + 0.1) {
    const C = sc.catchPt; const u = o.reduced ? 1 : smooth((t - sc.key.catch - 0.1) / 0.3);
    const txt = sp.dr === 1 ? 'DROPPED' : sp.ct === 1 ? 'CONTESTED · INC' : 'INCOMPLETE';
    const g = (ring ? ring.rr : R * 2) + 8;
    pill(ctx, th, txt, view.X(C.x, C.y), view.Y(C.x, C.y), { size: 10, color: th.inc, stroke: th.inc, bounds: B, alpha: u, weight: 700, cands: around(g), occ });
  } else if (!tdOn && sc.outcome === 'X' && t >= sc.key.catch) {
    const pp = sc.players.find((p) => p.id === sc.carrier); sampleTrk(sc, pp.trk, t, tmp);
    const u = o.reduced ? 1 : smooth((t - sc.key.catch) / 0.3);
    pill(ctx, th, 'INTERCEPTED', view.X(tmp.x, tmp.y), view.Y(tmp.x, tmp.y), { size: 10, color: th.int, stroke: th.int, bounds: B, alpha: u, weight: 700, cands: around(R * 2 + 8).reverse(), occ });
  } else if (!tdOn && (sc.outcome === 'C' || sc.outcome === 'R') && t >= tEnd && isNum(sp.yds)) {
    const pp = sc.players.find((p) => p.id === sc.carrier); sampleTrk(sc, pp.trk, t, tmp);
    const u = o.reduced ? 1 : smooth((t - tEnd) / 0.3);
    const y = Math.round(sp.yds * 10) / 10;
    pill(ctx, th, `${y > 0 ? '+' : ''}${y} YDS`, view.X(tmp.x, tmp.y), view.Y(tmp.x, tmp.y), { size: 10.5, color: th.text, stroke: th.highlight, bounds: B, alpha: u, weight: 700, cands: around(R * 2 + 8), occ });
  }
}

/* ================================================================== */
/* animatePlay                                                         */
/* ================================================================== */

/**
 * animatePlay(container, playSpec, opts)
 * opts: focus {pos:'WR'|'TE'|'RB', name}, sep (yd at the catch), label (string shown on the play), flip (draw the offence attacking right-to-left),
 *       simulated (bool), theme, orient ('h'|'v'), aspect, maxHeight, controls (true), autoplay (true),
 *       loop (false), speed (1), reducedMotion (auto), showZones (true), ghost (true), onEnd(fn), pa (play action)
 * returns controller: play(), pause(), toggle(), seek(t) [seconds from clip start], seekKey(name), setSpeed(x),
 *       frame(t), load(spec, opts), destroy(), onEnd, time, duration, keyTimes, scene, playing
 */
export function animatePlay(container, playSpec, opts = {}) {
  injectCSS();
  if (container.__lfPlay) container.__lfPlay.destroy();
  const st = {
    opts: { ...opts }, sc: null, view: null, cam: null, t: 0, playing: false, speed: opts.speed || 1,
    reduced: false, visible: true, endHold: 0, ended: false, dpr: 1, cache: null,
  };
  const root = el('div', 'lf-root lf-play');
  const head = el('div', 'lf-head');
  const row1 = el('div', 'lf-head-row');
  const pillEl = el('span', 'lf-pill');
  const pillDot = el('i');
  const pillTxt = el('span');
  pillEl.append(pillDot, pillTxt);
  const resEl = el('span', 'lf-res');
  row1.append(pillEl, resEl);
  const row2 = el('div', 'lf-head-row');
  const sitEl = el('span', 'lf-sit');
  const fmEl = el('span', 'lf-meta');
  const covEl = el('span', 'lf-meta');
  row2.append(sitEl, fmEl, covEl);
  head.append(row1, row2);
  const stage = el('div', 'lf-stage');
  const canvas = el('canvas');
  canvas.tabIndex = 0;
  canvas.setAttribute('role', 'img');
  stage.append(canvas);
  root.append(head, stage);
  let ctrl = null;
  if (opts.controls !== false) {
    ctrl = { bar: el('div', 'lf-ctrl') };
    ctrl.btn = el('button', 'lf-btn'); ctrl.btn.type = 'button';
    ctrl.scrub = el('div', 'lf-scrub');
    ctrl.range = el('input', 'lf-range'); ctrl.range.type = 'range'; ctrl.range.min = '0'; ctrl.range.max = '1000'; ctrl.range.step = '1'; ctrl.range.value = '0';
    ctrl.range.setAttribute('aria-label', 'Play timeline');
    ctrl.ticks = el('div', 'lf-ticks');
    ctrl.scrub.append(ctrl.range, ctrl.ticks);
    ctrl.time = el('span', 'lf-time', '0.0s');
    ctrl.spd = el('button', 'lf-btn', '1×'); ctrl.spd.type = 'button'; ctrl.spd.setAttribute('aria-label', 'Playback speed');
    ctrl.bar.append(ctrl.btn, ctrl.scrub, ctrl.time, ctrl.spd);
    root.append(ctrl.bar);
  }
  container.append(root);

  const mq = hasDOM() && window.matchMedia ? window.matchMedia('(prefers-reduced-motion: reduce)') : null;
  const computeReduced = () => (st.opts.reducedMotion != null ? !!st.opts.reducedMotion : !!(mq && mq.matches));

  function setHUD() {
    const sc = st.sc, o = st.opts;
    const th = resolveTheme(o.theme);
    applyVars(root, th);
    const label = o.label || (o.simulated ? 'Simulated play' : 'Schematic reconstruction');
    pillTxt.textContent = label;
    pillEl.classList.toggle('lf-sim', !!o.simulated);
    pillEl.title = o.simulated ? 'Simulated from real rates — not footage or tracking data' : 'Schematic reconstruction from play-by-play fields — not tracking data';
    resEl.textContent = sc.text.result;
    sitEl.textContent = sc.text.situation;
    fmEl.textContent = sc.text.formation;
    covEl.textContent = sc.text.coverage;
    const hud = o.hud === false || o.hud === 'none' ? 'none' : o.hud === 'compact' ? 'compact' : 'full';
    head.style.display = hud === 'none' ? 'none' : '';
    fmEl.style.display = hud === 'compact' ? 'none' : '';
    const who = o.focus && o.focus.name ? `${o.focus.name} (${sc.focusPos})` : sc.focusPos;
    canvas.setAttribute('aria-label', `${label}: ${who}. ${sc.text.situation}. ${sc.text.formation}. ${sc.text.coverage}. ${sc.text.result}.`);
    if (ctrl) {
      while (ctrl.ticks.firstChild) ctrl.ticks.firstChild.remove();
      const dur = sc.tEnd - sc.t0;
      const keys = sc.isRun ? [['snap', 0], ['handoff', sc.key.handoff], ['line', sc.key.los], ['td', sc.key.td], ['end', sc.key.end]] : [['snap', 0], ['throw', sc.key.throw], ['catch', sc.key.catch], ['td', sc.key.td], ['end', sc.key.end]];
      for (const [name, tk] of keys) {
        if (!isNum(tk)) continue;
        const d = el('span', 'lf-tick' + (name === 'catch' || name === 'td' ? ' lf-k' : ''));
        d.style.left = `${(((tk - sc.t0) / dur) * 100).toFixed(2)}%`;
        d.title = name;
        ctrl.ticks.append(d);
      }
    }
  }

  function layout() {
    const sc = st.sc; if (!sc) return;
    const o = st.opts;
    const W = Math.max(200, Math.floor(stage.clientWidth || container.clientWidth || 360));
    const orient = o.orient === 'h' || o.orient === 'v' ? o.orient : W >= 700 ? 'h' : 'v';
    const cross = WID + 2 * MY;
    let s, H;
    if (orient === 'v') {
      s = W / cross;
      if (o.aspect) H = clamp(W * o.aspect, 200, o.maxHeight || 720);
      else {
        const need = (sc.bounds.xMax - sc.bounds.xMin) * s;
        H = clamp(need, Math.max(200, W * 0.72), Math.min(W * 1.15, o.maxHeight || 720));
      }
    } else {
      H = clamp(W * (o.aspect || 0.7), 240, o.maxHeight || 620);
      s = H / cross;
      if (W / s > 120 + 2 * MX) { s = W / (120 + 2 * MX); H = cross * s; }
    }
    st.dpr = Math.min(3, (hasDOM() && window.devicePixelRatio) || 1);
    const view = new View(orient, s, W, H, 60, !!o.flip);
    const span = view.span();
    // camera: static when the play fits, otherwise follow the ball
    const lo = -MX + span / 2, hi = 120 + MX - span / 2;
    const { xMin, xMax } = sc.bounds;
    if (lo > hi) st.cam = { fixed: 60 };
    else if (xMax - xMin <= span) st.cam = { fixed: clamp((xMin + xMax) / 2, lo, hi) };
    else {
      const n = sc.N; const arr = new Float32Array(n);
      const a1 = clamp(xMin + span / 2, lo, hi), a2 = clamp(xMax - span / 2, lo, hi);
      for (let k = 0; k < n; k++) arr[k] = clamp(sc.ball.x[k] + span * 0.14, a1, a2);
      const al = DT / 0.5;
      for (let k = 1; k < n; k++) arr[k] = arr[k - 1] + (arr[k] - arr[k - 1]) * al;
      for (let k = n - 2; k >= 0; k--) arr[k] = arr[k + 1] + (arr[k] - arr[k + 1]) * al;
      st.cam = { track: arr };
    }
    view.cx = st.cam.fixed ?? st.cam.track[0];
    st.view = view;
    canvas.width = Math.round(W * st.dpr); canvas.height = Math.round(H * st.dpr);
    canvas.style.height = `${H}px`;
    const th = resolveTheme(o.theme);
    st.cache = getFieldCache(th, orient, s, st.dpr, true);
  }

  function render() {
    const sc = st.sc, view = st.view; if (!sc || !view) return;
    const o = st.opts;
    const th = resolveTheme(o.theme);
    const ctx = canvas.getContext('2d');
    ctx.setTransform(st.dpr, 0, 0, st.dpr, 0, 0);
    const t = st.t;
    view.cx = st.cam.fixed ?? sampleArr(sc, st.cam.track, t);
    snapCam(view, st.dpr);
    blitField(ctx, st.cache, view, th);
    const fullRoutes = st.reduced && !st.playing;
    const name = o.focus && o.focus.name ? `${o.focus.name} · ${sc.focusPos}` : null;
    renderScene(ctx, sc, view, th, t, {
      fullRoutes, reduced: st.reduced, label: o.label || (o.simulated ? 'Simulated play' : 'Schematic reconstruction'),
      simulated: !!o.simulated, focusLabel: name, showZones: o.showZones, ghost: o.ghost, zoneLabels: o.zoneLabels, phase: o.phase,
    });
    if (ctrl) {
      const dur = sc.tEnd - sc.t0;
      const p = clamp((t - sc.t0) / dur, 0, 1);
      ctrl.range.value = String(Math.round(p * 1000));
      ctrl.range.style.setProperty('--lf-p', `${(p * 100).toFixed(2)}%`);
      ctrl.time.textContent = `${Math.max(0, t).toFixed(1)}s`;
      ctrl.btn.replaceChildren(icon(st.playing ? 'pause' : st.ended ? 'replay' : 'play'));
      ctrl.btn.setAttribute('aria-label', st.playing ? 'Pause' : st.ended ? 'Replay' : 'Play');
      ctrl.spd.textContent = `${st.speed}×`;
    }
  }

  const api = {
    root, canvas,
    onEnd: typeof opts.onEnd === 'function' ? opts.onEnd : null,
    get scene() { return st.sc; },
    get time() { return st.t - (st.sc ? st.sc.t0 : 0); },
    get duration() { return st.sc ? st.sc.tEnd - st.sc.t0 : 0; },
    get playing() { return st.playing; },
    get reduced() { return st.reduced; },
    get keyTimes() {
      const sc = st.sc; if (!sc) return {};
      const out = {};
      for (const k in sc.key) if (isNum(sc.key[k])) out[k] = sc.key[k] - sc.t0;
      out.keyFrame = sc.keyFrame - sc.t0;
      return out;
    },
    play() {
      const sc = st.sc; if (!sc) return api;
      if (st.reduced) {
        st.t = sc.tEnd; st.playing = false; st.ended = true; render(); fireEnd(); return api;
      }
      if (st.t >= sc.tEnd - 1e-6) st.t = sc.t0;
      st.playing = true; st.ended = false; Ticker.add(api); render(); return api;
    },
    pause() { st.playing = false; Ticker.remove(api); render(); return api; },
    toggle() { return st.playing ? api.pause() : api.play(); },
    seek(t) { const sc = st.sc; if (!sc) return api; st.t = clamp(sc.t0 + (+t || 0), sc.t0, sc.tEnd); st.ended = st.t >= sc.tEnd - 1e-6; render(); return api; },
    seekKey(name) { const kt = api.keyTimes[name]; if (isNum(kt)) api.seek(kt); return api; },
    frame(t) { return api.seek(t); },
    setSpeed(x) { st.speed = clamp(+x || 1, 0.1, 4); render(); return api; },
    load(spec, newOpts) {
      if (newOpts) st.opts = { ...st.opts, ...newOpts };
      if (newOpts && typeof newOpts.onEnd === 'function') api.onEnd = newOpts.onEnd;
      st.sc = buildPlay(spec, st.opts);
      st.reduced = computeReduced();
      setHUD(); layout();
      st.ended = false;
      if (st.reduced) { st.playing = false; Ticker.remove(api); st.t = st.sc.keyFrame; render(); }
      else if (st.opts.autoplay !== false) { st.t = st.sc.t0; st.playing = true; Ticker.add(api); render(); }
      else { st.t = isNum(st.opts.startAt) ? st.sc.t0 + st.opts.startAt : st.sc.t0; st.playing = false; render(); }
      return api;
    },
    destroy() {
      Ticker.remove(api); if (ro) ro.disconnect(); if (io) io.disconnect();
      if (mq && mq.removeEventListener) mq.removeEventListener('change', onMq);
      root.remove(); if (container.__lfPlay === api) container.__lfPlay = null;
    },
    _step(dt) {
      if (!st.playing || !st.sc) return;
      if (!st.visible) return;
      const sc = st.sc;
      if (st.t >= sc.tEnd) {
        if (st.opts.loop) {
          st.endHold += dt;
          if (st.endHold > (st.opts.loopPause ?? 1.2)) { st.endHold = 0; st.t = sc.t0; fireEnd(true); }
        } else { st.playing = false; st.ended = true; Ticker.remove(api); render(); fireEnd(); return; }
      } else st.t = Math.min(sc.tEnd, st.t + dt * st.speed);
      render();
    },
  };
  function fireEnd(loop) { try { if (api.onEnd) api.onEnd({ loop: !!loop, api }); } catch (e) { setTimeout(() => { throw e; }); } }

  if (ctrl) {
    ctrl.btn.addEventListener('click', () => api.toggle());
    ctrl.range.addEventListener('input', () => {
      const sc = st.sc; if (!sc) return;
      if (st.playing) { st.playing = false; Ticker.remove(api); }
      api.seek((+ctrl.range.value / 1000) * (sc.tEnd - sc.t0));
    });
    const speeds = [1, 0.5, 0.25, 2];
    ctrl.spd.addEventListener('click', () => { const i = speeds.indexOf(st.speed); api.setSpeed(speeds[(i + 1) % speeds.length]); });
  }
  canvas.addEventListener('keydown', (e) => {
    if (e.key === ' ' || e.key === 'Enter') { e.preventDefault(); api.toggle(); }
    else if (e.key === 'ArrowRight') { e.preventDefault(); api.pause(); api.seek(api.time + 0.2); }
    else if (e.key === 'ArrowLeft') { e.preventDefault(); api.pause(); api.seek(api.time - 0.2); }
    else if (e.key === 'Home') { e.preventDefault(); api.pause(); api.seek(0); }
    else if (e.key === 'End') { e.preventDefault(); api.pause(); api.seek(api.duration); }
  });
  canvas.addEventListener('click', () => api.toggle());
  let rq = 0;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    cancelAnimationFrame(rq);
    rq = requestAnimationFrame(() => { const w = Math.floor(stage.clientWidth); if (st.view && Math.abs(w - st.view.W) < 1) return; layout(); render(); });
  }) : null;
  if (ro) ro.observe(stage);
  const io = typeof IntersectionObserver === 'function' ? new IntersectionObserver((ents) => {
    for (const e of ents) { st.visible = e.isIntersecting; if (st.visible) render(); }
  }, { rootMargin: '80px' }) : null;
  if (io) io.observe(stage);
  const onMq = () => { const r = computeReduced(); if (r !== st.reduced) { st.reduced = r; if (r) { st.playing = false; Ticker.remove(api); st.t = st.sc.keyFrame; } render(); } };
  if (mq && mq.addEventListener) mq.addEventListener('change', onMq);

  container.__lfPlay = api;
  api.load(playSpec);
  return api;
}

/* ================================================================== */
/* Charts: route tree, target map, red-zone heat                       */
/* ================================================================== */

function outcomeOf(p) {
  if (p.td === 1 || p.td === true) return 'td';
  if (p.res === 'C') return 'catch';
  if (p.res === 'X') return 'int';
  return 'inc';
}
const OUT_ORDER = { inc: 0, int: 1, catch: 2, td: 3 };
const OUT_LABEL = { td: 'TD', catch: 'Catch', inc: 'Incomplete', int: 'INT' };
function jitter(i, salt) { return (hashStr(`${i}:${salt}`) / 4294967296) * 2 - 1; }

function drawMarker(ctx, th, kind, x, y, r) {
  ctx.save();
  if (kind === 'td') {
    ctx.beginPath(); ctx.moveTo(x, y - r * 1.35); ctx.lineTo(x + r * 1.35, y); ctx.lineTo(x, y + r * 1.35); ctx.lineTo(x - r * 1.35, y); ctx.closePath();
    ctx.fillStyle = th.td; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = th.ground; ctx.stroke();
  } else if (kind === 'catch') {
    ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2); ctx.fillStyle = th.catch; ctx.fill(); ctx.lineWidth = 1; ctx.strokeStyle = th.ground; ctx.stroke();
  } else if (kind === 'int') {
    ctx.beginPath(); ctx.moveTo(x - r, y - r); ctx.lineTo(x + r, y + r); ctx.moveTo(x + r, y - r); ctx.lineTo(x - r, y + r);
    ctx.strokeStyle = th.int; ctx.lineWidth = 2; ctx.stroke();
  } else {
    ctx.beginPath(); ctx.arc(x, y, r * 0.9, 0, Math.PI * 2); ctx.strokeStyle = th.inc; ctx.lineWidth = 1.4; ctx.stroke();
  }
  ctx.restore();
}
function legendKeys(th, counts) {
  const wrap = el('div', 'lf-keys');
  for (const k of ['td', 'catch', 'inc', 'int']) {
    if (!counts[k]) continue;
    const s = el('span', 'lf-key');
    const sw = el('span', 'lf-sw' + (k === 'td' ? ' lf-d' : k === 'inc' ? ' lf-o' : ''));
    sw.style.background = th[k === 'td' ? 'td' : k === 'catch' ? 'catch' : k === 'int' ? 'int' : 'inc'];
    if (k === 'inc') sw.style.color = th.inc;
    s.append(sw, el('span', null, `${OUT_LABEL[k]} ${counts[k]}`));
    wrap.append(s);
  }
  return wrap;
}

function chartShell(container, kind, opts) {
  injectCSS();
  const prop = `__lf${kind}`;
  if (container[prop]) container[prop].destroy();
  const root = el('div', `lf-root lf-${kind.toLowerCase()}`);
  if (opts.title) root.append(el('div', 'lf-title', opts.title));
  const keys = el('div');
  const stage = el('div', 'lf-stage');
  const canvas = el('canvas');
  canvas.setAttribute('role', 'img');
  stage.append(canvas);
  const legend = el('div', 'lf-legend');
  const note = el('div', 'lf-note');
  root.append(keys, stage, legend, note);
  container.append(root);
  return { root, keys, stage, canvas, legend, note, prop };
}
function chartLifecycle(container, shell, drawFn) {
  let rq = 0;
  let lastW = 0;
  const ro = typeof ResizeObserver === 'function' ? new ResizeObserver(() => {
    cancelAnimationFrame(rq);
    rq = requestAnimationFrame(() => { const w = Math.floor(shell.stage.clientWidth); if (w && w !== lastW) { lastW = w; drawFn(); } });
  }) : null;
  if (ro) ro.observe(shell.stage);
  lastW = Math.floor(shell.stage.clientWidth);
  drawFn();
  const api = {
    root: shell.root, canvas: shell.canvas,
    redraw: () => drawFn(),
    destroy() { if (ro) ro.disconnect(); shell.root.remove(); if (container[shell.prop] === api) container[shell.prop] = null; },
  };
  container[shell.prop] = api;
  return api;
}
function prepCanvas(canvas, W, H) {
  const dpr = Math.min(3, (hasDOM() && window.devicePixelRatio) || 1);
  canvas.width = Math.round(W * dpr); canvas.height = Math.round(H * dpr);
  canvas.style.height = `${H}px`;
  const ctx = canvas.getContext('2d');
  ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  return ctx;
}

/**
 * drawRouteTree(container, plays, {theme, title, maxHeight, note, animate})
 * All targeted routes from one origin (normalised to a right-side alignment), coloured by outcome,
 * with route-code legend chips (tap to isolate a route).
 */
export function drawRouteTree(container, plays, opts = {}) {
  const shell = chartShell(container, 'RouteTree', opts);
  const th = resolveTheme(opts.theme);
  applyVars(shell.root, th);
  const rows = (plays || []).map((p) => normalizeSpec(p)).filter((p) => p.k === 'P' && p.rt);
  const shapes = new Map();
  const items = rows.map((p, i) => {
    const depth = isNum(p.ay) ? clamp(p.ay, -8, 60) : DEFAULT_DEPTH[p.rt];
    const key = `${p.rt}|${Math.round(depth * 2) / 2}`;
    if (!shapes.has(key)) shapes.set(key, routeShape(p.rt, Math.round(depth * 2) / 2));
    return { p, code: p.rt, depth, out: outcomeOf(p), shape: shapes.get(key), j: jitter(i, 'rt') * 0.55 };
  }).sort((a, b) => OUT_ORDER[a.out] - OUT_ORDER[b.out]);
  const counts = { td: 0, catch: 0, inc: 0, int: 0 };
  const byCode = new Map();
  for (const it of items) {
    counts[it.out]++;
    const e = byCode.get(it.code) || { n: 0, td: 0, c: 0 };
    e.n++; if (it.out === 'td') e.td++; if (it.out === 'td' || it.out === 'catch') e.c++;
    byCode.set(it.code, e);
  }
  shell.keys.append(legendKeys(th, counts));
  let selected = null;
  const chips = [];
  [...byCode.entries()].sort((a, b) => b[1].n - a[1].n).forEach(([code, e]) => {
    const b = el('button', 'lf-chip'); b.type = 'button'; b.setAttribute('aria-pressed', 'false');
    b.append(el('b', null, ROUTE_NAMES[code] || code), el('span', 'lf-sub', `${e.n}${e.td ? ` · ${e.td} TD` : ''}`));
    b.title = `${code}: ${e.n} targets, ${e.c} catches, ${e.td} TD`;
    b.addEventListener('click', () => { selected = selected === code ? null : code; chips.forEach(([c2, el2]) => el2.setAttribute('aria-pressed', String(c2 === selected))); paint(1); });
    chips.push([code, b]); shell.legend.append(b);
  });
  shell.note.textContent = opts.note || 'Routes drawn from one origin as if aligned on the right side; depth = air yards at the target. Lines are schematic route shapes, not tracking.';
  shell.canvas.setAttribute('aria-label', `Route tree: ${items.length} targets; ${[...byCode.entries()].map(([c, e]) => `${c} ${e.n}`).join(', ')}`);
  let anim = 0;
  function paint(prog) {
    const W = Math.max(200, Math.floor(shell.stage.clientWidth || 360));
    let maxLat = 12, dMax = 15, dMin = -4;
    for (const it of items) { for (const [lat, d] of it.shape.pts) { maxLat = Math.max(maxLat, Math.abs(lat) + 2); } dMax = Math.max(dMax, it.depth + 3); dMin = Math.min(dMin, it.depth - 2); }
    maxLat = Math.min(maxLat, 24); dMax = Math.min(dMax, 50);
    const padT = 14, padB = 16;
    let s = W / (2 * maxLat);
    let H = (dMax - dMin) * s + padT + padB;
    const maxH = opts.maxHeight || 560;
    if (H > maxH) { s = (maxH - padT - padB) / (dMax - dMin); H = maxH; }
    const ctx = prepCanvas(shell.canvas, W, H);
    const X = (lat) => W / 2 + lat * s, Y = (d) => padT + (dMax - d) * s;
    ctx.fillStyle = th.ground; ctx.fillRect(0, 0, W, H);
    // depth grid
    ctx.font = `600 9.5px ${FONT}`; ctx.textBaseline = 'middle';
    for (let d = Math.ceil(dMin / 5) * 5; d <= dMax; d += 5) {
      ctx.beginPath(); ctx.moveTo(0, Y(d)); ctx.lineTo(W, Y(d)); ctx.strokeStyle = d === 0 ? th.los : d % 10 === 0 ? th.line10 : th.line; ctx.lineWidth = d === 0 ? 1.6 : 1; ctx.stroke();
      if (d !== 0) { ctx.fillStyle = th.faint; ctx.textAlign = 'left'; ctx.fillText(`${d}`, 6, Y(d) - 7); }
    }
    ctx.fillStyle = th.los; ctx.textAlign = 'left'; ctx.fillText('LOS', 6, Y(0) - 7);
    ctx.fillStyle = th.faint; ctx.textAlign = 'right'; ctx.fillText('OUTSIDE →', W - 6, Y(dMin) - 6); ctx.textAlign = 'left'; ctx.fillText('← INSIDE', 6, Y(dMin) - 6);
    const p1 = clamp(prog, 0, 1);
    for (const it of items) {
      const dim = selected && it.code !== selected;
      const col = th[it.out === 'td' ? 'td' : it.out === 'catch' ? 'catch' : it.out === 'int' ? 'int' : 'inc'];
      const pts = it.shape.pts; const n = Math.max(2, Math.ceil(pts.length * p1));
      ctx.save();
      ctx.globalAlpha = dim ? 0.07 : it.out === 'inc' ? 0.38 : it.out === 'td' ? 0.95 : 0.62;
      ctx.strokeStyle = col; ctx.lineWidth = it.out === 'td' ? 2.1 : 1.5; ctx.lineJoin = 'round'; ctx.lineCap = 'round';
      if (it.out === 'inc') ctx.setLineDash([3, 3]);
      ctx.beginPath();
      for (let i = 0; i < n && i < pts.length; i++) { const x = X(pts[i][0] + it.j), y = Y(pts[i][1]); if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y); }
      ctx.stroke(); ctx.setLineDash([]);
      if (p1 >= 1) drawMarker(ctx, th, it.out, X(it.shape.catch[0] + it.j), Y(it.shape.catch[1]), it.out === 'td' ? 3.6 : 2.6);
      ctx.restore();
    }
    // origin receiver
    ctx.beginPath(); ctx.arc(X(0), Y(-0.6), 5, 0, Math.PI * 2); ctx.fillStyle = th.focus; ctx.fill(); ctx.lineWidth = 2; ctx.strokeStyle = th.focusRing; ctx.stroke();
  }
  const reduced = opts.animate === false || prefersReduced();
  const draw = () => {
    cancelAnimationFrame(anim);
    if (reduced || !hasDOM()) { paint(1); return; }
    const t0 = performance.now();
    const f = (now) => { const p = easeOut((now - t0) / 750); paint(p); if (p < 1) anim = requestAnimationFrame(f); };
    anim = requestAnimationFrame(f);
  };
  let drawnOnce = false;
  const api = chartLifecycle(container, shell, () => { if (drawnOnce) paint(1); else { drawnOnce = true; draw(); } });
  api.select = (code) => { selected = code || null; chips.forEach(([c2, el2]) => el2.setAttribute('aria-pressed', String(c2 === selected))); paint(1); };
  return api;
}

const LANE_Y = { L: 41.6, M: MID, R: 11.7 };
const LANE_SPREAD = { L: 9, M: 3.4, R: 9 };

/**
 * drawTargetMap(container, plays, {theme, mode:'depth'|'redzone', title, maxHeight})
 * depth: targets by air yards (vertical) and pass-location third (L/M/R); redzone: catch spots on the field.
 */
export function drawTargetMap(container, plays, opts = {}) {
  const mode = opts.mode === 'redzone' ? 'redzone' : 'depth';
  const shell = chartShell(container, 'TargetMap', opts);
  const th = resolveTheme(opts.theme);
  applyVars(shell.root, th);
  let rows = (plays || []).map((p) => normalizeSpec(p)).filter((p) => p.k === 'P');
  if (mode === 'redzone') rows = rows.filter((p) => p.yl <= 20);
  const items = rows.map((p, i) => ({ p, out: outcomeOf(p), lane: p.pl || 'M', ay: isNum(p.ay) ? p.ay : null, jx: jitter(i, 'tx'), jy: jitter(i, 'ty') }))
    .filter((it) => it.ay != null).sort((a, b) => OUT_ORDER[a.out] - OUT_ORDER[b.out]);
  const counts = { td: 0, catch: 0, inc: 0, int: 0 };
  const lanes = { L: { n: 0, td: 0 }, M: { n: 0, td: 0 }, R: { n: 0, td: 0 } };
  for (const it of items) { counts[it.out]++; lanes[it.lane].n++; if (it.out === 'td') lanes[it.lane].td++; }
  shell.keys.append(legendKeys(th, counts));
  for (const ln of ['L', 'M', 'R']) {
    const c = el('span', 'lf-chip'); c.setAttribute('role', 'note');
    c.append(el('b', null, { L: 'Left', M: 'Middle', R: 'Right' }[ln]), el('span', 'lf-sub', `${lanes[ln].n} tgt${lanes[ln].td ? ` · ${lanes[ln].td} TD` : ''}`));
    shell.legend.append(c);
  }
  shell.note.textContent = opts.note || (mode === 'redzone'
    ? 'Red-zone targets: depth = LOS + air yards; side = pass-location third (left / middle / right), spread within the third for legibility.'
    : 'Each target at its air-yard depth; side = pass-location third, spread within the third for legibility.');
  shell.canvas.setAttribute('aria-label', `Target map (${mode}): ${items.length} targets, ${counts.td} touchdowns`);
  function paint() {
    const W = Math.max(200, Math.floor(shell.stage.clientWidth || 360));
    if (mode === 'redzone') {
      const view = staticViewFor('redzone', W, { x0: 86, orient: opts.orient, maxHeight: opts.maxHeight || 620 });
      const dpr = Math.min(3, (hasDOM() && window.devicePixelRatio) || 1);
      snapCam(view, dpr);
      const ctx = prepCanvas(shell.canvas, view.W, view.H);
      blitField(ctx, getFieldCache(th, view.o, view.s, dpr, true), view, th);
      ctx.beginPath(); lineXY(ctx, view, 90, 0, 90, WID); ctx.setLineDash([4, 4]); ctx.strokeStyle = th.fd; ctx.globalAlpha = 0.6; ctx.lineWidth = 1.2; ctx.stroke(); ctx.setLineDash([]); ctx.globalAlpha = 1;
      for (const it of items) {
        const x = Math.min(119.4, 110 - it.p.yl + it.ay), y = clamp(LANE_Y[it.lane] + it.jx * LANE_SPREAD[it.lane], 1.2, WID - 1.2);
        drawMarker(ctx, th, it.out, view.X(x, y), view.Y(x, y), it.out === 'td' ? 4.2 : 3.2);
      }
      return;
    }
    let dMin = -5, dMax = 20;
    for (const it of items) { dMin = Math.min(dMin, it.ay - 2); dMax = Math.max(dMax, it.ay + 3); }
    dMax = Math.min(dMax, 60);
    const padT = 26, padB = 12;
    const H = clamp(W * 0.95, 260, opts.maxHeight || 520);
    const sy = (H - padT - padB) / (dMax - dMin);
    const ctx = prepCanvas(shell.canvas, W, H);
    ctx.fillStyle = th.ground; ctx.fillRect(0, 0, W, H);
    const Y = (d) => padT + (dMax - d) * sy;
    const laneX = { L: W / 6, M: W / 2, R: (5 * W) / 6 };
    ctx.font = `600 9.5px ${FONT}`; ctx.textBaseline = 'middle';
    for (let d = Math.ceil(dMin / 5) * 5; d <= dMax; d += 5) {
      ctx.beginPath(); ctx.moveTo(0, Y(d)); ctx.lineTo(W, Y(d)); ctx.strokeStyle = d === 0 ? th.los : d % 10 === 0 ? th.line10 : th.line; ctx.lineWidth = d === 0 ? 1.6 : 1; ctx.stroke();
      if (d !== 0) { ctx.fillStyle = th.faint; ctx.textAlign = 'left'; ctx.fillText(`${d}`, 6, Y(d) - 7); }
    }
    ctx.fillStyle = th.los; ctx.textAlign = 'left'; ctx.fillText('LOS', 6, Y(0) - 7);
    ctx.setLineDash([2, 4]); ctx.strokeStyle = th.line10; ctx.lineWidth = 1;
    ctx.beginPath(); ctx.moveTo(W / 3, padT - 6); ctx.lineTo(W / 3, H); ctx.moveTo((2 * W) / 3, padT - 6); ctx.lineTo((2 * W) / 3, H); ctx.stroke(); ctx.setLineDash([]);
    ctx.textAlign = 'center'; ctx.fillStyle = th.dim; ctx.font = `650 9.5px ${FONT}`;
    for (const ln of ['L', 'M', 'R']) ctx.fillText(`${{ L: 'LEFT', M: 'MIDDLE', R: 'RIGHT' }[ln]}`, laneX[ln], 12);
    for (const it of items) {
      const x = laneX[it.lane] + it.jx * W * 0.13, y = Y(it.ay + it.jy * 0.3);
      drawMarker(ctx, th, it.out, x, y, it.out === 'td' ? 4.4 : 3.3);
    }
  }
  return chartLifecycle(container, shell, paint);
}

/**
 * drawHeat(container, plays, {theme, kind:'targets'|'carries', title, points})
 * Red-zone heat (yardline_100 <= 20) on a red-zone field view, with TD markers.
 */
export function drawHeat(container, plays, opts = {}) {
  const kind = opts.kind === 'carries' ? 'carries' : 'targets';
  const shell = chartShell(container, 'Heat', opts);
  const th = resolveTheme(opts.theme);
  applyVars(shell.root, th);
  const rows = (plays || []).map((p) => normalizeSpec(p)).filter((p) => p.yl <= 20 && (kind === 'targets' ? p.k === 'P' && isNum(p.ay) : p.k === 'R'));
  const pts = rows.map((p, i) => {
    if (kind === 'targets') return { x: Math.min(119.4, 110 - p.yl + p.ay), y: LANE_Y[p.pl || 'M'], sx: 2.1, sy: p.pl === 'M' || !p.pl ? 3.2 : 5.4, out: outcomeOf(p), j: jitter(i, 'h') };
    return { x: 110 - p.yl + 0.6, y: MID + GAP_Y[p.gap] * 2.4, sx: 1.6, sy: 2.2, out: p.td ? 'td' : 'catch', j: jitter(i, 'h') };
  });
  const nTD = pts.filter((q) => q.out === 'td').length;
  const sw = el('span', 'lf-key');
  const grad = el('span', 'lf-grad');
  const stops = th.heat.map((c, i) => `rgba(${c[0]},${c[1]},${c[2]},${Math.max(0.15, c[3])}) ${Math.round((i / (th.heat.length - 1)) * 100)}%`).join(',');
  grad.style.background = `linear-gradient(90deg,${stops})`;
  sw.append(el('span', null, 'fewer'), grad, el('span', null, 'more'));
  const k2 = el('span', 'lf-key'); const d2 = el('span', 'lf-sw lf-d'); d2.style.background = th.td; k2.append(d2, el('span', null, `TD ${nTD}`));
  const keys = el('div', 'lf-keys'); keys.append(sw, k2); shell.keys.append(keys);
  const c1 = el('span', 'lf-chip'); c1.append(el('b', null, `${pts.length}`), el('span', 'lf-sub', kind === 'targets' ? 'red-zone targets' : 'red-zone carries'));
  shell.legend.append(c1);
  shell.note.textContent = opts.note || (kind === 'targets'
    ? 'Density of red-zone target spots (LOS + air yards). Side comes from pass location thirds only, so lateral spread is deliberately wide.'
    : 'Density of red-zone carries by snap spot and run gap.');
  shell.canvas.setAttribute('aria-label', `Red-zone ${kind} heat: ${pts.length} plays, ${nTD} touchdowns`);
  function paint() {
    const W = Math.max(200, Math.floor(shell.stage.clientWidth || 360));
    const view = staticViewFor('redzone', W, { x0: 86, orient: opts.orient, maxHeight: opts.maxHeight || 620 });
    const dpr = Math.min(3, (hasDOM() && window.devicePixelRatio) || 1);
    snapCam(view, dpr);
    const ctx = prepCanvas(shell.canvas, view.W, view.H);
    blitField(ctx, getFieldCache(th, view.o, view.s, dpr, true), view, th);
    // density grid (0.5 yd cells) over x 86..120, y 0..53.3
    const cell = 0.5, x0 = 86, nx = Math.round((120 - x0) / cell), ny = Math.round(WID / cell);
    const g = new Float32Array(nx * ny);
    for (const q of pts) {
      const ix0 = Math.max(0, Math.floor((q.x - 3 * q.sx - x0) / cell)), ix1 = Math.min(nx - 1, Math.ceil((q.x + 3 * q.sx - x0) / cell));
      const iy0 = Math.max(0, Math.floor((q.y - 3 * q.sy) / cell)), iy1 = Math.min(ny - 1, Math.ceil((q.y + 3 * q.sy) / cell));
      for (let ix = ix0; ix <= ix1; ix++) {
        const dx = (x0 + (ix + 0.5) * cell - q.x) / q.sx;
        for (let iy = iy0; iy <= iy1; iy++) { const dy = ((iy + 0.5) * cell - q.y) / q.sy; g[ix * ny + iy] += Math.exp(-0.5 * (dx * dx + dy * dy)); }
      }
    }
    let mx = 0; for (let i = 0; i < g.length; i++) mx = Math.max(mx, g[i]);
    if (mx > 0 && hasDOM()) {
      // paint into an offscreen image oriented like the view, then scale up smoothly
      const vert = view.o === 'v';
      const iw = vert ? ny : nx, ih = vert ? nx : ny;
      const off = document.createElement('canvas'); off.width = iw; off.height = ih;
      const octx = off.getContext('2d'); const img = octx.createImageData(iw, ih);
      const stopsC = th.heat;
      for (let ix = 0; ix < nx; ix++) for (let iy = 0; iy < ny; iy++) {
        const v = g[ix * ny + iy] / mx; if (v <= 0.02) continue;
        const f = clamp(v, 0, 1) * (stopsC.length - 1), i0 = Math.floor(f), i1 = Math.min(stopsC.length - 1, i0 + 1), u = f - i0;
        const a = stopsC[i0], b = stopsC[i1];
        const px = vert ? (ny - 1 - iy) : ix, py = vert ? (nx - 1 - ix) : (ny - 1 - iy);
        const o4 = (py * iw + px) * 4;
        img.data[o4] = lerp(a[0], b[0], u); img.data[o4 + 1] = lerp(a[1], b[1], u); img.data[o4 + 2] = lerp(a[2], b[2], u);
        img.data[o4 + 3] = 255 * lerp(a[3], b[3], u) * smooth(v / 0.12);
      }
      octx.putImageData(img, 0, 0);
      const ax = view.X(x0, WID), ay = view.Y(x0, WID), bx = view.X(120, 0), by = view.Y(120, 0);
      ctx.save(); ctx.imageSmoothingEnabled = true; if ('imageSmoothingQuality' in ctx) ctx.imageSmoothingQuality = 'high';
      ctx.drawImage(off, Math.min(ax, bx), Math.min(ay, by), Math.abs(bx - ax), Math.abs(by - ay));
      ctx.restore();
    }
    if (opts.points !== false) {
      for (const q of pts) {
        if (q.out !== 'td') continue;
        const y = clamp(q.y + q.j * (q.sy * 0.9), 1.2, WID - 1.2);
        drawMarker(ctx, th, 'td', view.X(q.x, y), view.Y(q.x, y), 3.6);
      }
    }
  }
  return chartLifecycle(container, shell, paint);
}
