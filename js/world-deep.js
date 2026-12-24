/* ===========================
   Lluc Vivet Torras — Portfolio
   js/world-deep.js  ·  under the lake: bed, weed, koi, shafts of light
   =========================== */
import * as THREE from 'three';
import { U, V3, clamp, smooth, rng, patch, shader, surface, texture, binary } from './world-kit.js';

const n2 = (x, z) => Math.sin(x * .37 + 1.3 * Math.sin(z * .21)) * .5 + Math.sin(z * .53 + x * .19) * .3 + Math.sin(x * 1.1 + z * .9) * .10;
export const bed = (x, z) => -8.7 + 3.9 * smooth(2.5, -5.2, z) + 2.6 * smooth(6, 15, x) + 1.6 * smooth(-9, -20, x) + n2(x, z) * .34;

export async function buildDeep({ coarse, rocks }) {
  const g = new THREE.Group(); const waits = []; const rnd = rng(21);
  /* bed */
  const bg = new THREE.PlaneGeometry(90, 70, 120, 96).rotateX(-Math.PI / 2).translate(0, 0, -14), bp = bg.attributes.position, uv = bg.attributes.uv;
  for (let i = 0; i < bp.count; i++) { const x = bp.getX(i), z = bp.getZ(i); bp.setY(i, bed(x, z)); uv.setXY(i, x / 2.6 + n2(z, x) * .1, z / 2.6); } bg.computeVertexNormals();
  const t = surface('ganges_river_pebbles'); waits.push(t.ready); const bm = patch(new THREE.MeshStandardMaterial({ map: t.d, normalMap: t.n, roughnessMap: t.r, color: new THREE.Color(1.15, 1.12, .98) }), { key: 'bed', frag: 'float sl = smoothstep(.35, .75, texture2D(uCaustic, vWp.xz * .035).b); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(.17, .15, .105) * (.6 + dot(diffuseColor.rgb, vec3(1.6))), sl * .8);' });
  const b = new THREE.Mesh(bg, bm); g.add(b);
  /* scanned boulders */
  if (rocks) { const { R, m1, m2 } = rocks; const at = [['04', 4.2, -2.2, 1.6], ['06', 6.1, -.6, 1.3], ['12', 2.9, -.2, 1.1], ['01', 7.6, -4.8, 2.0], ['13', -1.2, -5.2, 1.5], ['09', 1.4, 1.2, .9], ['11', -4.5, -3.5, 1.5], ['08', 4.9, 1.6, .9], ['02', 9.6, -1.6, 2.2], ['10', -7.2, -8, 2.1], ['05', .4, -9.2, 1.6], ['03', 3.4, 2.6, .7]];
    for (const [n, x, z, k] of at) { const s = R[n], o = new THREE.Mesh(s.geometry, /set_01/.test(s.name) ? m1 : m2); o.position.set(x, bed(x, z) - .25 * k, z); o.rotation.set(0, x * 2.3 + z, 0); o.scale.copy(s.scale).multiplyScalar(k); g.add(o); } }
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
        float eye = smoothstep(.022, .016, length((vMapUv - vec2(.1775, .5010)) * vec2(1.78, 1.))); diffuseColor.rgb = mix(c, diffuseColor.rgb, eye); diffuseColor.a = 1.; }`, body: 'outgoingLight *= vec3(3.7, 1.75, 1.3);' });
  const ki = new THREE.InstancedMesh(kg, km, F); ki.frustumCulled = false; const fish = [];
  for (let i = 0; i < F; i++) { coat.push(rnd() < .25 ? 1 : rnd() * .5, i % 3 === 0 ? 0 : 1, i % 4 === 1 ? 1 : 0, rnd()); fish.push({ cx: 2.5 + rnd() * .9, cz: (i % 2 ? 1.7 : -.6) - rnd() * 1.6, rx: .9 + rnd() * 1.1, rz: .6 + rnd() * .8, y: i < 7 ? -2.5 - rnd() * 1.3 : -4.0 - rnd() * 3.2, v: (.17 + rnd() * .12) * (rnd() < .8 ? 1 : -1), p: rnd() * 6.283, s: .66 + rnd() * .46 }); }
  kg.setAttribute('coat', new THREE.InstancedBufferAttribute(new Float32Array(coat), 4)); g.add(ki);

  /* shafts of light + drifting specks */
  const sg = new THREE.PlaneGeometry(1, 1, 1, 1); const sm = shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, vertexShader: 'varying vec2 q; varying vec3 w; void main(){ q = uv; vec4 p = modelMatrix * vec4(position, 1.); w = p.xyz; gl_Position = projectionMatrix * viewMatrix * p; }',
    fragmentShader: 'varying vec2 q; varying vec3 w; void main(){ float x = w.x + w.y * .30, T = uTime; float r = (.5 + .5 * sin(x * 1.5 + w.z * 1.3 + T * .21)) * (.5 + .5 * sin(x * .61 - T * .13 + w.z * 2.1)) * (.72 + .28 * sin(x * 4.1 + T * .37 + w.z * 5.)) * (.85 + .15 * sin(x * 9.7 - T * .5)); r = pow(r, 1.7); r *= smoothstep(0., .22, q.x) * smoothstep(1., .78, q.x) * smoothstep(0., .5, q.y) * smoothstep(1., .80, q.y) * exp(w.y * .16); float d = length(w - cameraPosition); r *= smoothstep(.8, 3.5, d); gl_FragColor = vec4(vec3(.16, .36, .42) * r * .26, 1.); }' });
  for (let i = 0; i < 5; i++) { const m = new THREE.Mesh(sg, sm); m.scale.set(20, 9.5, 1); m.position.set(2, -4.75, 2.6 - i * 2.3); m.renderOrder = 6; g.add(m); }
  const P = coarse ? 260 : 620, pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(Array.from({ length: P * 3 }, rnd), 3));
  const pts = new THREE.Points(pg, shader({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: 'uniform float uTime; varying float a; void main(){ vec3 s = position; vec3 p = vec3((s.x - .5) * 11. + 1.5, -10. * s.y - .1, 6.5 - s.z * 10.); p.x += sin(uTime * .13 + s.y * 40.) * .4; p.y -= fract(uTime * .004 + s.x) * .8; p.z += cos(uTime * .11 + s.x * 40.) * .3; vec4 v = viewMatrix * vec4(p, 1.); a = (.25 + .75 * fract(s.x * 57.)) * smoothstep(9., 2., -v.z) * smoothstep(.2, .9, -v.z) * exp(p.y * .13); gl_PointSize = clamp((2. + 5. * fract(s.y * 91.)) * 1.8 / -v.z, 1., 7.); gl_Position = projectionMatrix * v; }',
    fragmentShader: 'varying float a; void main(){ float r = length(gl_PointCoord - .5) * 2.; gl_FragColor = vec4(vec3(.34, .46, .44) * a * smoothstep(1., .1, r) * .55, 1.); }' })); pts.frustumCulled = false; pts.renderOrder = 7; g.add(pts);

  const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), p = new V3(), s = new V3();
  g.userData.tick = T => { fish.forEach((f, i) => { const a = f.p + T * f.v, d = Math.sign(f.v), wob = .35 * Math.sin(a * 3 + i); p.set(f.cx + Math.cos(a) * f.rx + wob * .4, f.y + Math.sin(T * .27 + i) * .16, f.cz + Math.sin(a) * f.rz); const vx = -Math.sin(a) * f.rx * d, vz = Math.cos(a) * f.rz * d; e.set(0, Math.atan2(vz, -vx), Math.sin(T * .27 + i) * .05); m.compose(p, q.setFromEuler(e), s.setScalar(f.s)); ki.setMatrixAt(i, m); }); ki.instanceMatrix.needsUpdate = true; }; g.userData.tick(0);
  await Promise.all(waits); return g;
}
