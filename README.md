# lvt.dev — Personal Portfolio

> Portfolio website for **Lluc Vivet Torras** — Computer Engineering Student at Universitat de Lleida.
> An explorable Japanese lake, modelled in 3D and rendered live like a film.

Live at: https://zpidero.github.io/LvtPortfolio/ (GitHub Pages, from the `gh-pages` branch)

---

## Features

One continuous 3D place. Every page is a location in it, and a camera flies between them.

| Page | Place | How you get there |
|------|-------|-------------------|
| Home (湖) | A lake at dusk: thatched stilt house, volcano, cherry branch, floating lanterns | |
| Projects (作品) | Under the lake: mooring posts, koi, light from the surface | Dive through the surface (scroll ↓) |
| About (私) | Above the clouds, under the moon | Rise through the clouds (scroll ↑) |
| Contact (連絡) | Inside the house, with a kneeling samurai | Fly in through the glowing paper door (or click the house) |
| Hidden gallery (侍の目) | Photos floating in front of a giant eye that follows you | Click the samurai |
| Snow Run (雪の道) | A first-person ski run down the volcano | Click the mountain, from the lake or through the window of the house |

- The water is live: it mirrors the whole scene and ripples under the cursor and where you click
- Hash routing (`#projects`, `#about`, `#contact`, `#gallery`, `#ski`): back button and deep links work
- Scroll / swipe / arrow keys move between places, `Esc` goes back to the lake
- A loading screen lights five lanterns while the world is read and prepared, so nothing freezes once you are in. After 7 seconds it also offers "Enter now"
- An ember follows the mouse in place of the arrow and turns pale under water. Touch screens and forced-colours mode keep the system's own pointer
- Without WebGL2 you see still pictures of the same places; `prefers-reduced-motion` replaces the flights with a dissolve
- Resolution adapts to the graphics card: it is timed behind the loading screen, and the picture only gets sharper if the card can hold it
- No frameworks, no build step: plain HTML, CSS and ES modules. Three.js comes from a CDN

### How the world is made
Three.js 0.160 with real geometry and scanned materials. Positions are in metres, with the lake surface at `y = 0`.

- **Light:** the house and the room carry light baked in Blender Cycles (`*-light.webp`), one map for sky and lamps together. Everything else is lit by the same HDR sunset sky
- **Landscape:** a volcano and valley shaped by simulated erosion, with a forest of scanned firs
- **Clouds, water, underwater light:** computed in shaders. The lake is a real mirror pass, the cloud sea is ray-marched
- **Picture:** half-float rendering with bloom, a film-like tone curve (AgX) and grain
- **Loading:** on a computer the other places load behind the loading screen too, and each is drawn once unseen. If that takes more than about 11 seconds the page opens and the rest follows in the background. On a phone each place loads when you head for it, and the camera waits inside the flight if it is not there yet

Camera positions and the route between places are in `js/world.js` (`POSE`, `ROUTE`).

### Gallery photos
Put photos in `assets/gallery/` and list them in `assets/gallery/photos.json` (see `assets/gallery/README.md`).

### Fonts
The Google Fonts link in `index.html` asks only for the characters the site uses (`text=`). If you add a new Japanese character, add it to that list too.

---

## Structure

```
portfolio/
├── index.html
├── css/style.css
├── js/
│   ├── main.js          # loading screen, router, scroll / swipe / keys, stills fallback, gallery & ski hookup
│   ├── cursor.js        # the ember that follows the mouse
│   ├── world.js         # the lake, house and room, camera flights, picking, quality control
│   ├── world-kit.js     # shared: loading, air and water haze, baked light, final film pass
│   ├── world-land.js    # sky dome, volcano and forest (lake and ski run)
│   ├── world-deep.js    # under the lake: bed, mooring posts, weed, koi, light shafts
│   ├── world-sky.js     # above the clouds: moon and cloud sea
│   ├── world-snow.js    # scenery of the ski run: snow, firs, rocks
│   ├── gallery3d.js     # the hidden photo gallery inside the eye
│   ├── skigame.js       # Snow Run mini-game
│   └── scene3d.js, eyeShader.js   # the previous Three.js world, no longer loaded
├── assets/
│   ├── cv/              # CVs (English, Català)
│   ├── gallery/         # photos + photos.json
│   ├── world/           # models (.glb), textures, baked light, terrain and sky data
│   ├── stills/          # renders of each place, for browsers without WebGL2
│   ├── models/          # models of the previous version, no longer loaded
│   ├── favicon.svg
│   └── og-image.jpg     # link preview image
└── README.md
```

---

## Run locally

No build step needed, but ES modules need a local server:

```bash
# Python
python3 -m http.server 3000

# Node
npx serve .
```

Then open [http://localhost:3000](http://localhost:3000).

---

## Built with

- [Three.js](https://threejs.org) 0.160, loaded from jsDelivr through an import map (no bundler)
- Scanned rocks, pier, firs, tea set, katana, surfaces and skies from [Poly Haven](https://polyhaven.com) (CC0). The house, room, cherry branch and lanterns were modelled in Blender
- The samurai was sculpted from an AI-generated reference picture ([Krea](https://www.krea.ai)) with TRELLIS.2. The eye in the gallery and the koi colours also come from Krea pictures. The photos in the gallery are real
- [Shippori Mincho](https://fonts.google.com/specimen/Shippori+Mincho) and [Zen Kaku Gothic New](https://fonts.google.com/specimen/Zen+Kaku+Gothic+New) from Google Fonts
- Hosted on [GitHub Pages](https://pages.github.com)

---

## CI/CD Pipeline

Two GitHub Actions workflows validate and deploy the site.

### CI — Continuous Integration (`ci.yml`)
Runs on every `push` or `pull request` to `main`: it serves the static site with `serve` and runs a `curl` health check.

### CD — Deploy to GitHub Pages (`pages.yml`)
Runs after CI succeeds on `main` and publishes that exact commit to the `gh-pages` branch, which GitHub Pages serves at [zpidero.github.io/LvtPortfolio](https://zpidero.github.io/LvtPortfolio/). A failed CI run never deploys.

To publish manually: `git push origin main:gh-pages`

---

## Contact

- Email: [lluc@vivet.cat](mailto:lluc@vivet.cat)
- GitHub: [github.com/Zpidero](https://github.com/Zpidero)
- LinkedIn: [in/lluc-vivet-torras](https://linkedin.com/in/lluc-vivet-torras)
