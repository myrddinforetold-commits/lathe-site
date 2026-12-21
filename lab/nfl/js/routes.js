/*
 * Lathe Sports — route geometry (dependency-free ES module).
 *
 * Field coordinates are yards: x 0..120 (end zones included, the offence always
 * attacks +x, offensive goal line x = 110), y 0..53.3 (the offence's LEFT
 * sideline is y = 53.3, its right sideline y = 0). Pass location "L" means the
 * ball went to y > 26.65.
 *
 * Every canonical route code is a function
 *     ROUTES[code](x, y, depth, side, speed, extra) -> RoutePath
 * where (x, y) is the receiver's alignment, depth is the catch depth in yards
 * past the line of scrimmage (PlaySpec "ay"), side is the receiver's OUTSIDE
 * sideline ('L' = toward y 53.3, 'R' = toward y 0) and speed is top speed in
 * yd/s. extra = { los, pl, catchY, wait, v0 }.
 *
 * A RoutePath is time-parameterised: it holds a dense polyline, the time at each
 * point (stems accelerate, cuts decelerate by curvature), samples every 0.1 s,
 * and the catch point/time. The catch point always sits exactly at x = los + depth
 * and, when pl is given, inside that pass-location band.
 */

export const FIELD = Object.freeze({ LEN: 120, WID: 53.3, GOAL: 110, MID: 26.65, HASH_R: 23.58, HASH_L: 29.72 });

export const ROUTE_CODES = Object.freeze([
  'HITCH', 'OUT', 'DEEP_OUT', 'SLANT', 'IN', 'CROSS', 'POST', 'CORNER',
  'GO', 'FLAT', 'SWING', 'SCREEN', 'ANGLE', 'WHEEL', 'OTHER',
]);

export const ROUTE_NAMES = Object.freeze({
  HITCH: 'Hitch', OUT: 'Out', DEEP_OUT: 'Deep out', SLANT: 'Slant', IN: 'In / dig',
  CROSS: 'Crosser', POST: 'Post', CORNER: 'Corner', GO: 'Go / fade', FLAT: 'Flat',
  SWING: 'Swing', SCREEN: 'Screen', ANGLE: 'Angle', WHEEL: 'Wheel', OTHER: 'Other',
  SEAM: 'Seam', CHECK: 'Check-down',
});

/** Typical catch depth (yards past the LOS) used when a PlaySpec has no ay. */
export const DEFAULT_DEPTH = Object.freeze({
  HITCH: 6, OUT: 6, DEEP_OUT: 14, SLANT: 6, IN: 11, CROSS: 4, POST: 18, CORNER: 16,
  GO: 24, FLAT: 1, SWING: -1, SCREEN: -2, ANGLE: 4, WHEEL: 14, OTHER: 8, SEAM: 15, CHECK: 1,
});

/** Lateral bands for pass_location (catch y must land inside). */
export const PL_BANDS = Object.freeze({ L: [31.6, 51.7], M: [23.0, 30.3], R: [1.6, 21.7] });

/** Routes whose final break is toward the receiver's own sideline (or straight). */
export const OUTSIDE_BREAK = new Set(['OUT', 'DEEP_OUT', 'CORNER', 'FLAT', 'SWING', 'WHEEL', 'GO', 'HITCH', 'SCREEN', 'OTHER', 'SEAM', 'CHECK']);
/** Routes that break toward the middle / across the formation. */
export const INSIDE_BREAK = new Set(['SLANT', 'IN', 'POST', 'ANGLE', 'CROSS']);

export const TOP_SPEED = Object.freeze({ WR: 9.3, TE: 8.5, RB: 9.0, FB: 7.8, QB: 7.8 });

export const SAMPLE_DT = 0.1;

const X_MAX = 119.5;
const Y_MIN = 1.0;
const Y_MAX = FIELD.WID - 1.0;

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const isNum = (v) => typeof v === 'number' && Number.isFinite(v);
const cyc = (y) => clamp(y, Y_MIN, Y_MAX);
/** keep v on side `dir` of base, between minD and maxD yards away */
function clampDir(v, base, dir, minD, maxD) {
  let d = (v - base) * dir;
  d = clamp(d, minD, Math.max(minD, maxD));
  return base + d * dir;
}
const around = (v, c, dev) => clamp(v, c - dev, c + dev);

