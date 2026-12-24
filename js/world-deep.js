/* ===========================
   Lluc Vivet Torras — Portfolio
   js/world-deep.js  ·  under the lake: bed, timber piles, weed, koi, shafts of light
   =========================== */
import * as THREE from 'three';
import { U, V3, clamp, smooth, rng, patch, shader, surface, texture, binary } from './world-kit.js';

const n2 = (x, z) => Math.sin(x * .37 + 1.3 * Math.sin(z * .21)) * .5 + Math.sin(z * .53 + x * .19) * .3 + Math.sin(x * 1.1 + z * .9) * .10;
/* the shore rocks stand on mounds that rise from the bed: x, z, reach, how close to the surface */
const MOUNDS = [[10.4, -3.9, 4.6, -.70], [-1.9, -9.9, 4.9, -.62], [15.6, -8.2, 5.4, -.55]];
export const bed = (x, z) => {
  let h = -8.7 + 3.9 * smooth(2.5, -5.2, z) + 2.6 * smooth(6, 15, x) + 1.6 * smooth(-9, -20, x) + n2(x, z) * .34;
  for (const [a, b, r, t] of MOUNDS) { const d = Math.hypot(x - a, z - b) / r, k = Math.exp(-Math.pow(d, 2.6) * 1.55), q = n2(x * 2.3, z * 1.9), v = n2(x * 5.7 + 2, z * 6.1); h += (t - .32 - h) * k + (q * .62 + v * .20) * k * smooth(.12, .5, d) * 1.3; }
  return h;
};
/* where the boardwalk and the house stand: x, z, radius */
const PILES = [
  [3.28, 5.10, .125], [4.95, 5.03, .13], [3.05, 2.88, .13], [4.62, 2.70, .125], [2.82, .55, .125], [4.40, .39, .13], [2.58, -1.75, .13], [4.20, -1.86, .125], [2.36, -4.28, .13], [3.95, -4.40, .125],
  [2.31, -5.05, .15], [4.23, -5.36, .15], [6.18, -5.70, .15], [8.10, -6.05, .15], [1.78, -7.74, .15], [3.72, -8.05, .15], [5.70, -8.38, .15], [7.62, -8.70, .15], [1.42, -9.9, .15], [3.35, -10.3, .15], [5.30, -10.6, .15], [7.25, -10.9, .15], [9.03, -5.76, .11], [8.49, -8.85, .11]];
