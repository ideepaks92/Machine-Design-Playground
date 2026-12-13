# Adding a study

A new study is usually one new file in `src/js/studies/`. Read a few real ones before you start:
`SCENES.flexure`, `SCENES.preload` and `SCENES.drawer` in `src/js/scenes-misc.js`, then `scene-coupling.js` and
`scene-hold.js`. [ARCHITECTURE.md](ARCHITECTURE.md) explains the scene contract, `ctx` and the label layer.

## 1. Write the module

Wrap everything in an IIFE and declare no top-level names, so modules can't collide:

```js
/* @file lessons-springs.js */
(function () {
  // helpers local to this file

  SCENES.springs = function (ctx, cfg) {
    const g = new THREE.Group(); ctx.root.add(g);
    g.add(G3.floor(0, 14));
    // ... build the model, labels and controls ...
    ctx.frame([6, 5, 9], [0, 1, 0]);
    return { update(t, dt) { /* place every moving part from one state */ } };
  };

  LESSONS.push({ id: 'springs', ch: 'act', title: 'Springs in series and parallel',
    blurb: 'one line for the home page',
    take: 'THE key takeaway in one plain sentence (shown prominently).',
    scene: 'springs', cfg: {},
    idea: 'What you are looking at, in 1–2 sentences, with the key words in <b>bold</b>.',
    real: 'Where this shows up in real machines (1–2 sentences).',
    tries: ['Guided step using the real control names in <b>bold</b>, with one result to look for', '…'],  // 3–5
    deeper: 'Formulas in <span class="eq">k = k₁ + k₂</span>, the assumptions, and what is representative.' });

  Object.assign(PRACTICE, { springs: { title: 'The real product or method', how: '2–3 sentences',
    steps: ['How to apply it, in about 4 steps'],
    svg: '<svg viewBox="0 0 320 150" …>an animated diagram</svg>', svgCap: '…',
    photos: [{ f: 'Exact Wikimedia Commons file name.jpg', cap: '…', by: 'author', lic: 'CC BY-SA 4.0', licUrl: 'https://…' }] } });
})();
```

- `ch` must be an id in `CHAPTERS` (`constraint`, `structure`, `precision`, `motion`, `flex`, `links`, `act`,
  `thinking`). For a new area, add it with `if (!CHAPTERS.some((c) => c.id === 'x')) CHAPTERS.push({ … })`.
- Start the title with `Challenge:` for a design problem. It is listed last in its area.
- The practice card needs an offline animated SVG (SMIL `<animate>` / `<animateTransform>`, `viewBox="0 0 320 150"`,
  `font-size="11"`). Photos are optional. Use exact Wikimedia Commons file names, and give `by` and `lic` only as
  the file page states them.
- Never write `</script` inside a string (write `<\/script`). No `localStorage`, no network requests.

## 2. Register and build

Add the file to `FILES` in `scripts/build.py`, after the files whose globals it uses (the study modules go last),
then:

```sh
python3 scripts/build.py
open "file://$PWD/index.html#springs"      # macOS; elsewhere open index.html and add #springs to the address
```

Paste `tests/console-smoke.js` into the browser console to open every study and catch errors. Check the study on a
phone-sized window too, or use your browser's device toolbar.

## Building blocks

- **Colours:** `COL.body`, `body2`, `rod`, `rodOff`, `fight`, `hot`, `rot`, `trans`, `screw`, `ground`, `anchor`,
  `steel`, `alu`, `dark`, `accent`, `good`, `load`, `white`.
- **Meshes:** `G3.mat(color, opts)` gives a cached `MeshStandardMaterial` (pass `{ unique: true }` for one you will
  recolour, plus `transparent`, `opacity`, `depthWrite`). Then there are `G3.mesh(geo, mat, shadow = true)`,
  `G3.box(w, h, d, color, opts)`, `G3.cyl(r, len, color, axis /* 'x' | 'z' | undefined = y */, opts, segs)` and
  `G3.sphere(r, color, opts)`.