function extend(W, fromX, fromY, toX, toY, len) {
  const dx = toX - fromX, dy = toY - fromY, n = Math.hypot(dx, dy) || 1;
  W.push({ x: Math.min(X_MAX, toX + (dx / n) * len), y: cyc(toY + (dy / n) * len) });
}

/* ------------------------------------------------------------------ */
/* Waypoints per route. r = fillet radius at the vertex, c = catch.    */
/* ------------------------------------------------------------------ */
function waypoints(code, x0, y0, D, side, o) {
  const L = o.los;
  const out = side === 'L' ? 1 : -1;
  const ins = -out;
  const xc = Math.min(L + D, X_MAX - 0.2);
  const want = isNum(o.catchY) ? o.catchY : null;
  const has = want != null;
  const back = x0 < L - 2.2; // aligned in the backfield
  const W = [{ x: x0, y: y0 }];
  let ycat;

  switch (code) {
    case 'HITCH': {
      if (D < 0.5) return waypoints('SCREEN', x0, y0, D, side, o);
      const top = Math.max(xc + 1.1, L + 1.7, x0 + 1.5);
      ycat = has ? around(want, y0, 4) : y0 + ins * 0.7;
      W.push({ x: top, y: y0 + (ycat - y0) * 0.35, r: 0 });
      W.push({ x: xc, y: ycat, c: 1 });
      W.push({ x: xc - 0.6, y: cyc(ycat + ins * 0.25) });
      break;
    }
    case 'OUT': {
      const quick = D <= 3;
      const brk = quick ? Math.max(L + 1.6, xc + 0.3, x0 + 1.2) : Math.max(xc + 0.3, x0 + 1.2);
      const yb = y0 + ins * 0.25;
      W.push({ x: brk, y: yb, r: quick ? 1.4 : 0.45 });
      ycat = has ? want : yb + out * 5;
      ycat = cyc(clampDir(ycat, yb, out, 2.0, 16));
      W.push({ x: xc, y: ycat, c: 1 });
      W.push({ x: xc - 0.3, y: cyc(ycat + out * 3) });
      break;
    }
    case 'DEEP_OUT': {
      const brk = Math.max(xc + 1.6, x0 + 2);
      W.push({ x: brk, y: y0 + ins * 0.3, r: 0.5 });
      ycat = has ? want : y0 + out * 4.5;
      ycat = cyc(clampDir(ycat, y0, out, 1.4, 14));
      W.push({ x: xc, y: ycat, c: 1 });
      W.push({ x: xc - 0.7, y: cyc(ycat + out * 2) });
      break;
    }
    case 'SLANT': {
      let stemX = back ? L + 0.4 : clamp(L + 1.6, x0 + 0.8, Math.max(x0 + 0.8, xc - 1.2));
      if (stemX > xc - 0.5) stemX = Math.min(stemX, xc - 0.5);
      const sy = y0 + out * 0.25;
      W.push({ x: stemX, y: sy, r: 1.8 });
      const dx = Math.max(1, xc - stemX);
      ycat = has ? want : y0 + ins * dx * 0.95;
      ycat = cyc(clampDir(ycat, y0, ins, Math.min(1.5, dx * 0.4), dx * 2.4 + 2));
      W.push({ x: xc, y: ycat, c: 1 });
      extend(W, stemX, sy, xc, ycat, 3.5);
      break;
    }
    case 'IN': {
      const brk = Math.max(xc + 0.35, x0 + 1);
      const sy = y0 + out * 0.4;
      W.push({ x: brk, y: sy, r: 0.55 });
      ycat = has ? want : y0 + ins * 6;
      ycat = cyc(clampDir(ycat, sy, ins, 2.5, 34));
      W.push({ x: xc, y: ycat, c: 1 });
      W.push({ x: Math.min(X_MAX, xc + 0.2), y: cyc(ycat + ins * 4.5) });
      break;
    }
    case 'CROSS': {
      let dir = ins;
      if (has && Math.abs(want - y0) > 2) dir = Math.sign(want - y0);
      if (D <= 7) {
        const p1x = Math.max(xc, x0 + 0.6);
        W.push({ x: p1x, y: y0 + dir * 3.2, r: 1.8 });
        ycat = has ? want : y0 + dir * 12;
        ycat = cyc(clampDir(ycat, y0, dir, 4.5, 44));
        W.push({ x: xc, y: ycat, c: 1 });
        W.push({ x: Math.min(X_MAX, xc + 0.9), y: cyc(ycat + dir * 5.5) });
      } else {
        const sx = Math.max(Math.min(L + 5, xc - 2), x0 + 1);
        W.push({ x: sx, y: y0 + dir * 0.8, r: 2.2 });
        ycat = has ? want : y0 + dir * 14;
        ycat = cyc(clampDir(ycat, y0, dir, 5, 44));
        W.push({ x: xc, y: ycat, c: 1 });
        W.push({ x: Math.min(X_MAX, xc + 1.6), y: cyc(ycat + dir * 5.5) });
      }
      break;
    }
    case 'POST': {
      const stem = D >= 10 ? Math.min(D - 5, 12) : Math.max(D * 0.5, 2);
      const sx = Math.min(Math.max(L + stem, x0 + 1), xc - 0.8);
      const sy = y0 + out * 0.3;
      W.push({ x: sx, y: sy, r: 2.4 });
      const dx = Math.max(1, xc - sx);
      ycat = has ? want : y0 + ins * dx * 0.85;
      ycat = cyc(clampDir(ycat, y0, ins, 0.8, dx * 1.9 + 2));
      W.push({ x: xc, y: ycat, c: 1 });
      extend(W, sx, sy, xc, ycat, 3.5);
      break;
    }
    case 'CORNER': {
      const stem = D >= 10 ? Math.min(D - 5.5, 11.5) : Math.max(D * 0.5, 2);
      const sx = Math.min(Math.max(L + stem, x0 + 1), xc - 0.8);
      const sy = y0 + ins * 0.5;
      W.push({ x: sx, y: sy, r: 2.0 });
      const dx = Math.max(1, xc - sx);
      ycat = has ? want : y0 + out * dx * 0.9;
      ycat = clamp(clampDir(ycat, y0, out, 1.2, dx * 1.9 + 2), 1.4, FIELD.WID - 1.4);
      W.push({ x: xc, y: ycat, c: 1 });
      extend(W, sx, sy, xc, ycat, 2.5);
      break;
    }
    case 'SEAM':
    case 'GO': {
      const rel = Math.min(L + 3, Math.max(x0 + 1.5, xc - 1));
      ycat = has ? want : y0 + out * (code === 'SEAM' ? 0.6 : 1.2);
      ycat = clamp(around(ycat, y0, 10), 2.4, FIELD.WID - 2.4);
      W.push({ x: rel, y: y0 + (ycat - y0) * 0.45 + out * 0.3, r: 3 });
      W.push({ x: xc, y: ycat, c: 1 });
      W.push({ x: Math.min(X_MAX, xc + 4), y: cyc(ycat + (ycat - y0) * 0.05) });
      break;
    }
    case 'CHECK':
    case 'FLAT': {
      const midX = x0 + (xc - x0) * 0.75;
      W.push({ x: midX, y: y0 + out * 2.6, r: 1.6 });
      ycat = has ? want : y0 + out * 7.5;
      ycat = cyc(clampDir(ycat, y0, out, 3.5, 24));
      W.push({ x: xc, y: ycat, c: 1 });
      W.push({ x: Math.min(X_MAX, xc + 1.6), y: cyc(ycat + out * 2.5) });
      break;
    }
    case 'SWING': {
      if (back) {
        W.push({ x: x0 - 0.6, y: y0 + out * 1.8, r: 1.6 });
        W.push({ x: Math.min(x0 - 0.3, xc - 0.6), y: y0 + out * 4.6, r: 2.4 });
      } else {
        W.push({ x: x0 - 0.8, y: y0 + out * 1.2, r: 1.0 });
      }
      ycat = has ? want : y0 + out * (back ? 8 : 4);
      ycat = cyc(clampDir(ycat, y0, out, back ? 4.5 : 2.0, 26));
      W.push({ x: xc, y: ycat, c: 1 });
      W.push({ x: Math.min(X_MAX, xc + 2.5), y: cyc(ycat + out * 1.5) });
      break;
    }
    case 'SCREEN': {
      if (back) {
        W.push({ x: x0 + 0.8, y: y0 + out * 0.6 });
        W.push({ x: Math.min(L - 1.2, xc - 0.3), y: y0 + out * 4.0, r: 1.5 });
        ycat = has ? want : y0 + out * 5.5;
        ycat = cyc(clampDir(ycat, y0, out, 2, 22));
      } else {
        ycat = has ? want : y0 + ins * 1.8;
        ycat = cyc(around(ycat, y0, 9));
      }
      W.push({ x: xc, y: ycat, c: 1 });
      W.push({ x: Math.min(X_MAX, xc + 3), y: cyc(ycat + (ycat - y0) * 0.25) });
      break;
    }
    case 'ANGLE': {
      const p1 = { x: back ? Math.max(x0 + 1.2, L + 0.6) : x0 + 2.2, y: y0 + out * 3.4, r: 0.35 };
      if (p1.x > xc - 1) p1.x = xc - 1;
      W.push(p1);
      ycat = has ? want : y0 + ins * 1.5;
      ycat = cyc(clampDir(ycat, p1.y, ins, 2.5, 22));
      W.push({ x: xc, y: ycat, c: 1 });
      extend(W, p1.x, p1.y, xc, ycat, 2.5);
      break;
    }
    case 'WHEEL': {
      const flatY = y0 + out * 4.5;
      W.push({ x: back ? x0 + 1.0 : x0 + 0.8, y: cyc(flatY), r: 2.0 });
      const upY = clamp(y0 + out * 7.2, 2.4, FIELD.WID - 2.4);
      const upX = Math.min(Math.max(L + 2, x0 + 2.5), xc - 1.5);
      W.push({ x: upX, y: upY, r: 2.6 });
      ycat = has ? want : upY + out * 0.6;
      ycat = clamp(around(ycat, upY, 6), 2.2, FIELD.WID - 2.2);
      W.push({ x: xc, y: ycat, c: 1 });
      W.push({ x: Math.min(X_MAX, xc + 3.5), y: ycat });
      break;
    }
    case 'OTHER':
    default: {
      ycat = has ? want : y0 + ins * 1.2;
      const mx = Math.min(Math.max(x0 + 1, L + Math.max(1, D * 0.55)), Math.max(x0 + 1, xc - 0.5));
      W.push({ x: mx, y: y0 + (ycat - y0) * 0.35, r: 1.2 });
      W.push({ x: xc, y: ycat, c: 1 });
      W.push({ x: xc - 0.3, y: cyc(ycat + (ycat - y0) * 0.08) });
      break;
    }
  }
  for (const p of W) { if (!p.c) { p.x = Math.min(p.x, X_MAX); p.y = cyc(p.y); } }
  return W;
}

