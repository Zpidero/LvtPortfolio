/* ===========================
   Lluc Vivet Torras — Portfolio
   js/main.js  ·  pages, navigation and the hidden bits

   The world is modelled in 3D and drawn by world.js. The pages are ordinary HTML on top of it:
     home      the lake at dusk            projects  under the surface
     about     above the clouds            contact   inside the house, with the samurai
     gallery   behind the samurai's eye    ski       down the volcano
   Without WebGL2 (or if it is lost) renders of the same places are shown as stills.
   =========================== */
(() => {
  'use strict';

  const $  = (s, r = document) => r.querySelector(s);
  const $$ = (s, r = document) => [...r.querySelectorAll(s)];
  const clamp = (v, a, b) => (v < a ? a : v > b ? b : v);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const root = document.documentElement, body = document.body;
  let film = null;

  /* ---------- pages ---------- */
  const TITLES = {
    home: 'Lluc Vivet Torras — Developer',
    projects: 'Projects — Lluc Vivet Torras',
    about: 'About — Lluc Vivet Torras',
    contact: 'Contact — Lluc Vivet Torras',
    gallery: '侍の目 — Hidden gallery',
    ski: '雪の道 — Snow Run'
  };
  const PAGES = Object.keys(TITLES);
  const layers = Object.fromEntries(PAGES.map(p => [p, $('#page-' + p)]));
  const scrollers = { projects: $('#projectsScroll'), about: $('#aboutScroll') };
  const state = { page: null, busy: false, queued: null };

  function markPage(p) {
    body.dataset.page = p;
    $$('#nav [data-route]').forEach(a => {
      if (a.dataset.route === p) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    for (const [k, el] of Object.entries(layers)) { el.inert = k !== p; el.setAttribute('aria-hidden', String(k !== p)); }
    document.title = TITLES[p];
  }

  async function travel(from, to) {
    const ms = film ? film.travelTime(from, to) : 700;
    root.style.setProperty('--move', ms + 'ms');
    body.classList.add('in-transit');
    tip('');
    if (from === 'gallery') {
      closeLightbox(true);
      await sleep(reduceMotion ? 200 : 650);                 // the photos fade before we pull out of the eye
      if (gallery3d) gallery3d.stop();
    }
    if (from === 'ski' && skiGame) skiGame.hide();
    if (to === 'ski') ensureSki();
    if (to === 'gallery') loadGallery().then(ensureGallery3D);
    if (scrollers[to]) { scrollers[to].scrollTop = 0; onScroll(to); }
    markPage(to);
    const { done, settling } = film ? film.travel(from, to, ms) : { done: sleep(ms), settling: sleep(ms * 0.68) };
    await (to === 'gallery' || to === 'ski' ? done : settling);   // text arrives as the camera settles
    if (to === 'gallery' && gallery3d) gallery3d.start();
    if (to === 'ski') { await ensureSki(); if (skiGame) skiGame.show(); }
    body.classList.remove('in-transit');
    await done;
    state.page = to;
  }

  async function go(target) {
    if (!PAGES.includes(target)) target = 'home';
    if (state.busy) { state.queued = target; return; }
    if (target === state.page) return;
    state.busy = true;
    try { await travel(state.page, target); } finally { state.busy = false; }
    const q = state.queued; state.queued = null;
    if (q && q !== state.page) go(q);
  }
  const pageFromHash = () => { const h = location.hash.replace(/^#\/?/, ''); return PAGES.includes(h) ? h : 'home'; };
  function navigate(p) { if (location.hash === '#' + p) go(p); else location.hash = p; }
  addEventListener('hashchange', () => go(pageFromHash()));

  /* ---------- a small label beside the cursor on things you can enter ---------- */
  const tipEl = $('#tip');
  function tip(text, x = 0, y = 0) {
    if (text) { tipEl.textContent = text; tipEl.style.transform = `translate(${clamp(x + 26, 8, innerWidth - 190)}px, ${y + 24}px)`; }
    tipEl.classList.toggle('on', !!text);
    body.classList.toggle('pointing', !!text);
  }

  /* ---------- scroll, swipe and keys move the camera ---------- */
  const atBottom = el => el.scrollTop + el.clientHeight >= el.scrollHeight - 2;
  const scrolledAt = { projects: 0, about: 0 };
  const depthVal = $('#depthVal'), depthMark = $('#depthMark');
  function onScroll(p) {
    const el = scrollers[p], max = el.scrollHeight - el.clientHeight, k = max > 0 ? clamp(el.scrollTop / max, 0, 1) : 0;
    scrolledAt[p] = performance.now();
    if (film) film.setScroll(p, k);
    if (p === 'projects') { depthVal.textContent = Math.round(4 + k * 28) + ' m'; depthMark.style.transform = `scaleY(${0.04 + k * 0.96})`; }
  }
  for (const p of Object.keys(scrollers)) scrollers[p].addEventListener('scroll', () => onScroll(p), { passive: true });

  const project = $('#project');
  let wheelAcc = 0, wheelTimer = 0, lastNavAt = 0;
  addEventListener('wheel', e => {
    if (project.open) return;
    const now = performance.now(), p = state.page;
    if (state.busy || e.ctrlKey || now - lastNavAt < 1100) return;
    const ok = p === 'home'
      || (p === 'projects' && e.deltaY < 0 && scrollers.projects.scrollTop <= 0 && now - scrolledAt.projects > 400)
      || (p === 'about' && e.deltaY > 0 && atBottom(scrollers.about) && now - scrolledAt.about > 400);
    if (!ok) { wheelAcc = 0; return; }
    wheelAcc += e.deltaY;
    clearTimeout(wheelTimer); wheelTimer = setTimeout(() => { wheelAcc = 0; }, 250);
    if (Math.abs(wheelAcc) > 90) {
      const down = wheelAcc > 0; wheelAcc = 0; lastNavAt = now;
      navigate(p === 'home' ? (down ? 'projects' : 'about') : 'home');
    }
  }, { passive: true });

  let touch = null;
  addEventListener('touchstart', e => {
    if (project.open) return;
    touch = e.touches.length > 1 ? null : { y: e.touches[0].clientY, x: e.touches[0].clientX, top: scrollers.projects.scrollTop, bottom: atBottom(scrollers.about) };
  }, { passive: true });
  addEventListener('touchend', e => {
    const t = touch, p = state.page; touch = null;
    if (!t || state.busy) return;
    const dy = e.changedTouches[0].clientY - t.y, dx = e.changedTouches[0].clientX - t.x;
    if (Math.abs(dy) < 70 || Math.abs(dy) < Math.abs(dx)) return;
    if (p === 'home') navigate(dy < 0 ? 'projects' : 'about');
    else if (p === 'projects' && dy > 0 && t.top <= 0) navigate('home');
    else if (p === 'about' && dy < 0 && t.bottom) navigate('home');
  }, { passive: true });

  addEventListener('keydown', e => {
    if (project.open) return;
    const p = state.page;
    if (e.key === 'Escape' && p !== 'home') navigate('home');
    else if (p === 'home' && (e.key === 'ArrowDown' || e.key === 'PageDown')) navigate('projects');
    else if (p === 'home' && (e.key === 'ArrowUp' || e.key === 'PageUp')) navigate('about');
  });

  // Dynamic imports can be cancelled mid-load by the browser (flaky network / CDN, page busy loading).
  // A failed import is cached for that URL, so each retry uses a fresh query string.
  async function importRetry(path) {
    const delays = [0, 600, 1500, 3500];
    for (let i = 0; i < delays.length; i++) {
      if (delays[i]) await sleep(delays[i]);
      try { return await import(i ? `${path}?retry=${i}` : path); }
      catch (e) { if (i === delays.length - 1) throw e; }
    }
  }

  /* ---------- Snow Run (ski mini-game) ---------- */
  let skiGame = null, skiLoading = null;
  function ensureSki() {
    if (skiGame) return Promise.resolve(skiGame);
    if (!skiLoading) skiLoading = importRetry('./skigame.js')
      .then(async mod => { const g = mod.createSkiGame({ container: $('#page-ski'), reduceMotion }); await g.ready; if (/[?&]debug\b/.test(location.search)) window.__ski = g; return (skiGame = g); })
      .catch(e => { console.warn('Ski game unavailable:', e); skiLoading = null; $('#page-ski').classList.add('ski-off'); });
    return skiLoading;
  }

  /* ---------- Hidden gallery ---------- */
  let gallery3d = null, gallery3dLoading = null;
  function ensureGallery3D() {
    if (gallery3d || gallery3dLoading || !film || !photos.length) return gallery3dLoading;
    gallery3dLoading = importRetry('./gallery3d.js').then(mod => {
      gallery3d = mod.createGallery3D({
        container: $('#page-gallery'), photos, reduceMotion,
        onOpen: (i, rect) => openLightbox(i, rect),
        onHover: on => { body.classList.toggle('pointing', on); }
      });
      $('#page-gallery').classList.add('g3d');
      if (body.dataset.page === 'gallery' && !body.classList.contains('in-transit')) gallery3d.start();
    }).catch(e => { console.warn('3D gallery unavailable, keeping the grid:', e); gallery3dLoading = null; });
    return gallery3dLoading;
  }
  const photoGrid = $('#photoGrid');
  const lightbox = $('#lightbox'), lbImg = $('#lbImg'), lbCap = $('#lbCap'), lbCount = $('#lbCount');
  let photos = [], lbIndex = 0, galleryLoaded = null, lbBusy = false;
  const EASE = 'cubic-bezier(.2, .8, .2, 1)';

  function loadGallery() {
    if (galleryLoaded) return galleryLoaded;
    galleryLoaded = fetch('assets/gallery/photos.json', { cache: 'no-cache' })
      .then(r => r.json())
      .then(data => {
        photos = (data.photos || []).map(p => ({ src: /^(https?:)?\/\//.test(p.src) ? p.src : 'assets/gallery/' + p.src, caption: p.caption || '' }));
        photoGrid.innerHTML = '';
        if (!photos.length) { photoGrid.innerHTML = '<p class="gallery-empty">No photos yet — add some to assets/gallery/photos.json</p>'; return; }
        photos.forEach((p, i) => {
          const fig = document.createElement('figure');
          fig.className = 'photo'; fig.tabIndex = 0; fig.style.setProperty('--i', i);
          fig.setAttribute('role', 'button'); fig.setAttribute('aria-label', p.caption || `Photo ${i + 1}`);
          const img = document.createElement('img');
          img.src = p.src; img.alt = p.caption; img.loading = 'lazy'; img.decoding = 'async';
          fig.appendChild(img);
          if (p.caption) { const cap = document.createElement('figcaption'); cap.textContent = p.caption; fig.appendChild(cap); }
          fig.addEventListener('click', () => openLightbox(i));
          fig.addEventListener('keydown', e => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); openLightbox(i); } });
          photoGrid.appendChild(fig);
        });
      })
      .catch(() => { photoGrid.innerHTML = '<p class="gallery-empty">Couldn\'t load the gallery.</p>'; galleryLoaded = null; });
    return galleryLoaded;
  }

  const thumbOf = i => photoGrid.children[i] && photoGrid.children[i].querySelector('img');
  function setPhoto(i) {
    lbIndex = (i + photos.length) % photos.length;
    lbImg.src = photos[lbIndex].src; lbImg.alt = photos[lbIndex].caption;
    lbCap.textContent = photos[lbIndex].caption;
    lbCount.textContent = `${String(lbIndex + 1).padStart(2, '0')} / ${String(photos.length).padStart(2, '0')}`;
  }
  // FLIP: the photo grows out of its thumbnail, and shrinks back into it
  function flipFrom(thumb, reverse) {
    const a = thumb.getBoundingClientRect ? thumb.getBoundingClientRect() : thumb, b = lbImg.getBoundingClientRect();
    if (!a.width || !b.width) return Promise.resolve();
    const from = `translate(${a.left + a.width / 2 - (b.left + b.width / 2)}px, ${a.top + a.height / 2 - (b.top + b.height / 2)}px) scale(${a.width / b.width}, ${a.height / b.height})`;
    const frames = [{ transform: from, borderRadius: '14px', opacity: 0.6 }, { transform: 'none', borderRadius: '10px', opacity: 1 }];
    return lbImg.animate(reverse ? frames.reverse() : frames, { duration: reduceMotion ? 1 : 560, easing: EASE, fill: 'both' }).finished.catch(() => {});
  }
  async function openLightbox(i, rect) {
    if (lbBusy || !photos.length) return;
    lbBusy = true;
    setPhoto(i);
    lightbox.hidden = false;
    try { await lbImg.decode(); } catch {}
    requestAnimationFrame(() => lightbox.classList.add('open'));
    const t = rect || thumbOf(lbIndex);
    if (rect) await flipFrom(rect, false);
    else if (t) { t.style.visibility = 'hidden'; await flipFrom(t, false); t.style.visibility = ''; }
    lbBusy = false;
    $('#lbClose').focus({ preventScroll: true });
  }
  async function closeLightbox(instant) {
    if (lightbox.hidden) return;
    const t = gallery3d ? gallery3d.cardRectFor(lbIndex) : thumbOf(lbIndex);
    if (!instant && t && !lbBusy) {
      lbBusy = true;
      lightbox.classList.remove('open');
      if (t.style) t.style.visibility = 'hidden';
      await flipFrom(t, true);
      if (t.style) t.style.visibility = '';
      lbBusy = false;
    }
    lightbox.classList.remove('open');
    lightbox.hidden = true;
    lbImg.getAnimations().forEach(a => a.cancel());
  }
  // crossfade + slide between photos
  async function stepPhoto(dir) {
    if (lbBusy || photos.length < 2) return;
    lbBusy = true;
    const d = reduceMotion ? 1 : 260;
    await lbImg.animate([{ opacity: 1, transform: 'none' }, { opacity: 0, transform: `translateX(${-dir * 40}px) scale(.98)` }], { duration: d, easing: 'ease-in', fill: 'forwards' }).finished.catch(() => {});
    setPhoto(lbIndex + dir);
    try { await lbImg.decode(); } catch {}
    lbImg.getAnimations().forEach(a => a.cancel());
    await lbImg.animate([{ opacity: 0, transform: `translateX(${dir * 40}px) scale(.98)` }, { opacity: 1, transform: 'none' }], { duration: d + 120, easing: EASE }).finished.catch(() => {});
    lbBusy = false;
  }
  $('#lbClose').addEventListener('click', () => closeLightbox());
  $('#lbPrev').addEventListener('click', () => stepPhoto(-1));
  $('#lbNext').addEventListener('click', () => stepPhoto(1));
  lightbox.addEventListener('click', e => { if (e.target === lightbox || e.target.classList.contains('lb-figure')) closeLightbox(); });
  let lbTouch = null;
  lightbox.addEventListener('touchstart', e => { lbTouch = e.touches[0].clientX; }, { passive: true });
  lightbox.addEventListener('touchend', e => {
    if (lbTouch == null) return;
    const dx = e.changedTouches[0].clientX - lbTouch; lbTouch = null;
    if (Math.abs(dx) > 50) stepPhoto(dx < 0 ? 1 : -1);
  }, { passive: true });
  addEventListener('keydown', e => {
    if (lightbox.hidden) return;
    if (e.key === 'Escape') { closeLightbox(); e.stopImmediatePropagation(); }
    else if (e.key === 'ArrowLeft') { stepPhoto(-1); e.stopImmediatePropagation(); }
    else if (e.key === 'ArrowRight') { stepPhoto(1); e.stopImmediatePropagation(); }
  }, true);

  /* ---------- Titles: the cursor is a blade ----------
     Every letter the cursor passes through is cut along the exact line the cursor travelled:
     the two halves slide apart along the cut, hold for a moment, then join back together. */
  function splitLetters(host) {
    const walk = node => {
      [...node.childNodes].forEach(ch => {
        if (ch.nodeType === 3) {
          const frag = document.createDocumentFragment();
          for (const part of ch.textContent.split(/(\s+)/)) {
            if (!part) continue;
            if (/^\s+$/.test(part)) { frag.appendChild(document.createTextNode(part)); continue; }
            const word = document.createElement('span');
            word.className = 'word';
            for (const c of part) {
              const l = document.createElement('span');
              l.className = 'ch';
              l.innerHTML = '<span class="ch-base"></span><span class="ch-half ch-a" aria-hidden="true"></span><span class="ch-half ch-b" aria-hidden="true"></span><span class="ch-blade"></span>';
              l.firstChild.textContent = c;
              for (const half of l.querySelectorAll('.ch-half')) half.dataset.glyph = c;
              word.appendChild(l);
            }
            frag.appendChild(word);
          }
          ch.replaceWith(frag);
        } else if (ch.nodeType === 1) walk(ch);
      });
    };
    walk(host);
  }

  function cutLetter(l, x, y, dx, dy) {
    if (l.dataset.cut) return;
    l.dataset.cut = '1';
    const r = l.getBoundingClientRect();
    const px = x - r.left, py = y - r.top;                    // where the blade crossed, in the letter's box
    let len = Math.hypot(dx, dy);
    if (len < 0.5) { dx = 1; dy = -0.35; len = Math.hypot(dx, dy); }
    dx /= len; dy /= len;                                     // direction of the cut
    const nx = -dy, ny = dx, L = 400;                         // normal (which side is "up")
    const P = (k1, k2) => `${(px + dx * k1 + nx * k2).toFixed(1)}px ${(py + dy * k1 + ny * k2).toFixed(1)}px`;
    const a = l.querySelector('.ch-a'), b = l.querySelector('.ch-b'), blade = l.querySelector('.ch-blade');
    a.style.clipPath = `polygon(${P(-L, 0)}, ${P(L, 0)}, ${P(L, L)}, ${P(-L, L)})`;
    b.style.clipPath = `polygon(${P(-L, 0)}, ${P(L, 0)}, ${P(L, -L)}, ${P(-L, -L)})`;
    const fs = parseFloat(getComputedStyle(l).fontSize) || 40;
    const gap = fs * 0.1, slide = fs * 0.07;                 // halves push apart and slip along the cut
    const move = (sg) => `translate(${(nx * gap * sg + dx * slide * sg).toFixed(1)}px, ${(ny * gap * sg + dy * slide * sg).toFixed(1)}px) rotate(${(sg * 2.5).toFixed(1)}deg)`;
    l.classList.add('cut');
    const opts = { duration: 1250, easing: 'cubic-bezier(.2,.9,.25,1)' };
    const kf = sg => [
      { transform: 'none' },
      { transform: move(sg), offset: 0.14 },
      { transform: move(sg * 1.08), offset: 0.62 },
      { transform: 'none' }
    ];
    a.animate(kf(1), opts);
    const anim = b.animate(kf(-1), opts);
    // the blade streak, drawn along the cut through the letter
    blade.style.left = px + 'px'; blade.style.top = py + 'px';
    blade.style.transform = `translate(-50%, -50%) rotate(${Math.atan2(dy, dx)}rad)`;
    blade.animate([
      { opacity: 1, width: '0px' }, { opacity: 1, width: (fs * 1.6) + 'px', offset: 0.12 }, { opacity: 0, width: (fs * 1.6) + 'px', offset: 0.3 },
      { opacity: 0, offset: 0.86 }, { opacity: 0.6, offset: 0.92 }, { opacity: 0 }
    ], { duration: 1250, easing: 'ease-out' });
    anim.finished.then(() => { l.classList.remove('cut'); delete l.dataset.cut; a.style.clipPath = b.style.clipPath = ''; });
  }

  function bladeTitles() {
    if (reduceMotion) return;
    function prepare(host) {
      splitLetters(host);
      host.classList.add('bladeable');
    }
    $$('main :is(h1,h2,h3,h4)').forEach(prepare);
    // Each new project replaces the heading with plain text.
    project.addEventListener('beforetoggle', e => {
      if (e.newState === 'open') prepare($('#projectTitle'));
    });

    let previous;
    addEventListener('pointermove', e => {
      const start = previous;
      previous = e;
      if (e.pointerType === 'touch') return;
      const host = e.target.closest('.bladeable');
      if (!host) return;
      const recent = start && start.pointerId === e.pointerId && e.timeStamp - start.timeStamp < 100;
      const dx = recent ? e.clientX - start.clientX : 0;
      const dy = recent ? e.clientY - start.clientY : 0;
      const hit = e.target.closest('.ch');
      if (hit) cutLetter(hit, e.clientX, e.clientY, dx, dy);

      // A quick swipe can cross several glyphs between pointer events.
      const distance = Math.hypot(dx, dy);
      if (distance < 7) return;
      const steps = Math.min(32, Math.ceil(distance / 5));
      for (let i = 1; i < steps; i++) {
        const x = e.clientX - dx * i / steps, y = e.clientY - dy * i / steps;
        const letter = document.elementFromPoint(x, y)?.closest('.ch');
        if (letter && host.contains(letter)) cutLetter(letter, x, y, dx, dy);
      }
    }, { passive: true });
  }

  /* ---------- start ---------- */
  let last = performance.now();
  function frame(now) {
    const real = (now - last) / 1000, dt = Math.min(0.05, real); last = now;
    // the gallery and the ski run draw themselves; the film rests meanwhile, but never during a flight
    const elsewhere = !state.busy && ((state.page === 'gallery' && gallery3d) || (state.page === 'ski' && skiGame));
    if (film && !elsewhere) film.render(dt, real);
    requestAnimationFrame(frame);
  }
  let resizeTimer = 0;
  addEventListener('resize', () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(() => { [film, gallery3d, skiGame].forEach(o => o && (o === film ? o.resize(innerWidth, innerHeight) : o.resize())); }, 140);
  });

  function stills(why) {                                     // no WebGL2: renders of the same places
    if (why) console.warn('Showing still pictures:', why);
    film = null;
    body.classList.remove('world', 'settled'); body.classList.add('stills');
  }

  /* ---------- loading screen: up until the world can be drawn without a hitch ---------- */
  function loader(ready) {
    const el = $('#loader'), pct = $('#ldPct'), skip = $('#ldSkip'), lamps = $$('.ld-lamp', el), order = [2, 1, 3, 0, 4], behind = [$('main'), $('#nav')]; let top = 0;
    body.classList.add('loading'); behind.forEach(n => { n.inert = true; });
    loader.at = k => {
      top = Math.max(top, Math.round(clamp(k, 0, 1) * 100)); pct.textContent = top + '%'; el.setAttribute('aria-valuenow', top);
      order.forEach((n, i) => { if (top >= 4 + i * 23) lamps[n].classList.add('lit'); });
    };
    loader.at(0);
    const early = new Promise(r => { skip.addEventListener('click', r, { once: true }); setTimeout(() => { skip.hidden = false; }, 7000); });       // slow line: go in with the pictures, the world follows
    return Promise.race([ready.then(async () => { if (film) { loader.at(1); await sleep(reduceMotion ? 0 : 450); } }), early]).then(() => {
      el.classList.add('done'); body.classList.remove('loading'); behind.forEach(n => { n.inert = false; }); setTimeout(() => el.remove(), 1000);
    });
  }

  async function init() {
    bladeTitles();
    const first = pageFromHash();
    markPage(first); state.page = first;
    if (first === 'gallery') await loadGallery();
    $('#stage').addEventListener('film-lost', () => stills('graphics context lost'));
    let shown;
    const ready = new Promise(r => { shown = r; });
    const gone = loader(ready);
    try {
      const mod = await importRetry('./world.js');
      film = mod.createLake3D({ container: $('#stage'), reduceMotion, initialPage: first, onNavigate: navigate, onHover: tip, onProgress: k => { loader.at(k); }, onReady: () => { body.classList.add('world'); shown(); setTimeout(() => { if (film) body.classList.add('settled'); }, 1200); } });
      if (/[?&]debug\b/.test(location.search)) window.__film = film;   // test hook (only with ?debug)
    } catch (e) { stills(e); shown(); }
    requestAnimationFrame(frame);
    if (first === 'gallery') { await ensureGallery3D(); if (gallery3d) gallery3d.start(); }
    if (first === 'ski') { await ensureSki(); if (skiGame) skiGame.show(); }
    await gone;
    body.classList.add('loaded');
  }
  /* ---------- load a place when you reach for its link; world.js readies them all behind the loading screen where it can ---------- */
  const reach = e => { const a = e.target.closest?.('[data-route], a[href^="#"]'), p = a && (a.dataset.route || a.hash.slice(1)); if (film && PAGES.includes(p)) film.preload(p); };
  addEventListener('pointerover', reach, { passive: true }); addEventListener('focusin', reach);
  init();
})();
