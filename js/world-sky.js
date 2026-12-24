/* ===========================
   Lluc Vivet Torras — Portfolio
   js/world-sky.js  ·  a sea of clouds under the moon, marched through at a quarter of the resolution
   =========================== */
import * as THREE from 'three';
import { U, V2, V3, SKY_GLSL, AIR_GLSL, binary, texture } from './world-kit.js';

export const MOON = new V3(Math.sin(-.26) * Math.cos(.33), Math.sin(.33), -Math.cos(.26) * Math.cos(.33)).normalize();
export async function buildClouds(renderer) {
  const [b, moonT] = await Promise.all([binary('cloud.bin'), texture('moon.webp', { srgb: true }).ready]);
  const t3 = new THREE.Data3DTexture(new Uint8Array(b), 64, 64, 64); t3.format = THREE.RedFormat; t3.minFilter = t3.magFilter = THREE.LinearFilter; t3.wrapS = t3.wrapT = t3.wrapR = THREE.RepeatWrapping; t3.unpackAlignment = 1; t3.needsUpdate = true;
  const rt = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: false }); const quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2)); quad.frustumCulled = false; const s = new THREE.Scene(); s.add(quad); const cam = new THREE.Camera();
  const vs = 'varying vec2 v; void main(){ v = uv; gl_Position = vec4(position.xy, 0., 1.); }';
  const march = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, vertexShader: vs, uniforms: { n: { value: t3 }, cp: { value: new V3() }, ip: { value: new THREE.Matrix4() }, cw: { value: new THREE.Matrix4() }, moon: { value: MOON }, t: U.uTime, cover: { value: 1 }, steps: { value: 40 } },
    fragmentShader: `precision highp sampler3D; varying vec2 v; uniform sampler3D n; uniform vec3 cp, moon; uniform mat4 ip, cw; uniform float t, cover, steps; const float B = 78., T = 170.;
      float shape(vec3 p){ p.x += t * 1.6; float h = (p.y - B) / (T - B); float big = texture(n, p.xzy * vec3(.00125, .00125, .0012)).r, mid = texture(n, p * vec3(.0052, .0062, .0052) + .3).r; float top = .30 + .85 * smoothstep(.22, .80, big * .62 + mid * .38); float prof = smoothstep(0., .10, h) * smoothstep(top, top * .55, h); return (big * .45 + mid * .55 + .30) * prof - (.78 - .40 * cover); }
      float dens(vec3 p){ float d = shape(p); if (d < -.02) return 0.; vec3 q = p + vec3(t * .5, 0., 0.); float f = texture(n, q * .019).r * .65 + texture(n, q * .047).r * .35; return clamp((d - (1. - f) * .26) * 9., 0., 1.); }
      void main(){ vec4 q = ip * vec4(v * 2. - 1., 1., 1.); vec3 d = normalize((cw * vec4(q.xyz / q.w, 0.)).xyz); vec3 o = cp; float t0 = 0., t1 = 1500.; 
        if (abs(d.y) > 1e-4) { float a = (B - o.y) / d.y, b = (T - o.y) / d.y; t0 = max(0., min(a, b)); t1 = min(t1, max(a, b)); if (max(a, b) < 0.) t1 = -1.; } else if (o.y < B || o.y > T) t1 = -1.;
        vec3 col = vec3(0.); float tr = 1.;
        if (t1 > t0) { float j = fract(52.9829189 * fract(dot(gl_FragCoord.xy, vec2(.06711056, .00583715)))); float mu = dot(d, moon), g1 = .72, g2 = -.2; float ph = mix((1. - g2 * g2) / pow(1. + g2 * g2 - 2. * g2 * mu, 1.5), (1. - g1 * g1) / pow(1. + g1 * g1 - 2. * g1 * mu, 1.5), .45) * .55;
          float x = t0; x += max(5., x * .036) * j;
          for (int i = 0; i < 44; i++) { if (float(i) >= steps || x > t1 || tr < .02) break; vec3 p = o + d * x; float st = max(5., x * .036); float a = dens(p);
            if (a > .01) { float s1 = dens(p + moon * 10.), s2 = max(0., shape(p + moon * 30.)); float sh = exp(-(s1 * 1.5 + s2 * 7.)); float hh = clamp((p.y - B) / (T - B), 0., 1.); float pw = 1. - exp(-a * 5.);
              vec3 L = vec3(.62, .74, 1.) * (sh * (.55 + ph) * (.35 + .65 * pw) * .95) + vec3(.022, .036, .078) * (.25 + 1.5 * hh); float e = exp(-a * st * .055); vec3 far = vec3(.045, .070, .135); L = mix(L * .62, far + vec3(.16,.19,.25) * pow(max(mu, 0.), 6.), 1. - exp(-x * .00075)); col += tr * (1. - e) * L; tr *= e; }
            x += st; }
          // beyond the marched stretch the layer closes into a soft floor
          if (d.y < 0. && o.y > T) { float f = smoothstep(-.006, -.07, d.y); vec3 fl = vec3(.045, .070, .135) + vec3(.16, .19, .25) * pow(max(mu, 0.), 6.); col += tr * f * fl * .9; tr *= 1. - f; } }
        gl_FragColor = vec4(col, tr); }` });
  const comp = new THREE.ShaderMaterial({ depthTest: false, depthWrite: false, transparent: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.SrcAlphaFactor, blendSrcAlpha: THREE.ZeroFactor, blendDstAlpha: THREE.OneFactor, vertexShader: vs, uniforms: { c: { value: rt.texture }, px: { value: new V2() } }, fragmentShader: 'varying vec2 v; uniform sampler2D c; uniform vec2 px; void main(){ vec4 a = texture2D(c, v) * .28; for (int i = 0; i < 4; i++) { float k = float(i) * 1.5708 + .4; vec2 d = vec2(cos(k), sin(k)); a += texture2D(c, v + d * px * 1.1) * .18; } gl_FragColor = a; }' });
  /* the moon and its glow, in the main scene */
  const moon = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { m: { value: moonT }, on: U.uNight }, vertexShader: 'varying vec2 q; void main(){ q = position.xy * 2.; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.); gl_Position.z = gl_Position.w * .99999; }',
    fragmentShader: 'varying vec2 q; uniform sampler2D m; uniform float on; void main(){ float r = length(q), R = .10; vec4 c = texture2D(m, q / R * .5 + .5); float in_ = step(r, R); vec3 col = in_ * c.rgb * c.a * vec3(.95, .97, 1.) * 2.3; float g = exp(-max(r - R, 0.) * 7.) * .16 + exp(-max(r - R, 0.) * 30.) * .22; col += (1. - in_ * c.a) * g * vec3(.55, .70, 1.) * smoothstep(1., .6, r); gl_FragColor = vec4(col * on, 1.); }' })); moon.frustumCulled = false; moon.renderOrder = 6;
  const ready = async () => { quad.material = march; await renderer.compileAsync(s, cam); quad.material = comp; await renderer.compileAsync(s, cam); renderer.initTexture(t3); };
  return { moon, march, ready, place(c) { moon.position.copy(c.position).addScaledVector(MOON, 3000); moon.lookAt(c.position); moon.scale.setScalar(1250); },
    size(w, h, k = 4) { rt.setSize(Math.max(8, Math.round(w / k)), Math.max(8, Math.round(h / k))); comp.uniforms.px.value.set(1 / rt.width, 1 / rt.height); },
    draw(c, target) { const u = march.uniforms; u.cp.value.copy(c.position); u.ip.value.copy(c.projectionMatrixInverse); u.cw.value.copy(c.matrixWorld); quad.material = march; renderer.setRenderTarget(rt); renderer.render(s, cam); const a = renderer.autoClear; renderer.autoClear = false; quad.material = comp; renderer.setRenderTarget(target); renderer.render(s, cam); renderer.autoClear = a; } };
}