/* ------------------------------------------------------------------ */
/* Geometry helpers                                                    */
/* ------------------------------------------------------------------ */

/** Round the vertices that carry a radius r with a quadratic arc. */
export function fillet(W) {
  const out = [{ x: W[0].x, y: W[0].y, c: !!W[0].c }];
  for (let i = 1; i < W.length - 1; i++) {
    const P = W[i], A = W[i - 1], B = W[i + 1];
    const r = P.r || 0;
    if (r <= 0 || P.c) { out.push({ x: P.x, y: P.y, c: !!P.c }); continue; }
    let ux = A.x - P.x, uy = A.y - P.y; const la = Math.hypot(ux, uy);
    let vx = B.x - P.x, vy = B.y - P.y; const lb = Math.hypot(vx, vy);
    if (la < 1e-6 || lb < 1e-6) { out.push({ x: P.x, y: P.y }); continue; }
    ux /= la; uy /= la; vx /= lb; vy /= lb;
    const theta = Math.acos(clamp(ux * vx + uy * vy, -1, 1));
    if (theta > Math.PI - 0.02 || theta < 0.05) { out.push({ x: P.x, y: P.y }); continue; }
    let d = r / Math.tan(theta / 2);
    d = Math.min(d, 0.45 * la, 0.45 * lb);
    const t1x = P.x + ux * d, t1y = P.y + uy * d, t2x = P.x + vx * d, t2y = P.y + vy * d;
    const n = Math.max(3, Math.ceil((Math.PI - theta) / 0.14));
    for (let k = 0; k <= n; k++) {
      const s = k / n, a = (1 - s) * (1 - s), b = 2 * (1 - s) * s, c = s * s;
      out.push({ x: a * t1x + b * P.x + c * t2x, y: a * t1y + b * P.y + c * t2y });
    }
  }
  const Z = W[W.length - 1];
  out.push({ x: Z.x, y: Z.y, c: !!Z.c });
  return out;
}

