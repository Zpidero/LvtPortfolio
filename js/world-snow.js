/* ===========================
   Lluc Vivet Torras — Portfolio
   js/world-snow.js  ·  scenery of the ski run: the landscape behind it, the snow, modelled firs, scanned rocks
   =========================== */
import * as THREE from 'three';
import { U, V3, lerp, rng, patch, shader, scan, surface, texture, model, skyBaseTex } from './world-kit.js';
import { skyMaterial, buildLand, forest } from './world-land.js';

const ROT = .604 - 42 / 360, YAW = 52 * Math.PI / 180;                      // where the sunset is, and where the run points
export const SUN = new V3(Math.sin(-.20) * .985, .17, -Math.cos(.20) * .985).normalize();
const LIT = `uniform vec3 uSun; const vec3 SUNC = vec3(1., .53, .27) * 1.15; vec3 amb(vec3 n){ return skyBase(normalize(vec3(n.x, .25 + abs(n.y), n.z - .25))) * vec3(.80, .92, 1.16); }`;
const sunU = { uSun: { value: SUN } };

export function buildSlope(renderer, { coarse = false, drop = 0, onError = () => {} } = {}) {
  /* ---------- the real landscape, seen from a ridge above the lake ---------- */
  const back = new THREE.Scene(), bcam = new THREE.PerspectiveCamera(60, 1, 1, 6000), at = new V3(-900, 232, -500), yaw = new THREE.Quaternion().setFromAxisAngle(new V3(0, 1, 0), -YAW);
  const skyMat = skyMaterial(), sky = new THREE.Mesh(new THREE.SphereGeometry(100, 48, 24), skyMat); sky.frustumCulled = false; sky.renderOrder = 5; back.add(sky);
  back.add(new THREE.Mesh(new THREE.CircleGeometry(2600, 48).rotateX(-Math.PI / 2), shader({ vertexShader: 'varying vec3 w; void main(){ vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }', fragmentShader: 'varying vec3 w; void main(){ vec3 v = normalize(w - cameraPosition); gl_FragColor = vec4(airApply(skyBase(normalize(vec3(v.x, -v.y + .05, v.z))) * .55, w), 1.); }' })));
  const stand = () => { U.uSkyRot.value = ROT; U.uUnder.value = 0; U.uNight.value = 0; U.uClipY.value = -1e4; }, run = () => { U.uSkyRot.value = ROT + YAW / Math.PI / 2; };
  const env = { map: null };
  const ready = Promise.all([skyBaseTex('sky-dusk.bin'), texture('sky-dusk.webp', { repeat: true }).ready]).then(([low, det]) => {
    det.wrapT = THREE.ClampToEdgeWrapping; det.needsUpdate = true; U.uSkyLow.value = low; skyMat.uniforms.det.value = det; run();
    const pm = new THREE.PMREMGenerator(renderer), s = new THREE.Scene(), m = new THREE.Mesh(sky.geometry, skyMat); m.frustumCulled = false; s.add(m); env.map = pm.fromScene(s, .02).texture; pm.dispose(); return env.map; });
  buildLand(coarse).then(async l => { back.add(l.m); const L = []; for (let i = 0; i < l.nt; i += coarse ? 3 : 1) { const x = l.tr[i * 4], z = l.tr[i * 4 + 2]; if (Math.hypot(x - at.x, z - at.z) > 60) L.push([x, l.tr[i * 4 + 1], z, l.tr[i * 4 + 3] * 1.15]); } const f = forest(L, 'firs.webp'); await f.ready; back.add(f.m); }).catch(onError);
  function backdrop(cam, target) { stand(); bcam.fov = cam.fov; bcam.aspect = cam.aspect; bcam.updateProjectionMatrix(); bcam.position.copy(at); bcam.quaternion.copy(yaw).multiply(cam.quaternion); renderer.setRenderTarget(target); renderer.render(back, bcam); renderer.clearDepth(); run(); }

  /* ---------- the snow: a scanned surface over soft swells, old ski tracks, crystals that catch the sun ---------- */
  const sn = surface('snow_02');
  const snow = shader({
    uniforms: { ...sunU, uScroll: { value: 0 }, nm: { value: sn.n }, df: { value: sn.d } },
    vertexShader: `varying vec3 vW; void main(){ vec4 w = modelMatrix * vec4(position, 1.); w.y -= w.z < 0. ? ${drop.toFixed(6)} * w.z * w.z : 0.; vW = w.xyz; gl_Position = projectionMatrix * viewMatrix * w; }`,
    fragmentShader: `${LIT} uniform float uScroll; uniform sampler2D nm, df; varying vec3 vW;
      float hash(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float noise(vec2 p){ vec2 i = floor(p), f = fract(p); f = f*f*(3.-2.*f); return mix(mix(hash(i), hash(i+vec2(1,0)), f.x), mix(hash(i+vec2(0,1)), hash(i+vec2(1,1)), f.x), f.y); }
      float track(float x, float c, float w){ return smoothstep(w, w * .25, abs(x - c)); }
      float h(vec2 p, float lod){ float v = noise(p * .13) * 1.7 + noise(p * .41 + 7.) * .50 + noise(p * vec2(1.1, .8)) * .13;
        for (int i = 0; i < 4; i++) { float k = float(i), c = (k - 1.5) * 4.1 + sin(p.y * .035 + k * 2.1) * 3.0 + sin(p.y * .011 + k) * 2.; v -= lod * .07 * (track(p.x, c - .26, .11) + track(p.x, c + .26, .11)); v += lod * .02 * (track(p.x, c - .40, .10) + track(p.x, c + .40, .10)); }
        return v; }
      void main(){
        vec2 p = vec2(vW.x, vW.z - uScroll); float dist = length(vW - cameraPosition), lod = smoothstep(95., 8., dist);
        float e = .03 + dist * .0024, a = h(p, lod); vec2 g = vec2(a - h(p + vec2(e, 0.), lod), a - h(p + vec2(0., e), lod)) / e;
        vec2 t1 = texture2D(nm, p * .17).xy * 2. - 1., t2 = texture2D(nm, p.yx * .61 + .3).xy * 2. - 1.; vec2 t = t1 * .75 + t2 * .55; t *= smoothstep(90., 4., dist);
        vec3 n = normalize(vec3(g.x + t.x, 1.25, g.y - t.y)), V = normalize(cameraPosition - vW);
        float ndl = dot(n, uSun), s = clamp(ndl * 1.25 + .02, 0., 1.), wrap = clamp(ndl * .6 + .4, 0., 1.);
        vec3 al = vec3(.86, .89, .94) * mix(.86, 1.06, texture2D(df, p * .17).g * 1.6);
        vec3 c = al * (amb(n) * (.62 + .34 * n.y) + SUNC * (s * .85 + wrap * wrap * .10));
        float gl = pow(clamp(dot(reflect(-uSun, n), V), 0., 1.), 14.); c += SUNC * gl * .42;                       /* sheen towards the sun */
        vec2 q = p * 34.; float r = hash(floor(q)), tw = hash(floor(q) + floor(cameraPosition.x * 7. + uScroll * 1.6)); c += vec3(1., .82, .62) * step(.985, r) * step(.62, tw) * smoothstep(.40, .05, length(fract(q) - .5)) * smoothstep(24., 3., dist) * 3.2;
        float haze = smoothstep(60., 215., dist); vec3 far = skyBase(normalize(vec3(-V.x, .05, -V.z))); c = mix(c, far * vec3(.62, .66, .78), haze * .42);
        gl_FragColor = vec4(airApply(c, vW), 1.); }` });

  /* ---------- firs: a trunk with boughs, each bough built from photographed sprays with snow lying on them ---------- */
  const sprays = texture('sprays.webp', { srgb: true });
  function firGeo(seed, dens) {
    const rnd = rng(seed), pos = [], uv = [], nor = [], lay = [], idx = []; const D = new V3(), T = new V3(), N = new V3(), P = new V3(), A = new V3(), C = new V3();
    const quad = (o, dir, side, len, w, sag, layer, tile) => { const b = pos.length / 3; for (let j = 0; j <= 2; j++) for (let i = 0; i < 2; i++) { const v = j / 2, x = i - .5; P.copy(o).addScaledVector(dir, v * len).addScaledVector(side, x * w); P.y -= v * v * sag + Math.abs(x) * w * .10; if (layer) P.y += .007; pos.push(P.x, P.y, P.z);
        N.crossVectors(side, dir).normalize(); if (N.y < 0) N.negate(); C.set(P.x, .12, P.z).normalize(); N.lerp(C, .45).normalize(); nor.push(N.x, N.y, N.z); uv.push(tile % 2 * .5 + .012 + i * .476, (tile > 1 ? .5 : 0) + .488 - v * .476); lay.push(layer, Math.hypot(P.x, P.z)); }
      idx.push(b, b + 1, b + 2, b + 1, b + 3, b + 2, b + 2, b + 3, b + 4, b + 3, b + 5, b + 4); };
    const n = Math.round(150 * dens); let ang = rnd() * 6;
    for (let i = 0; i < n; i++) {
      const h = .045 + .93 * Math.pow((i + rnd() * .8) / n, .92), L = (.235 * Math.pow(1 - h, .82) + .018) * (.78 + .44 * rnd()); ang += 2.399 + (rnd() - .5) * .5;
      const pitch = lerp(-.46, .62, Math.pow(h, 1.5)) + (rnd() - .5) * .22; D.set(Math.cos(ang) * Math.cos(pitch), Math.sin(pitch), Math.sin(ang) * Math.cos(pitch)); A.set(0, h, 0);
      const k = Math.max(1, Math.round(L / .075 * Math.sqrt(dens)));
      for (let j = 0; j < k; j++) { const f = k === 1 ? 0 : j / k * .72, s = Math.max(.055, L * (k === 1 ? 1 : .60)) * (.85 + .3 * rnd()) / Math.pow(dens, .3); T.set(-Math.sin(ang), (rnd() - .5) * .8, Math.cos(ang)).normalize(); const o = new V3().copy(A).addScaledVector(D, f * L); o.y -= f * f * L * .3;
        const d2 = D.clone().addScaledVector(T, (rnd() - .5) * 1.0 * (f > 0 ? 1 : .4)).normalize(), tl = rnd() * 4 | 0; quad(o, d2, T, s, s * .92, s * .22, 0, tl); if (rnd() < .80) quad(o, d2, T, s * .97, s * .90, s * .21, 1, tl); }
    }
    for (let k = 0; k < 3; k++) { const a = k * 1.05; quad(new V3(0, .90, 0), new V3(0, 1, 0), new V3(Math.cos(a), 0, Math.sin(a)), .10, .075, 0, 0, 2); }
    const b = pos.length / 3; for (let j = 0; j <= 4; j++) for (let i = 0; i < 7; i++) { const a = i / 6 * Math.PI * 2, y = j / 4 * .93, r = .0135 * (1 - j / 4 * .93); pos.push(Math.cos(a) * r, y, Math.sin(a) * r); nor.push(Math.cos(a), 0, Math.sin(a)); uv.push(i / 6, y * 9); lay.push(2, r); if (j < 4 && i < 6) { const p = b + j * 7 + i; idx.push(p, p + 7, p + 1, p + 1, p + 7, p + 8); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setAttribute('lay', new THREE.Float32BufferAttribute(lay, 2)); g.setIndex(idx); return g;
  }
  const firs = [3, 11, 29].map(s => [firGeo(s, coarse ? .6 : 1), firGeo(s, .32)]);
  const firMat = shader({ uniforms: { ...sunU, map: { value: sprays } }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `attribute vec2 lay; uniform float uTime; varying vec2 vu, vl; varying vec3 w, n; varying float vh; void main(){ vu = uv; vl = lay; vh = position.y; vec3 q = position; float o = modelMatrix[3].x + modelMatrix[1].y; q.xz += vec2(sin(uTime * 1.3 + o + q.y * 3.), cos(uTime * 1.1 + o)) * .006 * q.y * q.y; vec4 p = modelMatrix * vec4(q, 1.); w = p.xyz; n = normalize(mat3(modelMatrix) * normal); gl_Position = projectionMatrix * viewMatrix * p; }`,
    fragmentShader: `${LIT} uniform sampler2D map; varying vec2 vu, vl; varying vec3 w, n;  varying float vh;
      void main(){ vec3 N = normalize(n), c; float a = 1.; float R = .235 * pow(max(1. - vh, .02), .82) + .02, ao = smoothstep(-.15, 1.0, vl.y / R); ao = .16 + .84 * ao * ao;
        float back = pow(clamp(dot(normalize(w - cameraPosition), uSun), 0., 1.), 5.), nl = clamp(dot(N, uSun) * .7 + .3, 0., 1.); vec3 lit = amb(N) * ao * .95 + SUNC * nl * nl * ao * .55;
        if (vl.x < .5) { vec4 t = texture2D(map, vu); a = clamp((t.a - .40) / max(fwidth(t.a), .0001) + .5, 0., 1.); if (a < .05) discard; float fr = smoothstep(.62, .95, textureLod(map, vu, 3.).a) * clamp(N.y, 0., 1.) * .55; vec3 al = mix(t.rgb * vec3(.80, .92, .88), vec3(.80, .85, .92), fr); c = al * (lit + SUNC * back * ao * .9); }
        else if (vl.x < 1.5) { float s = textureLod(map, vu, 4.2).a, k = textureLod(map, vu, 2.2).a * .30 + s; k -= .10 * sin(vu.x * 90.) * sin(vu.y * 77.); a = clamp((k - .50) / max(fwidth(k), .0001) + .5, 0., 1.); if (a < .05) discard; float rim = smoothstep(.50, .86, k); c = vec3(.86, .89, .94) * (lit * (.62 + .38 * rim) * 1.18 + SUNC * back * .30 * (1. - rim)); if (!gl_FrontFacing && N.y > 0. && cameraPosition.y < w.y) c *= .42; }
        else c = vec3(.055, .040, .032) * lit * 1.6;
        gl_FragColor = vec4(airApply(c, w), a); }` });

  /* ---------- rocks: the scans from the lake shore under a cap of snow ---------- */
  const cap = `{ vec3 wn = inverseTransformDirection(normalize(vNormal), viewMatrix); float sn = smoothstep(.34, .62, wn.y + (diffuseColor.g - .25) * .5 + .12 * sin(vWp.x * 7.) * sin(vWp.z * 6.)); diffuseColor.rgb = mix(diffuseColor.rgb * .8, vec3(.84, .88, .94), sn); }`;
  const rm = [scan('rock_moss_set_01', { frag: cap, key: 'snowcap' }), scan('rock_moss_set_02', { frag: cap, key: 'snowcap' })], rocks = [];
  const rocksReady = model('rocks.glb').then(g => g.traverse(o => { if (!o.isMesh) return; o.geometry.computeBoundingBox(); const s = o.geometry.boundingBox.getSize(new V3()).multiply(o.scale); if (Math.max(s.x, s.z) / s.y < 3.2) rocks.push({ g: o.geometry, m: /set_01/.test(o.name) ? rm[0] : rm[1], s: o.scale.clone().multiplyScalar(2.2 / Math.max(s.x, s.z)), h: s.y * 2.2 / Math.max(s.x, s.z) }); }));
  return { ready, backdrop, snow, firs, firMat, rocks, all: Promise.all([ready, rocksReady, sprays.ready, sn.ready, ...rm.map(m => m.ready)]) };
}
