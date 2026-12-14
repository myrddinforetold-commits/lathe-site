// The door's picture. Built into /b/door.js by src/bitcomp/build-door.mjs.
// Everything that touches the visitor's machine or wallet is in bitcomp-door.html; this file only draws
// what that page tells it through window.bitcompDoor: the sale clock, the work in progress and the mark.
import * as THREE from 'three';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { UnrealBloomPass } from 'three/examples/jsm/postprocessing/UnrealBloomPass.js';
import { ShaderPass } from 'three/examples/jsm/postprocessing/ShaderPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

const door = window.bitcompDoor;
const TAU = Math.PI * 2;
const clockAngle = (frac) => Math.PI / 2 - frac * TAU;          // clockwise from the top, like a clock
const ease = (t) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);
const hash = (n) => { const s = Math.sin(n * 127.1) * 43758.5453; return s - Math.floor(s); };

if (door) { try { start(); } catch (e) { console.warn('[door] 3D scene not available:', e && e.message); document.body.classList.add('nogl'); } }

function start() {
  const canvas = document.getElementById('gl');
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setClearColor(0x000000, 1);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.0;

  const { view, WINDOWS, YEAR_MS, winStart, winLen, reduce } = door;
  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.3;
  const camera = new THREE.PerspectiveCamera(30, 1, 0.1, 100);
  const rig = new THREE.Group(); scene.add(rig);

  /* ---- metal that can run hot: per-piece heat drives the glow, from ember red through gold to white ---- */
  function hotMetal(colour, roughness) {
    const m = new THREE.MeshStandardMaterial({ color: colour, metalness: 1, roughness });
    m.onBeforeCompile = (s) => {
      s.vertexShader = s.vertexShader
        .replace('#include <common>', '#include <common>\nattribute float aHeat;\nvarying float vHeat;\nvarying vec3 vLocal;')
        .replace('#include <begin_vertex>', '#include <begin_vertex>\nvHeat = aHeat;\nvLocal = position;');
      s.fragmentShader = s.fragmentShader
        .replace('#include <common>', '#include <common>\nvarying float vHeat;\nvarying vec3 vLocal;')
        .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
          {
            float h = clamp(vHeat, 0.0, 1.0);
            vec3 hc = mix(vec3(0.80, 0.09, 0.015), vec3(1.0, 0.62, 0.20), smoothstep(0.18, 0.72, h));
            hc = mix(hc, vec3(1.0, 0.93, 0.80), smoothstep(0.80, 1.0, h));
            float inner = 0.6 + 0.8 * (0.5 - vLocal.y);
            totalEmissiveRadiance += hc * h * h * 1.5 * inner;
          }`);
    };
    m.customProgramCacheKey = () => 'hot-metal';
    return m;
  }

  /* ---- the core: the Bitcomp mark as a machined gold disc, with a fire behind the keyhole ---- */
  const shape = new THREE.Shape(); shape.absarc(0, 0, 1, 0, TAU, false);
  const hole = new THREE.Path(), hr = 15 / 32, hw = 4 / 32, hy = Math.sqrt(hr * hr - hw * hw), top = 22 / 32;
  hole.moveTo(-hw, top); hole.lineTo(-hw, hy);
  hole.absarc(0, 0, hr, Math.atan2(hy, -hw), Math.atan2(hy, hw) + TAU, false);
  hole.lineTo(hw, top); hole.closePath(); shape.holes.push(hole);
  const coreGeo = new THREE.ExtrudeGeometry(shape, { depth: 0.24, bevelEnabled: true, bevelThickness: 0.035, bevelSize: 0.035, bevelSegments: 4, curveSegments: 72 });
  coreGeo.translate(0, 0, -0.12);
  const brushed = (() => {                                        // circular brushing, so the gold is not a flat colour
    const c = document.createElement('canvas'); c.width = c.height = 512; const x = c.getContext('2d');
    x.fillStyle = '#8a8a8a'; x.fillRect(0, 0, 512, 512);
    for (let i = 0; i < 2600; i++) {
      const r = 10 + hash(i) * 250, a = hash(i + 0.5) * TAU, len = 0.05 + hash(i + 0.25) * 0.5, v = Math.floor(90 + hash(i + 0.75) * 120);
      x.strokeStyle = `rgba(${v},${v},${v},0.35)`; x.lineWidth = 0.6 + hash(i + 0.1) * 1.2; x.beginPath(); x.arc(256, 256, r, a, a + len); x.stroke();
    }
    const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(0.5, 0.5); t.offset.set(0.5, 0.5); t.anisotropy = 8; return t;
  })();
  const gold = new THREE.MeshStandardMaterial({ color: 0xeeb24a, metalness: 1, roughness: 0.9, roughnessMap: brushed, envMapIntensity: 0.85 });
  const core = new THREE.Mesh(coreGeo, gold); rig.add(core);
  const fireTex = (() => {
    const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d'), g = x.createRadialGradient(64, 64, 0, 64, 64, 64);
    g.addColorStop(0, '#fff'); g.addColorStop(0.35, '#ffd9a0'); g.addColorStop(0.75, '#ff8a2a'); g.addColorStop(1, '#5a1c04');
    x.fillStyle = g; x.fillRect(0, 0, 128, 128); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
  })();
  const fire = new THREE.Mesh(new THREE.CircleGeometry(0.62, 48), new THREE.MeshBasicMaterial({ map: fireTex, toneMapped: false }));
  fire.position.z = -0.1; rig.add(fire);
  const coreLight = new THREE.PointLight(0xffb04a, 3, 7, 1.8); coreLight.position.set(0, 0, 0.3); rig.add(coreLight);

  /* ---- 351 fins, one per sale window, each as wide as its window is long ---- */
  const R_FIN = 2.5, FIN_LEN = 0.7, cold = 0x2b2e2d;
  const finGeo = new THREE.BoxGeometry(1, 1, 1), finHeat = new Float32Array(WINDOWS);
  finGeo.setAttribute('aHeat', new THREE.InstancedBufferAttribute(finHeat, 1));
  const fins = new THREE.InstancedMesh(finGeo, hotMetal(cold, 0.34), WINDOWS); rig.add(fins);
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qz = new THREE.Quaternion(), qy = new THREE.Quaternion(), v3 = new THREE.Vector3(), s3 = new THREE.Vector3();
  const Z = new THREE.Vector3(0, 0, 1), Y = new THREE.Vector3(0, 1, 0);
  function placeFin(i, lift) {
    const f0 = winStart(i) / YEAR_MS, f1 = (winStart(i) + winLen(i)) / YEAR_MS, a = clockAngle((f0 + f1) / 2), arc = (f1 - f0) * TAU * R_FIN;
    qz.setFromAxisAngle(Z, a - Math.PI / 2); qy.setFromAxisAngle(Y, i === 0 ? 0 : 0.55); q.copy(qz).multiply(qy);
    v3.set(Math.cos(a) * (R_FIN + lift * 0.1), Math.sin(a) * (R_FIN + lift * 0.1), lift * 0.16);
    s3.set(i === 0 ? arc * 0.92 : arc * 0.5, FIN_LEN * (1 + lift * 0.25), i === 0 ? 0.42 : 0.5);
    fins.setMatrixAt(i, m4.compose(v3, q, s3));
  }
  for (let i = 0; i < WINDOWS; i++) placeFin(i, 0);
  let lifted = -1;

  /* ---- the mark: 256 plates in four rings. Cold until the work is done, then the set bits burn in ---- */
  const BIT_R = [1.3, 1.52, 1.74, 1.96], BITS = 256;
  const bitGeo = new THREE.BoxGeometry(1, 1, 1), bitHeat = new Float32Array(BITS);
  bitGeo.setAttribute('aHeat', new THREE.InstancedBufferAttribute(bitHeat, 1));
  const plates = new THREE.InstancedMesh(bitGeo, hotMetal(0x202322, 0.42), BITS); rig.add(plates);
  const raised = new Float32Array(BITS);
  function placeBit(n, up) {
    const k = n >> 6, j = n & 63, a = clockAngle((j + 0.5) / 64), r = BIT_R[k];
    qz.setFromAxisAngle(Z, a - Math.PI / 2); v3.set(Math.cos(a) * r, Math.sin(a) * r, -0.04 + up * 0.13);
    s3.set(TAU * r / 64 * 0.78, 0.165, 0.05 + up * 0.1); plates.setMatrixAt(n, m4.compose(v3, qz, s3));
  }
  for (let n = 0; n < BITS; n++) placeBit(n, 0);

  /* ---- the hand: where now is in the year ---- */
  const hand = new THREE.Mesh(new THREE.ConeGeometry(0.055, 0.22, 3), new THREE.MeshBasicMaterial({ color: 0xffffff }));
  rig.add(hand);

  /* ---- sparks thrown while the machine works, dust for depth, and a ring thrown out when something closes ---- */
  const SPARKS = 1400, sp = new Float32Array(SPARKS * 3), ss = new Float32Array(SPARKS);
  for (let i = 0; i < SPARKS; i++) { const a = hash(i) * TAU, z = (hash(i + 0.3) - 0.35) * 0.9; sp[i * 3] = Math.cos(a); sp[i * 3 + 1] = Math.sin(a); sp[i * 3 + 2] = z; ss[i] = hash(i + 0.7); }
  const sparkGeo = new THREE.BufferGeometry(); sparkGeo.setAttribute('position', new THREE.BufferAttribute(sp, 3)); sparkGeo.setAttribute('aSeed', new THREE.BufferAttribute(ss, 1));
  const sparkMat = new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    uniforms: { uTime: { value: 0 }, uAmt: { value: 0 }, uPx: { value: 1 } },
    vertexShader: `attribute float aSeed; uniform float uTime, uAmt, uPx; varying float vA;
      void main(){ float life = fract(uTime * (0.22 + aSeed * 0.5) + aSeed * 17.0);
        vec3 p = position * (0.35 + life * (1.5 + aSeed * 2.6)); p.z = position.z * life * 2.2 + life * life * 0.8;
        vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv;
        vA = (1.0 - life) * uAmt * step(aSeed, uAmt + 0.04);
        gl_PointSize = uPx * (0.5 + aSeed) * (1.0 - life * 0.6) / -mv.z; }`,
    fragmentShader: `varying float vA; void main(){ float d = length(gl_PointCoord - 0.5); float a = smoothstep(0.5, 0.0, d) * vA; gl_FragColor = vec4(vec3(1.0, 0.66, 0.26) * 2.6 * a, a); }`,
  });
  const sparks = new THREE.Points(sparkGeo, sparkMat); sparks.frustumCulled = false; rig.add(sparks);
  const DUST = 420, dp = new Float32Array(DUST * 3);
  for (let i = 0; i < DUST; i++) { dp[i * 3] = (hash(i + 3) - 0.5) * 20; dp[i * 3 + 1] = (hash(i + 5) - 0.5) * 13; dp[i * 3 + 2] = (hash(i + 7) - 0.6) * 12; }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(dp, 3));
  const dust = new THREE.Points(dustGeo, new THREE.PointsMaterial({ color: 0xd8c9a4, size: 0.024, sizeAttenuation: true, transparent: true, opacity: 0.28, depthWrite: false }));
  scene.add(dust);
  const waves = [0, 1, 2].map(() => { const w = new THREE.Mesh(new THREE.RingGeometry(0.985, 1, 160), new THREE.MeshBasicMaterial({ color: 0xffc46a, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false, side: THREE.DoubleSide })); w.visible = false; rig.add(w); return { mesh: w, t0: 0 }; });
  let seenRipples = 0, kick = 0, kickAt = -1e9;

  /* ---- light ---- */
  const cool = !!door.cool;
  const key = new THREE.DirectionalLight(cool ? 0xdfe9ff : 0xfff0dc, 2.2); key.position.set(-7, 8, 2.2);   // raking, so flat faces never mirror it into the lens scene.add(key);
  const rim = new THREE.DirectionalLight(cool ? 0x7fc4ff : 0xa9d4ff, cool ? 2.6 : 1.7); rim.position.set(6, -3, -5); scene.add(rim);

  /* ---- finishing: bloom on what is hot, then lens fringe, vignette and grain so black is not flat ---- */
  const composer = new EffectComposer(renderer);
  composer.addPass(new RenderPass(scene, camera));
  const bloom = new UnrealBloomPass(new THREE.Vector2(256, 256), 0.55, 0.55, 0.86); composer.addPass(bloom);
  composer.addPass(new OutputPass());
  const lens = new ShaderPass({
    uniforms: { tDiffuse: { value: null }, uTime: { value: 0 }, uRes: { value: new THREE.Vector2(1, 1) }, uDim: { value: 1 }, uCool: { value: door.cool ? 1 : 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D tDiffuse; uniform float uTime, uDim, uCool; uniform vec2 uRes; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 c = vUv - 0.5; float r2 = dot(c, c); vec2 off = c * r2 * 0.02;
        vec3 col = vec3(texture2D(tDiffuse, vUv + off).r, texture2D(tDiffuse, vUv).g, texture2D(tDiffuse, vUv - off).b);
        col *= mix(1.0, 0.3, smoothstep(0.12, 0.8, r2 * 1.7));
        col += (h(floor(vUv * uRes) + fract(uTime) * 91.7) - 0.5) * (0.028 + 0.05 * dot(col, vec3(0.33)));
        float lum = dot(col, vec3(0.3, 0.55, 0.15)); col = mix(col, col * vec3(0.86, 1.0, 1.16) + vec3(0.0, 0.004, 0.009), uCool * (1.0 - smoothstep(0.0, 0.45, lum)));
        gl_FragColor = vec4(col * uDim, 1.0); }`,
  });
  composer.addPass(lens);

  /* ---- framing: where the object sits on screen at each step ---- */
  let W = 1, H = 1, dpr = 1, fitDist = 16;
  const pose = { dist: 16, x: 0, y: 0, tilt: -0.3, dim: 1 }, aim = { dist: 16, x: 0, y: 0, tilt: -0.3, dim: 1 };
  const tanHalf = Math.tan(THREE.MathUtils.degToRad(15));
  // One composition for every step: the object beside the column on wide screens, above it on narrow ones.
  // x and y are fractions of the screen; the lens is shifted, so the object is never seen from an angle.
  function frameFor(step) {
    const stacked = W < 860, span = 6.2, L = door.layout || {};
    const across = stacked ? Math.min(0.84 * W, (L.stackH || 0.36) * H) : Math.min((L.acrossH || 0.72) * H, (L.acrossW || 0.54) * W);
    fitDist = (span / (across / H)) / (2 * tanHalf);
    aim.dist = fitDist * (step === 'work' ? (stacked ? 0.9 : 0.86) : 1);
    aim.dim = 1; aim.tilt = step === 'work' ? -0.12 : -0.3;
    aim.x = stacked ? 0 : (L.x === undefined ? 0.18 : L.x); aim.y = stacked ? (L.stackY === undefined ? 0.255 : L.stackY) : (L.y || 0);
  }
  function resize() {
    const r = canvas.getBoundingClientRect(); W = Math.max(1, Math.round(r.width)); H = Math.max(1, Math.round(r.height));
    dpr = Math.min(4, Math.min(window.devicePixelRatio || 1, W < 700 ? 1.75 : 2) * (door.sharp || 1));   // sharp: extra resolution for a small canvas
    renderer.setPixelRatio(dpr); renderer.setSize(W, H, false); composer.setPixelRatio(dpr); composer.setSize(W, H);
    camera.aspect = W / H; camera.updateProjectionMatrix();
    lens.uniforms.uRes.value.set(W * dpr / 1.5, H * dpr / 1.5); sparkMat.uniforms.uPx.value = H * dpr * 0.09;
    frameFor(door.step());
  }
  resize(); Object.assign(pose, aim); pose.dist = aim.dist * 1.25;
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvas); else addEventListener('resize', resize);
  const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
  if (matchMedia('(pointer: fine)').matches) addEventListener('pointermove', (e) => { pointer.tx = e.clientX / innerWidth - 0.5; pointer.ty = e.clientY / innerHeight - 0.5; });

  /* ---- one frame ---- */
  const t0 = performance.now(); let last = t0, lastStep = '', flickTick = -1, onScreen = true;
  new IntersectionObserver((es) => { onScreen = es[0].isIntersecting; }).observe(canvas);
  function update(now, dt, snapshot) {
    const t = (now - t0) / 1000, wall = Date.now(), ck = door.clock(wall), step = door.step();
    if (step !== lastStep) { lastStep = step; frameFor(step); }
    const boot = reduce || snapshot ? 1 : ease(t / 2.4), beat = reduce ? 0.3 : Math.exp(-((wall % 1000) / 1000) * 5);
    const working = view.work >= 0 ? view.work : -1;
    kick = snapshot ? 0 : Math.exp(-(now - kickAt) / 480);

    // fins: closed windows glow, hottest where most recent; the open one is white hot; the rest are cold
    const closed = Math.floor(ck.closed * boot), cur = ck.state === 'open' && boot >= 1 ? ck.i : -1;
    for (let i = 0; i < WINDOWS; i++) finHeat[i] = i < closed ? 0.3 + 0.46 * Math.exp(-(closed - 1 - i) / 9) : 0;
    if (cur >= 0) finHeat[cur] = 0.88 + 0.12 * beat;
    finGeo.attributes.aHeat.needsUpdate = true;
    if (cur !== lifted) { if (lifted >= 0) placeFin(lifted, 0); if (cur >= 0) placeFin(cur, 1); lifted = cur; fins.instanceMatrix.needsUpdate = true; }

    // the hand
    const ha = clockAngle(ck.state === 'open' ? ck.t / YEAR_MS : ck.state === 'after' ? 1 : 0);
    hand.position.set(Math.cos(ha) * 3.08, Math.sin(ha) * 3.08, 0); hand.rotation.z = ha + Math.PI / 2;
    hand.material.color.setScalar(ck.state === 'open' ? 1.6 : 0.35);

    // the mark's plates: flicker while the machine works, then lock in ring by ring
    const bits = view.bits, tick = Math.floor(now / 70);
    let moved = false;
    for (let n = 0; n < BITS; n++) {
      const k = n >> 6, j = n & 63; let heat = 0, up = 0;
      if (bits) {
        const shown = Math.floor(64 * Math.max(0, Math.min(1, view.reveal * 1.45 - k * 0.15)));
        if (j < shown && ((bits[n >> 3] >> (7 - (n & 7))) & 1)) { heat = [0.7, 0.64, 0.58, 0.53][k]; up = 1; }
        else if (j === shown && view.reveal < 1) heat = 1;
      } else if (working >= 0 && hash(n * 3.1 + tick * 0.618) < 0.08 + working * 0.34) heat = 0.35 + 0.5 * hash(n + tick);
      bitHeat[n] = heat;
      if (raised[n] !== up) { raised[n] = up; placeBit(n, up); moved = true; }
    }
    bitGeo.attributes.aHeat.needsUpdate = true; if (moved) plates.instanceMatrix.needsUpdate = true;

    // the fire behind the keyhole, and the sparks
    const lit = view.bits ? Math.min(1, view.reveal) : 0;
    const glow = boot * (0.9 - 0.35 * lit + 0.5 * beat + (working >= 0 ? 0.6 + 2.6 * working : 0) + kick * 1.5);
    fire.material.color.setScalar(0.5 + glow * 0.55); coreLight.intensity = 1 + glow * 2.2;
    const want = working >= 0 ? 0.2 + 0.8 * working : 0;
    sparkMat.uniforms.uAmt.value += (want - sparkMat.uniforms.uAmt.value) * Math.min(1, dt * (want ? 6 : 1.4));
    sparkMat.uniforms.uTime.value = t;

    // rings thrown out when a window closes, a mark is made or a declaration is signed
    while (seenRipples < view.ripples.length) { const w = waves[seenRipples % waves.length]; w.t0 = now; w.mesh.visible = true; seenRipples++; kickAt = now; }
    if (view.ripples.length < seenRipples) seenRipples = view.ripples.length;
    for (const w of waves) { if (!w.mesh.visible) continue; const e = (now - w.t0) / 1700; if (e >= 1) { w.mesh.visible = false; continue; } w.mesh.scale.setScalar(3.2 + ease(e) * 3.4); w.mesh.material.opacity = (1 - e) * 0.9; }
    bloom.strength = (0.55 - 0.17 * lit + kick * 0.8 + (working >= 0 ? working * 0.55 : 0)) * Math.min(1, Math.pow(fitDist / pose.dist, 1.6));

    // camera
    if (!snapshot) {
      const f = reduce ? 1 : 1 - Math.exp(-dt * 2.6);
      pose.dist += (aim.dist - pose.dist) * f; pose.x += (aim.x - pose.x) * f; pose.y += (aim.y - pose.y) * f; pose.tilt += (aim.tilt - pose.tilt) * f; pose.dim += (aim.dim - pose.dim) * f;
      pointer.x += (pointer.tx - pointer.x) * Math.min(1, dt * 3); pointer.y += (pointer.ty - pointer.y) * Math.min(1, dt * 3);
      const drift = reduce ? 0 : 1, shake = working >= 0 && !reduce ? working * 0.012 : 0;
      rig.position.set((hash(tick) - 0.5) * shake, (hash(tick + 9) - 0.5) * shake, 0);
      camera.setViewOffset(W, H, -pose.x * W, pose.y * H, W, H);
      rig.rotation.x = pose.tilt + drift * (Math.sin(t * 0.21) * 0.04 + pointer.y * 0.14);
      if (working < 0 && aim.tilt < -0.2) rig.rotation.x = Math.min(rig.rotation.x, -0.24);   // face-on, the metal mirrors the room and the mark washes out
      rig.rotation.y = drift * (Math.sin(t * 0.13) * 0.22 + pointer.x * 0.24);
      dust.rotation.y = t * 0.012 * drift; dust.position.y = Math.sin(t * 0.05) * 0.3 * drift;
      camera.position.set(0, 0, pose.dist); camera.lookAt(0, 0, 0);
      lens.uniforms.uDim.value = pose.dim * (0.25 + 0.75 * boot);
      // where the object is on screen, for a page that draws labels over it
      view.frame = { x: W / 2 + pose.x * W, y: H / 2 - pose.y * H, s: H / (2 * pose.dist * tanHalf), tilt: rig.rotation.x };
    }
    lens.uniforms.uTime.value = reduce ? 0.3 : t;
  }
  let lastDraw = 0;
  function loop(now) {
    requestAnimationFrame(loop);
    if (document.hidden || !onScreen) { last = now; return; }
    if (reduce && now - lastDraw < 400) return;                 // still picture: redraw only to follow the clock
    const dt = Math.min(0.25, (now - last) / 1000); last = now; lastDraw = now;
    update(now, dt, false); composer.render();
  }

  // A square, front-on picture of the object as it is now, for the image people save.
  view.snapshot = (px) => {
    const keep = { rx: rig.rotation.x, ry: rig.rotation.y, z: camera.position.z, dim: lens.uniforms.uDim.value, dust: dust.visible, bloom: bloom.strength };
    renderer.setPixelRatio(1); renderer.setSize(px, px, false); composer.setPixelRatio(1); composer.setSize(px, px); camera.clearViewOffset(); camera.aspect = 1; camera.updateProjectionMatrix();
    lens.uniforms.uRes.value.set(px / 1.5, px / 1.5);
    rig.position.set(0, 0, 0); rig.rotation.set(-0.2, 0.12, 0); camera.position.set(0, 0, (6.2 / 0.86) / (2 * tanHalf)); camera.lookAt(0, 0, 0); lens.uniforms.uDim.value = 1; dust.visible = false;
    update(performance.now(), 0.016, true); bloom.strength = 0.4; composer.render();
    const out = document.createElement('canvas'); out.width = out.height = px; out.getContext('2d').drawImage(canvas, 0, 0, px, px);
    rig.rotation.set(keep.rx, keep.ry, 0); bloom.strength = keep.bloom; camera.position.z = keep.z; lens.uniforms.uDim.value = keep.dim; dust.visible = keep.dust;
    resize(); return out;
  };

  view.gl = true; document.body.classList.add('gl');
  requestAnimationFrame(loop);
}