- **Links and struts:** `G3.rod(r, color, opts)` and `G3.placeRod(rod, a, b)` give a cylinder from point `a` to
  point `b`.
- **Arrows:** `G3.arrow(color, { r, head, mat: { unique: true } })`, then `G3.setArrow(arrow, from, dir, len)` puts
  the base at `from` and the tip at `from + dir̂·len`. `G3.curl(color, r, tube)` is a rotation arrow about +Z;
  rotate its group to aim it.
- **Lines and springs:** `G3.dashed(a, b, color)` and `G3.line(points, color)`. For a spring, use
  `G3.spring(color, coils, r)` and then `G3.setSpring(line, a, b, side)`.
- **Scene:** `G3.floor(y, size)` adds a ground and grid; add it once. `G3.cmap(t, outColor)` maps 0–1 to
  blue–green–yellow–red, and `G3.disposeTree(obj)` disposes a group.
- **Labels:** `G3.label(text, { size, color, bg, free, pin, coach })` returns an anchor, and `G3.setLabel(l, text)`
  updates its text. To recolour one, set `l.userData.o.color = '#b91c1c'` and call `G3.setLabel(l, text)`. Hide it
  with `l.visible = false` or empty text.
- **Other helpers:** `V(x, y, z)`, `gauss()`, `segBeam(len, w, h, d, color, segs, axis)` and
  `miniChart(canvas, (g, W, H) => { … })`. `segBeam` is a subdivided box whose `userData.base` keeps the original
  vertices so you can bend it each frame. Get the canvas for `miniChart` from `ctx.ui.chart()`.
- **Panel controls:** `ctx.ui.seg(title, [{ id, label }], activeId, onChange, parent?)` returns `{ set, el }`.
  `ctx.ui.slider({ label, min, max, step, value, fmt }, onInput, parent?)` returns
  `{ el, set(v), get(), enable(on) }`. There are also `ctx.ui.buttons([{ label, onClick, primary }], parent?)`,
  `ctx.ui.section(title)` (use it as `parent` to group controls) and `ctx.ui.note(html)`, the "how to interact" line.
  `ctx.ui.out()` gives a div for results.

Result HTML has styles ready. Use these classes, and no inline colours other than `var(--good|--warn|--bad|--ink)`:
`<div class="status good|warn|bad|info">verdict</div>`, `<div class="sub">…</div>`,
`<div class="stats"><div class="stat"><div class="v">12 N/mm</div><div class="k">stiffness</div></div></div>`,
`<div class="big">`, `<div class="minihd">`, bar rows
`<div class="lbar"><span>name</span><div class="t"><div style="width:40%;background:var(--good)"></div></div><b>value</b></div>`,
`<div class="kv"><span>key</span><b>value</b></div>`, `<div class="legend">`, goals
`<div class="goal done"><span class="g"></span><span>Goal: …</span></div>` and `<span class="eq">`.

## Quality bar

1. **No disjointed motion.** Place every moving part each frame from one kinematic state, so parts stay joined in
   every configuration and while sliders move. Links and blades end exactly at the joints they connect.
2. **Arrows land on what they act on.** Compute `from = target − dir̂·len`, so the tip lands on the load point,
   bearing centre or joint. Don't leave a tip floating in the air or buried in a part.
3. **No unintended overlaps.** Parts only interpenetrate where they really would (a shaft in a bore, teeth in mesh).
4. **No text over the model.** Anchor labels on features and let the label layer place them. Show 6 or fewer at a time.
   Put long explanations in the panel.
5. **A clear takeaway.** The default state already shows the key effect, `take` says it in one sentence, and the
   result panel opens with a live `.status` verdict.
6. **Honest physics.** Say "representative" for made-up values, and put units on every readout.
7. **Framing.** `ctx.frame` fits the mechanism in every configuration, with margin. Models fit in about a 12-unit box.
8. **Performance.** Don't create geometry per frame. Mutate positions, use `placeRod` and reuse vectors.
