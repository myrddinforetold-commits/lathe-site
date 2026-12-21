// Lathe Sports share card for a finished simulated game.
// Draws the final score, each team's yardage, the win-probability line, game leaders and touchdown scorers
// onto a 1200 x 1500 canvas (4:5, which X and most feeds show uncropped) and returns it as a PNG blob.
// Plain data in, no app state: app.js builds the data with shareData() in buildGamePage.

// dark, like the app itself: page, panels, ink, secondary ink, dim ink, rules, accent; the winning score in the
// scoreboard's gold
const C = {
  paper: '#16181A', white: '#1D2023', graphite: '#F3F2EE', steel: '#A9AEB5', steelL: '#6E747C',
  rule: '#2C3035', ruleStrong: '#3A3E44', blue: '#A3B4F5',
};
const BAND = '#0E0F11', GOLD = '#E8C15A';
export const SHARE_W = 1200;
export const SHARE_H = 1500;
const W = SHARE_W, H = SHARE_H, PAD = 64;
const SANS = "Geist, system-ui, -apple-system, 'Segoe UI', sans-serif";
const MONO = "'Geist Mono', ui-monospace, 'SF Mono', Menlo, monospace";
const MARK = 'M30 48V18H44V34H86V48Z'; // the Lathe mark: this shape plus its mirror about y = 50

const font = (w, px, fam = SANS) => `${w} ${px}px ${fam}`;

export async function shareFontsReady() {
  if (!document.fonts || !document.fonts.load) return;
  const want = ['400 30px Geist', '500 30px Geist', '600 30px Geist', "400 20px 'Geist Mono'", "500 20px 'Geist Mono'"];
  const sample = 'Lathe Sports 0123456789 Final, yards';
  await Promise.race([
    Promise.all(want.map((f) => document.fonts.load(f, sample).catch(() => null))),
    new Promise((r) => setTimeout(r, 3000)),
  ]);
}

function drawMark(ctx, x, top, h, color) {
  const s = h / 64; const p = new Path2D(MARK);
  ctx.save(); ctx.fillStyle = color;
  ctx.translate(x - 30 * s, top - 18 * s); ctx.scale(s, s);
  ctx.fill(p); ctx.translate(0, 100); ctx.scale(1, -1); ctx.fill(p);
  ctx.restore();
}

// "Lathe Sports" lockup, as on lathesports.com: mark, "Lathe" semibold, "Sports" regular in a lighter tone.
function drawLockup(ctx, x, midY, em, ink, soft) {
  const markH = 0.94 * em, markW = 0.8225 * em;
  drawMark(ctx, x, midY - markH / 2, markH, ink);
  let cx = x + markW + 0.36 * em;
  ctx.textBaseline = 'middle'; ctx.textAlign = 'left';
  ctx.font = font(600, em); ctx.fillStyle = ink; ctx.fillText('Lathe', cx, midY + em * 0.04);
  cx += ctx.measureText('Lathe').width + 0.26 * em;
  ctx.font = font(400, em); ctx.fillStyle = soft; ctx.fillText('Sports', cx, midY + em * 0.04);
}

