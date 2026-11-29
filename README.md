# Aman Pal, personal site

A scroll-driven 3D journey that follows a fast radio burst: from a radio
array under the real sky over IIT Kanpur, out through the Milky Way, its hot
halo and the cosmic web to a magnetar, back home again, then down to the
atoms of a SURGE crystal. Plain HTML, CSS and JavaScript with Three.js (r128)
from jsDelivr. No build step.

## Look at it

```
python -m http.server 8000
```

then open http://localhost:8000. Double-clicking `index.html` also works.
An internet connection is needed either way, for Three.js and the fonts.

## Put it online (GitHub Pages)

1. Create a public repository called `amanpal27.github.io`.
2. Copy everything in this folder into it and push.
3. Settings, Pages: deploy from the `main` branch, folder `/ (root)`.

## What is where

| File | What it does |
| --- | --- |
| `index.html` | All the text, one `<section>` per chapter. |
| `css/style.css` | Layout, type, HUD, panels, cards. |
| `js/app.js` | Turns scroll position into the journey: scene, camera, flashes, warp, HUD, panel fades. |
| `js/world/core.js` | Renderer, bloom, shared glow-point shaders, quality governor. |
| `js/world/observatory.js` | The dish array, the real sky for this moment, bursts arriving. |
| `js/world/cosmos.js` | Milky Way, its hot halo with bursts arriving through it, cosmic web, the dispersing burst. |
| `js/world/magnetar.js` | The neutron star, field lines, beams, flares, supernova remnant. |
| `js/world/lattice.js` | The vdW crystal (spins follow the measured M(T)) and the Majorana chain. |
| `js/cards.js` | Little animations on the project cards. |
| `js/intro.js` | The opening: a dispersed sweep locking on. |
| `js/sky.js`, `js/skydata.js` | Star catalogue, FRB positions, sidereal time, coordinate transforms. |
| `data/surge.js` | Measured PPMS-VSM data, from `tools/build_surge_data.py`. |

## Notes

- Each chapter's height is set inline on its `<section>` (for example
  `style="height: 240vh"`). Longer means slower camera moves.
- Text panels fade in and out at the fractions given by `data-in` and
  `data-out` on each `.panel`.
- After editing CSS or JS, raise the `?v=` numbers in `index.html` so
  browsers fetch the new files.
- The site lowers its resolution, then turns off bloom, if the frame rate
  drops. People who ask their system for reduced motion get no intro, no
  warp streaks and no idle animation.
- New CV: replace `assets/Aman_Pal_CV.pdf`, keeping the name.
- The previous, plot-based version of the site is kept locally, outside this repository.
