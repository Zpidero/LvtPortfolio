/* ===========================
   Lluc Vivet Torras — Portfolio
   js/world-land.js  ·  sky dome, eroded landscape and forest, shared by the lake and the ski run
   =========================== */
import * as THREE from 'three';
import { U, V3, SKY_GLSL, shader, texture, binary } from './world-kit.js';

const take = a => Object.fromEntries(a.map(k => [k, U[k]]));
export const skyMaterial = () => new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { ...take(['uSkyLow', 'uSkyNight', 'uNight', 'uSkyRot', 'uSkyRows', 'uSkyGain', 'uSkyTint']), det: { value: null }, detN: { value: null }, under: { value: 0 }, uSea: U.uSea },
  vertexShader: 'varying vec3 d; void main(){ d = position; vec4 p = projectionMatrix * mat4(mat3(viewMatrix)) * vec4(position, 1.); gl_Position = p.xyww; }',
  fragmentShader: `${SKY_GLSL} uniform sampler2D det, detN; uniform float under; uniform vec3 uSea; varying vec3 d; float h1(vec3 p){ p = fract(p * .3183099 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
    vec3 stars(vec3 n){ vec3 r = vec3(0.); float px = length(fwidth(n)); for (int i = 0; i < 2; i++) { float S = i == 0 ? 60. : 135.; vec3 p = n * S, c = floor(p); float k = h1(c + float(i) * 7.); if (k > (i == 0 ? .975 : .93)) { vec3 o = vec3(h1(c + 1.3), h1(c + 2.7), h1(c + 5.1)) * .6 + .2; float d = length(p - c - o) / S / px; float m = pow(h1(c + 9.), 6.); r += mix(vec3(1., .82, .66), vec3(.72, .84, 1.), h1(c + 4.)) * exp(-d * d * 2.6) * (i == 0 ? .12 + 2.6 * m : .05 + .30 * m); } } return r; }
    void main(){ vec3 n = normalize(d); if (under > .5) { float up = .5 + .5 * n.y; gl_FragColor = vec4(uSea * (.35 + 2.6 * up * up * up) * exp(min(cameraPosition.y, 0.) * .10), 1.); return; } vec3 m = vec3(n.x, abs(n.y), n.z); vec2 uv = skyUV(m); vec3 k = textureGrad(det, uv, vec2(dFdx(uv.y)), vec2(dFdy(uv.y))).rgb; k *= k * 4.; if (uNight > .001) { vec3 q = textureLod(detN, uv, 3.5).rgb; q *= q * 4.; k = mix(k, pow(q, vec3(1.6)), uNight); } vec3 c = skyBase(m) * k; if (uNight > .001 && n.y > 0.) c += stars(n) * uNight * smoothstep(.0, .22, n.y); gl_FragColor = vec4(c, 1.); }` });

export async function buildLand(coarse) {
  const [buf, map] = await Promise.all([binary('terrain.bin'), texture(coarse ? 'terrain-s.webp' : 'terrain.webp', { srgb: true }).ready]);
  const [ga, gr, nt] = new Int32Array(buf, 0, 4), rad = new Float32Array(buf, 16, gr), tr = new Float32Array(buf, 16 + gr * 4, nt * 4), h = new Uint16Array(buf, 16 + gr * 4 + nt * 16, ga * gr);
  const pos = new Float32Array(ga * gr * 3), uv = new Float32Array(ga * gr * 2), idx = [];
  for (let j = 0; j < gr; j++) for (let i = 0; i < ga; i++) { const k = j * ga + i, a = (-70 + 140 * i / (ga - 1)) * Math.PI / 180, r = rad[j]; pos.set([Math.sin(a) * r, h[k] / 65535 * 420 - 16, -Math.cos(a) * r], k * 3); uv.set([i / (ga - 1), 1 - j / (gr - 1)], k * 2); }
  for (let j = 0; j < gr - 1; j++) for (let i = 0; i < ga - 1; i++) { const a = j * ga + i, b = a + 1, c = a + ga, d = c + 1; if (Math.max(h[a], h[b], h[c], h[d]) < 2300) continue; idx.push(a, b, c, b, d, c); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); g.setIndex(idx);
  const m = new THREE.Mesh(g, shader({ uniforms: { map: { value: map }, night: { value: 0 } }, side: THREE.DoubleSide, vertexShader: 'varying vec2 vu; varying vec3 w; void main(){ vu = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: 'uniform sampler2D map; uniform float night; varying vec2 vu; varying vec3 w; void main(){ if (w.y < uClipY) discard; vec3 c = texture2D(map, vu).rgb * 1.5; if (night > .001) { float l = dot(c, vec3(.33)); c = mix(c, vec3(.34, .44, .72) * (l * .95 + l * l * .6), night); } c = airApply(c, w); if (night > .001) c = mix(c, vec3(.050, .078, .150), night * smoothstep(205., 128., w.y)); gl_FragColor = vec4(c, 1.); }' }));
  const lo = []; for (let j = 0; j < gr - 2; j += 2) for (let i = 0; i < ga - 2; i += 2) { const a = j * ga + i, b = a + 2, c = a + ga * 2, d = c + 2; if (Math.max(h[a], h[b], h[c], h[d]) < 2300) continue; lo.push(a, b, c, b, d, c); }
  const g2 = new THREE.BufferGeometry(); g2.attributes = g.attributes; g2.setIndex(lo); m.name = 'land'; m.frustumCulled = false; return { m, g, g2, tr, nt };
}

/* ---------- firs: four scanned trees photographed under this sky, standing as cards that face the visitor ---------- */
export function forest(list, file) {
  const map = texture(file, { srgb: true }); const g = new THREE.InstancedBufferGeometry(), q = new THREE.PlaneGeometry(.5, 1).translate(0, .5, 0); g.index = q.index; g.setAttribute('position', q.attributes.position); g.setAttribute('uv', q.attributes.uv);
  g.setAttribute('at', new THREE.InstancedBufferAttribute(new Float32Array(list.flat()), 4)); g.instanceCount = list.length;
  const m = new THREE.Mesh(g, shader({ uniforms: { map: { value: map } }, side: THREE.DoubleSide, alphaToCoverage: true,
    vertexShader: `attribute vec4 at; varying vec2 vu; varying vec3 w; varying float r; void main(){ float k = fract(sin(dot(at.xz, vec2(12.98, 78.23))) * 43758.5); r = k; vec2 d = normalize(cameraPosition.xz - at.xz); vec3 side = vec3(d.y, 0., -d.x) * (k > .5 ? 1. : -1.);
      w = at.xyz + (side * position.x * (.85 + .4 * fract(k * 7.)) + vec3(0., position.y, 0.)) * at.w; vu = vec2((uv.x + floor(fract(k * 13.) * 4.)) * .25, 1. - uv.y); gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.); }`,
    fragmentShader: `uniform sampler2D map; varying vec2 vu; varying vec3 w; varying float r; void main(){ if (w.y < uClipY) discard; vec4 c = texture2D(map, vu); float a = clamp((c.a - .33) / max(fwidth(c.a), .0001) + .5, 0., 1.); if (a < .05) discard;
      c.rgb *= mix(.55, 1.05, 1. - vu.y) * (.75 + .5 * r) * .95; gl_FragColor = vec4(airApply(c.rgb, w), a); }` })); m.frustumCulled = false; return { m, ready: map.ready };
}
