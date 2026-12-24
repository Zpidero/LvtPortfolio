/* ===========================
   Lluc Vivet Torras — Portfolio
   js/world-kit.js  ·  shared pieces of the 3D world: loading, air, baked light, final image
   =========================== */
import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';

export const DIR = 'assets/world/';
export const V2 = THREE.Vector2, V3 = THREE.Vector3;
export const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
export const lerp = (a, b, t) => a + (b - a) * t;
export const smooth = (a, b, x) => { const t = clamp((x - a) / (b - a), 0, 1); return t * t * (3 - 2 * t); };
export const rng = s => () => { s |= 0; s = (s + 0x6D2B79F5) | 0; let t = Math.imul(s ^ (s >>> 15), 1 | s); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };

/* ---------- values every material shares ---------- */
export const U = {
  uTime: { value: 0 },
  uSkyLow: { value: null }, uSkyRot: { value: 0 }, uSkyRows: { value: 0.54 }, uSkyGain: { value: 0.30 }, uSkyTint: { value: new V3(0.80, 0.88, 1.12) },
  uSkyNight: { value: null }, uNight: { value: 0 },
  uAir: { value: 0.00042 },            // haze per metre
  uUnder: { value: 0 },                // 1 = the camera is under water
  uSea: { value: new V3(0.007, 0.040, 0.058) }, uSeaDens: { value: 0.080 },
  uCaustic: { value: null }, uCau: { value: null }, uClipY: { value: -1e4 }
};

/* sky seen in a direction: a smooth half-float base (no banding) times 8-bit cloud detail */
export const SKY_GLSL = /* glsl */`
uniform sampler2D uSkyLow, uSkyNight; uniform float uNight, uSkyRot, uSkyRows, uSkyGain; uniform vec3 uSkyTint;
vec2 skyUV(vec3 d){ return vec2(atan(d.x, -d.z) * 0.15915494 + uSkyRot, acos(clamp(d.y, -1., 1.)) * 0.31830989 / uSkyRows); }
vec3 skyBase(vec3 d){ vec2 u = skyUV(d); vec3 c = texture2D(uSkyLow, u).rgb * uSkyGain * uSkyTint; if (uNight > .001) c = mix(c, pow(texture2D(uSkyNight, u).rgb, vec3(.62)) * vec3(.018, .032, .070), uNight); return c; }`;

export const SEA_GLSL = /* glsl */`
const vec3 SEA_SUN = vec3(-.270, .899, .342);                                // where the light comes from, seen under water
vec3 seaColor(vec3 v){                                                     // open water: glowing towards the light, bottle green level, near black below
  float dc = abs(cameraPosition.y), up = .5 + .5 * v.y, g = max(0., dot(v, SEA_SUN));
  vec3 c = mix(vec3(.0016, .0125, .0205), uSea, smoothstep(.16, .56, up)); c += vec3(.012, .074, .080) * smoothstep(.50, 1., up) + vec3(.050, .115, .098) * pow(g, 5.);
  return c * exp(-dc * vec3(.15, .095, .085));
}`;

export const AIR_GLSL = /* glsl */`
uniform float uAir, uUnder, uSeaDens, uTime, uClipY; uniform vec3 uSea; uniform sampler2D uCaustic, uCau;
${SEA_GLSL}
vec3 airApply(vec3 col, vec3 wp){
  vec3 v = wp - cameraPosition; float d = length(v); v /= max(d, 1e-3);
  if (uUnder > .5) {                                                     // water: red goes first, light falls from above
    float depth = abs(wp.y);
    vec3 ext = vec3(.215, .078, .070);
    col *= exp(-ext * (d * .46 + depth * .30));
    return mix(col, seaColor(v), 1. - exp(-d * uSeaDens));
  }
  float hh = 34.; float y0 = max(cameraPosition.y, 0.), y1 = max(wp.y, 0.); float dy = y1 - y0;
  float h = abs(dy) < .5 ? exp(-y0 / hh) : (exp(-y0 / hh) - exp(-y1 / hh)) * hh / dy;
  float f = 1. - exp(-d * (uAir * .42 + uAir * 1.9 * h));
  vec3 air = skyBase(normalize(vec3(v.x, .035 + max(v.y, 0.) * .5, v.z)));
  air = air / (1. + max(0., dot(air, vec3(.33)) - .22) * 1.6); return mix(col, air * vec3(.78, .84, 1.0), f);
}
float caustic(vec3 p){ vec2 q = (p.xz - p.y * vec2(-.30, .38)) * .30; float s = max(0., -p.y) * .22, a = texture2D(uCau, q + uTime * vec2(.021, .013), s).r, b = texture2D(uCau, q * .78 + vec2(.37, .11) - uTime * vec2(.016, .022), s).r; a = min(a, b); return a * a * 9.; }`;