/* braces between them: x, y, z to x, y, z, radius */
const BRACES = [[2.31, -.45, -5.05, 4.23, -2.35, -5.36, .062], [4.23, -.45, -5.36, 2.31, -2.35, -5.05, .062], [4.23, -.55, -5.40, 6.18, -2.2, -5.74, .06], [6.18, -.5, -5.70, 8.10, -1.8, -6.05, .06], [2.82, -.62, .55, 4.40, -.70, .39, .070], [3.05, -.60, 2.88, 4.62, -.66, 2.70, .070], [2.58, -.62, -1.75, 4.20, -.68, -1.86, .070], [2.82, -.75, .55, 2.58, -2.5, -1.75, .055], [4.40, -.75, .39, 4.62, -2.7, 2.70, .055]];
/* one round, weathered timber as rings of points: swollen, grooved and knotted like a real trunk */
function timber(out, ax, ay, az, bx, by, bz, r, seed, S, step) {
  const { p, uv, ix } = out, d = new V3(bx - ax, by - ay, bz - az), L = d.length(); d.divideScalar(L); const u = new V3(0, 0, 1).cross(d); if (u.length() < .2) u.set(1, 0, 0); u.normalize(); const w = new V3().crossVectors(d, u), N = Math.max(4, Math.round(L / step)), at = p.length / 3, rn = rng(seed * 97 + 5);
  const K = Array.from({ length: Math.ceil(L * 1.1) }, () => [rn() * L, rn() * 6.283, .010 + rn() * .020, .05 + rn() * .06]), ph = rn() * 9, bow = .035 * Math.min(L, 5) / 5, off = rn(), vs = 1 / 1.05;
  for (let j = 0; j <= N; j++) for (let i = 0; i <= S; i++) {
    const h = j / N * L, a = (i % S) / S * 6.283185, c = Math.cos(a), s = Math.sin(a);
    let q = r * (1 + .055 * Math.sin(h * 1.7 + ph) + .05 * Math.sin(a * 2 + h * .5 + ph) + .032 * Math.sin(a * 5 + ph + .7 * Math.sin(h * 1.3)) + .022 * Math.sin(a * 11 + 2.2 * Math.sin(h * .9 + ph)) + .018 * Math.sin(h * 9 + a * 3 + ph));
    for (const [kh, ka, kd, kw] of K) { let da = Math.abs(a - ka); da = Math.min(da, 6.283185 - da) * r; q += kd * Math.exp(-((h - kh) ** 2 + da * da) / (kw * kw)); }
    const b = Math.sin(h / L * Math.PI) * bow * Math.sin(ph) + .016 * Math.sin(h * 1.3 + ph * 2), e = Math.sin(h / L * 3.1416) * bow * Math.cos(ph);
    p.push(ax + d.x * h + u.x * (c * q + b) + w.x * (s * q + e), ay + d.y * h + u.y * (c * q + b) + w.y * (s * q + e), az + d.z * h + u.z * (c * q + b) + w.z * (s * q + e)); uv.push(i / S + off, h * vs + off * 3);
    if (j < N && i < S) { const k = at + j * (S + 1) + i; ix.push(k, k + 1, k + S + 1, k + 1, k + S + 2, k + S + 1); }
  }
}