function densify(F, step = 0.25) {
  const xs = [F[0].x], ys = [F[0].y];
  let ci = F[0].c ? 0 : -1;
  for (let i = 1; i < F.length; i++) {
    const a = F[i - 1], b = F[i];
    const d = Math.hypot(b.x - a.x, b.y - a.y);
    if (d < 1e-4) { if (b.c) ci = xs.length - 1; continue; }
    const n = Math.max(1, Math.ceil(d / step));
    for (let k = 1; k <= n; k++) {
      xs.push(a.x + ((b.x - a.x) * k) / n);
      ys.push(a.y + ((b.y - a.y) * k) / n);
    }
    if (b.c) ci = xs.length - 1;
  }
  return { xs, ys, ci };
}

/**
 * Time-parameterise a dense polyline. Speed is limited by acceleration from the
 * start (v0), by lateral grip in curves (v <= sqrt(aLat / curvature)) and by
 * deceleration into cuts and into vEnd (if given).
 */
function timeParam(xs, ys, o) {
  const n = xs.length;
  const vmax = o.speed || 9;
  const a0 = o.accel ?? 10.5, dec = o.decel ?? 13, aLat = o.aLat ?? 18, vmin = o.vmin ?? 1.1;
  const s = new Float64Array(n);
  for (let i = 1; i < n; i++) s[i] = s[i - 1] + Math.hypot(xs[i] - xs[i - 1], ys[i] - ys[i - 1]);
  const vl = new Float64Array(n).fill(vmax);
  const h = 0.6;
  for (let i = 1; i < n - 1; i++) {
    let b = i - 1; while (b > 0 && s[i] - s[b] < h) b--;
    let f = i + 1; while (f < n - 1 && s[f] - s[i] < h) f++;
    const ax = xs[i] - xs[b], ay = ys[i] - ys[b], bx = xs[f] - xs[i], by = ys[f] - ys[i];
    const la = Math.hypot(ax, ay), lb = Math.hypot(bx, by);
    if (la < 1e-6 || lb < 1e-6) continue;
    const phi = Math.acos(clamp((ax * bx + ay * by) / (la * lb), -1, 1));
    if (phi < 1e-3) continue;
    const kappa = phi / ((la + lb) / 2);
    vl[i] = clamp(Math.sqrt(aLat / kappa), vmin, vmax);
  }
  const v = new Float64Array(n);
  v[0] = clamp(o.v0 || 0, 0, vmax);
  for (let i = 1; i < n; i++) {
    const ds = s[i] - s[i - 1];
    const acc = a0 * Math.max(0.06, 1 - v[i - 1] / vmax);
    v[i] = Math.min(vl[i], Math.sqrt(v[i - 1] * v[i - 1] + 2 * acc * ds));
  }
  if (isNum(o.vEnd)) v[n - 1] = Math.min(v[n - 1], o.vEnd);
  for (let i = n - 2; i >= 0; i--) {
    const ds = s[i + 1] - s[i];
    v[i] = Math.min(v[i], Math.sqrt(v[i + 1] * v[i + 1] + 2 * dec * ds));
  }
  if (!(o.v0 > 0)) v[0] = 0;
  const t = new Float64Array(n);
  t[0] = o.wait || 0;
  for (let i = 1; i < n; i++) {
    const ds = s[i] - s[i - 1];
    t[i] = t[i - 1] + ds / Math.max((v[i - 1] + v[i]) / 2, 0.35);
  }
  return { s, v, t };
}

