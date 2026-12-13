# Architecture

The site is one HTML page. `scripts/build.py` puts `src/style.css` and the 18 scripts listed in its `FILES` into
`src/shell.html`, in that order. There is no module system: each script adds to a few shared globals, and a script
can use anything the scripts above it defined. `<script>App.start();</script>` at the end of the shell starts the
app once everything is loaded.

## Globals

| Name | Defined in | What it is |
|---|---|---|
| `THREE` | `vendor/three.min.js` | three.js r128, plus `THREE.OrbitControls` |
| `MD` | `math.js` | the math core: `analyzeConstraints`, `misfitForces`, `thermalMisfit`, `solveBlocks` (FEA), `sectionProps`, `drawer`, vector helpers |
| `PRESETS` | `presets.js` | real machines for the constraint and load-path labs |
| `COL`, `SCENES`, `G3`, `App` | `core.js` | the colour palette, the scene registry, the 3D helpers and the app itself |
| `h`, `fmt`, `fmtN`, `clamp`, `lerp`, `ease`, `tapify` | `core.js` | small helpers (`h(tag, attrs, ...children)` makes DOM nodes) |
| `V`, `gauss`, `segBeam`, `miniChart` | `scenes-misc.js` | Vector3 shorthand, a normal random number, a bendable subdivided box, a 2D canvas chart |
| `CHAPTERS`, `LESSONS`, `TAKEAWAYS` | `lessons.js` | the 8 areas, the 44 studies and the takeaways of the studies that don't carry their own |
| `PRACTICE`, `SVGX` | `practice.js` | the "In practice" cards (keyed by study id) and their animated diagrams |

Study modules in `src/js/studies/` wrap everything in an IIFE and only add to these globals, so they can never
collide with each other.

## Studies, areas and routing

A study is an entry in `LESSONS`:

```js
{ id: 'abbe', ch: 'precision', title: "Abbe's principle", blurb: 'one line for the home page',
  take: 'the key takeaway (or put it in TAKEAWAYS[id])',
  scene: 'abbe', cfg: { /* passed to the scene */ },
  idea: 'what you are looking at', real: 'where it shows up in real machines',
  tries: ['guided steps, one observable result each'], deeper: 'formulas and assumptions' }
```

A title that starts with `Challenge:` marks a design problem. It is shown without the prefix and with a "Design
problem" tag. `App.start()` sorts `LESSONS` by area (the order of `CHAPTERS`), keeps the authoring order inside an
area and puts the challenge last.

`PRACTICE[id]` adds the "In practice" card to a study: `title`, `how`, `steps`, an offline animated `svg`, optional
Wikimedia Commons `photos`, and optionally its own 3D model (`scene`, `cfg`, `idea`, `tries`, `deeper`). A study with a
practice model gets "Concept model" and "In practice (3D)" tabs.

The router reads the hash: `#<id>` opens a study, `#<id>/practice` its practice model, anything else shows the home
page. ← and → step through the sorted list.

## The scene contract

```js
SCENES.myScene = function (ctx, cfg) {
  const g = new THREE.Group(); ctx.root.add(g);
  // build the model, its labels and its controls here
  ctx.frame([6, 5, 9], [0, 1, 0]);            // camera position and target; fit the whole mechanism
  return {
    update(t, dt) {},                          // every frame: t in seconds, dt <= 0.05 s
    onClick(ray, e) {},                        // a click or tap that did not drag (5 px mouse, 10 px touch)
    onHover(ray, e) {}, onLeave() {},
    onDown(ray, e) { return false; },          // return true to capture the pointer for a drag...
    onDrag(ray, e) {}, onUp(ray, e) {},        // ...which then goes here instead of orbiting
    dispose() {},                              // optional: everything under ctx.root is disposed anyway
  };
};
```

`ray` is a `THREE.Raycaster` already set from the pointer. Every method is optional. A scene that throws while it
is being built shows a "Scene error" toast instead of breaking the page.

`ctx` gives the scene:

| Member | Use |
|---|---|
| `root`, `scene`, `camera`, `controls` | add your group to `root`; the rest is there if you need it |
| `frame(pos, target, fov?)`, `resetView()` | set the camera (⟲ returns to the last `frame`) |
| `banner(html, 'good' \| 'warn' \| 'bad')` | the short live verdict on the 3D stage; `banner(null)` hides it |
| `hint(text)`, `toast(msg)` | the how-to line on the stage, and a 2 s message |
| `tools(groups, activeId, onChange)` | a tool bar on the stage: groups of `{ id, label, title, action }` |
| `setOrbitLeft(on)` | turn off orbiting on the left button while a painting or dragging tool is active |
| `setInfo({ idea, real, tries })` | change the panel text when the scene's state changes |
| `ui.section`, `ui.seg`, `ui.slider`, `ui.buttons`, `ui.note`, `ui.out`, `ui.chart` | panel controls and result areas |
| `lesson`, `stage` | the study entry and the stage element |

