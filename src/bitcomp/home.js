// The home page's two scroll-driven pictures, borrowed from the first Bitcomp site: one billion BCU as 1,000 cubes,
// and how a job is checked. Built into /b/home.js (with /b/door.js, sharing three.js) by src/bitcomp/build-door.mjs.
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';

gsap.registerPlugin(ScrollTrigger);
ScrollTrigger.config({ ignoreMobileResize: true });
const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const clamp01 = (x) => Math.min(1, Math.max(0, x));
const easeIO = (t) => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const isMobile = () => innerWidth < 760;
function mulberry32(a) {
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}
function hasGL() {
  try { const c = document.createElement('canvas'); return !!(c.getContext('webgl2') || c.getContext('webgl')); }
  catch (e) { return false; }
}
const GL = hasGL();

function supplyScene(canvas) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  const dpr = Math.min(devicePixelRatio || 1, 1.75);
  renderer.setPixelRatio(dpr); renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.05;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 300);
  const key = new THREE.DirectionalLight(0xfff1d6, 2.2); key.position.set(-10, 18, 14); scene.add(key);
  const mintL = new THREE.PointLight(0xdfe9ff, 46, 60); mintL.position.set(14, -6, 8); scene.add(mintL);
  const goldL = new THREE.PointLight(0xf0c25a, 0, 40); scene.add(goldL);
  scene.add(new THREE.AmbientLight(0x26262a, 1));

  const geo = new RoundedBoxGeometry(0.84, 0.84, 0.84, 2, 0.1);
  const mats = {
    o: new THREE.MeshStandardMaterial({ color: 0xf0c25a, metalness: 1, roughness: 0.24, emissive: 0x6a4a0a, emissiveIntensity: 0 }),
    d: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.05, roughness: 0.3, emissive: 0x2e2e2e, emissiveIntensity: 0 }),
    l: new THREE.MeshStandardMaterial({ color: 0x8b93a1, metalness: 0.8, roughness: 0.28, emissive: 0x2a3140, emissiveIntensity: 0 }),
    g: new THREE.MeshStandardMaterial({ color: 0x6fe3b0, metalness: 0.5, roughness: 0.3, emissive: 0x2fbf86, emissiveIntensity: 0 }),
  };
  const group = new THREE.Group(); scene.add(group);
  const rnd = mulberry32(5);
  // k0 offsets the grid slots, so a set can fill the slots another set leaves free.
  const make = (kind, n, y0, k0 = 0) => {
    const mesh = new THREE.InstancedMesh(geo, mats[kind], n);
    const data = [];
    for (let k = 0; k < n; k++) {
      const kk = k + k0, layer = (kk / 100) | 0, x = kk % 10, z = ((kk / 10) | 0) % 10;
      const grid = new THREE.Vector3(x - 4.5, y0 + layer - 4.5, z - 4.5);
      const dir = new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize();
      const scatter = dir.multiplyScalar(10 + rnd() * 16); scatter.y *= 0.7;
      // keep the loose cubes off the words on the left and the totals below: fold those cubes back to the right and up,
      // so the cloud stays even instead of piling into a wall at the edge
      if (scatter.x < -4) scatter.x = -4 + (-4 - scatter.x);
      if (scatter.y < -6) scatter.y = -6 + (-6 - scatter.y) * 0.8;
      const rq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), rnd() * Math.PI * 2);
      data.push({ grid, scatter, rq, layer, delay: clamp01(scatter.length() / 26) * 0.3 + rnd() * 0.1 });
      if (kind === 'd') mesh.setColorAt(k, new THREE.Color(((k / 2) | 0) % 2 ? 0xf2f2f2 : 0xc4c6ca));
    }
    mesh.instanceMatrix.setUsage(THREE.DynamicDrawUsage);
    group.add(mesh); return { mesh, data, kind };
  };
  // Top two layers: 191 opening-window cubes and, in the last 9 slots, the genesis pool.
  const sets = [make('o', 191, 8), make('g', 9, 8, 191), make('d', 700, 1), make('l', 100, 0)];

  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), id = new THREE.Quaternion();
  let p = 0, time = 0, last = performance.now() / 1000, mx = 0, cmx = 0;
  canvas.parentElement.addEventListener('pointermove', (e) => { mx = (e.clientX / innerWidth) * 2 - 1; }, { passive: true });
  const phase = (pp) => (pp < 0.4 ? 0 : pp < 0.52 ? 1 : pp < 0.64 ? 2 : pp < 0.76 ? 3 : 4);

  // On a phone the words sit on top and the cube takes the room that is left under them, above the register
  // button: its centre and size come from where the words end.
  const copy = canvas.parentElement.querySelector('.supply-copy');
  let mobY = -5.5, mobS = 0.66;
  const layout = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix();
    if (!copy || innerWidth >= 1060) { mobY = -5.5; mobS = Math.min(0.66, cam.aspect * 0.86); canvas.parentElement.style.removeProperty('--copy-end'); return; }
    const top = copy.getBoundingClientRect().bottom - canvas.getBoundingClientRect().top + (innerWidth <= 700 ? 30 : 6); // on a phone, room for the open step's second line
    const phone = innerWidth <= 700;
    const bottom = h - (phone ? 150 : 84); // on a phone the four totals sit under the cube, two to a row
    const worldH = 2 * 42.1 * Math.tan((cam.fov * Math.PI) / 360);
    // the block opens upwards more than downwards (the top layers lift by up to 5 cubes), so on a phone it is sized for its
    // opened height and sits low enough that the lifted layers stay clear of the words above it
    mobS = Math.max(0.3, Math.min(0.66, cam.aspect * 0.86, (((bottom - top) / h) * worldH) / (phone ? 22 : 19)));
    mobY = (0.5 - (top + bottom) / 2 / h) * worldH + 1.2 - (phone ? 2.2 * mobS : 0);
    canvas.parentElement.style.setProperty('--copy-end', Math.round(top - 8) + 'px');
  };
  new ResizeObserver(layout).observe(canvas); if (copy) new ResizeObserver(layout).observe(copy); layout();

  const draw = () => {
    const now = performance.now() / 1000; time += Math.min(0.05, now - last); last = now;
    const a = clamp01((p - 0.02) / 0.36);
    const G = easeIO(clamp01((p - 0.4) / 0.1)), S = easeIO(clamp01((p - 0.52) / 0.1)), P = easeIO(clamp01((p - 0.64) / 0.1)), V = easeIO(clamp01((p - 0.76) / 0.14));
    for (const set of sets) {
      set.data.forEach((d, i) => {
        const t = easeIO(clamp01((a - d.delay) / 0.6));
        pos.lerpVectors(d.scatter, d.grid, t);
        if (set.kind === 'o') { pos.y += G * 2.6; pos.x -= G * 0.4; }
        if (set.kind === 'd') pos.y += S * (d.layer - 3) * 0.42;
        if (set.kind === 'g') { pos.y += P * 5.2; pos.z += P * 1.2; }
        if (set.kind === 'l') { pos.y -= V * 2.6; pos.x += V * 0.4; }
        if (t < 1) { const wob = (1 - t); pos.y += Math.sin(time * 0.8 + i) * 0.4 * wob; }
        quat.slerpQuaternions(d.rq, id, t);
        scl.setScalar(0.35 + 0.65 * t);
        m4.compose(pos, quat, scl); set.mesh.setMatrixAt(i, m4);
      });
      set.mesh.instanceMatrix.needsUpdate = true;
    }
    const ph = phase(p);
    mats.o.emissiveIntensity += ((ph === 1 ? 1.6 : 0.25 * G) - mats.o.emissiveIntensity) * 0.08;
    mats.d.emissiveIntensity += ((ph === 2 ? 0.9 : 0) - mats.d.emissiveIntensity) * 0.08;
    mats.g.emissiveIntensity += ((ph === 3 ? 2.4 : 0.15) - mats.g.emissiveIntensity) * 0.08;
    mats.l.emissiveIntensity += ((ph === 4 ? 2.2 : 0) - mats.l.emissiveIntensity) * 0.08;
    goldL.intensity += ((ph === 1 ? 90 : 10) - goldL.intensity) * 0.06; goldL.position.set(-2, 10, 8);
    cmx += (mx - cmx) * 0.04;
    const mob = innerWidth < 1060;
    group.rotation.set(0.38 + (1 - a) * 0.4, -0.7 + p * 1.9 + time * 0.05 + cmx * 0.25, 0);
    group.position.set(mob ? 0 : 7, mob ? mobY : 0.9, 0);
    group.scale.setScalar(mob ? mobS : 0.88);
    cam.position.set(0, 3, 42); cam.lookAt(0, 0, 0);
    renderer.render(scene, cam);
  };
  let running = false;
  return {
    set(v) { p = v; }, phase,
    start() { if (running) return; running = true; last = performance.now() / 1000; renderer.setAnimationLoop(draw); },
    stop() { if (!running) return; running = false; renderer.setAnimationLoop(null); },
    still() { p = 1; time = 0; draw(); },
  };
}