const DRIFT_TAU = 0.45;

function makePath(code, xs, ys, ci, tp) {
  const n = xs.length;
  const { s, v, t } = tp;
  const T = t[n - 1];
  const tCatch = ci >= 0 ? t[ci] : T;
  const ex = n > 1 ? xs[n - 1] - xs[n - 2] : 1, ey = n > 1 ? ys[n - 1] - ys[n - 2] : 0;
  const en = Math.hypot(ex, ey) || 1;
  const vEnd = v[n - 1];
  const path = {
    code,
    xs, ys, ss: s, ts: t, vs: v, ci,
    sCatch: ci >= 0 ? s[ci] : s[n - 1],
    tCatch,
    catch: ci >= 0 ? { x: xs[ci], y: ys[ci] } : { x: xs[n - 1], y: ys[n - 1] },
    start: { x: xs[0], y: ys[0] },
    end: { x: xs[n - 1], y: ys[n - 1] },
    T,
    vEnd,
    dirEnd: { x: ex / en, y: ey / en },
    length: s[n - 1],
    dt: SAMPLE_DT,
    samples: null,
    /** position at time t (writes into out). Past the end it drifts to a stop. */
    at(time, out = { x: 0, y: 0 }) {
      if (time <= t[0]) { out.x = xs[0]; out.y = ys[0]; return out; }
      if (time >= T) {
        const k = vEnd * DRIFT_TAU * (1 - Math.exp(-(time - T) / DRIFT_TAU));
        out.x = Math.min(X_MAX + 0.3, xs[n - 1] + path.dirEnd.x * k);
        out.y = clamp(ys[n - 1] + path.dirEnd.y * k, 0.3, FIELD.WID - 0.3);
        return out;
      }
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= time) lo = m; else hi = m; }
      const f = (time - t[lo]) / Math.max(1e-9, t[hi] - t[lo]);
      out.x = xs[lo] + (xs[hi] - xs[lo]) * f;
      out.y = ys[lo] + (ys[hi] - ys[lo]) * f;
      return out;
    },
    /** speed (yd/s) at time t */
    speedAt(time) {
      if (time <= t[0]) return v[0];
      if (time >= T) return vEnd * Math.exp(-(time - T) / DRIFT_TAU);
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= time) lo = m; else hi = m; }
      const f = (time - t[lo]) / Math.max(1e-9, t[hi] - t[lo]);
      return v[lo] + (v[hi] - v[lo]) * f;
    },
    /** unit direction of travel at time t */
    dirAt(time) {
      let i;
      if (time >= T) i = n - 1;
      else if (time <= t[0]) i = 1;
      else {
        let lo = 0, hi = n - 1;
        while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= time) lo = m; else hi = m; }
        i = hi;
      }
      i = clamp(i, 1, n - 1);
      const dx = xs[i] - xs[i - 1], dy = ys[i] - ys[i - 1], d = Math.hypot(dx, dy) || 1;
      return { x: dx / d, y: dy / d };
    },
    /** index of the last dense point reached at time t (for drawing trails) */
    indexAt(time) {
      if (time <= t[0]) return 0;
      if (time >= T) return n - 1;
      let lo = 0, hi = n - 1;
      while (hi - lo > 1) { const m = (lo + hi) >> 1; if (t[m] <= time) lo = m; else hi = m; }
      return lo;
    },
  };
  // 0.1 s samples (the canonical timeline): [[t, x, y], ...]
  const samples = [];
  const tmp = { x: 0, y: 0 };
  for (let k = 0; k * SAMPLE_DT <= T + 1e-9; k++) {
    const tt = k * SAMPLE_DT;
    path.at(tt, tmp);
    samples.push([+tt.toFixed(2), +tmp.x.toFixed(3), +tmp.y.toFixed(3)]);
  }
  if (samples.length && samples[samples.length - 1][0] < T - 1e-6) {
    samples.push([+T.toFixed(3), +xs[n - 1].toFixed(3), +ys[n - 1].toFixed(3)]);
  }
  path.samples = samples;
  return path;
}