const airUniforms = s => { for (const k of ['uSkyLow', 'uSkyNight', 'uNight', 'uSkyRot', 'uSkyRows', 'uSkyGain', 'uSkyTint', 'uAir', 'uUnder', 'uSea', 'uSeaDens', 'uCaustic', 'uCau', 'uTime', 'uClipY']) s.uniforms[k] = U[k]; };

/* Standard material + our air / water, and optionally light baked in Blender (stored as sqrt / 4) */
export function patch(mat, { light = null, lightGain = 1, sway = 0, head = '', body = '', vhead = '', vert = '', frag = '', key = '' } = {}) {
  const lu = { uBake: { value: light }, uBakeGain: { value: lightGain } }; mat.userData.bake = lu;
  mat.onBeforeCompile = s => {
    airUniforms(s); Object.assign(s.uniforms, lu, mat.userData.uniforms || {});
    s.vertexShader = s.vertexShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp; uniform float uTime; ${light ? 'attribute vec2 lm; varying vec2 vLm;' : ''}\n${vhead}`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>\n${sway ? `{ vec3 ip = vec3(0.);\n#ifdef USE_INSTANCING\nip = instanceMatrix[3].xyz;\n#endif\nfloat sw = ${sway.toFixed(3)} * max(position.y, 0.); transformed.x += sin(uTime * 1.1 + ip.x * 1.7 + ip.z) * sw; transformed.z += cos(uTime * .83 + ip.x + ip.z * 1.3) * sw * .6; }` : ''}${light ? 'vLm = lm;' : ''}\n${vert}`)
      .replace('#include <project_vertex>', `#include <project_vertex>\n{ vec4 wq = vec4(transformed, 1.);\n#ifdef USE_INSTANCING\nwq = instanceMatrix * wq;\n#endif\nvWp = (modelMatrix * wq).xyz; }`);
    s.fragmentShader = s.fragmentShader
      .replace('#include <common>', `#include <common>\nvarying vec3 vWp;\n${SKY_GLSL}\n${AIR_GLSL}\n${light ? 'uniform sampler2D uBake; uniform float uBakeGain; varying vec2 vLm;' : ''}\n${head}`)
      .replace('#include <clipping_planes_fragment>', '#include <clipping_planes_fragment>\nif (uUnder < .5 ? vWp.y < uClipY : vWp.y > -uClipY) discard;')
      .replace('#include <map_fragment>', `#include <map_fragment>\n${frag}`)
      .replace('#include <opaque_fragment>', `${body}\n#include <opaque_fragment>\n gl_FragColor.rgb = airApply(gl_FragColor.rgb, vWp);`);
    if (light) s.fragmentShader = s.fragmentShader
      .replace('#include <lights_fragment_maps>', `
        vec3 bakeL = texture2D(uBake, vLm).rgb; bakeL *= bakeL * 4. * uBakeGain;
        irradiance += bakeL * PI; if (uUnder > .5) irradiance += vec3(.30, .52, .60) * (.55 + .45 * geometryNormal.y);
        float bakeO = clamp(dot(bakeL, vec3(.33)) * 2.4, 0., 1.);
        #if defined( USE_ENVMAP ) && defined( STANDARD )
          radiance += getIBLRadiance( geometryViewDir, geometryNormal, material.roughness ) * bakeO;
        #endif`).replace('#include <aomap_fragment>', '#include <aomap_fragment>\nreflectedLight.directDiffuse *= 0.; reflectedLight.directSpecular *= .25;');
    // under water the light comes through the moving surface
    s.fragmentShader = s.fragmentShader.replace('#include <aomap_fragment>', `#include <aomap_fragment>
        if (uUnder > .5) { vec3 nW = inverseTransformDirection(normal, viewMatrix); float cs = caustic(vWp), nl = max(0., dot(nW, SEA_SUN)), fall = exp(vWp.y * .115);
          reflectedLight.indirectDiffuse *= vec3(.46, .60, .61) * (1.0 + .60 * nW.y); reflectedLight.indirectDiffuse += diffuseColor.rgb * vec3(1., 1.04, .86) * nl * (.16 + cs * 1.7) * fall * .95; reflectedLight.indirectSpecular *= vec3(.16, .25, .28) * (.6 + cs * nl * 2.); }`);
  };
  mat.customProgramCacheKey = () => `${!!light}|${sway}|${key}`;
  return mat;
}
/* free-form shader that still sits in the same air */
export function shader(o) {
  const { uniforms = {}, vertexShader, fragmentShader, ...rest } = o; const m = new THREE.ShaderMaterial({ uniforms, vertexShader, fragmentShader: `${SKY_GLSL}\n${AIR_GLSL}\n${fragmentShader}`, ...rest });
  airUniforms(m); return m;
}

/* ---------- loading ---------- */
export const tally = { asked: 0, done: 0, on: null };                       // files on their way, for the loading screen
const count = p => { tally.asked++; const f = () => { tally.done++; tally.on?.(); }; p.then(f, f); return p; };
const aniso = { v: 4 }; export const setAniso = v => { aniso.v = v; };
const bitmaps = typeof createImageBitmap === 'function';
export function texture(file, { srgb = false, repeat = false, mips = true, flip = false } = {}) {
  const t = new THREE.Texture(); t.flipY = false; t.colorSpace = srgb ? THREE.SRGBColorSpace : THREE.NoColorSpace; t.wrapS = t.wrapT = repeat ? THREE.RepeatWrapping : THREE.ClampToEdgeWrapping;
  t.generateMipmaps = mips; t.minFilter = mips ? THREE.LinearMipmapLinearFilter : THREE.LinearFilter; t.anisotropy = mips ? aniso.v : 1;
  t.ready = count((async () => {
    const r = await fetch(DIR + file); if (!r.ok) throw new Error(`${file}: ${r.status}`); const b = await r.blob();
    if (bitmaps) t.image = await createImageBitmap(b, { imageOrientation: flip ? 'flipY' : 'none', premultiplyAlpha: 'none', colorSpaceConversion: 'none' });
    else { const i = new Image(); i.src = URL.createObjectURL(b); await i.decode(); URL.revokeObjectURL(i.src); t.image = i; t.flipY = flip; }
    t.needsUpdate = true; return t;
  })()); t.ready.catch(() => {}); return t;
}
/* a Poly Haven scan: its own textures, lit by the sky and the lamps */
export function scan(id, opt = {}, more = {}) { const t = surface(id), m = patch(new THREE.MeshStandardMaterial({ map: t.d, normalMap: t.n, roughnessMap: t.r, roughness: 1, ...more }), opt); m.ready = t.ready; return m; }
export const binary = f => count((async () => { const r = await fetch(DIR + f); if (!r.ok) throw new Error(`${f}: ${r.status}`); return r.arrayBuffer(); })());
const gl = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder);
export const model = f => count(gl.loadAsync(DIR + f)).then(g => g.scene);
export async function skyBaseTex(file) {
  const b = await binary(file), [w, h] = new Uint16Array(b, 0, 2), t = new THREE.DataTexture(new Uint16Array(b.slice(4)), w, h, THREE.RGBAFormat, THREE.HalfFloatType);
  t.wrapS = THREE.RepeatWrapping; t.minFilter = t.magFilter = THREE.LinearFilter; t.needsUpdate = true; return t;
}
const sets = new Map();
export function surface(id) {
  if (!sets.has(id)) { const f = (s, c) => texture(`t/${id}_${s}.webp`, { srgb: c, repeat: true }); const o = { d: f('d', true), n: f('n'), r: f('r') }; o.ready = Promise.all([o.d.ready, o.n.ready, o.r.ready]); sets.set(id, o); }
  return sets.get(id);
}
/* materials exported from Blender carry only the name of their scan and a tint */
export function dress(root, { light, lightGain = 1, paper, env = 1, extra = {} } = {}) {
  const done = new Map(), waits = [];
  root.traverse(o => {
    if (!o.isMesh) return; const src = o.material, n = src.name, gu = o.geometry.attributes; if (gu.uv1 && !gu.lm) { o.geometry.setAttribute('lm', gu.uv1); o.geometry.deleteAttribute('uv1'); }
    if (!done.has(n)) {
      let m; const u = src.userData || {};
      if (extra[n]) m = extra[n];
      else if (/^paper/.test(n) && paper) m = paper(n);
      else {
        m = new THREE.MeshStandardMaterial({ name: n, roughness: 1, metalness: 0, envMapIntensity: env });
        if (u.tex) { const t = surface(u.tex); waits.push(t.ready); m.map = t.d; m.normalMap = t.n; m.roughnessMap = t.r; m.color.setRGB(...u.tint); } else m.color.setRGB(...(u.tint || [.5, .5, .5]));
        patch(m, { light, lightGain });
      }
      done.set(n, m);
    }
    o.material = done.get(n);
  });
  return Promise.all(waits);
}

