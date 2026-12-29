/* ===========================
   Lluc Vivet Torras — Portfolio
   js/world.js  ·  the 3D world (Three.js)

   One continuous place, in metres. The lake surface is y = 0, the visitor starts at the pier.

     home      the lake at dusk      eroded volcano, reed-roofed house on stilts, live reflections
     projects  below the surface     koi, light through the waves, the house's stilts
     about     above the clouds
     contact   inside the house      the samurai
     gallery / ski                   only their first frame; gallery3d.js and skigame.js take over

   Models: Blender scenes in tools/, scans from Poly Haven (CC0). Light on still objects is baked.
   =========================== */
import * as THREE from 'three';
import { skyMaterial, buildLand, forest } from './world-land.js';
import { U, V2, V3, DIR, SKY_GLSL, clamp, lerp, smooth, rng, patch, shader, scan, texture, binary, model, skyBaseTex, surface, dress, setAniso, tally, Film } from './world-kit.js';

const easeIO = t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
const HOUSE = { x: 4.7, z: -8.2, r: 0.17 };
const RINGS = 12;

export function createLake3D({ container, reduceMotion = false, initialPage = 'home', onNavigate = () => {}, onHover = () => {}, onProgress = () => {}, onReady = () => {} }) {
  const canvas = document.createElement('canvas'); const gl = canvas.getContext('webgl2', { antialias: false, alpha: false, powerPreference: 'high-performance' }); if (!gl) throw new Error('WebGL2 unavailable');
  const renderer = new THREE.WebGLRenderer({ canvas, context: gl, antialias: false }); renderer.outputColorSpace = THREE.LinearSRGBColorSpace; renderer.toneMapping = THREE.NoToneMapping; renderer.info.autoReset = false;
  canvas.setAttribute('aria-hidden', 'true'); container.prepend(canvas);
  const coarse = matchMedia('(pointer: coarse)').matches; setAniso(Math.min(coarse ? 2 : 4, renderer.capabilities.getMaxAnisotropy()));
  const msaa = coarse ? 2 : 4, film = new Film(renderer, { msaa }); const scene = new THREE.Scene(); const camera = new THREE.PerspectiveCamera(45, 1, .05, 4000);
  let W = 1, H = 1, scale = 1, lost = false; const portrait = () => W / H < .9;
  canvas.addEventListener('webglcontextlost', e => { e.preventDefault(); lost = true; if (trip) { trip.near(); trip.res(); trip = null; } container.dispatchEvent(new CustomEvent('film-lost')); });

  /* ---------- sky ---------- */
  const SKYROT = .604 - 42 / 360; U.uSkyRot.value = SKYROT;
  const skyMat = skyMaterial();
  const sky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = 5; scene.add(sky);

  /* ---------- places: each group loads on its own ---------- */
  const lake = new THREE.Group(); scene.add(lake);
  const waves = texture('waves.webp', { repeat: true }); U.uCaustic.value = waves; U.uCau.value = texture('caustic.webp', { repeat: true });

  const LAN = [[.55, 3.3, 1.0], [-.55, .4, .95], [1.75, -.9, .9], [.6, -3.6, 1.0], [-1.3, -7.2, 1.0], [1.5, -10.5, .95], [-.4, -15, 1.0], [-3.0, -21, 1.1], [1.0, -27, 1.0], [-12.5, -25, 1.1], [-5.5, -36, 1.15], [-19, -38, 1.2], [3.0, -48, 1.2], [-9, -58, 1.2]];   // floating lanterns: x, z, size
  const dry = [];                                                                                          // stands on the piles: not drawn from under water
  /* ---------- water ---------- */
  const mirror = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, generateMipmaps: false }); const mcam = new THREE.PerspectiveCamera(); const mirrorM = new THREE.Matrix4();
  const drops = Array.from({ length: RINGS }, () => new THREE.Vector4(0, 0, -99, 0)); let dropI = 0;
  const water = new THREE.Mesh(new THREE.CircleGeometry(1500, 96).rotateX(-Math.PI / 2), shader({
    uniforms: { refl: { value: mirror.texture }, waves: { value: waves }, mm: { value: mirrorM }, drops: { value: drops }, px: { value: new V2() }, lan: { value: LAN.slice(0, 6).map(l => new V3(l[0], l[1], l[2])) } }, side: THREE.DoubleSide,
    vertexShader: 'varying vec3 w; varying vec4 m; uniform mat4 mm; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; m = mm * p; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform sampler2D refl, waves; uniform vec4 drops[${RINGS}]; uniform vec2 px; uniform vec3 lan[6]; varying vec3 w; varying vec4 m;
      vec2 sl(vec2 p, float s, vec2 v){ return texture2D(waves, p / s + v * uTime).rg - .502; }
      void main(){
        vec3 V = cameraPosition - w; float d = length(V); V /= d;
        float calm = .55 + .45 * smoothstep(.40, .62, texture2D(waves, w.xz / 190. + uTime * .0006).b);              // patches of breeze
        vec2 s = sl(w.xz, 2.3, vec2(.020, .012)) * .055 + sl(w.zx, 6.1, vec2(-.009, .011)) * .075 + sl(w.xz + w.zx * .3, 21., vec2(.0045, .003)) * .085 + sl(w.xz, 74., vec2(.0016, .0011)) * .05;
        s *= calm * .62;
        for (int i = 0; i < ${RINGS}; i++) { vec2 q = w.xz - drops[i].xy; float a = uTime - drops[i].z, r = length(q); if (a < 5. && r < a * 1.5 + .6) { float k = r - a * 1.05; s += q / max(r, .02) * sin(k * 17.) * exp(-k * k * 7.) * exp(-a * 1.15) * drops[i].w; } }
        vec3 N = normalize(vec3(-s.x, 1., -s.y));
        if (uUnder > .5) {                                                       // the surface from below: a bright window, mirror around it
          vec2 rip = sl(w.xz, .74, vec2(.034, -.021)) * .10 + sl(w.zx, 1.45, vec2(-.022, .027)) * .12; float near = 1. / (1. + d * .10); rip *= near * near; s = s * (.9 + 1.7 * near) + rip * 2.2;
          vec3 I = -V, n = -normalize(vec3(-s.x, 1., -s.y)); float ci = clamp(-dot(I, n), 0., 1.), k2 = 1. - 1.7689 * (1. - ci * ci), F = 1.;
          if (k2 > 0.) { float ct = sqrt(k2), rs = (1.33 * ci - ct) / (1.33 * ci + ct), rp = (ci - 1.33 * ct) / (ci + 1.33 * ct); F = clamp(.5 * (rs * rs + rp * rp), 0., 1.); }
          vec2 uv = m.xy / m.w + s * vec2(.62, 1.0) * (.35 + .65 * near); vec3 R = vec3(0.); for (int i = 0; i < 4; i++) R += texture2D(refl, clamp(uv + vec2(0., (float(i) - 1.5) * .0045), .002, .998)).rgb; R *= .25;   // the lake seen again in its own ceiling
          vec3 T = refract(I, n, 1.33), S = vec3(0.); if (k2 > 0.) S = skyBase(normalize(vec3(T.x, abs(T.y) + .03, T.z))) * vec3(.66, .96, 1.) * 1.55 + vec3(.75, .62, .42) * pow(max(0., dot(normalize(vec3(T.x, abs(T.y), T.z)), normalize(vec3(-.42, .62, .55)))), 26.) * 1.6;
          vec3 c = mix(S, R, F); c += vec3(.040, .095, .090) * pow(clamp(length(rip) * 9., 0., 1.), 3.);
          for (int i = 0; i < 6; i++) { vec2 q = w.xz - lan[i].xy + s * .9; float r2 = dot(q, q) / (lan[i].z * lan[i].z); c += vec3(1., .36, .085) * (.55 * exp(-r2 * 6.) + .10 * exp(-r2 * .9)); }   // lanterns glow through
          gl_FragColor = vec4(airApply(c, w), 1.); return; }
        float nv = max(dot(N, V), .015), F = .02 + .98 * pow(1. - nv, 5.) ; F *= 1. - .35 * smoothstep(30., 500., d) * .5;
        vec2 uv = m.xy / m.w; float k = 1. / (1. + d * .045);
        vec2 off = s * vec2(.55, 1.15) * (.30 + .70 * k); vec3 R = vec3(0.); float st = (.0025 + .010 * calm) * (1. - .55 * k);     // far ripples smear reflections downwards
        float j = fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - .5;
        for (int i = 0; i < 6; i++) { float t = (float(i) - 2.5 + j * .8) / 2.5; vec2 o = uv + off + vec2(0., t * st); R += texture2D(refl, clamp(o, .002, .998)).rgb; } R /= 6.;
        vec3 deep = uSea * (.10 + .55 * skyBase(vec3(0., 1., 0.)).b) + skyBase(normalize(vec3(-V.x, .6, -V.z))) * vec3(.004, .012, .014);
        vec3 c = mix(deep, R, clamp(F, 0., 1.)); gl_FragColor = vec4(airApply(c, w), 1.);
      }` })); water.renderOrder = 4; water.frustumCulled = false; lake.add(water);
  const drop = (x, z, a) => { drops[dropI].set(x, z, U.uTime.value, a); dropI = (dropI + 1) % RINGS; };

  function mirrorPass() {
    mcam.copy(camera); mcam.position.set(camera.position.x, -camera.position.y, camera.position.z);
    const f = camera.getWorldDirection(new V3()), up = new V3(0, 1, 0).applyQuaternion(camera.quaternion); f.y *= -1; up.y *= -1;
    mcam.up.copy(up).negate(); mcam.lookAt(mcam.position.clone().add(f)); mcam.updateMatrixWorld(); mcam.projectionMatrix.copy(camera.projectionMatrix); mcam.projectionMatrixInverse.copy(camera.projectionMatrixInverse);
    // the mirrored camera is turned upright (up kept positive), so the picture is flipped sideways: fold that into the lookup matrix
    mirrorM.set(.5, 0, 0, .5, 0, .5, 0, .5, 0, 0, .5, .5, 0, 0, 0, 1).multiply(mcam.projectionMatrix).multiply(mcam.matrixWorldInverse);
    const under = camera.position.y < 0; if (under && deep) deep.userData.mirror(true);
    water.visible = near.visible = false; if (landLod) landLod.m.geometry = landLod.g2; U.uClipY.value = under ? 0 : -.03; renderer.setRenderTarget(mirror); renderer.clear(); renderer.render(scene, mcam); water.visible = near.visible = true; if (under && deep) deep.userData.mirror(false); if (landLod) landLod.m.geometry = landLod.g; U.uClipY.value = -1e4;
  }

  /* ---------- far shore, volcano, forest ---------- */
  let landLod = null, woods = null; async function loadLand() { const l = await buildLand(coarse); landLod = l; lake.add(l.m); return l; }

  async function loadForest(land) {
    const { tr, nt } = await land, L = []; const step = coarse ? 2 : 1; for (let i = 0; i < nt; i += step) L.push([tr[i * 4], tr[i * 4 + 1], tr[i * 4 + 2], tr[i * 4 + 3] * 1.15]);
    L.sort((a, b) => b[2] - a[2]); const f = forest(L, 'firs.webp'); await f.ready; lake.add(f.m); woods = f.m;
  }

  /* ---------- the near shore ---------- */
  const sun = new THREE.DirectionalLight(new THREE.Color(1, .50, .28), 1.5); sun.position.set(.95, .16, -.32); scene.add(sun);
  const lampA = new THREE.PointLight(new THREE.Color(1, .56, .24), 26, 26, 2); lampA.position.set(-.6, 2.1, 3.0); const lampB = lampA.clone(); lampB.position.set(4.6, 1.7, .4); lampB.intensity = 7;
  const wet = 'if (uUnder < .5) { float wl = smoothstep(.34, .04, vWp.y + .06 * sin(vWp.x * 9.) * sin(vWp.z * 7.)); outgoingLight *= 1. - .55 * wl; outgoingLight *= .45 + .55 * smoothstep(-.1, .55, vWp.y); }';
  async function loadShore() {
    const [rk, pr] = await Promise.all([model('rocks.glb'), model('pier.glb')]); const m1 = scan('rock_moss_set_01', { body: wet, key: 'wet' }), m2 = scan('rock_moss_set_02', { body: wet, key: 'wet' }), mp = scan('modular_wooden_pier', { body: wet, key: 'wet' });
    const R = {}; rk.traverse(o => { if (o.isMesh) R[o.name.match(/rock(\d+)$/)[1]] = o; });
    const at = [ // rock, x, z, sink, turn, size
      ['04', 9.7, -4.4, .55, .4, 1.25], ['06', 11.4, -3.2, .5, 2.1, 1.1], ['11', 8.5, -3.0, .7, 1.1, 1.0], ['13', 12.6, -5.6, .3, 3.0, 1.5], ['01', 11.2, -7.0, .5, .2, 1.4], ['08', 7.7, -2.4, .3, .7, .8], ['09', 10.1, -1.9, .35, 2.6, .95], ['03', 13.6, -2.8, .55, 5.1, 1.2],
      ['05', -1.4, -9.6, .72, .6, 1.0], ['12', -2.9, -8.8, .5, 2.0, 1.05], ['08', -1.9, -7.9, .36, 4.0, .9], ['10', .2, -11.6, .5, 1.5, 1.1], ['07', -4.4, -10.2, .5, .3, .8],
      ['02', 14.8, -8.0, .3, 1.0, 1.9], ['04', 16.6, -10.4, .2, 2.2, 2.3], ['13', 13.4, -10.2, .1, .5, 2.0], ['11', 18.6, -7.2, .4, 3.4, 2.1], ['06', 16.4, -5.6, .4, 4.2, 1.8] ];
    for (const [n, x, z, dy, r, k] of at) { const s = R[n], o = new THREE.Mesh(s.geometry, /set_01/.test(s.name) ? m1 : m2); o.position.set(x, -dy * k, z); o.rotation.y = r; o.scale.copy(s.scale).multiplyScalar(k); o.updateMatrix(); o.matrixAutoUpdate = false; lake.add(o); }
    pr.traverse(o => { if (o.isMesh) o.material = mp; }); pr.scale.setScalar(.80); pr.position.set(4.05, -1.26, 5.0); pr.rotation.y = .10; lake.add(pr); dry.push(pr); house.add(lampA, lampB);
    shoreParts = { R, m1, m2 }; await Promise.all([m1.ready, m2.ready, mp.ready]);
  }

  /* ---------- floating lanterns ---------- */
  let lanterns = null, halos = null; const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), S3 = new V3();
  async function loadLanterns() {
    const g = await model('lantern.glb'); g.updateMatrixWorld(true); const wood = scan('weathered_planks'); wood.color.setRGB(1, .74, .52); const N = LAN.length, parts = [];
    const paper = shader({ uniforms: { base: { value: new THREE.Matrix4() } }, side: THREE.DoubleSide, vertexShader: 'varying vec3 w, l; varying float s; uniform mat4 base; void main(){ l = (base * vec4(position, 1.)).xyz; vec4 p = modelMatrix * instanceMatrix * vec4(position, 1.); s = fract(instanceMatrix[3].x * 3.7) * 6.; w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
      fragmentShader: 'varying vec3 w, l; varying float s; void main(){ if (w.y < uClipY) discard; float f = .92 + .08 * sin(uTime * 7. + s) * sin(uTime * 3.1 + s * 2.); vec3 q = l - vec3(0., .12, 0.); float k = (.75 + 2.6 * exp(-dot(q, q) * 34.)) * f; vec3 c = mix(vec3(1., .28, .05), vec3(1., .54, .18), clamp(k * .42, 0., 1.)) * k * 1.25; gl_FragColor = vec4(airApply(c, w), 1.); }' });
    g.traverse(o => { if (!o.isMesh) return; const im = new THREE.InstancedMesh(o.geometry, /paper/.test(o.material.name) ? paper : wood, N); im.frustumCulled = false; im.userData.base = o.matrixWorld.clone(); if (im.material === paper) paper.uniforms.base.value.copy(o.matrixWorld); parts.push(im); lake.add(im); });
    const hg = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(1, 1); hg.index = q.index; hg.setAttribute('position', q.attributes.position); hg.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(LAN.flatMap(l => [l[0], .2, l[1], l[2]])), 4)); hg.instanceCount = N;
    const halo = new THREE.Mesh(hg, shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'attribute vec4 at; varying vec2 q; void main(){ q = position.xy * 2.; vec4 v = viewMatrix * vec4(at.xyz, 1.); v.xy += position.xy * 2.1 * at.w; gl_Position = projectionMatrix * v; }', fragmentShader: 'varying vec2 q; void main(){ float r = dot(q, q); float a = pow(max(0., 1. - r), 3.) * .085 * smoothstep(-.42, .05, q.y); gl_FragColor = vec4(vec3(1., .42, .12) * a, 1.); }' })); halo.frustumCulled = false; halo.renderOrder = 6; lake.add(halo); halos = halo;
    lanterns = t => { LAN.forEach(([x, z, k], i) => { E.set(Math.sin(t * .9 + i * 2) * .035, i * 1.3 + Math.sin(t * .13 + i) * .3, Math.cos(t * .8 + i) * .035); M4.compose(new V3(x + Math.sin(t * .11 + i * 3) * .14, -.012 + Math.sin(t * 1.1 + i) * .010, z + Math.cos(t * .09 + i) * .14), Q.setFromEuler(E), S3.setScalar(k)); for (const p of parts) p.setMatrixAt(i, M4.clone().multiply(p.userData.base)); }); for (const p of parts) p.instanceMatrix.needsUpdate = true; };
    lanterns(0); await wood.ready;
  }

  /* ---------- cherry blossom in the foreground (left out of the reflection) ---------- */
  const near = new THREE.Group(); lake.add(near);
  async function loadBlossom() {
    const [g, b] = await Promise.all([model('sakura.glb'), binary('sakura.bin')]); const n0 = new Int32Array(b, 0, 1)[0], a = new Float32Array(b, 4, n0 * 8), n = Math.floor(n0 * (coarse ? .22 : .36));
    const tree = new THREE.Group(); near.add(tree); const bark = scan('sakura_bark', { key: 'bark' }); bark.color.setRGB(.62, .47, .42); const petal = patch(new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: .75, side: THREE.DoubleSide }), { key: 'petal', body: 'float pl = dot(outgoingLight, vec3(.33)); outgoingLight = mix(outgoingLight, pl * diffuseColor.rgb * vec3(1.30, 1.02, 1.04), .72) * 1.12;' }); const stamen = new THREE.MeshStandardMaterial({ color: 0xc98a4a, side: THREE.DoubleSide, roughness: .8 }); patch(stamen, {});
    const rnd = rng(4), up = new V3(0, 1, 0), col = new THREE.Color();
    g.updateMatrixWorld(true); g.traverse(o => { if (!o.isMesh) return; const nm = o.material.name; if (nm === 'bark') { const m = new THREE.Mesh(o.geometry, bark); m.applyMatrix4(o.matrixWorld); tree.add(m); return; }
      const im = new THREE.InstancedMesh(o.geometry, nm === 'petal' ? petal : stamen, n), r2 = rng(9); im.frustumCulled = false; for (let i = 0; i < n; i++) { const k = Math.floor((i + .5) / n * n0) * 8; Q.setFromUnitVectors(up, S3.set(a[k + 3], a[k + 4], a[k + 5]).normalize()); M4.compose(new V3(a[k], a[k + 1], a[k + 2]), Q.multiply(new THREE.Quaternion().setFromAxisAngle(up, r2() * 6.28)), S3.setScalar(a[k + 6] * 1.42)); im.setMatrixAt(i, M4.multiply(o.matrixWorld)); if (nm === 'petal') { const t = a[k + 7]; im.setColorAt(i, col.setRGB(1., .60 + t * .24, .66 + t * .20)); } } tree.add(im); });
    tree.position.set(3.0, 3.42, 6.0); tree.rotation.set(.05, .05, -.20); near.userData.tree = tree; await bark.ready;
    // petals on the wind
    const P = coarse ? 70 : 150, pg = new THREE.InstancedBufferGeometry(), q = new THREE.CircleGeometry(.011, 7).scale(1, 1.35, 1); pg.index = q.index; pg.setAttribute('position', q.attributes.position); pg.setAttribute('s', new THREE.InstancedBufferAttribute(new Float32Array(Array.from({ length: P * 4 }, rnd)), 4)); pg.instanceCount = P;
    const pm = new THREE.Mesh(pg, shader({ side: THREE.DoubleSide, vertexShader: `attribute vec4 s; uniform float uTime; varying vec3 w; varying float k; void main(){ float t = fract(uTime * (.035 + s.w * .02) + s.x); vec3 c = vec3(5.5 - 12. * fract(s.y + t * .55), 4.2 - 4.4 * t, 7.6 - 13. * s.z); c.x += sin(uTime * .9 + s.w * 40.) * .25; c.z += cos(uTime * .7 + s.x * 40.) * .2;
      vec3 a = vec3(uTime * (1.2 + s.x * 2.) + s.y * 6., uTime * (.8 + s.z * 2.), s.w * 6.); vec3 p = position; p.z += p.x * p.x * 26.; p.yz = mat2(cos(a.x), -sin(a.x), sin(a.x), cos(a.x)) * p.yz; p.xz = mat2(cos(a.y), -sin(a.y), sin(a.y), cos(a.y)) * p.xz; k = .7 + .3 * s.x; w = c + p * step(.02, c.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: 'varying vec3 w; varying float k; void main(){ vec3 l = skyBase(normalize(w - cameraPosition + vec3(0., 1., 0.))) * .75; gl_FragColor = vec4(airApply(vec3(.95, .72, .79) * k * l, w), 1.); }' })); pm.frustumCulled = false; near.add(pm);
  }

  /* ---------- the house ---------- */
  const house = new THREE.Group(); house.position.set(HOUSE.x, 0, HOUSE.z); house.rotation.y = HOUSE.r; lake.add(house); house.updateMatrixWorld(true); const houseInv = house.matrixWorld.clone().invert();
  const paperMat = () => patch(new THREE.MeshBasicMaterial(), {}) && shader({ side: THREE.DoubleSide, uniforms: { glow: { value: 1 }, inv: { value: houseInv } }, vertexShader: 'varying vec2 vu; varying vec3 w, l; uniform mat4 inv; void main(){ vu = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; l = (inv * p).xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: `uniform float glow; varying vec2 vu; varying vec3 w, l; float h(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5); }
      float n(vec2 p){ vec2 i = floor(p), f = fract(p); f *= f * (3. - 2. * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + 1.), f.x), f.y); }
      void main(){ if (w.y < uClipY) discard; float a = exp(-(pow(l.x + 1.75, 2.) * .55 + pow(l.y - 1.95, 2.) * .75)), b = exp(-(pow(l.x - 1.55, 2.) * .42 + pow(l.y - 1.8, 2.) * .7));
        float fib = .93 + .10 * n(l.xy * vec2(90., 24.)) + .05 * n(l.xy * vec2(14., 220.)); float k = (.34 + 1.5 * a + 1.7 * b) * (1. - .10 * smoothstep(2.6, 3.3, l.y));
        vec3 c = mix(vec3(1., .30, .055), vec3(1., .50, .15), clamp(k * .55, 0., 1.)) * k * 1.45 * fib * glow; gl_FragColor = vec4(airApply(c, w), 1.); }` });
  async function loadHouse() {
    const light = texture('house-light.webp', { flip: false }); const [g] = await Promise.all([model('house.glb'), light.ready]);
    await dress(g, { light, lightGain: 1, paper: () => paperMat(), env: 1 }); house.add(g); dry.push(g);
  }

  /* ---------- surroundings light for shiny things ---------- */
  const pm = new THREE.PMREMGenerator(renderer);
  async function loadSky() {
    const [low, det] = await Promise.all([skyBaseTex('sky-dusk.bin'), texture('sky-dusk.webp', { repeat: true }).ready]); det.wrapT = THREE.ClampToEdgeWrapping; det.needsUpdate = true;
    U.uSkyLow.value = low; skyMat.uniforms.det.value = det; const s = new THREE.Scene(); const m = new THREE.Mesh(sky.geometry, skyMat); m.frustumCulled = false; s.add(m); skyMat.uniforms.under.value = U.uUnder.value = U.uNight.value = 0; U.uSkyRot.value = SKYROT;   // always the dusk sky, wherever the visit starts
    scene.environment = pm.fromScene(s, 0, .1, 1000).texture;
  }

  /* ---------- the room: its own model, at the house's floor; the house shell steps aside while we are in it ---------- */
  const room = new THREE.Group(); room.position.set(HOUSE.x, 1.0, HOUSE.z); room.rotation.y = HOUSE.r; room.visible = false; scene.add(room); room.updateMatrixWorld(true); const R2W = (x, y, z) => room.localToWorld(new V3(x, y, z));
  let hero = null; const EYE = new V3(-1.10, 1.03, -.67);
  const headTurn = new THREE.Matrix3(), turn = new THREE.Matrix4();
  const gaze = new THREE.Euler(0, 0, 0, 'YXZ');
  let tracking = false;
  function followPointer(dt) {
    // Ease back to the original pose before the camera flies into the eye.
    const active = tracking && page === 'contact' && !trip && !reduceMotion;
    const k = 1 - Math.exp(-9 * dt);
    gaze.y = lerp(gaze.y, active ? (portrait() ? 0 : .35) + .55 * clamp(ptr.x, -1, 1) : 0, k);
    gaze.x = lerp(gaze.x, active ? -.23 * clamp(ptr.y, -1, 1) : 0, k);
    headTurn.setFromMatrix4(turn.makeRotationFromEuler(gaze));
  }
  document.documentElement.addEventListener('pointerleave', () => { tracking = false; });
  addEventListener('blur', () => { tracking = false; });
  async function loadRoom() {
    const light = texture('room-light.webp'); const [g] = await Promise.all([model('room.glb'), light.ready]); const flat = c => patch(new THREE.MeshStandardMaterial({ color: c, roughness: .95 }), { light });
    const lamp = shader({ side: THREE.DoubleSide, vertexShader: 'varying vec3 w; varying vec2 q; void main(){ q = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying vec3 w; varying vec2 q; void main(){ float f = .95 + .05 * sin(uTime * 9. + w.x * 5.) * sin(uTime * 4.3); vec2 k = (q - vec2(.5, .42)) * vec2(1.5, 1.25); float g = (.55 + 2.0 * exp(-dot(k, k) * 5.)) * f; gl_FragColor = vec4(mix(vec3(1., .34, .08), vec3(1., .58, .22), clamp(g * .45, 0., 1.)) * g * 1.25, 1.); }' });
    const shoji = () => shader({ side: THREE.DoubleSide, vertexShader: 'varying vec3 w; varying vec2 q; void main(){ q = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying vec3 w; varying vec2 q; void main(){ float n = texture2D(uCaustic, w.zy * 1.3).b * .10 + texture2D(uCaustic, w.zy * vec2(.4, 6.)).b * .06; vec3 c = vec3(.16, .20, .34) * (.55 + .5 * q.y) + vec3(.34, .15, .05) * (1. - q.y) * .55; gl_FragColor = vec4(c * (.9 + n), 1.); }' });
    await dress(g, { light, paper: shoji, extra: { lamp } }); g.traverse(o => { if (o.isMesh && ['black', 'cloth', 'scroll'].includes(o.material.name)) { o.material.envMapIntensity = .25; } }); room.add(g);
    // things on the floor: scans lit by the lamps
    const [tab, tea, kat, st] = await Promise.all(['tea-table.glb', 'tea-set.glb', 'katana.glb', 'katana-stand.glb'].map(model)); const w = [];
    const lay = (o, id, x, y, z, ry, s, more) => { const m = scan(id, { key: 'prop' }, { envMapIntensity: .07, ...more }); w.push(m.ready); o.traverse(q => { if (q.isMesh) q.material = m; }); o.position.set(x, y, z); o.rotation.y = ry; o.scale.setScalar(s); room.add(o); };
    lay(tab, 'chinese_tea_table', 1.15, 0, -.55, .3, .72); lay(tea, 'tea_set_01', 1.17, .36, -.55, .5, 1); lay(st, 'katana_stand_01', 2.12, 0, -2.3, 0, 1.6); lay(kat, 'antique_katana_01', 2.0, .25, -2.29, 0, 1.05, { metalness: .85 }); kat.rotation.set(0, 0, Math.PI / 2 + .02);
    for (const [x, y, z, i] of [[-2.35, .55, -1.55, 2.6], [2.92, .5, -1.75, 1.9], [-2.7, .5, 1.6, 2.2], [-.35, 1.25, .75, .62]]) { const l = new THREE.PointLight(new THREE.Color(1, .58, .27), i, 9, 2); l.position.set(x, y, z); room.add(l); }
    const win = new THREE.DirectionalLight(new THREE.Color(.42, .56, 1), .55); win.position.copy(R2W(.6, 2.2, -4)); win.target.position.copy(R2W(-.4, .6, 0)); room.attach(win); room.attach(win.target);
    try {
      hero = await model('samurai.glb');
      const s = surface('samurai');
      const m = patch(new THREE.MeshStandardMaterial({
        map: s.d, normalMap: s.n, roughnessMap: s.r, metalnessMap: s.r,
        metalness: 1, roughness: 1, normalMapType: THREE.ObjectSpaceNormalMap, aoMap: s.r
      }), {
        key: 'hero',
        vhead: 'uniform mat3 headTurn; uniform vec3 neck; varying float headWeight;',
        head: 'uniform mat3 headTurn; varying float headWeight;',
        vert: `
          // Blend across the collar so the helmet and mask turn as one piece.
          vec3 rel = position - neck;
          headWeight = smoothstep(-.115, .085, rel.y);
          transformed += (headTurn * rel - rel) * headWeight;
          transformed += normal * .0022 * sin(uTime * 1.25) * smoothstep(.25, .6, position.y);
        `
      });
      // Rotate the baked object-space normals before Three converts them to view space.
      const compile = m.onBeforeCompile;
      m.onBeforeCompile = shader => {
        compile(shader);
        const normals = THREE.ShaderChunk.normal_fragment_maps.replace(
          'normalMatrix * normal', 'normalMatrix * mix(normal, headTurn * normal, headWeight)'
        );
        shader.fragmentShader = shader.fragmentShader.replace('#include <normal_fragment_maps>', normals);
      };
      m.userData.env = 1.7;
      hero.updateMatrixWorld(true);
      hero.traverse(q => {
        if (!q.isMesh) return;
        // The GLB decoder stores a scale and offset on the mesh. Convert metres to its coordinates.
        const neck = q.worldToLocal(new V3(0, .82, -.055));
        m.userData.uniforms = { headTurn: { value: headTurn }, neck: { value: neck } };
        q.material = m;
      });
      hero.position.set(-1.12, .075, -.75);
      hero.rotation.y = .22;
      room.add(hero);
      await s.ready;
    } catch (e) { hero = null; console.warn('Samurai unavailable:', e); }
    await Promise.all(w);
    // what the lacquer, gold and porcelain reflect: this room, with its lamps, photographed once from the samurai's seat
    const stage = new THREE.Scene(), box = new THREE.Group(), keep = [room.position.clone(), room.rotation.y, room.visible]; if (hero) hero.visible = false; room.position.set(1.12, -.75, .75); room.rotation.y = 0; room.visible = true; box.add(room); stage.add(box); const clip = U.uClipY.value; U.uClipY.value = -1e4; U.uUnder.value = 0;
    const env = pm.fromScene(stage, .015, .05, 60).texture; if (hero) hero.visible = true; U.uClipY.value = clip; room.position.copy(keep[0]); room.rotation.y = keep[1]; room.visible = keep[2]; scene.add(room); room.updateMatrixWorld(true);
    room.traverse(o => { if (o.isMesh && o.material.isMeshStandardMaterial) { o.material.envMap = env; o.material.envMapIntensity = o.material.userData.env ?? 1; o.material.needsUpdate = true; } });
    return room;
  }

  /* ---------- places that load when you head for them ---------- */
  let deep = null, clouds = null; let loading = 0; const once = f => { let p; return () => (p ??= (loading++, f()).catch(e => { p = null; console.warn('Part of the world did not load:', e.message); }).finally(() => setTimeout(() => { loading--; }, 600))); };
  let shoreParts = null;
  /* Compile and upload a place before the camera gets there, in small steps, so arriving never stutters. The graphics driver builds the programs on its own threads as long as
     nobody asks for them early, and a program depends on which lamps are on: so the scene is put in the state it will be drawn in (in the room, the house and its lamps step aside). */
  const tick = (ms = 0) => new Promise(r => setTimeout(r, ms)); let base = null, awake = false, line = Promise.resolve();
  const staged = (indoors, o, f) => {
    const keep = [house.visible, room.visible, renderer.getRenderTarget()], vis = []; o?.traverse(q => { vis.push([q, q.visible, q.frustumCulled]); q.visible = true; q.frustumCulled = false; });
    house.visible = !indoors; room.visible = indoors; if (indoors) scene.remove(house); renderer.setRenderTarget(film.main);
    try { return f(); } finally { if (indoors) scene.add(house); renderer.setRenderTarget(keep[2]); for (const [q, v, c] of vis) { q.visible = v; q.frustumCulled = c; } [house.visible, room.visible] = keep; }
  };
  const warm = (o, indoors = false) => (line = line.then(async () => {
    if (lost) return; await Promise.race([staged(indoors, o, () => renderer.compileAsync(scene, camera)), tick(9000)]);
    const seen = new Set(); o.traverse(q => { for (const m of [q.material].flat()) if (m) for (const t of [...Object.values(m), ...Object.values(m.uniforms ?? {}).map(u => u?.value)]) if (t?.isTexture && !t.isRenderTargetTexture && t.image) seen.add(t); });
    for (const t of seen) { if (lost) return; renderer.initTexture(t); await tick(awake ? 14 : 0); }
    if (lost || trip) return; staged(indoors, o, () => { const u = U.uClipY.value; renderer.render(scene, camera); U.uClipY.value = u; });          // one unseen draw uploads the shapes
  }).catch(e => console.warn('Not readied ahead:', e.message)));
  const need = {
    projects: once(async () => { await shoreP; deep = await (await import('./world-deep.js')).buildDeep({ coarse, rocks: shoreParts }); deep.visible = false; scene.add(deep); await base; await warm(deep); }),
    about: once(async () => { const m = await import('./world-sky.js'); const [c, low, det] = await Promise.all([m.buildClouds(renderer), skyBaseTex('sky-night.bin'), texture('sky-night.webp', { repeat: true }).ready]); U.uSkyNight.value = low; skyMat.uniforms.detN.value = det; await base; await c.ready(); c.size(film.main.width, film.main.height, coarse ? 5 : 4); c.moon.visible = false; scene.add(c.moon); await warm(c.moon); renderer.initTexture(low); renderer.initTexture(det); clouds = c; }),
    contact: once(async () => { await loadRoom(); await warm(room, true); })
  }; need.gallery = need.contact; need.ski = async () => {}; need.home = async () => {};

  /* ---------- camera: named poses, each belonging to a zone; a flight is a spline through them ---------- */
  const scrollK = { projects: 0, about: 0 }, soft = { projects: 0, about: 0 }; const pose = (pos, target, fov, par, zone = 'lake') => ({ pos, target, fov, par, zone }); const P = (a, b) => (portrait() ? b : a);
  const POSE = {
    home: () => pose(new V3(0, 1.62, 9.4), P(new V3(.4, 2.25, -8), new V3(2.9, 1.9, -8)), P(43, 64), 1),
    surface: () => pose(new V3(.7, .72, 6.9), new V3(1.9, -1.0, 0), 50, .5), below: () => pose(new V3(.6, -1.25, 6.1), new V3(2.0, -2.4, -3), 54, .5),
    projects: () => { const k = soft.projects; return pose(new V3(.1, -2.05 - k * 4.6, 5.4 - k * 1.3), P(new V3(1.2, -2.35 - k * 5.2, -3.4), new V3(2.6, -2.35 - k * 5.2, -3.4)), P(54, 70), .7); },
    rise: () => pose(new V3(-1, 34, 9), new V3(-10, 62, -90), 50, .6), mid: () => pose(new V3(0, 128, 11), new V3(-40, 150, -100), 52, .6),
    about: () => { const k = soft.about; return pose(new V3(0, 184 + k * 26, 14), P(new V3(-58, 194 + k * 34, -86), new V3(-26, 200 + k * 34, -100)), P(50, 66), 1.6); },
    door: () => pose(R2W(1.35, .98, 5.4), R2W(1.35, .98, 0), P(46, 60), .3), sill: () => pose(R2W(1.62, 1.02, 2.75), R2W(1.62, 1.02, 0), P(46, 60), .2),
    entry: () => pose(R2W(.95, 1.12, 2.62), R2W(.2, 1.02, -2.7), P(56, 74), .1, 'room'),
    contact: () => pose(P(R2W(.92, .80, 1.95), R2W(-.45, .86, 2.4)), P(R2W(.30, .98, -2.7), R2W(-.80, .50, -2.7)), P(W / H < 1.5 ? 56 : 50, 66), .30, 'room'),
    face: () => { const e = R2W(EYE.x, EYE.y, EYE.z); return pose(R2W(EYE.x + .30, EYE.y - .02, EYE.z + 1.12), e, 30, .03, 'room'); }, gallery: () => { const e = R2W(EYE.x, EYE.y, EYE.z); return pose(R2W(EYE.x + .08, EYE.y, EYE.z + .42), e, 26, 0, 'room'); },
    toMountain: () => pose(new V3(-46, 62, -170), new V3(-330, 230, -1300), 48, .3), ski: () => pose(new V3(-235, 262, -900), new V3(-420, 372, -1480), 46, 0)
  };
  const ROUTE = { home: [], projects: ['surface', 'below', 'projects'], about: ['rise', 'mid', 'about'], contact: ['door', 'sill', 'entry', 'contact'], gallery: ['door', 'sill', 'entry', 'contact', 'face', 'gallery'], ski: ['toMountain', 'ski'] };
  const TIME = { home: 0, projects: 1900, about: 2700, contact: 2300, gallery: 3500, ski: 2500 };
  const plan = (a, b) => { const x = ['home', ...ROUTE[a]], y = ['home', ...ROUTE[b]]; let i = 0; while (x[i + 1] && x[i + 1] === y[i + 1]) i++; const out = [...x.slice(i).reverse(), ...y.slice(i + 1)]; return out.length > 3 && out.includes('home') && a !== 'home' && b !== 'home' ? out : out; };
  let page = initialPage, trip = null; const cam = pose(new V3(), new V3(), 45, 1); const ptr = new V2(), par = new V2(); const set = (o, p) => { o.pos.copy(p.pos); o.target.copy(p.target); o.fov = p.fov; o.par = p.par; o.zone = p.zone; };
  const time_ = (a, b) => { if (reduceMotion) return 700; const s = TIME[a] + TIME[b]; return a !== 'home' && b !== 'home' ? (a === 'gallery' && b === 'contact') || (a === 'contact' && b === 'gallery') ? 1700 : Math.round(s * .84) : s; };

  function travel(from, to, ms = time_(from, to)) {
    let near, res; const settling = new Promise(r => { near = r; }), done = new Promise(r => { res = r; }); const names = plan(from, to), ps = names.map(n => POSE[n]()); set(ps[0], cam);
    // split into stretches that share a zone; between two stretches the picture passes through light
    const runs = []; ps.forEach(p => { const l = runs[runs.length - 1]; if (l && l.zone === p.zone) l.ps.push(p); else runs.push({ zone: p.zone, ps: [p] }); });
    for (const r of runs) { if (r.ps.length === 1) r.ps.push(r.ps[0]); r.a = new THREE.CatmullRomCurve3(r.ps.map(p => p.pos), false, 'centripetal'); r.b = new THREE.CatmullRomCurve3(r.ps.map(p => p.target), false, 'centripetal'); r.w = .6 + Math.log1p(r.ps.reduce((s, p, i) => s + (i ? p.pos.distanceTo(r.ps[i - 1].pos) : 0), 0) * .6); }
    const sum = runs.reduce((s, r) => s + r.w, 0); let c = 0; for (const r of runs) { r.s0 = c / sum; c += r.w; r.s1 = c / sum; }
    trip = { from, to, ms, t: 0, runs, near, res, wait: need[to](), ok: false, holdFrom: 0 }; trip.wait.then(() => { if (trip) trip.ok = true; }); trip.wait = null; page = to; return { done, settling };
  }
  const veilNow = { v: 0 }; const WARM = new V3(2.1, .98, .34), SNOW = new V3(1.0, 1.12, 1.4), DARK = new V3(.004, .005, .008);
  function fly(dt) {
    const T = trip; const next = T.t + dt * 1000 / T.ms; const gate = reduceMotion ? .5 : { projects: .42, about: .40, contact: .46, gallery: .40 }[T.to] ?? 2;
    T.t = !T.ok && next > gate ? Math.max(T.t, gate) : next;                                       // never arrive in a place that is still loading
    const t = Math.min(1, T.t), s = easeIO(t); let v = 0; const col = film.out.uniforms.veilCol.value;
    if (reduceMotion) { const e = POSE[t < .5 ? T.from : T.to](); if (t >= .5) set(cam, e); v = 1 - Math.abs(t * 2 - 1); v = smooth(0, .8, v); col.copy(DARK); }
    else {
      const r = T.runs.find(q => s <= q.s1) || T.runs[T.runs.length - 1], k = clamp((s - r.s0) / (r.s1 - r.s0), 0, 1), n = r.ps.length - 1; r.a.getPoint(k, cam.pos); r.b.getPoint(k, cam.target);
      const i = Math.min(n - 1, Math.floor(k * n)), f = k * n - i; cam.fov = lerp(r.ps[i].fov, r.ps[i + 1].fov, f); cam.par = lerp(r.ps[i].par, r.ps[i + 1].par, f); cam.zone = r.zone; col.copy(WARM);
      for (let j = 0; j < T.runs.length - 1; j++) v = Math.max(v, 1 - smooth(0, .055, Math.abs(s - T.runs[j].s1)));
      if (T.to === 'ski') { const q = smooth(.72, .97, s); if (q > v) { v = q; col.copy(SNOW); } } else if (T.from === 'ski') { const q = 1 - smooth(.04, .28, s); if (q > v) { v = q; col.copy(SNOW); } }
      if (T.to === 'gallery') { const q = smooth(.88, .985, s); if (q > v) { v = q; col.copy(DARK); } } else if (T.from === 'gallery') { const q = 1 - smooth(0, .07, s); if (q > v) { v = q; col.copy(DARK); } }
    }
    veilNow.v = v; if (t >= .74) T.near(); if (t >= 1) { trip = null; if (T.to !== 'ski' && T.to !== 'gallery') veilNow.v = 0; T.res(); }
  }

  /* ---------- things you can click ---------- */
  const ray = new THREE.Raycaster(), ghost = new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }), hot = [];
  const spot = (geo, parent, x, y, z, on, to, label) => { const m = new THREE.Mesh(geo, ghost); m.position.set(x, y, z); parent.add(m); m.updateWorldMatrix(true, false); hot.push({ m, on, to, label }); return m; };
  spot(new THREE.BoxGeometry(7.4, 4.6, 5.6), house, 0, 2.9, 0, 'home', 'contact', 'Enter the house'); spot(new THREE.ConeGeometry(560, 400, 20, 1, true), scene, -430, 190, -1500, 'home', 'ski', 'Ski the mountain');
  spot(new THREE.BoxGeometry(.95, 1.3, .8), room, -1.12, .68, -.75, 'contact', 'gallery', 'Look him in the eye'); spot(new THREE.PlaneGeometry(2.3, 2.0), room, .4, 1.05, -2.7, 'contact', 'ski', 'Ski the mountain');
  const nd = new V2(), onUI = e => e.target.closest && e.target.closest('a, button, input, textarea, .scroller, .lightbox, [role="dialog"]');
  function pick(x, y) { nd.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(nd, camera); const h = hot.filter(o => o.on === page).map(o => ({ o, d: ray.intersectObject(o.m, false)[0]?.distance ?? 1e9 })).sort((a, b) => a.d - b.d)[0]; return h && h.d < 1e9 ? h.o : null; }
  const wp = new V3(), plane = new THREE.Plane(new V3(0, 1, 0), 0); let lastDrop = 0, lastX = 0, lastY = 0;
  const onWater = (x, y, a) => { nd.set(x / W * 2 - 1, 1 - y / H * 2); ray.setFromCamera(nd, camera); if (ray.ray.intersectPlane(plane, wp) && wp.distanceTo(camera.position) < 40) drop(wp.x, wp.z, a); };
  function onMove(e) { tracking = e.pointerType !== 'touch'; ptr.set(e.clientX / W * 2 - 1, 1 - e.clientY / H * 2); if (e.pointerType === 'touch') return; const ui = onUI(e), h = !trip && !ui ? pick(e.clientX, e.clientY) : null; onHover(h ? h.label : '', e.clientX, e.clientY);
    if (page === 'home' && !trip && !ui && !h && time - lastDrop > .11 && Math.hypot(e.clientX - lastX, e.clientY - lastY) > 14) { lastDrop = time; lastX = e.clientX; lastY = e.clientY; onWater(e.clientX, e.clientY, .055); } }
  function onClick(e) { if (trip || onUI(e) || lost) return; const h = pick(e.clientX, e.clientY); if (h) { onHover('', 0, 0); onNavigate(h.to); return; } if (page === 'home') onWater(e.clientX, e.clientY, .20); }
  addEventListener('pointermove', onMove, { passive: true }); addEventListener('click', onClick);

  /* ---------- pace: give up pixels before giving up smoothness ---------- */
  let q = coarse ? .8 : 1, ceil = 1, span = 0, frames = 0, good = 0, jolts = 0, probe = 0, refused = 0; const one = new Uint8Array(4), drain = () => gl.readPixels(0, 0, 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, one); const Qs = [1, .86, .74, .63, .54, .46];
  let adapt = real => { if (!(real > 0) || real > 1.5 || loading) { span = frames = jolts = 0; return; }   // a hitch while loading says nothing about the graphics card
     span += real; frames++; if (real > .09) jolts++; if (span < 1.5) return; const pace = span / frames, n = frames, j = jolts; span = frames = 0; jolts = j > 1 ? 0 : j * .75; if (n < 5 || document.hidden) return;
    if (j > 1.3) { good = 0; ceil = Math.min(ceil, q * .999); const nx = Qs.find(v => v < q - .01); if (nx) { q = nx; layout(); } return; }                     // even on average, but the card runs out of breath: one step softer
    if (pace > .0225) { good = 0; ceil = Math.min(ceil, q * .999); const target = q * clamp(Math.sqrt(.0165 / pace), .6, .92), nx = Qs.find(v => v <= target + .02 && v < q) ?? Qs[Qs.length - 1]; if (nx < q) { q = nx; layout(); } }
    else if (pace < .0178) { if (++good >= 4 && !trip) { good = 0; const up = [...Qs].reverse().find(v => v > q + .01); if (up && up < ceil) probe = up; } } else good = 0; };

  /* ---------- frame ---------- */
  let time = 0; const tmp = new V3();
  function render(dt = .016, real = 0) {
    if (lost || !awake) return; adapt(real); time += dt; U.uTime.value = time; par.lerp(ptr, 1 - Math.exp(-2.4 * dt)); for (const k of ['projects', 'about']) soft[k] = lerp(soft[k], scrollK[k], 1 - Math.exp(-5 * dt));
    if (trip) fly(dt); else set(cam, POSE[page]());
    const cp = camera.position.copy(cam.pos); if (!reduceMotion) { const m = cam.par; tmp.set(par.x * .45 * m + Math.sin(time * .23) * .03, par.y * .16 * m + Math.sin(time * .31) * .02, 0); if (cam.zone === 'room') tmp.applyAxisAngle(V3Y, HOUSE.r); cp.add(tmp); }
    camera.fov = cam.fov; camera.lookAt(cam.target); camera.updateProjectionMatrix(); camera.updateMatrixWorld();
    const under = cp.y < 0, inside = cam.zone === 'room' && !!room.children.length, high = smooth(24, 120, cp.y) * (page === 'ski' || (trip && trip.from === 'ski') ? 0 : 1);
    U.uSkyRot.value = SKYROT; U.uUnder.value = under ? 1 : 0; U.uNight.value = clouds ? high : 0; skyMat.uniforms.under.value = under ? 1 : 0; const lake0 = cp.y < 190 || high < .99;
    if (inside && hero) followPointer(dt);
    house.visible = !inside; near.visible = !under && !inside && cp.y < 30; room.visible = inside; if (deep) { deep.visible = under || (cp.y < 1.2 && !inside); if (deep.visible) deep.userData.tick(time); } lampA.visible = lampB.visible = true; sun.intensity = under || inside ? 0 : 1.5; if (halos) halos.visible = !under; if (woods) woods.visible = !under && U.uNight.value < .97; if (landLod) landLod.m.visible = !under; for (const o of dry) o.visible = !under;
    if (landLod) landLod.m.material.uniforms.night.value = U.uNight.value; if (lanterns && cp.y < 60 && !under) lanterns(time); if (clouds) { clouds.moon.visible = high > .01; if (high > .01) clouds.place(camera); }
    const o = film.out.uniforms; o.veil.value = veilNow.v; o.expo.value = under ? 2.35 : lerp(1, 1.25, U.uNight.value); o.wob.value = under ? .35 : 0; o.vig.value = under ? .42 : .30; if (under) o.bloom.value = .16; else o.bloom.value = .11;
    const paint = () => { renderer.info.reset(); water.visible = cp.y < 170; const wv = water.visible; if (wv && cp.y < 80) mirrorPass(); water.visible = wv; near.visible = !under && !inside && cp.y < 30;
    if (under && deep) deep.userData.light(renderer, camera, B[0], B[1]);
    renderer.setRenderTarget(film.main); renderer.clear(); renderer.render(scene, camera); if (clouds && high > .01) { clouds.march.uniforms.cover.value = high; clouds.draw(camera, film.main); } film.finish(); }; paint();
    if (probe) { drain(); const t = performance.now(); paint(); drain(); const need = (performance.now() - t) * (probe / q) ** 2; if (need < 12.5) { q = probe; refused = 0; if (need < 8 && q > .8 && film.main.samples < msaa) { film.main.samples = msaa; film.main.dispose(); } layout(); } else if (++refused > 2) ceil = Math.min(ceil, probe * .999); else good = -4; probe = 0; }     // sharper only if the card has shown it can
  }
  const V3Y = new V3(0, 1, 0); let B = [1, 1];
  function layout() { const cap = coarse ? 1.15e6 : 2.1e6, dpr = Math.min(devicePixelRatio || 1, 1.5) * q; const s = Math.min(dpr, Math.sqrt(cap / (W * H))); const a = Math.max(2, Math.round(W * s)), b = Math.max(2, Math.round(H * s)); if (a === B[0] && b === B[1]) return; B = [a, b]; renderer.setPixelRatio(1); renderer.setSize(a, b, false); film.size(a, b); mirror.setSize(a >> 1, b >> 1); if (clouds) clouds.size(a, b, coarse ? 5 : 4); water.material.uniforms.px.value.set(1 / a, 1 / b); film.out.uniforms.crisp.value = clamp((.96 - s / Math.min(devicePixelRatio || 1, 1.5)) * .42, 0, .17); }     // fewer pixels: draw their edges a little harder
  function resize(w, h) { W = w; H = h; camera.aspect = w / h; canvas.style.cssText = 'position:absolute;inset:0;width:100%;height:100%;display:block'; layout(); if (!trip) set(cam, POSE[page]()); }
  resize(innerWidth, innerHeight);

  const land = loadLand(), shoreP = loadShore();
  /* ---------- start: nothing is drawn until it can be drawn smoothly ---------- */
  const extra = [loadForest(land), shoreP, loadBlossom()].map(p => p.catch(e => console.warn('Part of the shore did not load:', e.message)));
  base = Promise.all([loadSky(), waves.ready, land, loadHouse(), loadLanterns()]);
  const ahead = coarse || navigator.connection?.saveData ? [] : ['projects', 'contact', 'about'];            // phones load the other places on demand
  const FILES = ahead.length ? 75 : 35; let steps = 0, total = 2; const tell = () => { if (!awake) onProgress(.72 * Math.min(1, tally.done / Math.max(FILES, tally.asked)) + .26 * Math.min(1, steps / total)); }; tally.on = tell; const did = () => { steps++; tell(); };
  (async () => {
    const first = need[initialPage]().then(() => initialPage in need); await base; await Promise.all(extra); await film.precompile(); did(); await warm(lake); did(); await first;
    const rest = (async () => { const L = ahead.filter(p => p !== initialPage); total += L.length; for (const p of L) { await need[p](); did(); } })();
    await Promise.race([rest, tick(Math.max(1200, 11000 - performance.now()))]);                                // slow line or old machine: go in, the rest follows quietly
    awake = true; const was = page;                                                    // dress rehearsal: every place that is ready is really drawn once, behind the curtain
    for (const [p, ok] of [['surface', deep], ['below', deep], ['projects', deep], ['mid', clouds], ['about', clouds], ['entry', room.children.length], ['contact', room.children.length], ['face', room.children.length]]) { if (trip || lost) break; if (!ok) continue; page = p; render(.016); drain(); if (!trip) page = was; await tick(); }
    if (!trip && !lost) {                                                                                     // how long does this card need for one picture? start with a sharpness it can hold
      let best = 1e9; for (let i = 0; i < 12; i++) { const t = performance.now(); render(.016); drain(); best = Math.min(best, performance.now() - t); if (i % 4 === 3) await tick(); }     // in runs of four: a chip that has gone to sleep first has to wake up
      const fit = q * Math.sqrt(12.5 / best); if (fit < q) { if (film.main.samples > 2) { film.main.samples = 2; film.main.dispose(); } q = Qs.find(v => v <= Math.max(fit, coarse ? .54 : .63) + .02) ?? .63; layout(); render(.016); }
      if (/[?&]debug/.test(location.search)) console.info(`one picture: ${best.toFixed(1)} ms, sharpness ${q}`);
    }
    tally.on = null; onReady();
  })().catch(e => { console.error(e); container.dispatchEvent(new CustomEvent('film-lost')); });

  const api = { travelTime: time_, travel, preload: p => need[p]?.() ?? Promise.resolve(), setScroll(p, k) { scrollK[p] = k; }, resize, render, get lost() { return lost; } };
  if (/[?&]debug/.test(location.search)) Object.assign(api, { THREE, tally, scene, camera, U, film, renderer, POSE, drop, room, house, hold(v) { q = v; adapt = () => {}; layout(); }, jump(p, k) { page = p; if (k != null && p in scrollK) scrollK[p] = soft[p] = k; } }), window.__film = Object.defineProperties(api, { trip: { get: () => trip }, quality: { get: () => q }, ceiling: { get: () => ceil } });
  return api;
}