export async function buildDeep({ coarse, rocks }) {
  const g = new THREE.Group(); const waits = []; const rnd = rng(21);
  /* bed */
  const bg = new THREE.PlaneGeometry(90, 70, coarse ? 110 : 160, coarse ? 88 : 126).rotateX(-Math.PI / 2).translate(0, 0, -14), bp = bg.attributes.position, uv = bg.attributes.uv;
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i); bp.setY(i, bed(x, z)); uv.setXY(i, x / 2.6 + n2(z, x) * .1, z / 2.6); } bg.computeVertexNormals();
  const t = surface('ganges_river_pebbles'); waits.push(t.ready); const bm = patch(new THREE.MeshStandardMaterial({ map: t.d, normalMap: t.n, roughnessMap: t.r, color: new THREE.Color(1.5, 1.42, 1.18) }), { key: 'bed', frag: 'float sl = smoothstep(.35, .75, texture2D(uCaustic, vWp.xz * .035).b); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .15, .105) * (.6 + dot(diffuseColor.rgb, vec3(1.6))), sl * .8);' });
  const b = new THREE.Mesh(bg, bm); g.add(b);
  /* scanned boulders */
  if (rocks) { const { R, m1, m2 } = rocks; const at = [['04', 4.2, -2.2, 1.6], ['06', 6.1, -.6, 1.3], ['12', 2.9, -.2, 1.1], ['01', 7.6, -4.8, 2.0], ['13', -1.2, -5.2, 1.5], ['09', 1.4, 1.2, .9], ['11', -4.5, -3.5, 1.5], ['08', 4.9, 1.6, .9], ['02', 9.6, -1.6, 2.2], ['10', -7.2, -8, 2.1], ['05', .4, -9.2, 1.6], ['03', 3.4, 2.6, .7]];
    for (const [n, x, z, k] of at) { const s = R[n], o = new THREE.Mesh(s.geometry, /set_01/.test(s.name) ? m1 : m2); o.position.set(x, bed(x, z) - .25 * k, z); o.rotation.set(0, x * 2.3 + z, 0); o.scale.copy(s.scale).multiplyScalar(k); g.add(o); } }
  /* the slopes under the shore rocks, and strays around the feet of the piles */
  if (rocks) { const { R, m1, m2 } = rocks, id = Object.keys(R); const put = (x, z, k, sink) => { const s = R[id[Math.floor(rnd() * id.length)]], o = new THREE.Mesh(s.geometry, /set_01/.test(s.name) ? m1 : m2); o.position.set(x, bed(x, z) - sink * k, z); o.rotation.set((rnd() - .5) * .7, rnd() * 6.283, (rnd() - .5) * .7); o.scale.copy(s.scale).multiplyScalar(k); g.add(o); };
    for (const [a, b, r] of MOUNDS) for (let i = 0; i < (coarse ? 5 : 9); i++) { const t = 1.2 + i * .74 + rnd() * .4, d = r * (.36 + .17 * (i % 4)); put(a + Math.cos(t) * d, b + Math.sin(t) * d, .7 + rnd() * rnd() * 1.3, .38); }
    if (!coarse) for (const [x, z] of [[3.7, 4.2], [2.3, 1.6], [4.9, -.7], [1.9, -3.4], [5.2, -4.6]]) put(x + rnd() * .5, z + rnd() * .5, .38 + rnd() * .3, .2); }
  /* timber piles: bark, a coat of algae that thins with depth, silt at the foot */
  const tb = { p: [], uv: [], ix: [] }, SG = coarse ? 12 : 22; PILES.forEach(([x, z, r], i) => { const f = bed(x, z); timber(tb, x + (rnd() - .5) * .22, f - .4, z + (rnd() - .5) * .22, x, .02, z, r, i + 1, SG, coarse ? .22 : .10); });
  BRACES.forEach(([a, b, c, d, e, f, r], i) => timber(tb, a, b, c, d, e, f, r, i + 60, coarse ? 8 : 14, coarse ? .25 : .12));
  const tg = new THREE.BufferGeometry(); tg.setAttribute('position', new THREE.Float32BufferAttribute(tb.p, 3)); tg.setAttribute('uv', new THREE.Float32BufferAttribute(tb.uv, 2)); tg.setIndex(tb.ix); tg.computeVertexNormals();
  const bark = surface('sakura_bark'); waits.push(bark.ready); const tm = patch(new THREE.MeshStandardMaterial({ map: bark.d, normalMap: bark.n, roughnessMap: bark.r, normalScale: new THREE.Vector2(1.5, 1.5) }), { key: 'timber',
    frag: `{ float dp = -vWp.y, n = texture2D(uCaustic, vMapUv * vec2(.9, .45)).b, m = texture2D(uCaustic, vMapUv * vec2(3.1, 1.7) + .3).b, L = dot(diffuseColor.rgb, vec3(.33)); vec3 wood = mix(vec3(L), diffuseColor.rgb, .55) * vec3(1.15, .98, .78) * 1.25;
        float al = smoothstep(.36, .60, n * .62 + m * .38 + .20 * exp(-dp * .55) - .035 * dp); vec3 moss = mix(vec3(.050, .078, .016), vec3(.155, .185, .045), m) * (.45 + 1.5 * L);
        vec3 c = mix(wood, moss, al * .88); float band = smoothstep(.34, .04, dp + (n - .5) * .3); c = mix(c, vec3(.17, .22, .045) * (.4 + 1.6 * L), band * .7);
        float shell = smoothstep(.655, .70, texture2D(uCaustic, vMapUv * vec2(7., 7.3)).b) * smoothstep(.2, .8, dp) * smoothstep(3.6, 1.2, dp); c = mix(c, vec3(.42, .40, .33) * (.5 + L), shell * .55); diffuseColor.rgb = c; }` });
  const piles = new THREE.Mesh(tg, tm); piles.frustumCulled = false; g.add(piles);
  /* threads of algae that hang on to the timber and wave */
  { const M = coarse ? 900 : 4200, sg = new THREE.InstancedBufferGeometry(), sp = [], si = []; for (let j = 0; j <= 5; j++) { sp.push(-1, j / 5, 0, 1, j / 5, 0); if (j < 5) { const a = j * 2; si.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } } sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setIndex(si); const a4 = [], d4 = [];
    for (let i = 0; i < M; i++) { const near = rnd() < .7 ? Math.floor(rnd() * 13) : Math.floor(rnd() * PILES.length), [x, z, r] = PILES[near], y = -.03 - Math.pow(rnd(), 1.7) * Math.min(4.2, -bed(x, z) - .4), a = rnd() * 6.283; a4.push(x + Math.cos(a) * r * .93, y, z + Math.sin(a) * r * .93, (.035 + .15 * rnd() * rnd()) * (1 + .8 * Math.exp(y * 1.6))); d4.push(Math.cos(a), Math.sin(a), rnd(), rnd()); }
    sg.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(a4), 4)); sg.setAttribute('dr', new THREE.InstancedBufferAttribute(new Float32Array(d4), 4)); sg.instanceCount = M;
    const hair = new THREE.Mesh(sg, shader({ side: THREE.DoubleSide, vertexShader: `attribute vec4 at, dr; uniform float uTime; varying vec3 w; varying float h, s; void main(){ h = position.y; s = dr.z; float l = at.w, t = uTime * (.6 + .5 * dr.w) + dr.z * 9. + at.y * 1.4; vec2 cur = vec2(.55 + .30 * sin(t), .28 * cos(t * .8)); vec2 o = dr.xy * h * (.55 - .25 * h) + cur * h * h * .8; vec3 c = at.xyz + vec3(o.x, -h * h * .45 + h * .22 * sin(t * .7), o.y) * l; vec3 side = vec3(-dr.y, 0., dr.x); w = c + side * position.x * (.0032 + .006 * dr.w) * (1. - .8 * h); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
      fragmentShader: `varying vec3 w; varying float h, s; void main(){ if (w.y > 0.) discard; vec3 b = mix(vec3(.034, .050, .012), vec3(.105, .120, .032), s) * (.45 + .7 * h); vec3 l = vec3(.34, .46, .48) + vec3(1., 1.02, .85) * caustic(w) * 1.5 * exp(w.y * .12); gl_FragColor = vec4(airApply(b * l * 1.5, w), 1.); }` })); hair.frustumCulled = false; g.add(hair); g.userData.fine = [hair]; }
  /* weed: ribbons that lean with a slow current */
  const N = coarse ? 520 : 1300, S = 9, rib = new THREE.InstancedBufferGeometry(), rp = [], ri = []; for (let j = 0; j <= S; j++) { rp.push(-1, j / S, 0, 1, j / S, 0); if (j < S) { const a = j * 2; ri.push(a, a + 1, a + 2, a + 1, a + 3, a + 2); } }
  rib.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rib.setIndex(ri); const at = [], sd = [];
  const beds = [[5.6, -2.8, 1.5], [7.2, -.2, 1.3], [2.4, -5.6, 1.7], [-2.6, -4.6, 1.6], [4.6, 2.6, .9], [9.2, -4.2, 2.0], [-6.4, -6.4, 2.2], [1.6, -11, 2.4], [6.8, -9, 2.0], [-.6, -1.2, .9]];
  for (let i = 0; i < N; i++) { const [cx, cz, r] = beds[Math.floor(rnd() * beds.length)], a = rnd() * 6.283, q = r * Math.sqrt(rnd()), x = cx + Math.cos(a) * q, z = cz + Math.sin(a) * q; at.push(x, bed(x, z) - .05, z, (.7 + 1.9 * rnd()) * (1.15 - .6 * q / r)); sd.push(rnd(), rnd(), rnd()); }
  rib.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(at), 4)); rib.setAttribute('sd', new THREE.InstancedBufferAttribute(new Float32Array(sd), 3)); rib.instanceCount = N;
  const weed = new THREE.Mesh(rib, shader({ side: THREE.DoubleSide, vertexShader: `attribute vec4 at; attribute vec3 sd; uniform float uTime; varying vec3 w, nn; varying vec2 q; varying float s; void main(){ float h = position.y, a = sd.x * 6.283; q = position.xy; s = sd.y; float b = h * h; vec3 side = vec3(cos(a + h * 1.6), 0., sin(a + h * 1.6));
      vec2 cur = vec2(.42 + .30 * sin(uTime * .55 + at.x * .7 + at.z * .5 - h * 1.8 + sd.z), .16 * sin(uTime * .42 + at.z - h * 2.2 + sd.z * 3.)); vec3 c = at.xyz + vec3(cur.x * b * at.w * .7, h * at.w * (1. - .12 * b), cur.y * b * at.w); float wd = (.012 + .016 * sd.z) * (1. - .75 * h * h) * (.5 + .5 * smoothstep(0., .15, h));
      w = c + side * position.x * wd; nn = normalize(cross(side, vec3(cur.x * h, 1., cur.y * h))); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `varying vec3 w, nn; varying vec2 q; varying float s; void main(){ vec2 q_ = q; vec2 q = clamp(q_, vec2(-1., 0.), vec2(1.)); vec3 base = mix(vec3(.070, .078, .026), vec3(.155, .115, .045), s) * (.45 + .75 * q.y); base *= .8 + .35 * (1. - abs(q.x)) ; float c = caustic(w); vec3 l = vec3(.36, .42, .46) * (.35 + .65 * abs(nn.y)) + vec3(1., 1., .9) * c * 2.2 * (.35 + .65 * q.y); vec3 V = normalize(cameraPosition - w); l += vec3(.45, .42, .28) * pow(max(0., -V.y), 1.5) * .6; gl_FragColor = vec4(max(airApply(base * l * 1.6, w), 0.), 1.); }` })); weed.frustumCulled = false; g.add(weed);

  /* koi */
  const kb = await binary('koi.bin'), [nv, ni] = new Int32Array(kb, 0, 2), kg = new THREE.BufferGeometry(); let o = 8; const f32 = n => { const a = new Float32Array(kb, o, n); o += n * 4; return a; };
  kg.setAttribute('position', new THREE.BufferAttribute(f32(nv * 3), 3)); kg.setAttribute('uv', new THREE.BufferAttribute(f32(nv * 2), 2)); kg.setAttribute('fin', new THREE.BufferAttribute(f32(nv), 1)); kg.setIndex(new THREE.BufferAttribute(new Uint16Array(kb, o, ni), 1)); kg.computeVertexNormals();
  const skin = texture('koi.webp', { srgb: true }); waits.push(skin.ready); const F = coarse ? 9 : 15, coat = [];
  const km = patch(new THREE.MeshStandardMaterial({ map: skin, roughness: .34, side: THREE.DoubleSide }), { key: 'koi',
    vhead: 'attribute float fin; attribute vec4 coat; varying vec4 vCoat; varying float vFin;',
    vert: `vCoat = coat; vFin = fin; { float ph = coat.w * 6.283, sp = 3.2 + coat.w * 1.6, k = transformed.x + .42; float amp = .012 + .115 * k * k; float a = k * 5.2 - uTime * sp + ph; transformed.z += sin(a) * amp; if (fin > 1.5) { transformed.y += sin(uTime * 2.1 + ph) * .35 * (abs(position.z) - .04); } if (fin > .5 && fin < 1.5) transformed.z += sin(k * 11. + position.y * 16. - uTime * sp * 1.3 + ph) * .012 * smoothstep(.0, .3, abs(position.y)); }`,
    head: 'varying vec4 vCoat; varying float vFin;',
    frag: `if (vFin > .5) { if (diffuseColor.a < .45) discard; } { vec3 c = diffuseColor.rgb; float o = smoothstep(.10, .42, c.r - c.b); float L = dot(c, vec3(.33)); float blot = smoothstep(.50, .60, texture2D(uCaustic, vMapUv * vec2(.42, .24) + vCoat.w * 7.).b);
        vec3 mark = mix(vec3(.80, .13, .025), vec3(.95, .50, .06), vCoat.x); vec3 white = vec3(.86, .82, .76) * (.35 + L * 1.05); vec3 m = mark * (.45 + 1.35 * L); c = mix(white, m, clamp(o * (1. - vCoat.y) + blot * vCoat.y, 0., 1.)); c = mix(c, vec3(.018, .020, .026) * (1. + 2. * L), smoothstep(.55, .62, texture2D(uCaustic, vMapUv * vec2(.5, .3) - vCoat.w * 5.).b) * vCoat.z);
        float eye = smoothstep(.022, .016, length((vMapUv - vec2(.1775, .5010)) * vec2(1.78, 1.))); diffuseColor.rgb = mix(c, diffuseColor.rgb, eye); diffuseColor.a = 1.; }`, body: 'outgoingLight *= vec3(2.15, 1.12, .88);' });
  const ki = new THREE.InstancedMesh(kg, km, F); ki.frustumCulled = false; const fish = [];
  for (let i = 0; i < F; i++) { coat.push(rnd() < .25 ? 1 : rnd() * .5, i % 3 === 0 ? 0 : 1, i % 4 === 1 ? 1 : 0, rnd()); fish.push({ cx: 2.5 + rnd() * .9, cz: (i % 2 ? 1.7 : -.6) - rnd() * 1.6, rx: .9 + rnd() * 1.1, rz: .6 + rnd() * .8, y: i < 7 ? -2.5 - rnd() * 1.3 : -4.0 - rnd() * 3.2, v: (.17 + rnd() * .12) * (rnd() < .8 ? 1 : -1), p: rnd() * 6.283, s: .66 + rnd() * .46 }); }
  kg.setAttribute('coat', new THREE.InstancedBufferAttribute(new Float32Array(coat), 4)); g.add(ki);

  /* shafts of light + drifting specks */
  /* The light is added up along every line of sight, in a small picture of its own (it is soft anyway): red holds the first metres, green what lies beyond.
     Two sheets then lay it over the scene, one near and one far, so timber and rocks still stand in front of it. */
  const beams = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false, generateMipmaps: false }), rs = new THREE.Scene(), full = new THREE.PlaneGeometry(2, 2);
  const march = shader({ depthTest: false, depthWrite: false, uniforms: { vw: { value: new THREE.Matrix4() }, lens: { value: new THREE.Vector2() }, eye: { value: new V3() } }, vertexShader: 'uniform mat4 vw; uniform vec2 lens; varying vec3 v; void main(){ v = mat3(vw) * vec3(position.xy * lens, -1.); gl_Position = vec4(position.xy, 0., 1.); }',
    fragmentShader: `uniform vec3 eye; varying vec3 v; float beam(vec3 p){ vec2 q = p.xz - p.y * SEA_SUN.xz / SEA_SUN.y; float a = texture2D(uCaustic, q * .15 + uTime * vec2(.0052, .0031), 2.6).b, b = texture2D(uCaustic, q.yx * .34 - uTime * vec2(.0071, .0049), 2.6).b; float r = smoothstep(.49, .69, a * .60 + b * .40); return r * r * exp(p.y * .15) * smoothstep(0., .5, -p.y); }
      void main(){ vec3 d = normalize(v); float n = 0., f = 0.; for (int i = 0; i < 4; i++) n += beam(eye + d * (.7 + (float(i) + .5) * .75)); for (int i = 0; i < 8; i++) { float t = 3.7 + (float(i) + .5) * 1.25; f += beam(eye + d * t) * exp(-t * .06); }
        float g = .75 + 1.9 * pow(max(0., dot(d, SEA_SUN)), 2.); n *= .095; f *= .125; float k = smoothstep(.15, 1.5, -(eye.y + v.y * 8.)); n += f * (1. - k); f *= k; gl_FragColor = vec4(n * g, f * g, 0., 1.); }`      // where the ceiling is nearer than the far sheet, the near one carries its light
 });
  const rq = new THREE.Mesh(full, march); rq.frustumCulled = false; rs.add(rq);
  const sheet = (D, ch) => { const m = new THREE.Mesh(full, shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { t: { value: beams.texture } }, vertexShader: `varying vec2 q; void main(){ q = uv; gl_Position = projectionMatrix * vec4(position.x * ${D} / projectionMatrix[0][0], position.y * ${D} / projectionMatrix[1][1], -${D}, 1.); }`, fragmentShader: `uniform sampler2D t; varying vec2 q; void main(){ gl_FragColor = vec4(vec3(.15, .36, .34) * texture2D(t, q).${ch} * 5.2, 1.); }` })); m.frustumCulled = false; m.renderOrder = 6; return m; };
  const rays = new THREE.Group(); rays.add(sheet('2.2', 'r'), sheet('8.0', 'g')); g.add(rays);
  g.userData.light = (r, c, w, h) => { const a = Math.max(8, w >> 2), b = Math.max(8, h >> 2); if (beams.width !== a || beams.height !== b) beams.setSize(a, b); const u = march.uniforms, e = c.projectionMatrix.elements; u.vw.value.copy(c.matrixWorld); u.lens.value.set(1 / e[0], 1 / e[5]); u.eye.value.copy(c.position); const was = r.getRenderTarget(); r.setRenderTarget(beams); r.render(rs, c); r.setRenderTarget(was); };
  const P = coarse ? 260 : 620, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: P * 3 }, rnd), 3));
  const pts = new THREE.Points(pg, shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uTime; varying float a; void main(){ vec3 s = position; vec3 p = vec3((s.x - .5) * 11. + 1.5, -10. * s.y - .1, 6.5 - s.z * 10.); p.x += sin(uTime * .13 + s.y * 40.) * .4; p.y -= fract(uTime * .004 + s.x) * .8; p.z += cos(uTime * .11 + s.x * 40.) * .3; vec4 v = viewMatrix * vec4(p, 1.); a = (.25 + .75 * fract(s.x * 57.)) * smoothstep(9., 2., -v.z) * smoothstep(.2, .9, -v.z) * exp(p.y * .13); gl_PointSize = clamp((2. + 5. * fract(s.y * 91.)) * 1.8 / -v.z, 1., 7.); gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.34, .46, .44) * a * smoothstep(1., .1, r) * .55, 1.); }' })); pts.frustumCulled = false; pts.renderOrder = 7; g.add(pts);

  const fine = [...g.userData.fine, weed, rays, pts]; g.userData.mirror = on => { for (const o of fine) o.visible = !on; };     // too fine to notice in the reflection
  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3();
  g.userData.tick = T => { fish.forEach((f, i) => { const a = f.p + T * f.v, d = Math.sign(f.v), wob = .35 * Math.sin(a * 3 + i); p.set(f.cx + Math.cos(a) * f.rx + wob * .4, f.y + Math.sin(T * .27 + i) * .16, f.cz + Math.sin(a) * f.rz); const vx = -Math.sin(a) * f.rx * d, vz = Math.cos(a) * f.rz * d; e.set(0, Math.atan2(vz, -vx), Math.sin(T * .27 + i) * .05); m.compose(p, q.setFromEuler(e), s.setScalar(f.s)); ki.setMatrixAt(i, m); }); ki.instanceMatrix.needsUpdate = true; }; g.userData.tick(0);
  await Promise.all(waits); return g;
}
