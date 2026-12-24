/* ===========================
   Lluc Vivet Torras — Portfolio
   js/skigame.js  ·  雪の道 Snow Run, a downhill run on the volcano, seen through your own goggles

   Steer: mouse / ← → (A D) / drag on touch.  Tuck: hold click or Space.
   Dodge pines and rocks, ride through torii gates (+100), grab gold koban (+25).
   =========================== */
import * as THREE from 'three';
import { U, patch, surface, setAniso, Film } from './world-kit.js';
import { buildSlope, SUN } from './world-snow.js';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));
const rand = (a, b) => a + Math.random() * (b - a);

const HALF = 9;            // half width of the run
const SPAWN_Z = -150;      // where new things appear
const BEST_KEY = 'lvt-snowrun-best';

export function createSkiGame({ container, reduceMotion = false }) {
  const $ = id => container.querySelector('#' + id);
  const ui = {
    score: $('skiScore'), speed: $('skiSpeed'), best: $('skiBest'),
    start: $('skiStart'), over: $('skiOver'), final: $('skiFinal'), finalBest: $('skiFinalBest'),
    go: $('skiGo'), retry: $('skiRetry'), toast: $('skiToast')
  };
  let best = 0;
  try { best = +localStorage.getItem(BEST_KEY) || 0; } catch {}
  ui.best.textContent = best;

  /* ---------- renderer / scene ---------- */
  const canvas = document.createElement('canvas');
  canvas.className = 'ski-canvas';
  const coarse = matchMedia('(pointer: coarse)').matches;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: false, powerPreference: 'high-performance' });
  renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.autoClear = false; setAniso(coarse ? 2 : 4);
  const film = new Film(renderer, { msaa: coarse ? 2 : 4 }); film.out.uniforms.expo.value = 0.88; film.out.uniforms.bloom.value = 0.10;
  container.prepend(canvas);
  let W = container.clientWidth || innerWidth, H = container.clientHeight || innerHeight, q = coarse ? 0.8 : 1, span = 0, frames = 0;
  function layout() { const s = Math.min(Math.min(window.devicePixelRatio || 1, 1.5) * q, Math.sqrt((coarse ? 1.1e6 : 2.1e6) / (W * H))), a = Math.max(2, Math.round(W * s)), b = Math.max(2, Math.round(H * s)); renderer.setPixelRatio(1); renderer.setSize(a, b, false); film.size(a, b); }
  layout();
  const Qs = [1, 0.86, 0.74, 0.63, 0.54, 0.46]; let settle = 0, good = 0, ceil = 2;
  function adapt(real) {                      // too slow for a second: fewer pixels, same speed; smooth for a while: try more
    if (!(real > 0) || real > 0.6 || (settle += real) < 2) { span = frames = 0; return; }        // the first moments are uploads, not the card's pace
    span += real; frames++; if (span < 1) return;
    const pace = span / frames, n = frames; span = frames = 0; if (n < 5 || document.hidden) return;
    if (pace > 0.0225) { good = 0; ceil = q; const t = q * clamp(Math.sqrt(0.0165 / pace), 0.6, 0.92), nx = Qs.find(v => v <= t + 0.02 && v < q) ?? 0.46; if (nx < q) { q = nx; layout(); } }
    else if (pace < 0.0178 && ++good >= 6) { good = 0; const up = [...Qs].reverse().find(v => v > q + 0.01); if (up && up < ceil) { q = up; layout(); } }
  }

  const scene = new THREE.Scene();
  const DROP = 0.00075;                       // the slope falls away: anything at distance z sits DROP * z² lower
  const fall = z => (z < 0 ? -DROP * z * z : 0);
  const slope = buildSlope(renderer, { coarse, drop: DROP, onError: e => console.warn('Part of the slope did not load:', e.message) });
  slope.ready.then(t => { scene.environment = t; });
  const camera = new THREE.PerspectiveCamera(62, W / H, 0.05, 420);
  scene.add(camera);
  const sun = new THREE.DirectionalLight(new THREE.Color(1, 0.53, 0.27), 3.2);
  sun.position.copy(SUN).multiplyScalar(40);
  scene.add(sun);
  const std = o => patch(new THREE.MeshPhysicalMaterial(o), { key: 'ski' });

  const snow = slope.snow;
  const groundGeo = new THREE.PlaneGeometry(190, 230, 1, 90); groundGeo.rotateX(-Math.PI / 2); groundGeo.translate(0, 0, -102);
  const ground = new THREE.Mesh(groundGeo, snow); ground.frustumCulled = false; ground.renderOrder = -1;
  scene.add(ground);

  /* ---------- your skis ---------- */
  const player = new THREE.Group();
  const skiTex = (() => {                                          // red lacquer over wood, two gold lines, snow caught on the edges
    const c = document.createElement('canvas'); c.width = 128; c.height = 2048; const x = c.getContext('2d');
    x.fillStyle = '#6e0f0c'; x.fillRect(0, 0, 128, 2048);
    for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(${Math.random() < 0.5 ? '30,2,2' : '190,50,34'},${0.03 + Math.random() * 0.06})`; x.fillRect(Math.random() * 128, Math.random() * 2048 - 300, 1 + Math.random() * 2, 300 + Math.random() * 900); }
    x.fillStyle = '#c9973f'; x.fillRect(48, 560, 3, 1500); x.fillRect(77, 560, 3, 1500);
    x.strokeStyle = '#d6a64c'; x.lineWidth = 4; x.beginPath(); x.ellipse(64, 480, 20, 60, 0, 0, 7); x.stroke();
    for (let i = 0; i < 900; i++) { const e = Math.pow(Math.random(), 2.4) * 40, r = 0.6 + Math.random() * 2.2; x.fillStyle = `rgba(226,234,248,${0.25 + Math.random() * 0.6})`; x.beginPath(); x.ellipse(Math.random() < 0.5 ? e : 128 - e, Math.random() * 2048, r, r * 5, 0, 0, 7); x.fill(); }
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t;
  })();
  const skis = [-1, 1].map(sd => {
    const NZ = 64, NX = 14, pos = [], uv = [], idx = [];             // a ski seen from above: waisted, domed, rolled edges, turned-up tip
    for (let a = 0; a <= NZ; a++) {
      const l = a / NZ, z = 0.3 - l * 2.0, end = Math.sqrt(Math.max(0, 1 - Math.pow(clamp((l - 0.86) / 0.14, 0, 1), 2)));
      const w = (0.044 + 0.017 * Math.pow(Math.abs(l - 0.35) / 0.5, 2)) * Math.max(0.02, end), k = clamp((l - 0.72) / 0.28, 0, 1);
      for (let b = 0; b <= NX; b++) {
        const x = (b / NX) * 2 - 1, edge = Math.pow(Math.abs(x), 6);
        pos.push(x * w, 0.012 + 0.006 * (1 - x * x) - edge * 0.016 + k * k * 0.17, z); uv.push(b / NX, l);
        if (a < NZ && b < NX) { const p = a * (NX + 1) + b, q = p + NX + 1; idx.push(p, p + 1, q, p + 1, q + 1, q); }
      }
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx); g.computeVertexNormals();
    const m = new THREE.Mesh(g, std({ map: skiTex, roughness: 0.42, clearcoat: 0.7, clearcoatRoughness: 0.18, side: THREE.DoubleSide }));
    m.position.set(sd * 0.17, 0.05, 0);
    player.add(m);
    return m;
  });
  scene.add(player);

  /* ---------- obstacles, gates, coins ---------- */
  const soft = (() => {                                            // a soft round dot, for snowflakes, spray and contact shadows
    const c = document.createElement('canvas'); c.width = c.height = 64;
    const x = c.getContext('2d'), g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
    g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.4, 'rgba(255,255,255,.55)'); g.addColorStop(1, 'rgba(255,255,255,0)');
    x.fillStyle = g; x.fillRect(0, 0, 64, 64);
    return new THREE.CanvasTexture(c);
  })();
  const shadowMat = new THREE.MeshBasicMaterial({ map: soft, color: '#141c30', transparent: true, opacity: 0.5, depthWrite: false });
  const shadowGeo = new THREE.PlaneGeometry(1, 1); shadowGeo.rotateX(-Math.PI / 2);
  const blob = (g, w, l, x = 0, z = 0) => { const m = new THREE.Mesh(shadowGeo, shadowMat); m.scale.set(w, 1, l); m.position.set(x, 0.03, z); m.renderOrder = 1; g.add(m); };
  const wood = surface('weathered_planks');
  const lacquer = std({ color: '#b3260f', roughnessMap: wood.r, normalMap: wood.n, normalScale: new THREE.Vector2(0.5, 0.5), roughness: 0.8, clearcoat: 0.35, clearcoatRoughness: 0.35 });
  const beamMat = std({ color: '#1a1310', roughness: 0.6, normalMap: wood.n });
  const snowMat = std({ color: '#dfe6f0', roughness: 0.95 });
  const goldMat = std({ color: '#f0b24a', metalness: 1, roughness: 0.26, emissive: '#5a3208', emissiveIntensity: 0.35 });

  function makePine() {
    const g = new THREE.Group(), v = slope.firs[Math.floor(Math.random() * slope.firs.length)], t = new THREE.Mesh(v[0], slope.firMat);
    const size = rand(4.4, 7.4); t.scale.set(size, size, size); t.position.y = -0.06; t.rotation.y = rand(0, 6.28);
    g.add(t); blob(g, size * 0.62, size * 0.5, 0.2, 0.7);
    g.userData = { kind: 'pine', r: 0.75, lod: v, tree: t };
    return g;
  }
  const detail = o => { const u = o.userData; if (u.lod) { const k = o.position.z < -48 ? 1 : 0; if (u.tree.geometry !== u.lod[k]) u.tree.geometry = u.lod[k]; } };
  function makeRock() {
    const g = new THREE.Group(), k = slope.rocks[Math.floor(Math.random() * slope.rocks.length)];
    if (k) { const r = new THREE.Mesh(k.g, k.m); r.scale.copy(k.s).multiplyScalar(1.15); r.position.y = -k.h * 0.22; r.rotation.y = rand(0, 6.28); g.add(r); }
    blob(g, 3.2, 2.6, 0.1, 0.4);
    g.userData = { kind: 'rock', r: 0.95 };
    return g;
  }
  function makeGate() {
    const g = new THREE.Group(), add = (geo, m, x, y, z = 0) => { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); g.add(o); return o; };
    [-1.9, 1.9].forEach(x => {
      add(new THREE.CylinderGeometry(0.13, 0.165, 3.3, 20), lacquer, x, 1.65); add(new THREE.CylinderGeometry(0.20, 0.23, 0.42, 20), beamMat, x, 0.2);
      add(new THREE.SphereGeometry(0.42, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), snowMat, x, 0).scale.set(1, 0.35, 1); blob(g, 1.5, 1.1, x);
    });
    add(new THREE.BoxGeometry(4.5, 0.18, 0.15), lacquer, 0, 2.55);
    // the top beam sweeps up at both ends and carries a cushion of snow
    const sweep = (w, h, d, y, m) => { const b = new THREE.BoxGeometry(w, h, d, 24, 1, 1), P = b.attributes.position; for (let i = 0; i < P.count; i++) P.setY(i, P.getY(i) + Math.pow(Math.abs(P.getX(i)) / 2.6, 2.6) * 0.20); b.computeVertexNormals(); return add(b, m, 0, y); };
    sweep(4.9, 0.17, 0.24, 3.10, lacquer); sweep(5.3, 0.15, 0.34, 3.26, beamMat); sweep(5.24, 0.13, 0.32, 3.38, snowMat);
    add(new THREE.BoxGeometry(0.16, 0.42, 0.10), beamMat, 0, 2.82);
    g.userData = { kind: 'gate', r: 1.9 };
    return g;
  }
  function makeCoin() {
    const g = new THREE.Group(), sh = new THREE.Shape(); sh.absellipse(0, 0, 0.27, 0.42, 0, Math.PI * 2);
    const c = new THREE.Mesh(new THREE.ExtrudeGeometry(sh, { depth: 0.035, bevelEnabled: true, bevelSize: 0.022, bevelThickness: 0.018, bevelSegments: 3, curveSegments: 28 }), goldMat);
    const spin = new THREE.Group(); spin.position.y = 0.95; spin.add(c);
    for (const y of [-0.2, -0.1, 0, 0.1, 0.2]) { const l = new THREE.Mesh(new THREE.BoxGeometry(0.36 * Math.sqrt(1 - (y / 0.42) ** 2), 0.012, 0.085), goldMat); l.position.set(0, y, 0.018); spin.add(l); }
    g.add(spin); blob(g, 0.9, 0.6);
    g.userData = { kind: 'coin', r: 0.8, spin };
    return g;
  }
  const pools = { pine: [], rock: [], gate: [], coin: [] };
  const live = [];
  function take(kind) {
    const p = pools[kind];
    const o = p.length ? p.pop() : ({ pine: makePine, rock: makeRock, gate: makeGate, coin: makeCoin })[kind]();
    o.visible = true; o.userData.done = false; o.scale.setScalar(1);
    if (!o.parent) scene.add(o);
    live.push(o);
    return o;
  }
  function recycle(o) { o.visible = false; pools[o.userData.kind].push(o); }

  // scenery pines along the edges (no collision)
  const edgePines = [];
  const EDGE = 54;
  for (let i = 0; i < EDGE; i++) {
    const p = makePine(); const sd = i % 2 ? 1 : -1;
    p.position.set(sd * rand(HALF + 2.5, HALF + 22), 0, -i * 6 * 26 / EDGE); p.scale.setScalar(rand(1, 1.7));
    scene.add(p); edgePines.push(p);
  }

  /* ---------- particles: falling snow + spray from the skis ---------- */
  const FN = reduceMotion ? 300 : 900;
  const fPos = new Float32Array(FN * 3);
  for (let i = 0; i < FN; i++) { fPos[i * 3] = rand(-25, 25); fPos[i * 3 + 1] = rand(0, 18); fPos[i * 3 + 2] = rand(-90, 10); }
  const fGeo = new THREE.BufferGeometry(); fGeo.setAttribute('position', new THREE.BufferAttribute(fPos, 3));
  scene.add(new THREE.Points(fGeo, new THREE.PointsMaterial({ map: soft, color: '#8f9ab0', size: 0.10, transparent: true, opacity: 0.7, depthWrite: false })));
  const SN = 260, sPos = new Float32Array(SN * 3), sVel = new Float32Array(SN * 3), sLife = new Float32Array(SN);
  const sGeo = new THREE.BufferGeometry(); sGeo.setAttribute('position', new THREE.BufferAttribute(sPos, 3));
  scene.add(new THREE.Points(sGeo, new THREE.PointsMaterial({ map: soft, color: '#9aa6bd', size: 0.30, transparent: true, opacity: 0.5, depthWrite: false })));
  let sCursor = 0;
  function spray(x, z, n, power) {
    for (let i = 0; i < n; i++) {
      const k = sCursor; sCursor = (sCursor + 1) % SN;
      sPos[k * 3] = x + rand(-0.3, 0.3); sPos[k * 3 + 1] = 0.1; sPos[k * 3 + 2] = z + rand(-0.2, 0.4);
      sVel[k * 3] = rand(-1, 1) * power; sVel[k * 3 + 1] = rand(1, 3) * power; sVel[k * 3 + 2] = rand(1, 4);
      sLife[k] = rand(0.4, 0.9);
    }
  }

  /* ---------- game state ---------- */
  const S = { mode: 'idle', speed: 0, score: 0, x: 0, targetX: 0, vx: 0, tuck: false, nextSpawn: 0, crashT: 0, t: 0, keys: 0 };
  function reset() {
    while (live.length) recycle(live.pop());
    Object.assign(S, { speed: 15, score: 0, x: 0, targetX: 0, vx: 0, tuck: false, nextSpawn: 20, crashT: 0, t: 0, keys: 0 });
    player.position.set(0, 0, 0); player.rotation.set(0, 0, 0); lean = 0; camX = 0;
    // a few things already on the slope so it starts alive
    for (let z = -40; z > SPAWN_Z; z -= 14) spawnRow(z, 0.5);
  }
  function spawnRow(z, density) {
    const r = Math.random();
    if (r < 0.14) {                                      // torii gate (with a clear line to it)
      const g = take('gate'); g.position.set(rand(-HALF + 2.5, HALF - 2.5), 0, z);
      return;
    }
    if (r < 0.3) {                                       // a curving line of koban
      const x0 = rand(-HALF + 1, HALF - 1), dir = Math.random() < 0.5 ? -1 : 1;
      for (let i = 0; i < 5; i++) { const c = take('coin'); c.position.set(clamp(x0 + dir * Math.sin(i * 0.5) * 2.5, -HALF + 0.5, HALF - 0.5), 0, z - i * 3); }
      return;
    }
    const n = 1 + Math.floor(Math.random() * (1.5 + density * 2.5));
    const gap = rand(-HALF + 2, HALF - 2);               // always leave a way through
    for (let i = 0; i < n; i++) {
      let x = rand(-HALF, HALF);
      if (Math.abs(x - gap) < 2.4) x = gap + (x < gap ? -2.6 : 2.6);
      const o = take(Math.random() < 0.72 ? 'pine' : 'rock');
      o.position.set(clamp(x, -HALF, HALF), 0, z + rand(-3, 3));
      o.rotation.y = rand(0, 6); o.scale.setScalar(rand(0.85, 1.25));
    }
  }

  function toast(text) {
    ui.toast.textContent = text;
    ui.toast.classList.remove('pop'); void ui.toast.offsetWidth; ui.toast.classList.add('pop');
  }
  function startRun() {
    reset();
    S.mode = 'play';
    ui.start.hidden = true; ui.over.hidden = true;
    container.classList.add('ski-playing');
  }
  function crash() {
    S.mode = 'crash'; S.crashT = 0;
    spray(S.x, 0, 60, 2.2);
    container.classList.remove('ski-playing');
    const score = Math.floor(S.score);
    if (score > best) { best = score; try { localStorage.setItem(BEST_KEY, String(best)); } catch {} }
    setTimeout(() => {
      ui.final.textContent = score; ui.finalBest.textContent = best; ui.best.textContent = best;
      ui.over.hidden = false; ui.retry.focus({ preventScroll: true });
    }, 1100);
  }

  /* ---------- input ---------- */
  const keyDown = new Set();
  function onKey(e) {
    if (!running) return;
    const down = e.type === 'keydown';
    const k = e.key;
    if (['ArrowLeft', 'a', 'A'].includes(k)) down ? keyDown.add('L') : keyDown.delete('L');
    else if (['ArrowRight', 'd', 'D'].includes(k)) down ? keyDown.add('R') : keyDown.delete('R');
    else if (k === ' ') { S.tuck = down; e.preventDefault(); }
    else if (k === 'Enter' && down && S.mode !== 'play') { startRun(); e.preventDefault(); }
    else return;
    S.keys = performance.now();
  }
  function onPointerMove(e) {
    if (!running || S.mode !== 'play') return;
    if (performance.now() - S.keys < 600) return;                 // keyboard has priority for a moment
    S.targetX = clamp(((e.clientX / innerWidth) * 2 - 1) * HALF * 1.15, -HALF, HALF);
  }
  function onPointerDown(e) {
    if (!running || S.mode !== 'play' || e.target.closest('a, button')) return;
    if (e.pointerType === 'mouse') S.tuck = true;                 // on touch the finger steers, so no tuck
    else onPointerMove(e);
  }
  function onPointerUp() { S.tuck = false; }
  ui.go.addEventListener('click', startRun);
  ui.retry.addEventListener('click', startRun);

  /* ---------- loop ---------- */
  let lean = 0, camX = 0, eyeY = 2.05;
  const smoothIn = x => x * x * (3 - 2 * x);
  let running = false, raf = 0, prev = 0;
  const pa = sGeo.attributes.position.array;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    adapt((now - prev) / 1000); const dt = Math.min(0.05, (now - prev) / 1000); prev = now; U.uTime.value += dt;
    S.t += dt;

    let speed = S.speed;
    if (S.mode === 'play') {
      S.speed = Math.min(42, S.speed + dt * 0.5);
      speed = S.speed * (S.tuck ? 1.25 : 1);
      if (keyDown.has('L')) S.targetX -= dt * 16;
      if (keyDown.has('R')) S.targetX += dt * 16;
      S.targetX = clamp(S.targetX, -HALF, HALF);
      const px = S.x;
      S.x = damp(S.x, S.targetX, 5.5, dt);
      S.vx = (S.x - px) / Math.max(dt, 1e-3);
      S.score += speed * dt * (S.tuck ? 1.5 : 1);
      if (Math.abs(S.vx) > 4 && Math.random() < dt * 30) spray(S.x + Math.sign(S.vx) * 0.25, -0.9, 4, 0.7);
    } else if (S.mode === 'crash') {
      S.crashT += dt; speed = Math.max(0, S.speed * (1 - S.crashT * 1.4)); S.speed = speed;
    } else {                                                          // idle: gentle cruise behind the menu
      speed = 8; S.x = Math.sin(S.t * 0.6) * 3; S.vx = Math.cos(S.t * 0.6) * 1.8;
    }

    // move the world towards you
    const dz = speed * dt;
    snow.uniforms.uScroll.value = (snow.uniforms.uScroll.value + dz) % 5000;
    S.nextSpawn -= dz;
    if (S.nextSpawn <= 0 && S.mode !== 'crash') {
      spawnRow(SPAWN_Z, S.mode === 'play' ? clamp((S.speed - 15) / 25, 0, 1) : 0.3);
      S.nextSpawn = S.mode === 'play' ? rand(9, 14) - clamp((S.speed - 15) / 4, 0, 4) : 14;
    }
    for (let i = live.length - 1; i >= 0; i--) {
      const o = live[i], u = o.userData;
      const z0 = o.position.z;
      o.position.z += dz; o.position.y = fall(o.position.z); detail(o);
      if (u.kind === 'coin') u.spin.rotation.y += dt * 3;
      if (o.position.z > 14) { live.splice(i, 1); recycle(o); continue; }
      if (S.mode !== 'play' || u.done) continue;
      const dx = Math.abs(o.position.x - S.x);
      if (u.kind === 'gate') {
        if (z0 < 0 && o.position.z >= 0) {
          if (dx < 1.6) { u.done = true; S.score += 100; toast('鳥居 +100'); spray(S.x, 0, 14, 1.2); }
          else if (dx < 2.15) { u.done = true; crash(); }
        }
      } else if (Math.abs(o.position.z) < 0.9) {
        if (u.kind === 'coin') {
          if (dx < u.r) { u.done = true; S.score += 25; toast('小判 +25'); o.visible = false; }
        } else if (dx < u.r * o.scale.x * 0.75 + 0.35) { u.done = true; crash(); }
      }
    }
    for (const p of edgePines) { p.position.z += dz; if (p.position.z > 14) p.position.z -= 26 * 6; p.position.y = fall(p.position.z); detail(p); }

    // the skis: they turn first, chatter with speed, cross in a fall
    const turn = clamp(-S.vx * 0.045, -0.42, 0.42), chatter = reduceMotion ? 0 : clamp(speed / 42, 0, 1) * 0.006;
    player.position.x = S.x; player.rotation.y = damp(player.rotation.y, turn, 9, dt); player.rotation.z = damp(player.rotation.z, turn * 0.5, 8, dt);
    skis.forEach((k, i) => {
      const sd = i ? 1 : -1;
      k.position.y = 0.05 + Math.abs(Math.sin(S.t * (23 + i * 5))) * chatter + Math.max(0, turn * sd) * 0.10;
      k.position.z = -sd * turn * 0.35; k.rotation.y = S.mode === 'crash' ? damp(k.rotation.y, -sd * 0.7, 6, dt) : damp(k.rotation.y, 0, 8, dt);
    });

    // particles
    const fa = fGeo.attributes.position.array;
    for (let i = 0; i < FN; i++) {
      fa[i * 3 + 1] -= dt * 1.4; fa[i * 3 + 2] += dz; fa[i * 3] += Math.sin(S.t + i) * dt * 0.3;
      if (fa[i * 3 + 1] < 0 || fa[i * 3 + 2] > 12) { fa[i * 3] = rand(-25, 25) + S.x; fa[i * 3 + 1] = rand(1, 14); fa[i * 3 + 2] = rand(-60, -8); }
    }
    fGeo.attributes.position.needsUpdate = true;
    for (let k = 0; k < SN; k++) {
      if (sLife[k] <= 0) { pa[k * 3 + 1] = -10; continue; }
      sLife[k] -= dt;
      sVel[k * 3 + 1] -= 9 * dt;
      pa[k * 3] += sVel[k * 3] * dt; pa[k * 3 + 1] = Math.max(0.02, pa[k * 3 + 1] + sVel[k * 3 + 1] * dt); pa[k * 3 + 2] += (sVel[k * 3 + 2] + speed * 0.6) * dt;
    }
    sGeo.attributes.position.needsUpdate = true;

    // your eyes: lean into the turn, drop when you tuck, go down with the crash
    const fast = clamp((speed - 15) / 30, 0, 1), shake = S.mode === 'play' && !reduceMotion ? fast * 0.022 : 0;
    camX = damp(camX, S.x, 12, dt);
    lean = damp(lean, clamp(-S.vx * 0.022, -0.2, 0.2) * (reduceMotion ? 0.3 : 1), 6, dt);
    const down = S.mode === 'crash' ? smoothIn(clamp(S.crashT * 1.5, 0, 1)) : 0;
    const eyeH = lerp(damp(eyeY, S.tuck ? 1.55 : 2.05, 5, dt), 0.42, down); eyeY = S.mode === 'crash' ? eyeY : eyeH;
    camera.position.set(camX + (Math.random() - 0.5) * shake, eyeH + (Math.random() - 0.5) * shake + Math.sin(S.t * 7) * 0.012 * fast, 1.25);
    camera.fov = damp(camera.fov, lerp(64, 78, fast), 3, dt) ; camera.updateProjectionMatrix();
    camera.rotation.set(-0.165 - (S.tuck ? 0.02 : 0) + down * 0.10, clamp(-S.vx * 0.006, -0.08, 0.08), lean + down * 0.62 * (reduceMotion ? 0.2 : 1));

    // HUD
    ui.score.textContent = Math.floor(S.score);
    ui.speed.textContent = Math.round(speed * 3.6);

    camera.updateMatrixWorld(); renderer.setRenderTarget(film.main); renderer.clear(); slope.backdrop(camera, film.main); renderer.render(scene, camera); film.finish();
  }

  return {
    show() {
      if (running) return;
      running = true; prev = performance.now(); settle = 0;
      reset(); S.mode = 'idle';
      ui.start.hidden = false; ui.over.hidden = true;
      container.classList.remove('ski-playing');
      addEventListener('keydown', onKey); addEventListener('keyup', onKey);
      addEventListener('pointermove', onPointerMove); addEventListener('pointerdown', onPointerDown); addEventListener('pointerup', onPointerUp);
      raf = requestAnimationFrame(frame);
    },
    hide() {
      running = false; cancelAnimationFrame(raf);
      removeEventListener('keydown', onKey); removeEventListener('keyup', onKey);
      removeEventListener('pointermove', onPointerMove); removeEventListener('pointerdown', onPointerDown); removeEventListener('pointerup', onPointerUp);
      keyDown.clear(); S.tuck = false;
      container.classList.remove('ski-playing');
    },
    resize() {
      W = container.clientWidth || innerWidth; H = container.clientHeight || innerHeight;
      layout(); camera.aspect = W / H; camera.updateProjectionMatrix();
    },
    ready: slope.all, get quality() { return q; },
    get playing() { return running && S.mode === 'play'; }
  };
}