Text that tells people to click goes through `tapify`, which says "tap" on touch screens. `ctx.hint`, `ctx.banner`,
`ctx.toast`, `ui.note`, coach labels and the panel's `idea` and `tries` already do this.

## Labels

`G3.label(text, opts)` returns an `Object3D`. Its position is the **anchor**: put it exactly on the feature it names
(the centre of a part, the point a force acts on, a joint) and never offset it by hand. The label itself is an HTML
card in `#labels`, laid out by `App` after each frame:

1. Every 5 frames (8 on touch screens), the scene is rendered white-on-black into a target at 1/6 of the stage size.
   A summed-area table of that silhouette answers "how much geometry is under this box?" in constant time.
2. For each label, 97 candidate spots are scored: on the anchor, then 16 directions at each of 6 distances. The score is the
   distance, plus the geometry under the card, plus overlap with cards already placed and with the stage controls
   (`#tools`, `#banner`, `#hint`, `#viewbtn`). Any overlap at all adds a flat penalty, so a clean spot always wins
   when one exists.
3. The card glides to the best spot; a card keeps its spot unless a new one is clearly better. A leader line joins
   it to its anchor once it has moved off it.

Options: `size`, `color`, `bg: false` (no card), `free: true` (no leader), `pin: true` (never moved), and
`coach: true` for the one dark "click here" card with a pulsing ring (other cards keep off the ring). See-through parts
(opacity below 0.5) are left out of the silhouette, unless they set `userData.mask = true` because labels must still
keep off them. Floors set `userData.noMask`. Keep labels short (28 characters or fewer) and few (6 or fewer visible).

## Geometry rules

These keep every view honest. Each study was checked against them; [KNOWN-ISSUES.md](KNOWN-ISSUES.md) lists the
places that still fall short.

- **No unintended overlaps.** Parts only touch or pass through each other where they really would: a shaft in its
  bore, a pin in its hole, teeth in mesh. Everything else has visible clearance or sits on what supports it.
- **One kinematic state.** Every moving part is placed each frame from the same state (joint angles, a travel), so
  links stay joined in every position. Links and blades are rods placed between their joints with `G3.placeRod`.
- **Arrows land on what they act on.** An arrow's tip sits on the surface or centre point it loads:
  `G3.setArrow(a, target - dir * len, dir, len)`.
- **X-ray shells for insides.** A housing that would hide the mechanism is drawn see-through (about 0.4 opacity, no
  depth write, no shadow) with `userData.mask = true`.
- **Frame the whole thing.** `ctx.frame` fits the mechanism in every configuration, with margin. Models fit in about a
  12-unit box.
- **No per-frame allocation.** Mutate positions and reuse vectors; if a control changes the topology, rebuild the
  group and dispose the old one.

## Layout and mobile

- **Wide screens:** the 3D stage on the left, the panel on the right.
- **Portrait up to 860 px:** the stage stacks above the panel at `min(54dvh, 118vw)`, and the panel scrolls below it.
- **Short landscape (520 px high or less):** a slimmer top bar and a side panel of `min(340px, 44vw)`.
- **Stages narrower than 700 px** (a container query on `#stage`): the tool bar sits at the top; the banner becomes
  a band along the bottom and hides the hint; ⟲ shrinks to an icon; toasts sit above the banner; label cards shrink
  (`--labk: 0.88`).
- **Touch (`pointer: coarse`):** larger slider thumbs, buttons and tabs; "tap" wording; pixel ratio capped at 1.75;
  a 1024 px shadow map; the label silhouette refreshed less often; a 10 px tap tolerance.
- **Phones up to 600 px:** a tighter home page: smaller hero type, the "Start with" picker at full width, and the
  hero figure hidden.
- **Any narrow stage:** `ctx.frame` pulls the camera back so the whole model stays in view.

## Build and checks

- `python3 scripts/build.py` writes `index.html`; `--check` fails if the committed `index.html` is stale.
- `python3 scripts/unpack.py page.html` splits a built page back into `src/` and `vendor/` and checks that the
  build gives back the same page; `--compare a.html b.html` names the parts that differ.
- `node --test tests/math.test.js` unit-tests the math core.
- `tests/console-smoke.js`, pasted into the browser console, opens every study and practice model and reports errors.
- CI (`.github/workflows/check.yml`) runs the build check, `node --check` on every script, and the unit tests.
