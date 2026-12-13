# Vendored libraries

| File | Version | From | Licence |
|---|---|---|---|
| `three.min.js` | r128 | three.js `build/three.min.js` (npm `three@0.128.0`) | MIT, © 2010–2021 three.js authors |
| `OrbitControls.js` | r128 | three.js `examples/js/controls/OrbitControls.js` | MIT, © 2010–2021 three.js authors |

`scripts/build.py` inlines both into `index.html`, so the site renders with no network access.

They are kept as they are and are not edited by hand. Later three.js releases dropped the non-module
`examples/js` files and renamed some colour APIs (for example `renderer.outputEncoding`), so moving to a newer
three.js is a small port, not a drop-in swap.
