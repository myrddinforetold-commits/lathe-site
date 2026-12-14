// Bitcomp site motion and 3D. Built into /b/bitcomp.js by src/bitcomp/build.mjs.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { gsap } from 'gsap';
import { ScrollTrigger } from 'gsap/ScrollTrigger';
import { SplitText } from 'gsap/SplitText';
import Lenis from 'lenis';

gsap.registerPlugin(ScrollTrigger, SplitText);
ScrollTrigger.config({ ignoreMobileResize: true });

const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
const finePointer = matchMedia('(pointer: fine)').matches;
const $ = (s, r = document) => r.querySelector(s);
const $$ = (s, r = document) => [...r.querySelectorAll(s)];
const fmt = (n) => Math.round(n).toLocaleString('en-US');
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

/* ---------------------------------------------------------------- smooth scroll, nav, progress */
let lenis = null;
if (!reduce) {
  lenis = new Lenis({ duration: 1.1, anchors: { offset: -72 }, autoRaf: false });
  lenis.on('scroll', ScrollTrigger.update);
  gsap.ticker.add((t) => lenis.raf(t * 1000));
  gsap.ticker.lagSmoothing(0);
}
function chrome() {
  const nav = $('#nav'), bar = $('.progress'), dock = $('#dock');
  let last = 0, inReg = false;
  ScrollTrigger.create({ trigger: '#register', start: 'top 85%', end: 'bottom top', onToggle: (s) => { inReg = s.isActive; dock.classList.toggle('show', !inReg && last > innerHeight * 0.9); } });
  ScrollTrigger.create({
    start: 0, end: 'max',
    onUpdate(self) {
      const y = self.scroll();
      nav.classList.toggle('scrolled', y > 40);
      nav.classList.toggle('hide', y > last && y > 500);
      last = y;
      bar.style.transform = `scaleX(${self.progress})`;
      dock.classList.toggle('show', !inReg && y > innerHeight * 0.9);
    },
  });
}

/* ---------------------------------------------------------------- hero headline: decode */
function decodeHeadline() {
  const rows = $$('.hero h1 .row');
  const glyphs = 'BCU01#$%&*+=<>/';
  const chars = [];
  rows.forEach((row) => {
    const text = row.textContent; row.textContent = '';
    for (const c of text) {
      const s = document.createElement('span'); s.className = 'ch'; s.textContent = c; row.appendChild(s); chars.push(s);
    }
  });
  const finish = () => rows.forEach((r) => r.classList.add('sheen'));
  if (reduce) { finish(); return; }
  chars.forEach((s) => { s.style.width = s.getBoundingClientRect().width + 'px'; s.style.textAlign = 'center'; s.style.opacity = '0'; });
  const t0 = performance.now();
  chars.forEach((s, i) => { s._st = 200 + i * 60; s._en = s._st + 420 + Math.random() * 380; s._c = chars[i].textContent; });
  (function frame(now) {
    const t = now - t0; let busy = false;
    for (const s of chars) {
      if (t < s._st) { busy = true; continue; }
      if (t < s._en) {
        busy = true; s.style.opacity = '1';
        if (!s._l || now - s._l > 50) { s.textContent = glyphs[(Math.random() * glyphs.length) | 0]; s.classList.add('scr'); s._l = now; }
      } else if (!s._d) { s._d = 1; s.textContent = s._c; s.classList.remove('scr'); s.style.width = ''; s.style.textAlign = ''; }
    }
    if (busy) requestAnimationFrame(frame); else finish();
  })(t0);
}

