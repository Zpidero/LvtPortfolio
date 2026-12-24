/* ===========================
   Lluc Vivet Torras — Portfolio
   js/gallery3d.js  ·  the world inside the samurai's eye

   Photos float as cards in a deep 3D space. Drag to drift through it, scroll to
   fly forwards / backwards, hover to lift a card, click to open it.
   His eye watches from the dark behind them: it follows the cursor, its pupil
   opens when you hover a photo, and it blinks. It is one photograph, bent in a shader.
   =========================== */
import * as THREE from 'three';

const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
const lerp = (a, b, t) => a + (b - a) * t;
const damp = (a, b, k, dt) => lerp(a, b, 1 - Math.exp(-k * dt));

function mulberry(seed) {
  return () => {
    seed = (seed + 0x6D2B79F5) | 0;
    let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function createGallery3D({ container, photos, reduceMotion = false, onOpen = () => {}, onHover = () => {} }) {
  const canvas = document.createElement('canvas');
  canvas.className = 'gallery-canvas';
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  const DPR = Math.min(window.devicePixelRatio || 1, 1.6);
  renderer.setPixelRatio(DPR);
  renderer.setClearColor('#050304', 1);
  container.prepend(canvas);
  let W = container.clientWidth || innerWidth, H = container.clientHeight || innerHeight;
  renderer.setSize(W, H, false);

  const scene = new THREE.Scene();
  const FOG = new THREE.Color('#050304');
  scene.fog = new THREE.Fog(FOG, 14, 46);
  const camera = new THREE.PerspectiveCamera(52, W / H, 0.1, 200);
  camera.position.set(0, 0, 14);

  /* ---------- the eye ---------- */
  const eyeTex = new THREE.TextureLoader().load('assets/world/eye' + (Math.min(innerWidth, innerHeight) < 600 ? '-m' : '') + '.webp');
  eyeTex.generateMipmaps = false; eyeTex.minFilter = THREE.LinearFilter;
  const eyeMat = new THREE.ShaderMaterial({
    depthWrite: false,
    uniforms: { map: { value: eyeTex }, uLook: { value: new THREE.Vector2() }, uPupil: { value: 0 }, uShut: { value: 1 }, uGlow: { value: 0.5 }, uView: { value: new THREE.Vector2() } },
    // sculpted, not flat: a domed eyeball, lids wrapped over it with a rim, the inner corner and the brow around it
    vertexShader: `varying vec2 vUv; varying vec3 vN, vP; uniform float uShut;
      float hgt(vec2 p){ vec2 q = (p - vec2(.575, .50)) * vec2(124., 69.75); float r2 = dot(q, q), B = 34. * exp(-r2 / 2300.);
        float t = clamp((p.x - .293) / .602, 0., 1.), arc = 4. * t * (1. - t), yl = mix(.58, .685, t), T = yl - .353 * arc, L = yl + .157 * arc; T = mix(T, L - .012, uShut);
        float o = min(p.y - T, L - p.y) * 69.75, out_ = smoothstep(.6, -2.2, o); float rim = exp(-pow((o + 3.0) / 3.4, 2.)) * 3.2, crease = exp(-pow((T - p.y) * 69.75 - 13.5, 2.) / 9.) * 2.2 * arc;
        return B + out_ * (1.6 + rim - crease) + smoothstep(.30, -.05, p.y) * 7. + smoothstep(.86, 1.05, p.x) * 6.; }
      void main(){ vUv = vec2(uv.x, 1. - uv.y); vec3 p = position; float h = hgt(vUv), e = .004; vec2 g = vec2(hgt(vUv + vec2(e, 0.)) - h, h - hgt(vUv + vec2(0., e))) / (e * vec2(124., 69.75)); p.z += h;
        vN = normalize(mat3(modelMatrix) * vec3(-g, 1.)); vec4 w = modelMatrix * vec4(p, 1.); vP = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `
      uniform sampler2D map; uniform vec2 uLook, uView; uniform float uPupil, uShut, uGlow; varying vec2 vUv; varying vec3 vN, vP;
      void main(){
        vec2 p = vUv; const vec2 A = vec2(1.7778, 1.);
        /* lids: two arcs between the corners of the eye; a blink pulls the upper one (skin, lashes and all) down */
        float t = clamp((p.x - .293) / .602, 0., 1.), arc = 4. * t * (1. - t), yl = mix(.58, .685, t);
        float T = yl - .353 * arc, B = yl + .157 * arc, L = mix(T, B - .012, uShut);
        float lidded = step(p.y, L);
        p.y -= lidded * (L - T) * smoothstep(-.12, L, p.y);
        /* the iris slides under the cornea, the pupil opens and closes */
        const vec2 C = vec2(.548, .497); const float R = .243, P = .076;
        float open = 1. - lidded; vec2 look = uLook * vec2(.030, .034) + uView;      /* the iris sits behind the cornea, so it shifts as you move */
        float w = smoothstep(R * 1.75, R * .95, length((p - C - look * .5) * A)) * open;
        p -= look * w;
        vec2 d = (p - C) * A; float r = length(d), P1 = P * (1. + uPupil);
        if (r < R && open > .5) { float q = r < P1 ? r * P / P1 : P + (r - P1) * (R - P) / (R - P1); p = C + d / max(r, 1e-4) * q / A; }
        vec3 c = texture2D(map, vec2(p.x, 1. - p.y)).rgb;
        c *= 1. - .55 * lidded * uShut;                                        /* a closing lid falls into shadow */
        float v = length((vUv - vec2(.55, .5)) * vec2(1.5, 1.7));
        c *= smoothstep(1.02, .22, v) * uGlow;
        vec3 n = normalize(vN), l = normalize(vec3(uLook.x * 46. + 14., -uLook.y * 26. + 20., 20.) - vP * vec3(1., 1., 1.) + vec3(0., 0., -8.)), v3 = normalize(cameraPosition - vP);   /* a lamp that follows the cursor */
        float nl = clamp(dot(n, l), 0., 1.); c *= .75 + 1.15 * nl; float wet = open * smoothstep(R * 1.3, 0., length((vUv - C) * A)); c += vec3(1., .72, .42) * pow(clamp(dot(reflect(-l, n), v3), 0., 1.), 60.) * (.05 + .28 * wet) * uGlow;
        gl_FragColor = vec4(c, 1.);
      }`
  });
  const eye = new THREE.Mesh(new THREE.PlaneGeometry(124, 69.75, 240, 136), eyeMat);
  eye.position.set(-6, 0, -84); eye.scale.setScalar(1.12);
  scene.add(eye);

  /* ---------- drifting embers ---------- */
  const EN = reduceMotion ? 120 : 420;
  const ePos = new Float32Array(EN * 3), eSeed = new Float32Array(EN);
  const er = mulberry(7);
  for (let i = 0; i < EN; i++) {
    ePos[i * 3] = (er() - 0.5) * 60; ePos[i * 3 + 1] = (er() - 0.5) * 36; ePos[i * 3 + 2] = -36 + er() * 46;
    eSeed[i] = er() * 100;
  }
  const eGeo = new THREE.BufferGeometry();
  eGeo.setAttribute('position', new THREE.BufferAttribute(ePos, 3));
  const embers = new THREE.Points(eGeo, new THREE.PointsMaterial({ color: '#ffcf9a', size: 0.05, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending }));
  scene.add(embers);

  /* ---------- photo cards ---------- */
  const cardVert = `
    uniform float uHover, uTime, uPhase; uniform vec2 uBend;
    varying vec2 vUv; varying float vDepth, vBend;
    void main(){
      vUv = uv; vBend = uBend.x + uBend.y;
      vec3 p = position;
      vec2 c = uv - 0.5;
      p.z += (c.x * c.x * uBend.x + c.y * c.y * uBend.y) * -1.6;          // cards bend with the drift
      p.z += sin(uTime * 0.8 + uPhase + c.x * 3.0) * 0.04;                  // gentle ripple
      vec4 mv = modelViewMatrix * vec4(p, 1.0);
      vDepth = -mv.z;
      gl_Position = projectionMatrix * mv;
    }`;
  const cardFrag = `
    uniform sampler2D map; uniform vec4 uQuiet; uniform float uHover, uAlpha, uAspect; uniform vec3 fogColor; uniform float fogNear, fogFar;
    varying vec2 vUv; varying float vDepth, vBend;
    float rbox(vec2 p, vec2 b, float r){ vec2 q = abs(p) - b + r; return length(max(q, 0.0)) + min(max(q.x, q.y), 0.0) - r; }
    void main(){
      vec2 p = (vUv - 0.5) * vec2(uAspect, 1.0);
      float d = rbox(p, vec2(uAspect, 1.0) * 0.5, 0.008);
      if (d > 0.0) discard;
      const float B = 0.032;                                                // white border of the print
      vec2 inner = p / (vec2(uAspect, 1.0) - B * 2.0);
      vec2 uv = inner / (1.0 + uHover * 0.04) + 0.5;
      vec3 col = texture2D(map, uv).rgb;
      float paper = smoothstep(-0.003, 0.0, rbox(p, vec2(uAspect, 1.0) * 0.5 - B, 0.002));
      col = mix(col, vec3(0.80, 0.77, 0.72), paper);
      float sheen = smoothstep(0.55, 0.0, abs(p.x * 0.8 + p.y - 0.25 + vBend * 1.8)) * 0.05;   // light sliding over the paper
      col = (col + sheen) * mix(vec3(0.70, 0.66, 0.62), vec3(1.0), uHover);
      float f = smoothstep(fogNear, fogFar, vDepth);
      col = mix(col, fogColor, f);
      vec2 e = max(abs(gl_FragCoord.xy - uQuiet.xy) - uQuiet.zw, 0.0);          // photos sink into the dark behind the title
      float quiet = 1.0 - smoothstep(0.0, uQuiet.w * 0.9, length(e));
      gl_FragColor = vec4(col * (1.0 - 0.6 * quiet), uAlpha * (1.0 - f * 0.4) * (1.0 - 0.88 * quiet));
      #include <colorspace_fragment>
    }`;

  const loader = new THREE.TextureLoader();
  const texCache = new Map();
  const getTex = (src, cb) => {
    if (texCache.has(src)) { const t = texCache.get(src); t.image ? cb(t) : t.userData.cbs.push(cb); return; }
    const t = loader.load(src, tex => { tex.userData.cbs.forEach(f => f(tex)); tex.userData.cbs = []; });
    t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; t.userData.cbs = [cb];
    texCache.set(src, t);
  };

  const cards = [];
  const quiet = new THREE.Vector4(-9999, 0, 0, 1);      // where the title is, in pixels: centre and half size
  function measureTitle() {
    const h = container.querySelector('.gallery-head'), c = canvas.getBoundingClientRect(); if (!h) return;
    const a = [...h.children].map(x => { const g = document.createRange(); g.selectNodeContents(x); return g.getBoundingClientRect(); }).filter(b => b.width);
    if (!a.length) return;
    const l = Math.min(...a.map(b => b.left)), t = Math.min(...a.map(b => b.top)), R = Math.max(...a.map(b => b.right)), B = Math.max(...a.map(b => b.bottom));
    quiet.set(((l + R) / 2 - c.left) * DPR, (c.bottom - (t + B) / 2) * DPR, (R - l) / 2 * DPR, (B - t) / 2 * DPR);
  }
  const n = photos.length;
  const COUNT = Math.min(36, n);                       // one card per photo, no repeats
  const r = mulberry(21);
  // layered, jittered rings so nothing overlaps head-on
  for (let i = 0; i < COUNT; i++) {
    const layer = i % 4, ring = Math.floor(i / 4);
    const ang = ring * 2.399 + layer * 1.1 + r() * 0.4;
    const rad = 3.2 + (ring % 3) * 3.1 + r() * 1.6;
    const pos = new THREE.Vector3(Math.cos(ang) * rad * 1.45, Math.sin(ang) * rad * 0.8, -layer * 7.5 - r() * 3 + 2);
    const photoIndex = i % n;
    const mat = new THREE.ShaderMaterial({
      transparent: true, depthWrite: true,
      uniforms: {
        map: { value: null }, uQuiet: { value: quiet }, uHover: { value: 0 }, uAlpha: { value: 0 }, uAspect: { value: 1.5 },
        uTime: { value: 0 }, uPhase: { value: r() * 6 }, uBend: { value: new THREE.Vector2() },
        fogColor: { value: FOG }, fogNear: { value: 14 }, fogFar: { value: 46 }
      },
      vertexShader: cardVert, fragmentShader: cardFrag
    });
    const mesh = new THREE.Mesh(new THREE.PlaneGeometry(1, 1, 24, 16), mat);
    const h = 2.4 + r() * 1.1;
    mesh.scale.set(h * 1.5, h, 1);
    mesh.position.copy(pos);
    mesh.userData = { home: pos.clone(), h, photoIndex, hover: 0, delay: 0.25 + i * 0.045, phase: r() * 6, tilt: (r() - 0.5) * 0.25 };
    getTex(photos[photoIndex].src, tex => {
      const a = tex.image.width / tex.image.height || 1.5;
      mat.uniforms.map.value = tex; mat.uniforms.uAspect.value = a;
      mesh.scale.set(h * a, h, 1);
    });
    scene.add(mesh);
    cards.push(mesh);
  }

  /* ---------- interaction ---------- */
  const look = { x: 0, y: 0 };                  // mouse, -1..1
  const view = { x: 0, y: 0, z: 14, vx: 0, vy: 0, vz: 0 };
  let dragging = false, dragMoved = 0, last = { x: 0, y: 0 }, hovered = null, intro = 0;
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();

  function pick(x, y) {
    const rect = canvas.getBoundingClientRect();
    ndc.set(((x - rect.left) / rect.width) * 2 - 1, -((y - rect.top) / rect.height) * 2 + 1);
    raycaster.setFromCamera(ndc, camera);
    const hit = raycaster.intersectObjects(cards, false)[0];
    return hit ? hit.object : null;
  }
  function onMove(e) {
    look.x = (e.clientX / innerWidth) * 2 - 1; look.y = -((e.clientY / innerHeight) * 2 - 1);
    if (dragging) {
      const dx = e.clientX - last.x, dy = e.clientY - last.y;
      last.x = e.clientX; last.y = e.clientY;
      dragMoved += Math.abs(dx) + Math.abs(dy);
      view.vx = -dx * 0.012; view.vy = dy * 0.012;
      view.x += view.vx; view.y += view.vy;
    }
    const h = dragging ? null : pick(e.clientX, e.clientY);
    if (h !== hovered) { hovered = h; onHover(!!h); }
  }
  function onDown(e) {
    if (e.button !== undefined && e.button !== 0) return;
    dragging = true; dragMoved = 0; last.x = e.clientX; last.y = e.clientY;
    canvas.setPointerCapture && canvas.setPointerCapture(e.pointerId);
  }
  function onUp(e) {
    if (!dragging) return;
    dragging = false;
    if (dragMoved < 6) {
      const h = pick(e.clientX, e.clientY);
      if (h) onOpen(h.userData.photoIndex, cardRect(h));
    }
  }
  function onWheel(e) { view.vz += clamp(e.deltaY, -120, 120) * 0.0035; }
  canvas.addEventListener('pointermove', onMove);
  canvas.addEventListener('pointerdown', onDown);
  canvas.addEventListener('pointerup', onUp);
  canvas.addEventListener('pointercancel', () => { dragging = false; });
  canvas.addEventListener('wheel', onWheel, { passive: true });
  canvas.addEventListener('pointerleave', () => { if (hovered) { hovered = null; onHover(false); } });

  function cardRect(mesh) {
    const b = new THREE.Box3().setFromObject(mesh), rect = canvas.getBoundingClientRect();
    const pts = [];
    for (const x of [b.min.x, b.max.x]) for (const y of [b.min.y, b.max.y]) for (const z of [b.min.z, b.max.z]) pts.push(new THREE.Vector3(x, y, z).project(camera));
    const xs = pts.map(p => (p.x * 0.5 + 0.5) * rect.width + rect.left), ys = pts.map(p => (-p.y * 0.5 + 0.5) * rect.height + rect.top);
    const left = Math.min(...xs), top = Math.min(...ys);
    return { left, top, width: Math.max(...xs) - left, height: Math.max(...ys) - top };
  }

  /* ---------- loop ---------- */
  let running = false, raf = 0, prev = performance.now(), blinkT = 2.5, blinkK = 0;
  function frame(now) {
    if (!running) return;
    raf = requestAnimationFrame(frame);
    const dt = Math.min(0.05, (now - prev) / 1000); prev = now;
    const t = now / 1000;
    intro = Math.min(1, intro + dt / 2.4);

    // drift with inertia; bounded so you never get lost
    if (!dragging) { view.x += view.vx; view.y += view.vy; view.vx *= Math.pow(0.04, dt); view.vy *= Math.pow(0.04, dt); }
    view.z += view.vz; view.vz *= Math.pow(0.02, dt);
    if (!reduceMotion && !dragging && Math.abs(view.vx) < 0.002) view.x += Math.sin(t * 0.13) * 0.002;
    view.x = clamp(view.x, -9, 9); view.y = clamp(view.y, -6, 6); view.z = clamp(view.z, -12, 16);

    camera.position.set(view.x + look.x * 0.6, view.y + look.y * 0.4, view.z + (1 - easeOutCubic(intro)) * 6);   // settle in as you arrive
    camera.lookAt(view.x * 0.85 + look.x * 0.3, view.y * 0.85 + look.y * 0.2, view.z - 20);

    const bendX = clamp(view.vx * 9, -0.9, 0.9), bendY = clamp(view.vy * 9, -0.9, 0.9);
    for (const c of cards) {
      const u = c.userData, m = c.material.uniforms;
      const k = clamp((intro * 2.4 - u.delay) / 1.0, 0, 1), e = easeOutCubic(k);
      u.hover = damp(u.hover, c === hovered ? 1 : 0, 9, dt);
      c.position.set(
        u.home.x + Math.sin(t * 0.35 + u.phase) * 0.18,
        u.home.y + Math.cos(t * 0.3 + u.phase) * 0.14,
        u.home.z + (1 - e) * -26 + u.hover * 1.2
      );
      c.lookAt(camera.position.x * 0.35 + c.position.x * 0.65, camera.position.y * 0.35 + c.position.y * 0.65, camera.position.z);
      c.rotation.z += u.tilt * (1 - u.hover);
      const s = 1 + u.hover * 0.12;
      const a = m.uAspect.value;
      c.scale.set(u.h * a * s, u.h * s, 1);
      m.uHover.value = u.hover; m.uAlpha.value = e; m.uTime.value = t;
      m.uBend.value.set(lerp(m.uBend.value.x, bendX, 0.15), lerp(m.uBend.value.y, bendY, 0.15));
    }

    // embers rise slowly
    const ep = eGeo.attributes.position.array;
    for (let i = 0; i < EN; i++) {
      ep[i * 3 + 1] += dt * (0.15 + (eSeed[i] % 1) * 0.3);
      ep[i * 3] += Math.sin(t * 0.5 + eSeed[i]) * dt * 0.08;
      if (ep[i * 3 + 1] > 18) ep[i * 3 + 1] = -18;
    }
    eGeo.attributes.position.needsUpdate = true;

    // the eye: follows the cursor, opens its pupil when you hover a photo, blinks
    const eu = eyeMat.uniforms;
    eu.uLook.value.set(damp(eu.uLook.value.x, look.x, 5, dt), damp(eu.uLook.value.y, -look.y, 5, dt));
    eu.uPupil.value = damp(eu.uPupil.value, hovered ? 0.55 : Math.sin(t * 0.7) * 0.05, 3, dt);
    eu.uGlow.value = damp(eu.uGlow.value, hovered ? 0.40 : 0.62, 3, dt);
    blinkT -= dt;
    if (blinkT <= 0 && !reduceMotion) { blinkK = 1; blinkT = 3 + Math.random() * 5; }
    if (blinkK > 0) blinkK = Math.max(0, blinkK - dt * 3.4);
    eu.uShut.value = Math.max(blinkK > 0 ? Math.pow(Math.sin(blinkK * Math.PI), 1.4) : 0, 1 - easeOutCubic(clamp(intro * 2.4 - 0.15, 0, 1)));
    eye.position.x = -6 + view.x * 0.35; eye.position.y = view.y * 0.35; eye.rotation.set(-view.y * 0.012 - look.y * 0.035, view.x * 0.012 + look.x * 0.05, 0);
    eu.uView.value.set(clamp((view.x + look.x * 6) * 0.0011, -0.02, 0.02), clamp(-(view.y + look.y * 4) * 0.0011, -0.02, 0.02));

    renderer.render(scene, camera);
  }
  function easeOutCubic(x) { return 1 - Math.pow(1 - x, 3); }

  return {
    start() { if (running) return; running = true; intro = 0; measureTitle(); setTimeout(measureTitle, 2200); prev = performance.now(); view.x = view.y = 0; view.z = 14; view.vx = view.vy = view.vz = 0; raf = requestAnimationFrame(frame); },
    stop() { running = false; cancelAnimationFrame(raf); if (hovered) { hovered = null; onHover(false); } },
    resize() {
      W = container.clientWidth || innerWidth; H = container.clientHeight || innerHeight;
      renderer.setSize(W, H, false); camera.aspect = W / H; camera.updateProjectionMatrix(); measureTitle();
    },
    cardRectFor(photoIndex) {
      const c = cards.find(m => m.userData.photoIndex === photoIndex);
      return c ? cardRect(c) : null;
    }
  };
}