/* ---------------------------------------------------------------- proof of compute: scroll-driven illustration */

function proofSequence() {
  const svg = $('#proofSvg'); if (!svg) return null;
  const NS = 'http://www.w3.org/2000/svg';
  const el = (tag, attrs, parent = svg) => { const e = document.createElementNS(NS, tag); for (const k in attrs) e.setAttribute(k, attrs[k]); parent.appendChild(e); return e; };
  const defs = el('defs', {});
  const f = el('filter', { id: 'pg', x: '-50%', y: '-50%', width: '200%', height: '200%' }, defs);
  el('feGaussianBlur', { stdDeviation: '5', result: 'b' }, f);
  const fm = el('feMerge', {}, f); el('feMergeNode', { in: 'b' }, fm); el('feMergeNode', { in: 'SourceGraphic' }, fm);

  const C = { x: 400, y: 312 }, R = 250, N = 8, BAD = 5, CHECK = 2;
  el('ellipse', { cx: C.x, cy: C.y, rx: R, ry: R * 0.84, fill: 'none', stroke: '#2A2A2A', 'stroke-dasharray': '2 8' });
  el('circle', { cx: C.x, cy: C.y, r: 120, fill: 'none', stroke: '#1F1F1F' });
  const nodes = [];
  for (let k = 0; k < N; k++) {
    const ang = -Math.PI / 2 + (k * Math.PI * 2) / N;
    nodes.push({ x: C.x + Math.cos(ang) * R, y: C.y + Math.sin(ang) * R * 0.84 });
  }
  const lines = nodes.map((n) => el('line', { x1: C.x, y1: C.y, x2: n.x, y2: n.y, stroke: '#2A2A2A', 'stroke-width': 1.5 }));
  const flows = nodes.map((n, k) => el('line', { x1: C.x, y1: C.y, x2: n.x, y2: n.y, stroke: k === BAD ? '#FF6F5E' : '#F0C25A', 'stroke-width': 2, 'stroke-dasharray': '4 10', opacity: 0, filter: 'url(#pg)' }));

  const core = el('g', { transform: `translate(${C.x} ${C.y})` });
  const coreBox = el('rect', { x: -66, y: -66, width: 132, height: 132, rx: 26, fill: '#0E0E0E', stroke: '#3A3A3A', 'stroke-width': 1.5 }, core);
  const mark = el('use', { href: '#bk', x: -24, y: -44, width: 48, height: 48, fill: '#F0C25A', filter: 'url(#pg)' }, core);
  el('text', { y: 34, 'text-anchor': 'middle', fill: '#F2F2F2', 'font-size': 14, 'font-weight': 600, 'font-family': 'Geist, sans-serif' }, core).textContent = 'AI job';
  void mark;

  const status = ['Providers lock a deposit', 'Work goes out to 8 GPUs', '7 of 8 fingerprints match', 'Spot-check confirms the mismatch', 'Deposit and the day\'s work forfeited', '7 honest providers paid in BCU'];
  const statusEls = status.map((s, i) => {
    const t = el('text', { x: C.x, y: C.y + 104, 'text-anchor': 'middle', fill: i === 4 ? '#FF6F5E' : i === 5 ? '#6FE3B0' : '#8A8A8A', 'font-size': 15, 'font-family': 'Geist, sans-serif', opacity: i ? 0 : 1 });
    t.textContent = s; return t;
  });

  const shards = nodes.map(() => el('rect', { x: C.x - 5, y: C.y - 5, width: 10, height: 10, rx: 2, fill: '#F0C25A', opacity: 0, filter: 'url(#pg)' }));
  const travel = nodes.map((n, k) => el('circle', { cx: n.x, cy: n.y, r: 5, fill: k === BAD ? '#FF6F5E' : '#6FE3B0', opacity: 0, filter: 'url(#pg)' }));
  const coins = nodes.map((n, k) => (k === BAD ? null : el('circle', { cx: C.x, cy: C.y, r: 7, fill: '#F0C25A', stroke: '#FFE7AE', opacity: 0, filter: 'url(#pg)' })));

  const ng = nodes.map((n, k) => {
    const g = el('g', { transform: `translate(${n.x} ${n.y})` });
    const body = el('rect', { x: -48, y: -32, width: 96, height: 64, rx: 14, fill: '#0A0A0A', stroke: '#3A3A3A', 'stroke-width': 1.5 }, g);
    el('text', { x: -34, y: -9, fill: '#8A8A8A', 'font-size': 12, 'font-family': 'Geist, sans-serif' }, g).textContent = 'GPU ' + (k + 1);
    el('rect', { x: -34, y: 6, width: 68, height: 6, rx: 3, fill: '#2A2A2A' }, g);
    const bar = el('rect', { x: -34, y: 6, width: 68, height: 6, rx: 3, fill: k === BAD ? '#FF6F5E' : '#F0C25A', transform: 'scale(0 1)', 'transform-origin': '-34 0' }, g);
    bar.style.transformBox = 'view-box';
    const tick = el('g', { transform: 'translate(34 -17)', opacity: 0 }, g);
    el('circle', { r: 9, fill: '#6FE3B0' }, tick);
    el('path', { d: 'M-4 0 l3 3 l5 -6', fill: 'none', stroke: '#000000', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, tick);
    const cross = el('g', { transform: 'translate(34 -17)', opacity: 0 }, g);
    el('circle', { r: 9, fill: '#FF6F5E' }, cross);
    el('path', { d: 'M-3.5 -3.5 l7 7 M3.5 -3.5 l-7 7', stroke: '#000000', 'stroke-width': 2, 'stroke-linecap': 'round' }, cross);
    const dep = el('g', { transform: 'translate(0 48)' }, g);
    const depIn = el('g', { opacity: 0 }, dep);
    el('rect', { x: -40, y: -12, width: 80, height: 24, rx: 12, fill: 'rgba(240,194,90,.14)', stroke: '#F0C25A' }, depIn);
    el('text', { y: 4, 'text-anchor': 'middle', fill: '#F0C25A', 'font-size': 11, 'font-weight': 600, 'font-family': 'Geist, sans-serif' }, depIn).textContent = 'Deposit';
    const hex = ['a3f9c2', 'a3f9c2', 'a3f9c2', 'a3f9c2', 'a3f9c2', '9e00b7', 'a3f9c2', 'a3f9c2'][k];
    const fp = el('text', { y: -44, 'text-anchor': 'middle', fill: k === BAD ? '#FF6F5E' : '#6FE3B0', 'font-size': 13, 'font-family': 'Geist Mono, monospace', 'font-weight': 900, opacity: 0 }, g);
    fp.textContent = hex;
    const paid = el('text', { y: -44, 'text-anchor': 'middle', fill: '#F0C25A', 'font-size': 13, 'font-weight': 600, 'font-family': 'Geist, sans-serif', opacity: 0 }, g);
    paid.textContent = '+ BCU';
    return { g, body, bar, tick, cross, depIn, fp, paid };
  });
  const frags = Array.from({ length: 10 }, () => el('rect', { x: nodes[BAD].x - 4, y: nodes[BAD].y + 44, width: 8, height: 8, rx: 1.5, fill: '#F0C25A', opacity: 0 }));
  const scan = el('circle', { cx: C.x, cy: C.y, r: 64, fill: 'rgba(111,227,176,.06)', stroke: '#6FE3B0', 'stroke-width': 2, 'stroke-dasharray': '6 6', opacity: 0, filter: 'url(#pg)' });

  const tl = gsap.timeline({ paused: true, defaults: { ease: 'power2.inOut' } });
  const swap = (i, at) => tl.to(statusEls.filter((_, j) => j !== i), { opacity: 0, duration: 0.15 }, at).to(statusEls[i], { opacity: 1, duration: 0.2 }, at + 0.1);
  // deposit
  tl.to(ng.map((n) => n.depIn), { opacity: 1, duration: 0.3, stagger: 0.06 }, 0.1)
    .fromTo(ng.map((n) => n.depIn), { scale: 0.4, transformOrigin: '50% 50%' }, { scale: 1, duration: 0.4, stagger: 0.06, ease: 'back.out(2)' }, 0.1)
    .to(ng.map((n) => n.body), { attr: { stroke: '#3F7C68' }, duration: 0.4, stagger: 0.05 }, 0.1);
  // work goes out
  swap(1, 1.2);
  tl.to(shards, { opacity: 1, duration: 0.1 }, 1.2)
    .to(shards, { attr: { x: (i) => nodes[i].x - 5, y: (i) => nodes[i].y - 5 }, duration: 0.8, stagger: 0.04, ease: 'power3.in' }, 1.25)
    .to(shards, { opacity: 0, duration: 0.15, stagger: 0.04 }, 2.0)
    .to(flows, { opacity: 0.85, duration: 0.3 }, 1.25)
    .to(flows, { attr: { 'stroke-dashoffset': -60 }, duration: 1.6, ease: 'none' }, 1.25)
    .to(ng.map((n) => n.bar), { attr: { transform: 'scale(1 1)' }, duration: 1.0, stagger: 0.05, ease: 'none' }, 1.6);
  // fingerprints come back
  swap(2, 2.8);
  tl.to(flows, { opacity: 0.15, duration: 0.3 }, 2.8)
    .to(ng.map((n) => n.fp), { opacity: 1, duration: 0.3, stagger: 0.04 }, 2.8)
    .to(travel, { opacity: 1, duration: 0.1 }, 3.0)
    .to(travel, { attr: { cx: C.x, cy: C.y }, duration: 0.7, stagger: 0.04, ease: 'power3.in' }, 3.05)
    .to(travel, { opacity: 0, duration: 0.1, stagger: 0.04 }, 3.7)
    .to(ng.filter((_, k) => k !== BAD).map((n) => n.tick), { opacity: 1, duration: 0.2, stagger: 0.03 }, 3.8)
    .to(ng[BAD].body, { attr: { stroke: '#FF6F5E' }, duration: 0.2 }, 3.9)
    .to(coreBox, { attr: { stroke: '#6FE3B0' }, duration: 0.2 }, 3.75);
  // spot-check: one honest node, then the mismatch
  swap(3, 4.4);
  tl.to(scan, { opacity: 1, duration: 0.2 }, 4.4)
    .to(scan, { attr: { cx: nodes[CHECK].x, cy: nodes[CHECK].y }, duration: 0.6 }, 4.45)
    .to(ng[CHECK].body, { attr: { stroke: '#6FE3B0' }, duration: 0.2 }, 5.0)
    .to(scan, { attr: { cx: nodes[BAD].x, cy: nodes[BAD].y, stroke: '#FF6F5E' }, duration: 0.7 }, 5.15)
    .to(ng[BAD].cross, { opacity: 1, duration: 0.2 }, 5.8)
    .to(scan, { opacity: 0, duration: 0.2 }, 5.95);
  // penalty
  swap(4, 6.0);
  tl.to(ng[BAD].depIn, { opacity: 0, duration: 0.15 }, 6.05)
    .to(frags, { opacity: 1, duration: 0.05 }, 6.05)
    .to(frags, { attr: { x: (i) => nodes[BAD].x - 4 + Math.cos(i * 0.63) * (50 + (i % 3) * 20), y: (i) => nodes[BAD].y + 44 + Math.sin(i * 0.63) * (40 + (i % 4) * 16) }, rotation: (i) => i * 47, opacity: 0, duration: 0.8, ease: 'power3.out' }, 6.1)
    .to(ng[BAD].g, { opacity: 0.22, duration: 0.5 }, 6.4)
    .to([lines[BAD], flows[BAD]], { opacity: 0.08, duration: 0.4 }, 6.4);
  // paid
  swap(5, 7.2);
  const honest = coins.map((c, k) => [c, k]).filter(([c]) => c);
  tl.to(honest.map(([c]) => c), { opacity: 1, duration: 0.1 }, 7.2)
    .to(honest.map(([c]) => c), { attr: { cx: (i) => nodes[honest[i][1]].x, cy: (i) => nodes[honest[i][1]].y }, duration: 0.7, stagger: 0.04, ease: 'power2.out' }, 7.25)
    .to(honest.map(([c]) => c), { opacity: 0, duration: 0.15, stagger: 0.04 }, 7.9)
    .to(honest.map(([, k]) => ng[k].fp), { opacity: 0, duration: 0.15 }, 7.9)
    .to(honest.map(([, k]) => ng[k].paid), { opacity: 1, duration: 0.25, stagger: 0.04 }, 7.95)
    .to(honest.map(([, k]) => ng[k].body), { attr: { stroke: '#F0C25A' }, duration: 0.3, stagger: 0.04 }, 7.95)
    .to({}, { duration: 0.4 }, 8.4);

  return { tl, phase: (t) => (t < 2.8 ? 0 : t < 4.4 ? 1 : t < 6.0 ? 2 : 3) };
}

/* ---------------------------------------------------------------- provider client: live example data */

// "What it is": a real flywheel. A heavy wheel turns at the centre; a light runs round the track outside it and lights
// each of the five stages in turn. The stage names are HTML, placed each frame where their marker falls on screen.
function flywheelScene(fig) {
  const canvas = $('#flyGL', fig), labels = $$('.fly-labels li', fig), list = $$('.cycle li:not(.again)', fig);
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio || 1, 1.75)); renderer.setClearColor(0x000000, 0);
  renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  const cam = new THREE.PerspectiveCamera(30, 1, 0.1, 100); cam.position.set(0, 0, 14.5);
  const key = new THREE.DirectionalLight(0xfff1d6, 2.4); key.position.set(-6, 9, 10); scene.add(key);
  const cool = new THREE.PointLight(0xdfe9ff, 30, 40); cool.position.set(9, -4, 6); scene.add(cool);
  scene.add(new THREE.AmbientLight(0x26262a, 1.2));

  const steel = new THREE.MeshStandardMaterial({ color: 0x34343a, metalness: 0.9, roughness: 0.3 });
  const steelHi = new THREE.MeshStandardMaterial({ color: 0x55555c, metalness: 0.95, roughness: 0.22 });
  const gold = new THREE.MeshStandardMaterial({ color: 0xf0c25a, metalness: 1, roughness: 0.22, emissive: 0x6a4a0a, emissiveIntensity: 0.25 });

  // the whole picture leans back a little, so the wheel reads as a solid, heavy thing
  const tilt = new THREE.Group(); tilt.rotation.set(-0.42, 0.22, 0); scene.add(tilt);
  const wheel = new THREE.Group(); tilt.add(wheel);
  const rim = new THREE.Mesh(new THREE.TorusGeometry(2.9, 0.36, 40, 180), steel); wheel.add(rim);
  const lip = new THREE.Mesh(new THREE.TorusGeometry(2.48, 0.07, 16, 160), steelHi); wheel.add(lip);
  const face = new THREE.Mesh(new THREE.RingGeometry(2.52, 3.26, 180), new THREE.MeshStandardMaterial({ color: 0x1c1c20, metalness: 0.8, roughness: 0.45, side: THREE.DoubleSide }));
  face.position.z = -0.05; wheel.add(face);
  for (let i = 0; i < 12; i++) { // spokes, and a weight on the rim between each pair
    const a = (i / 12) * Math.PI * 2;
    const spoke = new THREE.Mesh(new THREE.BoxGeometry(0.15, 1.8, 0.13), steelHi);
    spoke.position.set(Math.cos(a) * 1.62, Math.sin(a) * 1.62, 0); spoke.rotation.z = a - Math.PI / 2; wheel.add(spoke);
    const w = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.2, 0.5), steel);
    const b = a + Math.PI / 12; w.position.set(Math.cos(b) * 2.9, Math.sin(b) * 2.9, 0); w.rotation.z = b; wheel.add(w);
  }
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.55, 72), steelHi); hub.rotation.x = Math.PI / 2; wheel.add(hub);
  // the Bitcomp mark on the hub: a gold ring with its notch
  const mark = new THREE.Group(); mark.position.z = 0.3; tilt.add(mark);
  mark.add(new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.13, 24, 72), gold));
  const notch = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.3, 0.2), gold); notch.position.set(0, 0.42, 0); mark.add(notch);

  // the track the light runs on, with a marker for each stage, clockwise from the top
  const R = 3.75;
  const track = new THREE.Mesh(new THREE.TorusGeometry(R, 0.022, 8, 240), new THREE.MeshBasicMaterial({ color: 0xf0c25a, transparent: true, opacity: 0.35 }));
  tilt.add(track);
  const stageAng = [0, 1, 2, 3, 4].map((k) => Math.PI / 2 - (k * 2 * Math.PI) / 5);
  const markers = stageAng.map((a) => {
    const m = new THREE.Mesh(new THREE.SphereGeometry(0.13, 24, 16), new THREE.MeshBasicMaterial({ color: 0x8a6a2a }));
    m.position.set(Math.cos(a) * R, Math.sin(a) * R, 0); tilt.add(m); return m;
  });
  const pulse = new THREE.Mesh(new THREE.SphereGeometry(0.11, 24, 16), new THREE.MeshBasicMaterial({ color: 0xfff2c4 })); tilt.add(pulse);
  const glow = new THREE.PointLight(0xf0c25a, 8, 5); tilt.add(glow);
  const trail = [];
  for (let i = 0; i < 26; i++) {
    const t = new THREE.Mesh(new THREE.SphereGeometry(0.085 * (1 - i / 30), 12, 8), new THREE.MeshBasicMaterial({ color: 0xf0c25a, transparent: true, opacity: 0.85 * (1 - i / 26) }));
    tilt.add(t); trail.push(t);
  }

  let W = 0, H = 0;
  const size = () => {
    W = canvas.clientWidth; H = canvas.clientHeight; if (!W || !H) return;
    renderer.setSize(W, H, false); cam.aspect = W / H;
    const narrow = W < 620; tilt.scale.setScalar(narrow ? 0.95 : 0.8); tilt.position.y = narrow ? 0 : -0.1;
    cam.updateProjectionMatrix(); fit();
  };
  // shrink the wheel until every label sits inside the picture
  const fit = () => {
    if (!labels.length || !labels[0].offsetWidth) return;
    for (let n = 0; n < 12; n++) {
      tilt.updateMatrixWorld(true); place();
      const over = labels.some((li) => {
        const x = parseFloat(li.style.left), y = parseFloat(li.style.top), w = li.offsetWidth / 2, h = li.offsetHeight / 2;
        return x - w < 4 || x + w > W - 4 || y - h < 4 || y + h > H - 4;
      });
      if (!over || tilt.scale.x < 0.45) break;
      tilt.scale.multiplyScalar(0.95);
    }
  };

  const v = new THREE.Vector3(), c = new THREE.Vector3();
  let active = -1, raf = 0, last = 0, ang = Math.PI / 2 + 0.3, on = false;
  const PERIOD = 12.5; // seconds for the light to go round once
  const place = () => {
    c.set(0, 0, 0); tilt.localToWorld(c); c.project(cam);
    const cx = (c.x + 1) / 2 * W, cy = (1 - c.y) / 2 * H;
    labels.forEach((li, k) => {
      v.copy(markers[k].position); tilt.localToWorld(v); v.project(cam);
      const x = (v.x + 1) / 2 * W, y = (1 - v.y) / 2 * H, dx = x - cx, dy = y - cy, d = Math.hypot(dx, dy) || 1;
      li.style.left = (x + (dx / d) * (li.offsetWidth / 2 + 14)) + 'px';
      li.style.top = (y + (dy / d) * (li.offsetHeight / 2 + 12)) + 'px';
    });
  };
  const draw = (dt) => {
    wheel.rotation.z -= dt * 0.42;
    ang -= (dt * 2 * Math.PI) / PERIOD;
    pulse.position.set(Math.cos(ang) * R, Math.sin(ang) * R, 0); glow.position.copy(pulse.position); glow.position.z = 0.6;
    trail.forEach((t, i) => { const b = ang + (i + 1) * 0.045; t.position.set(Math.cos(b) * R, Math.sin(b) * R, 0); });
    // the stage the light last passed is the one lit
    const turned = ((Math.PI / 2 - ang) % (2 * Math.PI) + 2 * Math.PI) % (2 * Math.PI), k = Math.floor(turned / (2 * Math.PI / 5)) % 5;
    if (k !== active) {
      active = k;
      markers.forEach((m, i) => { m.material.color.set(i === k ? 0xfff2c4 : 0x8a6a2a); m.scale.setScalar(i === k ? 1.5 : 1); });
      labels.forEach((li, i) => li.classList.toggle('on', i === k)); list.forEach((li, i) => li.classList.toggle('on', i === k));
    }
    renderer.render(scene, cam); place();
  };
  const loop = (t) => { const dt = last ? Math.min(0.05, (t - last) / 1000) : 0; last = t; draw(dt); if (on) raf = requestAnimationFrame(loop); };
  const start = () => { if (on || reduce) return; on = true; last = 0; raf = requestAnimationFrame(loop); };
  const stop = () => { on = false; cancelAnimationFrame(raf); };
  size(); new ResizeObserver(size).observe(canvas);
  draw(0);
  new IntersectionObserver((e) => (e[0].isIntersecting ? start() : stop()), { rootMargin: '120px' }).observe(canvas);
  return { start, stop };
}