/* ---------------------------------------------------------------- hero 3D: a living circuit board */
function heroScene(canvas) {
  const mobile = isMobile();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  const dpr = Math.min(devicePixelRatio || 1, mobile ? 1.5 : 1.75);
  renderer.setPixelRatio(dpr);
  renderer.setClearColor(0x06120f, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.1;
  const scene = new THREE.Scene();
  const FOG = new THREE.Color(0x06120f);
  scene.fog = new THREE.FogExp2(FOG, mobile ? 0.02 : 0.016);
  const pm = new THREE.PMREMGenerator(renderer);
  scene.environment = pm.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.35;
  const camera = new THREE.PerspectiveCamera(mobile ? 58 : 40, 1, 0.1, 240);
  scene.add(new THREE.HemisphereLight(0x8fd6bd, 0x020806, 0.75));
  const key = new THREE.DirectionalLight(0xffe0a6, 2.1); key.position.set(-14, 22, 10); scene.add(key);
  const rim = new THREE.DirectionalLight(0x6fe3b0, 0.7); rim.position.set(16, 6, -24); scene.add(rim);

  const P = 48, W = 88, rnd = mulberry32(11);
  // the board: solder-mask green with a fine grid that scrolls with the components
  const baseGeo = new THREE.PlaneGeometry(420, 420); baseGeo.rotateX(-Math.PI / 2);
  const baseMat = new THREE.ShaderMaterial({
    uniforms: { uOff: { value: 0 }, uCol: { value: new THREE.Color(0x0a1f19) }, uLine: { value: new THREE.Color(0x2c6453) }, uFog: { value: FOG }, uDensity: { value: scene.fog.density } },
    vertexShader: 'varying vec3 vP;varying float vD;void main(){vP=position;vec4 mv=modelViewMatrix*vec4(position,1.);vD=-mv.z;gl_Position=projectionMatrix*mv;}',
    fragmentShader: `uniform float uOff,uDensity;uniform vec3 uCol,uLine,uFog;varying vec3 vP;varying float vD;
      float gl(vec2 p,float s){vec2 q=p/s;vec2 d=abs(fract(q-.5)-.5)/fwidth(q);return 1.-min(min(d.x,d.y),1.);}
      void main(){vec2 p=vec2(vP.x,vP.z-uOff);vec3 c=uCol+uLine*(gl(p,1.)*.18+gl(p,8.)*.55);
      float f=1.-exp(-uDensity*uDensity*vD*vD);gl_FragColor=vec4(mix(c,uFog,clamp(f,0.,1.)),1.);}`,
  });
  const base = new THREE.Mesh(baseGeo, baseMat); base.position.y = -0.01;

  // components laid out on one periodic tile, repeated along z
  const occ = new Uint8Array(W * P), chips = [];
  const free = (x, z, w, d) => {
    for (let i = x - 1; i < x + w + 1; i++) for (let j = z - 1; j < z + d + 1; j++) {
      if (i < 0 || j < 1 || i >= W || j >= P - 1 || occ[j * W + i]) return false;
    }
    return true;
  };
  const place = (n, w0, w1, d0, d1, h0, h1, type) => {
    let tries = 0, placed = 0;
    while (placed < n && tries++ < n * 80) {
      const w = w0 + ((rnd() * (w1 - w0 + 1)) | 0), d = d0 + ((rnd() * (d1 - d0 + 1)) | 0);
      const x = (rnd() * (W - w)) | 0, z = 1 + ((rnd() * (P - d - 2)) | 0);
      if (!free(x, z, w, d)) continue;
      for (let i = x; i < x + w; i++) for (let j = z; j < z + d; j++) occ[j * W + i] = 1;
      chips.push({ x, z, w, d, h: h0 + rnd() * (h1 - h0), type }); placed++;
    }
  };
  place(11, 6, 8, 6, 8, 0.5, 0.75, 'gpu');
  place(mobile ? 50 : 70, 2, 4, 2, 4, 0.16, 0.42, 'ic');
  place(mobile ? 200 : 300, 1, 2, 1, 1, 0.07, 0.2, 'cap');
  const gpus = chips.filter((c) => c.type === 'gpu');
  const wx = (x) => x - W / 2, wz = (z) => -z;

  // traces: ribbons with a distance attribute so light can run along them
  const T = { pos: [], dist: [], per: [], seed: [], spd: [], hue: [] }, pads = [];
  const addTrace = (pts, width, speed, hue, gap) => {
    let total = 0; const segs = [];
    for (let i = 0; i < pts.length - 1; i++) {
      const a = pts[i], b = pts[i + 1], L = Math.hypot(b[0] - a[0], b[1] - a[1]);
      if (L > 1e-4) { segs.push([a, b, total, L]); total += L; }
    }
    if (!segs.length) return;
    const per = total + gap, seed = rnd();
    for (const [a, b, d0, L] of segs) {
      const dx = (b[0] - a[0]) / L, dz = (b[1] - a[1]) / L, nx = -dz * width / 2, nz = dx * width / 2, ex = dx * width / 2, ez = dz * width / 2;
      const A = [a[0] - ex, a[1] - ez], B = [b[0] + ex, b[1] + ez];
      const v = [[A[0] + nx, A[1] + nz, d0], [A[0] - nx, A[1] - nz, d0], [B[0] + nx, B[1] + nz, d0 + L], [B[0] - nx, B[1] - nz, d0 + L]];
      for (const k of [0, 1, 2, 2, 1, 3]) {
        const p = v[k];
        T.pos.push(wx(p[0]), 0.012, wz(p[1])); T.dist.push(p[2]); T.per.push(per); T.seed.push(seed); T.spd.push(speed); T.hue.push(hue);
      }
    }
  };
  const route = (ax, az, bx, bz) => {
    const dx = bx - ax, dz = bz - az, adx = Math.abs(dx), adz = Math.abs(dz), pts = [[ax, az]];
    if (adz > adx) { const s = (adz - adx) / 2; pts.push([ax, az + Math.sign(dz) * s], [bx, bz - Math.sign(dz) * s]); }
    else { const s = (adx - adz) / 2; pts.push([ax + Math.sign(dx) * s, az], [bx - Math.sign(dx) * s, bz]); }
    pts.push([bx, bz]); return pts;
  };
  const centre = (c) => [c.x + c.w / 2, c.z + c.d / 2];
  // buses between GPUs and nearby chips
  const ics = chips.filter((c) => c.type !== 'cap');
  for (const g of gpus) {
    const near = ics.filter((c) => c !== g).sort((a, b) => Math.hypot(...centre(a).map((v, i) => v - centre(g)[i])) - Math.hypot(...centre(b).map((v, i) => v - centre(g)[i]))).slice(0, 5);
    for (const n of near) {
      const [gx, gz] = centre(g), [nx, nz] = centre(n);
      if (Math.abs(nz - gz) > 20) continue;
      const lanes = n.type === 'gpu' ? 6 : 3 + ((rnd() * 2) | 0);
      for (let l = 0; l < lanes; l++) {
        const o = (l - (lanes - 1) / 2) * 0.32;
        const vertical = Math.abs(nz - gz) > Math.abs(nx - gx);
        const pts = vertical ? route(gx + o, gz, nx + o, nz) : route(gx, gz + o, nx, nz + o);
        const active = rnd() < 0.78;
        addTrace(pts, 0.1, active ? 3 + rnd() * 5 : 0, rnd() < 0.18 ? 1 : 0, 10 + rnd() * 30);
        pads.push(pts[pts.length - 1]);
      }
    }
  }
  // single traces between random chips
  for (let i = 0; i < (mobile ? 120 : 200); i++) {
    const a = ics[(rnd() * ics.length) | 0], b = ics[(rnd() * ics.length) | 0];
    if (a === b) continue;
    const [ax, az] = [a.x + rnd() * a.w, a.z + (rnd() < 0.5 ? 0 : a.d)], [bx, bz] = [b.x + rnd() * b.w, b.z + (rnd() < 0.5 ? 0 : b.d)];
    if (Math.abs(bz - az) > 22 || Math.abs(bx - ax) > 30) continue;
    const pts = route(ax, az, bx, bz);
    addTrace(pts, 0.07, rnd() < 0.6 ? 2.5 + rnd() * 5 : 0, rnd() < 0.15 ? 1 : 0, 8 + rnd() * 30);
    pads.push(pts[0], pts[pts.length - 1]);
  }
  // long highways that run through every tile
  for (let k = 0; k < 7; k++) {
    const x = 4 + rnd() * (W - 8);
    for (let l = 0; l < 4; l++) addTrace([[x + l * 0.3, 0], [x + l * 0.3, P]], 0.09, 5 + rnd() * 4, rnd() < 0.3 ? 1 : 0, 0);
  }

  const traceGeo = new THREE.BufferGeometry();
  traceGeo.setAttribute('position', new THREE.Float32BufferAttribute(T.pos, 3));
  for (const [k, n] of [['dist', 'aDist'], ['per', 'aPer'], ['seed', 'aSeed'], ['spd', 'aSpd'], ['hue', 'aHue']]) traceGeo.setAttribute(n, new THREE.Float32BufferAttribute(T[k], 1));
  const traceMat = new THREE.ShaderMaterial({
    uniforms: {
      uTime: { value: 0 }, uBase: { value: new THREE.Color(0x2b6151) }, uGold: { value: new THREE.Color(1.0, 0.62, 0.18) },
      uMint: { value: new THREE.Color(0.3, 1.0, 0.65) }, uFog: { value: FOG }, uDensity: { value: scene.fog.density },
    },
    vertexShader: `attribute float aDist,aPer,aSeed,aSpd,aHue;varying float vDist,vPer,vSeed,vSpd,vHue,vDepth;
      void main(){vDist=aDist;vPer=aPer;vSeed=aSeed;vSpd=aSpd;vHue=aHue;vec4 mv=modelViewMatrix*vec4(position,1.);vDepth=-mv.z;gl_Position=projectionMatrix*mv;}`,
    fragmentShader: `uniform float uTime,uDensity;uniform vec3 uBase,uGold,uMint,uFog;varying float vDist,vPer,vSeed,vSpd,vHue,vDepth;
      void main(){vec3 col=uBase;if(vSpd>0.){float head=mod(uTime*vSpd+vSeed*vPer,vPer);float d=head-vDist;if(d<0.)d+=vPer;
      float tail=exp(-d*.7);float core=exp(-d*5.);col+=mix(uGold,uMint,vHue)*(tail*1.4+core*5.);}
      float f=1.-exp(-uDensity*uDensity*vDepth*vDepth);gl_FragColor=vec4(mix(col,uFog,clamp(f,0.,1.)),1.);}`,
  });

  // geometry shared by every tile copy
  const box = new THREE.BoxGeometry(1, 1, 1); box.translate(0, 0.5, 0);
  const bodyMat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.5, metalness: 0.45 });
  const lidMat = new THREE.MeshStandardMaterial({ color: 0xb7c4be, roughness: 0.22, metalness: 1 });
  const glowMat = new THREE.MeshBasicMaterial({ color: 0xffffff, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, toneMapped: false });
  const padGeo = new THREE.CircleGeometry(0.13, 10); padGeo.rotateX(-Math.PI / 2);
  const padMat = new THREE.MeshBasicMaterial({ color: new THREE.Color(0.7, 0.48, 0.14) });
  const rimMat = new THREE.LineBasicMaterial({ color: new THREE.Color(1.0, 0.7, 0.28) });
  const plate = new THREE.PlaneGeometry(1, 1); plate.rotateX(-Math.PI / 2);

  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const dark = [new THREE.Color(0x12302a), new THREE.Color(0x173a31), new THREE.Color(0x0f2721), new THREE.Color(0x1c4136)];
  const rimPts = [];
  for (const g of gpus) {
    const x0 = wx(g.x) + 0.2, x1 = wx(g.x + g.w) - 0.2, z0 = wz(g.z) - 0.2, z1 = wz(g.z + g.d) + 0.2, y = g.h + 0.005;
    rimPts.push(x0, y, z0, x1, y, z0, x1, y, z0, x1, y, z1, x1, y, z1, x0, y, z1, x0, y, z1, x0, y, z0);
  }
  const rimGeo = new THREE.BufferGeometry(); rimGeo.setAttribute('position', new THREE.Float32BufferAttribute(rimPts, 3));

  const tiles = [], OFFS = [1, 0, -1, -2];
  for (const o of OFFS) {
    const tile = new THREE.Group(); tile.position.z = o * P; tile.userData.o = o;
    const bodies = new THREE.InstancedMesh(box, bodyMat, chips.length);
    chips.forEach((c, i) => {
      m4.compose(v3.set(wx(c.x + c.w / 2), 0, wz(c.z + c.d / 2)), q.identity(), s3.set(c.w - 0.1, c.h, c.d - 0.1));
      bodies.setMatrixAt(i, m4); bodies.setColorAt(i, c.type === 'cap' && rnd() < 0.25 ? new THREE.Color(0x3a3520) : dark[(rnd() * dark.length) | 0]);
    });
    const lids = new THREE.InstancedMesh(box, lidMat, gpus.length), glows = new THREE.InstancedMesh(plate, glowMat, gpus.length);
    gpus.forEach((g, i) => {
      m4.compose(v3.set(wx(g.x + g.w / 2), g.h, wz(g.z + g.d / 2)), q.identity(), s3.set(g.w * 0.52, 0.12, g.d * 0.52)); lids.setMatrixAt(i, m4);
      m4.compose(v3.set(wx(g.x + g.w / 2), g.h + 0.14, wz(g.z + g.d / 2)), q.identity(), s3.set(g.w * 0.9, 1, g.d * 0.9)); glows.setMatrixAt(i, m4);
      glows.setColorAt(i, new THREE.Color(0, 0, 0));
    });
    const padMesh = new THREE.InstancedMesh(padGeo, padMat, pads.length);
    pads.forEach((p, i) => { m4.makeTranslation(wx(p[0]), 0.02, wz(p[1])); padMesh.setMatrixAt(i, m4); });
    tile.add(new THREE.Mesh(traceGeo, traceMat), padMesh, bodies, lids, glows, new THREE.LineSegments(rimGeo, rimMat));
    tile.userData.glows = glows;
    tiles.push(tile);
  }
  const board = new THREE.Group(); board.add(base); tiles.forEach((t) => board.add(t));
  board.rotation.y = mobile ? -0.12 : -0.32;
  scene.add(board);

  // floating dust
  const dustN = mobile ? 260 : 600, dp = new Float32Array(dustN * 3), dv = new Float32Array(dustN);
  for (let i = 0; i < dustN; i++) { dp[i * 3] = (rnd() - 0.5) * 80; dp[i * 3 + 1] = rnd() * 14; dp[i * 3 + 2] = -rnd() * 110 + 20; dv[i] = 0.2 + rnd() * 0.6; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const sprite = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
    const g = x.createRadialGradient(32, 32, 0, 32, 32, 32); g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.3, 'rgba(255,230,170,.6)'); g.addColorStop(1, 'rgba(255,200,90,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
  })();
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ size: 0.22, map: sprite, color: new THREE.Color(1, 0.8, 0.45), transparent: true, opacity: 0.8, blending: THREE.AdditiveBlending, depthWrite: false }));
  scene.add(dust);

  // proof events: a GPU flashes, a ring spreads, a beam rises
  const ringGeo = new THREE.RingGeometry(0.92, 1, 64); ringGeo.rotateX(-Math.PI / 2);
  const beamGeo = new THREE.PlaneGeometry(0.16, 18); beamGeo.translate(0, 9, 0);
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uA: { value: 0 }, uC: { value: new THREE.Color(0.35, 1.0, 0.7) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying vec2 vUv;void main(){vUv=uv;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
    fragmentShader: 'uniform float uA;uniform vec3 uC;varying vec2 vUv;void main(){float x=1.-abs(vUv.x-.5)*2.;float y=pow(1.-vUv.y,1.6);gl_FragColor=vec4(uC*3.*x*x*y*uA,1.);}',
  });
  const pool = [];
  for (let i = 0; i < 8; i++) {
    const ring = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: new THREE.Color(0.3, 1.0, 0.65), transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
    const bm = beamMat.clone(); const b1 = new THREE.Mesh(beamGeo, bm), b2 = new THREE.Mesh(beamGeo, bm); b2.rotation.y = Math.PI / 2;
    const g = new THREE.Group(); g.add(ring, b1, b2); g.visible = false; board.add(g);
    pool.push({ g, ring, bm, t0: -1, tile: null, idx: 0 });
  }
  const mint = new THREE.Color(0.3, 1.0, 0.65), tmpC = new THREE.Color();
  let nextEvent = 0.8;
  const fire = (time) => {
    const slot = pool.find((p) => p.t0 < 0); if (!slot) return;
    const cands = [];
    tiles.forEach((tile) => gpus.forEach((g, i) => {
      const z = tile.position.z + wz(g.z + g.d / 2);
      if (z < 6 && z > -64) cands.push([tile, i, g]);
    }));
    if (!cands.length) return;
    const [tile, i, g] = cands[(Math.random() * cands.length) | 0];
    slot.tile = tile; slot.idx = i; slot.t0 = time; slot.g.visible = true;
    slot.localZ = wz(g.z + g.d / 2);
    slot.g.position.set(wx(g.x + g.w / 2), g.h + 0.15, tile.position.z + slot.localZ);
    slot.size = Math.max(g.w, g.d) * 0.6;
  };

  // camera, pointer, scroll
  const look = new THREE.Vector3();
  let mx = 0, my = 0, cx = 0, cy = 0, scrollK = 0, offset = 0, last = performance.now() / 1000, time = 0;
  addEventListener('pointermove', (e) => { mx = (e.clientX / innerWidth) * 2 - 1; my = (e.clientY / innerHeight) * 2 - 1; }, { passive: true });

  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(512, 512), mobile ? 1.0 : 1.25, 0.6, 0.5);
  composer.addPass(bloom);
  composer.addPass(new OutputPass());

  const resize = () => {
    const w = canvas.clientWidth, h = canvas.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); composer.setPixelRatio(dpr); composer.setSize(w, h);
    camera.aspect = w / h; camera.updateProjectionMatrix();
  };
  new ResizeObserver(resize).observe(canvas); resize();

  const step = (now, frozen) => {
    const t = now / 1000, dt = Math.min(0.05, t - last); last = t;
    if (!frozen) { time += dt; offset = (offset + dt * 1.7) % P; }
    tiles.forEach((tile) => { tile.position.z = tile.userData.o * P + offset; });
    traceMat.uniforms.uTime.value = time; baseMat.uniforms.uOff.value = offset;
    // dust drifts up and toward the camera
    const a = dustGeo.attributes.position.array;
    for (let i = 0; i < dustN; i++) { a[i * 3 + 1] += dv[i] * dt * 0.6; a[i * 3 + 2] += dt * 1.7; if (a[i * 3 + 1] > 14) a[i * 3 + 1] = 0; if (a[i * 3 + 2] > 24) a[i * 3 + 2] -= 110; }
    dustGeo.attributes.position.needsUpdate = true;
    // proof events
    if (!frozen && time > nextEvent) { fire(time); nextEvent = time + 0.7 + Math.random() * 0.9; }
    for (const p of pool) {
      if (p.t0 < 0) continue;
      const k = time - p.t0;
      const glows = p.tile.userData.glows;
      if (k > 2.2) { p.t0 = -1; p.g.visible = false; glows.setColorAt(p.idx, tmpC.setRGB(0, 0, 0)); glows.instanceColor.needsUpdate = true; continue; }
      p.g.position.z = p.tile.position.z + p.localZ; // rides along with its tile
      const e = 1 - Math.pow(1 - Math.min(1, k / 2.2), 3);
      p.ring.scale.setScalar(p.size + e * 9); p.ring.material.opacity = (1 - e) * 1.4;
      p.bm.uniforms.uA.value = Math.max(0, 1 - k / 1.4) * Math.min(1, k * 8);
      glows.setColorAt(p.idx, tmpC.copy(mint).multiplyScalar(Math.exp(-k * 2.2) * 1.6)); glows.instanceColor.needsUpdate = true;
    }
    // camera drifts with the pointer and tips down as the page scrolls
    cx += (mx - cx) * 0.035; cy += (my - cy) * 0.035;
    const mob = isMobile();
    camera.position.set((mob ? 0 : -2) + cx * 3, (mob ? 24 : 19) - cy * 1.5 + scrollK * 8, (mob ? 16 : 20) - scrollK * 6);
    look.set((mob ? 0 : 6) + cx * 1.2, scrollK * -3, mob ? -10 : -12);
    camera.lookAt(look);
    composer.render();
  };
  let running = false, shown = false;
  const loop = (now) => {
    step(now, false);
    if (!shown) { shown = true; canvas.classList.add('on'); }
  };
  return {
    start() { if (running) return; running = true; last = performance.now() / 1000; renderer.setAnimationLoop(loop); },
    stop() { if (!running) return; running = false; renderer.setAnimationLoop(null); },
    still() { time = 6.5; step(performance.now(), true); canvas.classList.add('on'); },
    setScroll(k) { scrollK = k; },
  };
}

