/* ===========================
   Lluc Vivet Torras — Portfolio
   js/cursor.js  ·  the cursor is an ember from one of the lanterns

   The spark sits exactly on the pointer. A thin ring follows a moment later, opens around things you
   can press, and a few embers trail behind. Mouse only: touch screens keep nothing, and without this
   script (or in forced colours) the ordinary cursor stays.
   =========================== */
(() => {
  'use strict';
  const root = document.documentElement, mq = q => matchMedia(q).matches;
  if (!mq('(hover: hover) and (pointer: fine)') || mq('(forced-colors: active)')) return;
  const still = mq('(prefers-reduced-motion: reduce)'), TAIL = still ? 0 : 7;
  const box = document.createElement('div'); box.id = 'cursor'; box.setAttribute('aria-hidden', 'true');
  box.innerHTML = '<i class="cur-halo"></i>' + '<i class="cur-ash"></i>'.repeat(TAIL) + '<i class="cur-ring"><b></b></i><i class="cur-spark"><b></b></i>';
  const halo = box.querySelector('.cur-halo'), ring = box.querySelector('.cur-ring'), spark = box.querySelector('.cur-spark'), ash = [...box.querySelectorAll('.cur-ash')].map((el, i) => ({ el, x: 0, y: 0, i }));
  const at = (el, x, y, more = '') => { el.style.transform = `translate3d(${x.toFixed(1)}px, ${y.toFixed(1)}px, 0)${more}`; };
  const HOT = 'a, button, summary, [role="button"], .photo, label';
  let x = 0, y = 0, rx = 0, ry = 0, on = false, live = false, raf = 0, last = 0;

  function step(now) {
    const dt = Math.min(.05, (now - last) / 1000 || .016); last = now; let far = 0;
    const k = still ? 1 : 1 - Math.exp(-17 * dt), vx = x - rx, vy = y - ry; rx += vx * k; ry += vy * k; far = Math.abs(x - rx) + Math.abs(y - ry);
    const v = still ? 0 : Math.min(.32, Math.hypot(vx, vy) / 260); at(ring, rx, ry, v > .01 ? ` rotate(${Math.atan2(vy, vx).toFixed(3)}rad) scale(${(1 + v).toFixed(3)}, ${(1 - v * .6).toFixed(3)})` : ''); at(halo, rx, ry);
    let px = x, py = y; for (const a of ash) { const q = 1 - Math.exp(-(30 - a.i * 1.6) * dt); a.x += (px - a.x) * q; a.y += (py - a.y) * q; far = Math.max(far, Math.abs(px - a.x) + Math.abs(py - a.y)); px = a.x; py = a.y; at(a.el, a.x, a.y, ` scale(${(1 - a.i / (TAIL + 1)).toFixed(2)})`); }
    const moving = far > .3; box.classList.toggle('moving', far > 3); raf = moving ? requestAnimationFrame(step) : 0;
  }
  const wake = () => { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } };
  function show(v) { if (on !== v) { on = v; box.classList.toggle('on', v); } }
  function move(e) {
    if (e.pointerType === 'touch') { show(false); root.classList.remove('has-cursor'); live = false; return; }
    if (document.body.classList.contains('loading')) return;                         // the system cursor while the page is still busy
    x = e.clientX; y = e.clientY;
    if (!live) { live = true; if (!box.isConnected) document.body.append(box); rx = x; ry = y; for (const a of ash) { a.x = x; a.y = y; } root.classList.add('has-cursor'); }
    // Keep the ember above the native dialog's backdrop, even on the first mouse move.
    const host = document.querySelector('dialog[open]') || document.body;
    if (box.parentElement !== host) host.append(box);
    at(spark, x, y); show(true); const t = e.target; box.classList.toggle('hot', !!(t.closest && t.closest(HOT))); wake();
  }
  addEventListener('pointermove', move, { passive: true });
  addEventListener('pointerdown', e => { if (e.pointerType !== 'touch') box.classList.add('down'); }, { passive: true });
  for (const n of ['pointerup', 'pointercancel', 'blur']) addEventListener(n, () => box.classList.remove('down'), { passive: true });
  root.addEventListener('pointerleave', () => show(false)); addEventListener('blur', () => show(false));
})();