/**
 * Build a time-parameterised path through arbitrary waypoints
 * [{x, y, r?, c?}, ...] (used for YAC runs, carries, blocks).
 * opts: speed, v0, vEnd, wait, accel, decel, aLat.
 */
export function pathFromWaypoints(W, opts = {}) {
  const F = fillet(W);
  const { xs, ys, ci } = densify(F, opts.step || 0.25);
  if (xs.length < 2) { xs.push(xs[0] + 1e-3); ys.push(ys[0]); }
  const tp = timeParam(xs, ys, opts);
  return makePath(opts.code || 'PATH', xs, ys, ci, tp);
}

/** Natural catch y for a route from an alignment, then clamp into the pl band. */
export function catchYFor(code, x0, y0, depth, side, los, pl) {
  const W = waypoints(code, x0, y0, depth, side, { los, catchY: null });
  const c = W.find((p) => p.c) || W[W.length - 1];
  if (!pl || !PL_BANDS[pl]) return c.y;
  const [lo, hi] = PL_BANDS[pl];
  return clamp(c.y, lo, hi);
}

/**
 * routePath(code, {x, y, depth, side, speed, los, pl, catchY, wait, v0})
 * -> RoutePath (see header). depth defaults to DEFAULT_DEPTH[code].
 */
export function routePath(code, opts = {}) {
  const C = String(code || 'OTHER').toUpperCase();
  const known = ROUTE_CODES.includes(C) || C === 'SEAM' || C === 'CHECK';
  const rc = known ? C : 'OTHER';
  const x0 = isNum(opts.x) ? opts.x : 99.4;
  const y0 = isNum(opts.y) ? opts.y : FIELD.MID;
  const los = isNum(opts.los) ? opts.los : x0 + 0.6;
  const depth = isNum(opts.depth) ? opts.depth : DEFAULT_DEPTH[rc] ?? 8;
  const side = opts.side === 'R' ? 'R' : opts.side === 'L' ? 'L' : y0 >= FIELD.MID ? 'L' : 'R';
  let catchY = isNum(opts.catchY) ? opts.catchY : null;
  if (catchY == null && opts.pl && PL_BANDS[opts.pl]) catchY = catchYFor(rc, x0, y0, depth, side, los, opts.pl);
  const W = waypoints(rc, x0, y0, depth, side, { los, catchY });
  const F = fillet(W);
  const { xs, ys, ci } = densify(F, 0.25);
  const tp = timeParam(xs, ys, {
    speed: opts.speed || TOP_SPEED.WR,
    v0: opts.v0 || 0,
    wait: opts.wait || 0,
    aLat: opts.aLat,
  });
  const p = makePath(rc, xs, ys, ci, tp);
  p.waypoints = W;
  p.depth = depth;
  p.side = side;
  p.los = los;
  return p;
}