/* ---------------------------------------------------------------- supply 3D: one billion as 1,000 cubes */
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
  const mintL = new THREE.PointLight(0x6fe3b0, 60, 60); mintL.position.set(14, -6, 8); scene.add(mintL);
  const goldL = new THREE.PointLight(0xf0c25a, 0, 40); scene.add(goldL);
  scene.add(new THREE.AmbientLight(0x1b3a31, 1));

  const geo = new RoundedBoxGeometry(0.84, 0.84, 0.84, 2, 0.1);
  const mats = {
    o: new THREE.MeshStandardMaterial({ color: 0xf0c25a, metalness: 1, roughness: 0.24, emissive: 0x6a4a0a, emissiveIntensity: 0 }),
    d: new THREE.MeshStandardMaterial({ color: 0xffffff, metalness: 0.05, roughness: 0.3, emissive: 0x2a3a33, emissiveIntensity: 0 }),
    l: new THREE.MeshStandardMaterial({ color: 0x5a857a, metalness: 0.8, roughness: 0.28, emissive: 0x1d4a3c, emissiveIntensity: 0 }),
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
      const rq = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(rnd() - 0.5, rnd() - 0.5, rnd() - 0.5).normalize(), rnd() * Math.PI * 2);
      data.push({ grid, scatter, rq, layer, delay: clamp01(scatter.length() / 26) * 0.3 + rnd() * 0.1 });
      if (kind === 'd') mesh.setColorAt(k, new THREE.Color(((k / 2) | 0) % 2 ? 0xeef2ec : 0xc3cec8));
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
    const bottom = h - 84;
    const worldH = 2 * 42.1 * Math.tan((cam.fov * Math.PI) / 360);
    mobY = (0.5 - (top + bottom) / 2 / h) * worldH + 1.2;
    mobS = Math.max(0.3, Math.min(0.66, cam.aspect * 0.86, (((bottom - top) / h) * worldH) / 19));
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
  el('ellipse', { cx: C.x, cy: C.y, rx: R, ry: R * 0.84, fill: 'none', stroke: '#1C3931', 'stroke-dasharray': '2 8' });
  el('circle', { cx: C.x, cy: C.y, r: 120, fill: 'none', stroke: '#16302A' });
  const nodes = [];
  for (let k = 0; k < N; k++) {
    const ang = -Math.PI / 2 + (k * Math.PI * 2) / N;
    nodes.push({ x: C.x + Math.cos(ang) * R, y: C.y + Math.sin(ang) * R * 0.84 });
  }
  const lines = nodes.map((n) => el('line', { x1: C.x, y1: C.y, x2: n.x, y2: n.y, stroke: '#1C3931', 'stroke-width': 1.5 }));
  const flows = nodes.map((n, k) => el('line', { x1: C.x, y1: C.y, x2: n.x, y2: n.y, stroke: k === BAD ? '#FF6F5E' : '#F0C25A', 'stroke-width': 2, 'stroke-dasharray': '4 10', opacity: 0, filter: 'url(#pg)' }));

  const core = el('g', { transform: `translate(${C.x} ${C.y})` });
  const coreBox = el('rect', { x: -66, y: -66, width: 132, height: 132, rx: 26, fill: '#0E241E', stroke: '#2C5749', 'stroke-width': 1.5 }, core);
  const mark = el('use', { href: '#bk', x: -24, y: -44, width: 48, height: 48, fill: '#F0C25A', filter: 'url(#pg)' }, core);
  el('text', { y: 34, 'text-anchor': 'middle', fill: '#EEF2EC', 'font-size': 14, 'font-weight': 600, 'font-family': 'Geist, sans-serif' }, core).textContent = 'Training job';
  void mark;

  const status = ['Providers lock a deposit', 'Work goes out to 8 GPUs', '7 of 8 fingerprints match', 'Spot-check confirms the mismatch', 'Deposit lost, provider removed', '7 honest providers paid in BCU'];
  const statusEls = status.map((s, i) => {
    const t = el('text', { x: C.x, y: C.y + 104, 'text-anchor': 'middle', fill: i === 4 ? '#FF6F5E' : i === 5 ? '#6FE3B0' : '#94AAA0', 'font-size': 15, 'font-family': 'Geist, sans-serif', opacity: i ? 0 : 1 });
    t.textContent = s; return t;
  });

  const shards = nodes.map(() => el('rect', { x: C.x - 5, y: C.y - 5, width: 10, height: 10, rx: 2, fill: '#F0C25A', opacity: 0, filter: 'url(#pg)' }));
  const travel = nodes.map((n, k) => el('circle', { cx: n.x, cy: n.y, r: 5, fill: k === BAD ? '#FF6F5E' : '#6FE3B0', opacity: 0, filter: 'url(#pg)' }));
  const coins = nodes.map((n, k) => (k === BAD ? null : el('circle', { cx: C.x, cy: C.y, r: 7, fill: '#F0C25A', stroke: '#FFE7AE', opacity: 0, filter: 'url(#pg)' })));

  const ng = nodes.map((n, k) => {
    const g = el('g', { transform: `translate(${n.x} ${n.y})` });
    const body = el('rect', { x: -48, y: -32, width: 96, height: 64, rx: 14, fill: '#0B1D18', stroke: '#2C5749', 'stroke-width': 1.5 }, g);
    el('text', { x: -34, y: -9, fill: '#94AAA0', 'font-size': 12, 'font-family': 'Geist, sans-serif' }, g).textContent = 'GPU ' + (k + 1);
    el('rect', { x: -34, y: 6, width: 68, height: 6, rx: 3, fill: '#1C3931' }, g);
    const bar = el('rect', { x: -34, y: 6, width: 68, height: 6, rx: 3, fill: k === BAD ? '#FF6F5E' : '#F0C25A', transform: 'scale(0 1)', 'transform-origin': '-34 0' }, g);
    bar.style.transformBox = 'view-box';
    const tick = el('g', { transform: 'translate(34 -17)', opacity: 0 }, g);
    el('circle', { r: 9, fill: '#6FE3B0' }, tick);
    el('path', { d: 'M-4 0 l3 3 l5 -6', fill: 'none', stroke: '#06120F', 'stroke-width': 2, 'stroke-linecap': 'round', 'stroke-linejoin': 'round' }, tick);
    const cross = el('g', { transform: 'translate(34 -17)', opacity: 0 }, g);
    el('circle', { r: 9, fill: '#FF6F5E' }, cross);
    el('path', { d: 'M-3.5 -3.5 l7 7 M3.5 -3.5 l-7 7', stroke: '#06120F', 'stroke-width': 2, 'stroke-linecap': 'round' }, cross);
    const dep = el('g', { transform: 'translate(0 48)' }, g);
    const depIn = el('g', { opacity: 0 }, dep);
    el('rect', { x: -40, y: -12, width: 80, height: 24, rx: 12, fill: 'rgba(240,194,90,.14)', stroke: '#F0C25A' }, depIn);
    el('text', { y: 4, 'text-anchor': 'middle', fill: '#F0C25A', 'font-size': 11, 'font-weight': 600, 'font-family': 'Geist, sans-serif' }, depIn).textContent = 'Deposit';
    const hex = ['a3f9c2', 'a3f9c2', 'a3f9c2', 'a3f9c2', 'a3f9c2', '9e00b7', 'a3f9c2', 'a3f9c2'][k];
    const fp = el('text', { y: -44, 'text-anchor': 'middle', fill: k === BAD ? '#FF6F5E' : '#6FE3B0', 'font-size': 13, 'font-family': 'Doto, monospace', 'font-weight': 900, opacity: 0 }, g);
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
function liveClient() {
  const pts = $('#pts'), g = [[$('#g1'), $('#g1v')], [$('#g2'), $('#g2v')]], body = $('#jobs'), checks = $('#checks');
  // sparkline of points over the month
  const vals = []; let v = 0; const r = mulberry32(3);
  for (let i = 0; i < 30; i++) { v += 80 + r() * 160; vals.push(v); }
  const max = vals[vals.length - 1];
  const d = vals.map((y, i) => `${i ? 'L' : 'M'}${(i / 29) * 240},${54 - (y / max) * 48}`).join(' ');
  $('#sparkLine').setAttribute('d', d); $('#sparkFill').setAttribute('d', d + ' L240,56 L0,56 Z');
  const line = $('#sparkLine'), len = line.getTotalLength();
  line.style.strokeDasharray = len; line.style.strokeDashoffset = reduce ? 0 : len;
  let total = 4860, passed = 212, id = 0x7f3a22, timer = null;
  const work = [['Fine-tune, 8B model', 120, '43 min'], ['Evaluation run', 35, '11 min'], ['Fine-tune, 3B model', 64, '24 min'], ['Data preparation', 22, '8 min'], ['Fine-tune, 8B model', 126, '40 min']];
  let wi = 0, stage = 0, row = null;
  const tick = () => {
    g.forEach(([bar, val]) => { const u = 72 + Math.random() * 26; bar.style.width = u + '%'; val.textContent = Math.round(u) + '%'; });
    stage = (stage + 1) % 3;
    if (stage === 0) {
      const [name, p, mins] = work[wi++ % work.length];
      row = document.createElement('tr'); row.className = 'new';
      row.innerHTML = `<td>${(id++).toString(16)}</td><td>${name}</td><td>${mins}</td><td class="run">Running</td><td>…</td>`;
      row.dataset.p = p; body.prepend(row); if (body.children.length > 5) body.lastElementChild.remove();
    } else if (stage === 1 && row) {
      const c = row.children[3]; c.className = 'wait'; c.textContent = 'Waiting for check'; row.children[4].textContent = 'pending';
    } else if (stage === 2 && row) {
      const c = row.children[3]; c.className = 'ok'; c.textContent = Math.random() < 0.2 ? 'Spot-checked, matched' : 'Fingerprint matched';
      const p = +row.dataset.p; row.children[4].textContent = '+' + p; passed++; checks.textContent = `${passed} of ${passed}`;
      const o = { v: total }; total += p;
      gsap.to(o, { v: total, duration: 1.2, ease: 'power2.out', onUpdate: () => { pts.textContent = fmt(o.v); } });
    }
  };
  return {
    enter() { if (!reduce) gsap.to(line, { strokeDashoffset: 0, duration: 2, ease: 'power2.inOut' }); if (!timer && !reduce) timer = setInterval(tick, 1900); },
    leave() { clearInterval(timer); timer = null; },
  };
}

/* ---------------------------------------------------------------- BCU loop */
function bcuLoop() {
  const dots = $('#orbitDots'); if (!dots) return null;
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2, c = document.createElementNS('http://www.w3.org/2000/svg', 'circle');
    c.setAttribute('cx', Math.cos(a) * 190); c.setAttribute('cy', Math.sin(a) * 190); c.setAttribute('r', i % 3 ? 3.5 : 6);
    c.setAttribute('fill', i % 3 ? '#F0C25A' : '#FFE7AE'); c.style.filter = 'drop-shadow(0 0 8px rgba(240,194,90,.9))';
    dots.appendChild(c);
  }
  const spin = reduce ? null : gsap.to(dots, { rotation: 360, svgOrigin: '0 0', repeat: -1, ease: 'none', duration: 22, paused: true });
  const nodes = $$('#orbit .node'), rows = $$('#bcu .rows > div');
  let k = -1, timer = null;
  const next = () => { k = (k + 1) % 4; nodes.forEach((n) => n.classList.toggle('on', +n.dataset.k === k)); rows.forEach((r) => r.classList.toggle('on', +r.dataset.k === k)); };
  return {
    enter() { if (spin) spin.play(); if (!timer) { next(); timer = setInterval(next, 2400); } },
    leave() { if (spin) spin.pause(); clearInterval(timer); timer = null; },
  };
}

/* ---------------------------------------------------------------- sale tape: 351 windows */
function saleTape() {
  const track = $('#tape'); if (!track) return null;
  const frag = document.createDocumentFragment();
  const open = document.createElement('div'); open.className = 'tile open';
  open.innerHTML = '<div><span class="fig">191,000,000</span></div><div><b>Opening window</b><span>BCU over five days, one price</span></div><i></i>';
  frag.appendChild(open);
  for (let w = 1; w <= 350; w++) {
    const t = document.createElement('div'); t.className = 'tile';
    t.innerHTML = `<span class="fig">${w}</span><i></i>`; frag.appendChild(t);
  }
  track.appendChild(frag);
  const tiles = [...track.children];
  let ends = [], shift = 0, done = 0;
  // The marker sits where the track starts (the CSS --mark: mid-screen on a desktop, near the left edge on a phone).
  let markX = innerWidth / 2;
  const measure = () => { markX = parseFloat(getComputedStyle(track).paddingLeft) || innerWidth / 2; ends = tiles.map((t) => t.offsetLeft + t.offsetWidth); shift = track.scrollWidth - markX; };
  measure(); addEventListener('resize', measure);
  const mWin = $('#mWin'), mDay = $('#mDay'), mDist = $('#mDist');
  const set = (p) => {
    const x = -p * shift; track.style.transform = `translate3d(${x}px,0,0)`;
    const mark = markX - x;
    let lo = 0, hi = ends.length;
    while (lo < hi) { const mid = (lo + hi) >> 1; if (ends[mid] <= mark) lo = mid + 1; else hi = mid; }
    const n = lo;
    if (n !== done) { const [a, b] = n > done ? [done, n] : [n, done]; for (let i = a; i < b; i++) tiles[i].classList.toggle('done', i < n); done = n; }
    mWin.textContent = fmt(n);
    mDay.textContent = n ? fmt((120 + 23 * (n - 1)) / 24) : '0';
    mDist.textContent = n ? fmt(191e6 + 2e6 * (n - 1)) : '0';
  };
  return { set, measure };
}

/* ---------------------------------------------------------------- page assembly */
function counters(root = document) {
  $$('[data-count]', root).forEach((el) => {
    const to = +el.dataset.count, suf = el.dataset.suffix || '';
    if (!to || reduce) return;
    const o = { v: 0 };
    ScrollTrigger.create({ trigger: el, start: 'top 92%', once: true, onEnter: () => gsap.to(o, { v: to, duration: 2, ease: 'expo.out', onUpdate: () => { el.textContent = fmt(o.v) + suf; } }) });
  });
}

function celebrate(btn) {
  const r = btn.getBoundingClientRect();
  for (let i = 0; i < 28; i++) {
    const d = document.createElement('i');
    d.style.cssText = `position:fixed;left:${r.left + r.width / 2}px;top:${r.top + r.height / 2}px;width:8px;height:8px;border-radius:${i % 2 ? 50 : 2}%;background:${i % 3 ? '#F0C25A' : '#6FE3B0'};z-index:80;pointer-events:none;box-shadow:0 0 10px currentColor`;
    document.body.appendChild(d);
    const a = Math.random() * Math.PI * 2, s = 80 + Math.random() * 160;
    gsap.to(d, { x: Math.cos(a) * s, y: Math.sin(a) * s - 60, rotation: Math.random() * 360, opacity: 0, duration: 1.2 + Math.random() * 0.6, ease: 'power3.out', onComplete: () => d.remove() });
  }
}

function init() {
  decodeHeadline();
  window.bcCelebrate = reduce ? null : celebrate;
  // rolling estimate
  {
    const out = $('#getOut'), o = { v: window.bcGot || 0 };
    window.bcRoll = (got) => gsap.to(o, { v: got, duration: 0.5, ease: 'power3.out', overwrite: true, onUpdate: () => { out.textContent = fmt(o.v) + ' BCU'; } });
  }

  const mm = gsap.matchMedia();
  const heroEl = $('#hero');

  // hero entrance
  if (!reduce) {
    gsap.from('.hero .status, .hero .lede, .hero .actions', { y: 28, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.1, delay: 0.9 });
    gsap.from('.hero .panel', { y: 50, opacity: 0, rotateX: 12, transformPerspective: 1200, duration: 1.4, ease: 'expo.out', delay: 1.1 });
    gsap.from('.stats > div', { y: 30, opacity: 0, duration: 1, ease: 'expo.out', stagger: 0.08, delay: 1.3 });
  }
  counters();

  // hero scene
  if (GL) {
    const hero = heroScene($('#heroGL'));
    if (reduce) hero.still();
    else {
      ScrollTrigger.create({ trigger: heroEl, start: 'top bottom', end: 'bottom top', onToggle: (s) => (s.isActive ? hero.start() : hero.stop()) });
      ScrollTrigger.create({ trigger: heroEl, start: 'top top', end: 'bottom top', scrub: true, onUpdate: (s) => hero.setScroll(s.progress) });
      document.addEventListener('visibilitychange', () => (document.hidden ? hero.stop() : ScrollTrigger.isInViewport(heroEl) && hero.start()));
      hero.start();
    }
  } else heroEl.classList.add('nogl');

  // supply
  const supplyEl = $('#supply'), phases = $$('#supply .phases li'), legend = $$('#supply .supply-legend > div');
  const showPhase = (ph) => { phases.forEach((li) => li.classList.toggle('on', +li.dataset.k === ph)); legend.forEach((d) => d.classList.toggle('on', +d.dataset.k <= ph)); };
  if (GL) {
    const sup = supplyScene($('#supplyGL'));
    if (reduce) { supplyEl.classList.add('static'); phases.forEach((li) => li.classList.add('on')); legend.forEach((d) => d.classList.add('on')); sup.still(); }
    else {
      let lastPh = -1;
      ScrollTrigger.create({
        trigger: '.supply-pin', pin: true, start: 'top top', end: () => '+=' + innerHeight * (isMobile() ? 2.2 : 3), scrub: 0.6, anticipatePin: 1,
        onUpdate: (s) => { sup.set(s.progress); const ph = sup.phase(s.progress); if (ph !== lastPh) { lastPh = ph; showPhase(ph); } },
      });
      ScrollTrigger.create({ trigger: supplyEl, start: 'top bottom', end: 'bottom top', onToggle: (s) => (s.isActive ? sup.start() : sup.stop()) });
    }
  } else {
    supplyEl.classList.add('nogl', 'static'); phases.forEach((li) => li.classList.add('on')); legend.forEach((d) => d.classList.add('on'));
    const flat = $('#flat'); for (let i = 0; i < 1000; i++) { const s = document.createElement('span'); s.className = i < 191 ? 'o' : i < 200 ? 'g' : i < 900 ? '' : 'l'; flat.appendChild(s); }
  }

  // proof sequence
  const proof = proofSequence(), psteps = $$('.pstep li');
  if (proof) {
    if (reduce) { proof.tl.progress(1); $('#network').classList.add('static'); psteps.forEach((li) => li.classList.add('on')); }
    else {
      let lastPh = -1;
      ScrollTrigger.create({
        trigger: '.proof-pin', pin: true, start: 'top top', end: () => '+=' + innerHeight * (isMobile() ? 2 : 2.6), scrub: 0.5, anticipatePin: 1, animation: proof.tl,
        onUpdate: (s) => { const ph = proof.phase(s.progress * proof.tl.duration()); if (ph !== lastPh) { lastPh = ph; psteps.forEach((li) => li.classList.toggle('on', +li.dataset.k === ph)); } },
      });
    }
  }

  // client
  const client = liveClient();
  if (!reduce) gsap.fromTo('#app', { rotateX: 26, scale: 0.86, y: 80 }, { rotateX: 0, scale: 1, y: 0, ease: 'none', scrollTrigger: { trigger: '.client-stage', start: 'top 98%', end: 'top 25%', scrub: 0.6 } });
  ScrollTrigger.create({ trigger: '#client', start: 'top 70%', end: 'bottom top', onToggle: (s) => (s.isActive ? client.enter() : client.leave()) });

  // BCU loop
  const loop = bcuLoop();
  if (loop) ScrollTrigger.create({ trigger: '#bcu', start: 'top 80%', end: 'bottom top', onToggle: (s) => (s.isActive ? loop.enter() : loop.leave()) });

  // sale tape
  const tape = saleTape();
  if (tape) {
    if (reduce) tape.set(1);
    else {
      mm.add('(min-width: 1px)', () => {
        ScrollTrigger.create({ trigger: '.tape-pin', pin: true, start: 'top top', end: () => '+=' + innerHeight * (isMobile() ? 1.8 : 2.4), scrub: 0.4, anticipatePin: 1, onUpdate: (s) => tape.set(s.progress), onRefresh: () => tape.measure() });
      });
    }
  }

  // treasury vault
  if (!reduce) {
    const fills = $$('#vault .vbar i');
    const tlv = gsap.timeline({ scrollTrigger: { trigger: '#vault', start: 'top 85%', end: 'top 35%', scrub: 0.6 } });
    fills.forEach((f, i) => tlv.to(f, { scaleX: 1, duration: 1, ease: 'power2.inOut' }, i * 0.55));
  } else $$('#vault .vbar i').forEach((f) => (f.style.transform = 'none'));

  // roadmap
  const lis = $$('#road li');
  if (!reduce) {
    gsap.to('.road-line i', {
      scaleX: 1, ease: 'none',
      scrollTrigger: { trigger: '.road-wrap', start: 'top 75%', end: 'bottom 55%', scrub: 0.5, onUpdate: (s) => lis.forEach((li, i) => li.classList.toggle('lit', s.progress >= i / 3 - 0.001)) },
    });
  } else { lis.forEach((li) => li.classList.add('lit')); $('.road-line i').style.transform = 'none'; }

  // faq open animation
  if (!reduce) $$('.faq details').forEach((d) => d.addEventListener('toggle', () => { if (d.open) gsap.from(d.querySelector('p'), { opacity: 0, y: -8, duration: 0.5, ease: 'power3.out' }); }));

  // reveals
  if (!reduce) {
    ScrollTrigger.batch('.steps .card, .facts .card, .rows .card', { start: 'top 90%', once: true, onEnter: (els) => gsap.from(els, { y: 60, opacity: 0, duration: 1.1, ease: 'expo.out', stagger: 0.08 }) });
    $$('.head .lede, #register form').forEach((el) => gsap.from(el, { y: 30, opacity: 0, duration: 1.1, ease: 'expo.out', scrollTrigger: { trigger: el, start: 'top 90%', once: true } }));
    document.fonts.ready.then(() => {
      $$('main h2').forEach((h) => {
        if (h.closest('.panel')) return;
        SplitText.create(h, {
          type: 'lines', mask: 'lines', autoSplit: true,
          onSplit: (self) => gsap.from(self.lines, { yPercent: 115, duration: 1.2, ease: 'expo.out', stagger: 0.09, scrollTrigger: { trigger: h, start: 'top 88%', once: true } }),
        });
      });
      ScrollTrigger.refresh();
    });
  }

  // pointer spotlight and magnetic buttons
  if (finePointer && !reduce) {
    $$('.card').forEach((c) => c.addEventListener('pointermove', (e) => { const r = c.getBoundingClientRect(); c.style.setProperty('--mx', e.clientX - r.left + 'px'); c.style.setProperty('--my', e.clientY - r.top + 'px'); }));
    $$('.mag').forEach((b) => {
      const xTo = gsap.quickTo(b, 'x', { duration: 0.6, ease: 'power3' }), yTo = gsap.quickTo(b, 'y', { duration: 0.6, ease: 'power3' });
      b.addEventListener('pointermove', (e) => { const r = b.getBoundingClientRect(); xTo((e.clientX - r.left - r.width / 2) * 0.22); yTo((e.clientY - r.top - r.height / 2) * 0.32); });
      b.addEventListener('pointerleave', () => { xTo(0); yTo(0); });
    });
  }
  chrome(); // created last so its positions include the pinned sections above
  addEventListener('load', () => ScrollTrigger.refresh());
}

init();