function fit(ctx, s, maxW) {
  s = String(s ?? '');
  if (!maxW || ctx.measureText(s).width <= maxW) return s;
  while (s.length > 1 && ctx.measureText(`${s}…`).width > maxW) s = s.slice(0, -1);
  return `${s.trimEnd()}…`;
}
function text(ctx, s, x, y, { f = font(400, 24), color = C.graphite, align = 'left', base = 'alphabetic', maxW = 0 } = {}) {
  ctx.font = f; ctx.fillStyle = color; ctx.textAlign = align; ctx.textBaseline = base;
  const t = fit(ctx, s, maxW); ctx.fillText(t, x, y); return ctx.measureText(t).width;
}
// wrap into at most `lines` lines; returns the y after the last line
function wrap(ctx, s, x, y, maxW, lh, lines, opt) {
  ctx.font = opt.f; const words = String(s).split(' '); const out = []; let cur = '';
  for (const w of words) {
    const t = cur ? `${cur} ${w}` : w;
    if (ctx.measureText(t).width > maxW && cur) { out.push(cur); cur = w; } else cur = t;
  }
  if (cur) out.push(cur);
  const keep = out.slice(0, lines);
  if (out.length > lines) keep[lines - 1] = `${keep[lines - 1]} ${out.slice(lines).join(' ')}`;
  keep.forEach((l, i) => text(ctx, l, x, y + i * lh, { ...opt, maxW }));
  return y + (keep.length - 1) * lh;
}
function rrect(ctx, x, y, w, h, r) {
  ctx.beginPath(); ctx.moveTo(x + r, y); ctx.arcTo(x + w, y, x + w, y + h, r); ctx.arcTo(x + w, y + h, x, y + h, r);
  ctx.arcTo(x, y + h, x, y, r); ctx.arcTo(x, y, x + w, y, r); ctx.closePath();
}
// very dark team colours (navy) disappear on a dark panel: lighten them for the chart fill
function lift(hex) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return hex;
  const n = parseInt(m[1], 16), r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
  const lum = (0.2126 * r + 0.7152 * g + 0.0722 * b) / 255; if (lum > 0.18) return hex;
  const k = 0.45, mix = (c) => Math.round(c + (255 - c) * k);
  return '#' + [mix(r), mix(g), mix(b)].map((c) => c.toString(16).padStart(2, '0')).join('');
}
function hexA(hex, a) {
  const m = /^#?([0-9a-f]{6})$/i.exec(hex || ''); if (!m) return `rgba(91,97,106,${a})`;
  const n = parseInt(m[1], 16); return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${a})`;
}

/**
 * d = {
 *   away, home: { abbr, name, short, bg, fg, score, yds, py, ry, to },
 *   status: 'Final' | 'Final, overtime', winner: abbr | null, venue, kicker: 'NFL 2026, week 15',
 *   wp: [[seconds elapsed, home win probability], ...], tEnd: seconds, ot: bool,
 *   leaders: { [abbr]: { passing: {name, line}|null, rushing, receiving } },
 *   tds: { [abbr]: ['Kelce 2', 'Pacheco', ...] },
 *   seedLine: 'Seed 482913', url: 'lathesports.com/lab/nfl/ne-kc',
 *   credit: 'Data: nflverse, FTN Data via nflverse',
 * }
 */
export function drawShareCard(canvas, d) {
  canvas.width = W; canvas.height = H;
  const ctx = canvas.getContext('2d');
  ctx.fillStyle = C.paper; ctx.fillRect(0, 0, W, H);

  // ---- band: lockup, and a plain statement that this is a simulation
  ctx.fillStyle = BAND; ctx.fillRect(0, 0, W, 112);
  ctx.fillStyle = C.rule; ctx.fillRect(0, 111, W, 1);
  drawLockup(ctx, PAD, 56, 40, C.graphite, C.steel);
  text(ctx, 'Simulated game', W - PAD, 50, { f: font(500, 26), color: C.graphite, align: 'right' });
  text(ctx, d.kicker || '', W - PAD, 84, { f: font(400, 20, MONO), color: C.steel, align: 'right' });

  // ---- status line
  let y = 172;
  text(ctx, d.status || 'Final', PAD, y, { f: font(600, 34), color: C.graphite });
  if (d.venue) text(ctx, d.venue, W - PAD, y, { f: font(400, 22, MONO), color: C.steel, align: 'right', maxW: 600 });

  // ---- scorebug: away on top, home below, as a broadcast shows it
  y = 198; const rowH = 128, flagW = 160;
  for (const t of [d.away, d.home]) {
    ctx.fillStyle = C.white; rrect(ctx, PAD, y, W - 2 * PAD, rowH, 6); ctx.fill();
    ctx.save(); rrect(ctx, PAD, y, W - 2 * PAD, rowH, 6); ctx.clip();
    ctx.fillStyle = t.bg; ctx.fillRect(PAD, y, flagW, rowH); ctx.restore();
    text(ctx, t.abbr, PAD + flagW / 2, y + rowH / 2 + 2, { f: font(600, 50), color: t.fg, align: 'center', base: 'middle' });
    const nx = PAD + flagW + 30, scoreR = W - PAD - 46;
    ctx.font = font(600, 88); const sw = ctx.measureText(String(t.score)).width;
    const nameMax = scoreR - sw - 36 - nx;
    text(ctx, t.name, nx, y + 56, { f: font(600, 38), color: C.graphite, maxW: nameMax });
    const sub = `${t.yds} yards (${t.py} passing, ${t.ry} rushing), ${t.to} turnover${t.to === 1 ? '' : 's'}`;
    text(ctx, sub, nx, y + 98, { f: font(400, 24), color: C.steel, maxW: nameMax });
    const win = d.winner === t.abbr;
    text(ctx, String(t.score), scoreR, y + rowH / 2 + 4, { f: font(600, 88), color: win ? GOLD : (!d.winner ? C.graphite : C.steelL), align: 'right', base: 'middle' });
    if (win) { // pointer at the winner's score
      const tx = W - PAD - 34, ty = y + rowH / 2;
      ctx.fillStyle = C.blue; ctx.beginPath(); ctx.moveTo(tx, ty); ctx.lineTo(tx + 18, ty - 13); ctx.lineTo(tx + 18, ty + 13); ctx.closePath(); ctx.fill();
    }
    y += rowH + 12;
  }

  // ---- win probability
  y = 516;
  text(ctx, 'Win probability', PAD, y + 30, { f: font(600, 30), color: C.graphite });
  text(ctx, `${d.home.abbr} at the top, ${d.away.abbr} at the bottom`, W - PAD, y + 30, { f: font(400, 20, MONO), color: C.steel, align: 'right' });
  const box = { x: PAD, y: y + 52, w: W - 2 * PAD, h: 262 };
  ctx.fillStyle = C.white; rrect(ctx, box.x, box.y, box.w, box.h, 6); ctx.fill();
  const cx0 = box.x + 76, cx1 = box.x + box.w - 24, cy0 = box.y + 22, cy1 = box.y + box.h - 58;
  const tEnd = Math.max(3600, d.tEnd || 3600);
  const X = (t) => cx0 + (cx1 - cx0) * Math.min(1, Math.max(0, t / tEnd));
  const Y = (p) => cy1 - (cy1 - cy0) * Math.min(1, Math.max(0, p));
  // quarter boundaries and labels
  const qs = [0, 900, 1800, 2700, 3600]; if (tEnd > 3600) qs.push(tEnd);
  ctx.strokeStyle = C.rule; ctx.lineWidth = 2;
  qs.slice(1, -1).forEach((t) => { ctx.beginPath(); ctx.moveTo(X(t), cy0); ctx.lineTo(X(t), cy1); ctx.stroke(); });
  const qlab = ['1st', '2nd', '3rd', '4th', 'OT'];
  for (let i = 0; i < qs.length - 1; i++) text(ctx, qlab[i], (X(qs[i]) + X(qs[i + 1])) / 2, cy1 + 38, { f: font(400, 20, MONO), color: C.steel, align: 'center' });
  // team labels on the left edge
  text(ctx, d.home.abbr, box.x + 24, cy0 + 8, { f: font(600, 24), color: C.graphite, base: 'middle' });
  text(ctx, '50%', box.x + 24, Y(0.5), { f: font(400, 18, MONO), color: C.steel, base: 'middle' });
  text(ctx, d.away.abbr, box.x + 24, cy1 - 8, { f: font(600, 24), color: C.graphite, base: 'middle' });
  // area either side of 50%, then the line
  const pts = (d.wp || []).filter((p) => Number.isFinite(p[0]) && Number.isFinite(p[1]));
  if (pts.length > 1) {
    const band = (above, color) => {
      ctx.save(); ctx.beginPath();
      if (above) ctx.rect(cx0, cy0 - 2, cx1 - cx0, Y(0.5) - cy0 + 2); else ctx.rect(cx0, Y(0.5), cx1 - cx0, cy1 - Y(0.5) + 2);
      ctx.clip(); ctx.beginPath(); ctx.moveTo(X(pts[0][0]), Y(0.5));
      for (const [t, p] of pts) ctx.lineTo(X(t), Y(p));
      ctx.lineTo(X(pts[pts.length - 1][0]), Y(0.5)); ctx.closePath(); ctx.fillStyle = color; ctx.fill(); ctx.restore();
    };
    band(true, hexA(lift(d.home.bg), 0.42)); band(false, hexA(lift(d.away.bg), 0.42));
    ctx.setLineDash([6, 6]); ctx.strokeStyle = C.ruleStrong; ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(cx0, Y(0.5)); ctx.lineTo(cx1, Y(0.5)); ctx.stroke(); ctx.setLineDash([]);
    ctx.strokeStyle = C.graphite; ctx.lineWidth = 3.5; ctx.lineJoin = 'round';
    ctx.beginPath(); pts.forEach(([t, p], i) => (i ? ctx.lineTo(X(t), Y(p)) : ctx.moveTo(X(t), Y(p)))); ctx.stroke();
  }

  // ---- leaders and touchdowns, one column per team (away left, home right)
  y = 878;
  text(ctx, 'Game leaders', PAD, y, { f: font(600, 30), color: C.graphite });
  const colW = (W - 2 * PAD - 48) / 2;
  [d.away, d.home].forEach((t, k) => {
    const x = PAD + k * (colW + 48); let yy = y + 32;
    ctx.fillStyle = t.bg; rrect(ctx, x, yy, 64, 36, 4); ctx.fill();
    text(ctx, t.abbr, x + 32, yy + 19, { f: font(600, 20), color: t.fg, align: 'center', base: 'middle' });
    text(ctx, t.short || t.name, x + 80, yy + 19, { f: font(600, 26), color: C.graphite, base: 'middle', maxW: colW - 80 });
    yy += 36;
    const L = (d.leaders && d.leaders[t.abbr]) || {};
    for (const [label, row] of [['Passing', L.passing], ['Rushing', L.rushing], ['Receiving', L.receiving]]) {
      yy += 40; text(ctx, label, x, yy, { f: font(400, 20, MONO), color: C.steel });
      yy += 36; text(ctx, row ? row.name : 'None', x, yy, { f: font(600, 30), color: row ? C.graphite : C.steelL, maxW: colW });
      yy += 33; if (row) text(ctx, row.line, x, yy, { f: font(400, 25), color: C.steel, maxW: colW });
    }
    yy += 40; text(ctx, 'Touchdowns', x, yy, { f: font(400, 20, MONO), color: C.steel });
    const tds = (d.tds && d.tds[t.abbr]) || [];
    yy += 36; wrap(ctx, tds.length ? tds.join(', ') : 'None', x, yy, colW, 34, 2, { f: font(500, 26), color: tds.length ? C.graphite : C.steelL });
  });

  // ---- footer: what this is, how to replay it, where the data came from
  const fy = 1390;
  ctx.fillStyle = C.ruleStrong; ctx.fillRect(PAD, fy, W - 2 * PAD, 2);
  text(ctx, 'A simulation, not the real result.', PAD, fy + 46, { f: font(500, 24), color: C.graphite });
  text(ctx, d.credit || '', PAD, fy + 82, { f: font(400, 18, MONO), color: C.steel, maxW: 560 });
  text(ctx, d.url || '', W - PAD, fy + 46, { f: font(600, 24), color: C.blue, align: 'right' });
  text(ctx, d.seedLine || '', W - PAD, fy + 82, { f: font(400, 18, MONO), color: C.steel, align: 'right', maxW: 500 });
  return canvas;
}

export async function shareCardBlob(d) {
  await shareFontsReady();
  const c = drawShareCard(document.createElement('canvas'), d);
  return new Promise((res, rej) => c.toBlob((b) => (b ? res(b) : rej(new Error('The image could not be made'))), 'image/png'));
}