function init() {
  const fly = $('.fly');
  if (fly && GL) { fly.classList.add('gl'); try { flywheelScene(fly); } catch (e) { fly.classList.remove('gl'); } }
  // pinned sections are set up in page order (How it works, then Supply), so each one's start allows for the
  // pinned space of those above it
  const proof = proofSequence(), psteps = $$('.pstep li');
  if (proof) {
    // on a phone the picture and the four steps do not fit one screen, so it is not pinned: the steps are shown in
    // full and the picture in its finished state
    if (reduce || isMobile()) { proof.tl.progress(1); $('#network').classList.add('static'); psteps.forEach((li) => li.classList.add('on')); }
    else {
      let lastPh = -1;
      ScrollTrigger.create({
        trigger: '.proof-pin', pin: true, start: 'top top', end: () => '+=' + innerHeight * (isMobile() ? 2 : 2.6), scrub: 0.5, anticipatePin: 1, animation: proof.tl,
        onUpdate: (s) => { const ph = proof.phase(s.progress * proof.tl.duration()); if (ph !== lastPh) { lastPh = ph; psteps.forEach((li) => li.classList.toggle('on', +li.dataset.k === ph)); } },
      });
    }
  }
  const supplyEl = $('#supply'), phases = $$('#supply .phases li'), legend = $$('#supply .supply-legend > div');
  if (supplyEl) {
    const showPhase = (ph) => { phases.forEach((li) => li.classList.toggle('on', +li.dataset.k === ph)); legend.forEach((d) => d.classList.toggle('on', +d.dataset.k <= ph)); };
    const flatten = () => { supplyEl.classList.add('nogl', 'static'); phases.forEach((li) => li.classList.add('on')); legend.forEach((d) => d.classList.add('on'));
      const flat = $('#flat'); if (flat && !flat.childElementCount) for (let i = 0; i < 1000; i++) { const s = document.createElement('span'); s.className = i < 191 ? 'o' : i < 200 ? 'g' : i < 900 ? '' : 'l'; flat.appendChild(s); } };
    let sup = null;
    if (GL) { try { sup = supplyScene($('#supplyGL')); } catch (e) { sup = null; } }
    if (!sup) flatten();
    else if (reduce) { supplyEl.classList.add('static'); phases.forEach((li) => li.classList.add('on')); legend.forEach((d) => d.classList.add('on')); sup.still(); }
    else {
      let lastPh = -1;
      ScrollTrigger.create({
        trigger: '.supply-pin', pin: true, start: 'top top', end: () => '+=' + innerHeight * (isMobile() ? 2.2 : 3), scrub: 0.6, anticipatePin: 1,
        onUpdate: (s) => { sup.set(s.progress); const ph = sup.phase(s.progress); if (ph !== lastPh) { lastPh = ph; showPhase(ph); } },
      });
      ScrollTrigger.create({ trigger: supplyEl, start: 'top bottom', end: 'bottom top', onToggle: (s) => (s.isActive ? sup.start() : sup.stop()) });
    }
  }
  ScrollTrigger.sort(); ScrollTrigger.refresh();
  addEventListener('load', () => ScrollTrigger.refresh());
  // the pinned pictures start where their sections are; anything above them that changes height after the first
  // layout (web fonts arriving, the live market figure in "why now", the scenes) would leave them starting too early
  // and drawing over the words above, so their positions are measured again whenever that happens
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(() => ScrollTrigger.refresh());
  if (window.ResizeObserver) {
    let t = 0;
    const ro = new ResizeObserver(() => { clearTimeout(t); t = setTimeout(() => ScrollTrigger.refresh(), 150); });
    for (const sel of ['.hero', '#about', '#how', '#why', '#supply ~ .go-row']) { const el = $(sel); if (el) ro.observe(el); }
  }
}

init();