/* ---------- final image: bloom, AgX film curve, grain ---------- */
export class Film {
  constructor(renderer, { msaa = 4 } = {}) {
    this.r = renderer; const o = { type: THREE.HalfFloatType, minFilter: THREE.LinearFilter, magFilter: THREE.LinearFilter, depthBuffer: false };
    this.main = new THREE.WebGLRenderTarget(4, 4, { ...o, depthBuffer: true, samples: msaa });
    this.mips = Array.from({ length: 5 }, () => new THREE.WebGLRenderTarget(4, 4, o));
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); this.quad.frustumCulled = false; this.scene = new THREE.Scene(); this.scene.add(this.quad); this.cam = new THREE.Camera();
    const vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }', mk = (u, f, b) => new THREE.ShaderMaterial({ uniforms: u, vertexShader: vs, fragmentShader: `varying vec2 v; ${f}`, depthTest: false, depthWrite: false, ...b });
    this.down = mk({ t: { value: null }, px: { value: new V2() }, first: { value: 0 } }, `uniform sampler2D t; uniform vec2 px; uniform float first;
      vec3 s(vec2 o){ vec3 c = min(texture2D(t, v + o * px).rgb, vec3(24.)); if (first > .5) { float l = max(c.r, max(c.g, c.b)); c *= smoothstep(.55, 1.6, l) / (1. + l * .06); } return c; }
      void main(){ gl_FragColor = vec4(s(vec2(0.)) * .25 + (s(vec2(-1.)) + s(vec2(1.)) + s(vec2(-1., 1.)) + s(vec2(1., -1.))) * .125 + (s(vec2(2., 0.)) + s(vec2(-2., 0.)) + s(vec2(0., 2.)) + s(vec2(0., -2.))) * .0625, 1.); }`);
    this.up = mk({ t: { value: null }, px: { value: new V2() } }, `uniform sampler2D t; uniform vec2 px; void main(){ vec3 c = texture2D(t, v).rgb * .25; for (int i = 0; i < 4; i++) { float a = float(i) * 1.5708; vec2 d = vec2(cos(a), sin(a)); c += texture2D(t, v + d * px).rgb * .125 + texture2D(t, v + (d + vec2(-d.y, d.x)) * px).rgb * .0625; } gl_FragColor = vec4(c * .82, 1.); }`, { blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneFactor, transparent: true });
    this.out = mk({ t: { value: null }, b: { value: null }, time: U.uTime, px: { value: new V2() }, expo: { value: 1 }, bloom: { value: .11 }, vig: { value: .30 }, veil: { value: 0 }, veilCol: { value: new V3() }, grade: { value: new V3(1, 1, 1) }, sat: { value: 1.12 }, slope: { value: 1.10 }, wob: { value: 0 }, crisp: { value: 0 } }, `
      uniform sampler2D t, b; uniform float time, expo, bloom, vig, veil, sat, slope, wob, crisp; uniform vec2 px; uniform vec3 veilCol, grade;
      vec3 agx(vec3 c){ c = mat3(.856627153315983, .137318972929847, .11189821299995, .0951212405381588, .761241990602591, .0767994186031903, .0482516061458583, .101439036467562, .811302368396859) * c;
        c = clamp((log2(max(c, 1e-10)) + 12.47393) / 16.5, 0., 1.); vec3 x2 = c * c, x4 = x2 * x2; return 15.5 * x4 * x2 - 40.14 * x4 * c + 31.96 * x4 - 6.868 * x2 * c + .4298 * x2 + .1191 * c - .00232; }
      vec3 agxOut(vec3 c){ c = mat3(1.1271005818144368, -.1413297634984383, -.14132976349843826, -.11060664309660323, 1.157823702216272, -.11060664309660294, -.016493938717834573, -.016493938717834257, 1.2519364065950405) * c; return c; }
      float h(vec2 p){ vec3 q = fract(vec3(p.xyx) * .1031); q += dot(q, q.yzx + 33.33); return fract((q.x + q.y) * q.z); }
      void main(){ vec2 u = v; if (wob > .001) u += wob * vec2(sin(v.y * 21. + time * 5.), cos(v.x * 17. + time * 4.)) * .006;
        vec3 c = texture2D(t, u).rgb; if (crisp > .001) { vec3 e = c * 4. - texture2D(t, u + vec2(px.x, 0.)).rgb - texture2D(t, u - vec2(px.x, 0.)).rgb - texture2D(t, u + vec2(0., px.y)).rgb - texture2D(t, u - vec2(0., px.y)).rgb; c = max(c + e * crisp / (1. + abs(e) * 3.), c * .5); } c += texture2D(b, u).rgb * bloom; c = mix(c, veilCol, veil);
        vec2 q = v - .5; c *= (1. - vig * smoothstep(.12, .75, dot(q, q) * 1.6)) * expo * grade;
        c = agx(max(c, 0.)); float l = dot(c, vec3(.2126, .7152, .0722)); c = pow(max(c, 0.), vec3(slope)); c = l + sat * (c - l); c = agxOut(c);
        c += (h(gl_FragCoord.xy + fract(time) * 91.) + h(gl_FragCoord.yx + fract(time * 1.3) * 57.) - 1.) * .013; gl_FragColor = vec4(c, 1.); }`);
  }
  size(w, h) { this.main.setSize(w, h); let a = w, b = h; for (const m of this.mips) { a = Math.max(2, a >> 1); b = Math.max(2, b >> 1); m.setSize(a, b); } this.out.uniforms.px.value.set(1 / w, 1 / h); }
  pass(mat, target) { this.quad.material = mat; this.r.setRenderTarget(target); this.r.render(this.scene, this.cam); }
  precompile() { return Promise.all([this.down, this.up, this.out].map(m => { this.quad.material = m; return this.r.compileAsync(this.scene, this.cam); })); }
  finish() {
    const r = this.r, ac = r.autoClear; r.autoClear = false; let src = this.main;
    this.mips.forEach((m, i) => { const u = this.down.uniforms; u.t.value = src.texture; u.px.value.set(1 / src.width, 1 / src.height); u.first.value = i ? 0 : 1; this.pass(this.down, m); src = m; });
    for (let i = this.mips.length - 2; i >= 0; i--) { const s = this.mips[i + 1], u = this.up.uniforms; u.t.value = s.texture; u.px.value.set(1 / s.width, 1 / s.height); this.pass(this.up, this.mips[i]); }
    this.out.uniforms.t.value = this.main.texture; this.out.uniforms.b.value = this.mips[0].texture; this.pass(this.out, null); r.autoClear = ac;
  }
}