/** ROUTES[code](x, y, depth, side, speed, extra) — the spec's function form. */
export const ROUTES = Object.freeze(Object.fromEntries(
  [...ROUTE_CODES, 'SEAM', 'CHECK'].map((c) => [c, (x, y, depth, side, speed, extra = {}) =>
    routePath(c, { ...extra, x, y, depth, side, speed })]),
));

/**
 * Route shape for a route tree: a receiver aligned at the origin on the RIGHT
 * side of the formation (outside = screen right), depth = air yards.
 * Returns {pts:[[lateral, depth], ...] (lateral + = outside), catch:[lat, depth]}.
 */
export function routeShape(code, depth, opts = {}) {
  const los = 60;
  const y0 = FIELD.MID;
  const p = routePath(code, { x: los - 0.6, y: y0, los, depth, side: 'R', speed: opts.speed || 9 });
  const pts = [];
  const last = p.ci >= 0 ? p.ci : p.xs.length - 1;
  const step = Math.max(1, Math.floor(last / 48));
  for (let i = 0; i < last; i += step) pts.push([y0 - p.ys[i], p.xs[i] - los]);
  pts.push([y0 - p.ys[last], p.xs[last] - los]);
  return { pts, catch: [y0 - p.catch.y, p.catch.x - los], tCatch: p.tCatch };
}
