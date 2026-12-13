/* =====================================================================
   Presets: real-world machine examples for the Constraint Lab and the
   Load-Path Lab.  Units: Constraint Lab 1 unit = 100 mm.
   Load-Path Lab grid: 24 x 14 cells, 25 mm cells, 25 mm thick.
   ===================================================================== */
const PRESETS = (function () {
  'use strict';
  const S2 = Math.SQRT1_2;
  const unit = (a) => { const n = Math.hypot(a[0], a[1], a[2]); return [a[0] / n, a[1] / n, a[2] / n]; };

  // ---- helpers for constraint presets
  function vgroove(angDeg, R, yBall, rBall, tag) { // radial V-groove under a ball
    const a = angDeg * Math.PI / 180, c = Math.cos(a), s = Math.sin(a);
    const t = [-s, 0, c], b = [R * c, yBall, R * s];
    return [1, -1].map((sg) => { const u = unit([t[0] * sg, 1, t[2] * sg]); return { p: [b[0] - u[0] * rBall, b[1] - u[1] * rBall, b[2] - u[2] * rBall], u, len: 1.1, tag }; });
  }

  const constraint = [
    {
      id: 'fixture321', name: '3-2-1 fixture locating', tag: 'Exact', see: 0.4, // see-through block: the locators under, behind and beside it stay in view
      body: { parts: [{ type: 'box', size: [3, 1, 2], pos: [0, 2.0, 0] }], center: [0, 2.0, 0] },
      cons: [
        { p: [-1.2, 1.5, -0.7], u: [0, 1, 0] }, { p: [1.2, 1.5, -0.7], u: [0, 1, 0] }, { p: [0, 1.5, 0.7], u: [0, 1, 0] },
        { p: [-1.0, 2.0, -1], u: [0, 0, 1] }, { p: [1.0, 2.0, -1], u: [0, 0, 1] },
        { p: [-1.5, 2.0, 0], u: [1, 0, 0] }],
      goal: { dof: 0, red: 0, text: 'Fully locate the part (0 DOF) with zero redundant constraints.' },
      real: 'Machining fixtures, CMM part set-ups, assembly jigs. Three pins under the primary face, two against the secondary, one against the tertiary.',
      lesson: 'Six independent constraints remove all six freedoms. Every locator is touching for a reason, and none of them fight each other. Each locator is a <b>constraint line</b>: it stops motion only along its own line.',
      tries: ['Delete the side locator (C6). One translation appears: T1 along X.', 'Delete one back locator instead. Now a rotation R1 appears, and its axis passes through the point where the two remaining lines cross (Blanding\'s rule).', 'Add a 4th pin underneath. The status turns <i>over-constrained</i>. Switch on misfit to see the pins fight.']
    },
    {
      id: 'table4', name: 'Four-legged table (wobble)', tag: 'Over + Under',
      body: { parts: [{ type: 'box', size: [3, 0.2, 2], pos: [0, 1.7, 0] }], center: [0, 1.7, 0] },
      cons: [[-1.3, -0.8], [1.3, -0.8], [1.3, 0.8], [-1.3, 0.8]].map(([x, z]) => ({ p: [x, 1.6, z], u: [0, 1, 0], len: 1.5 })),
      goal: { dof: 0, red: 0, text: 'Make the tabletop exactly constrained: 0 DOF and 0 redundant.' },
      real: 'Restaurant tables wobble because four legs can only touch a floor that isn\'t flat if something bends. Three-legged stools never rock. Surveying tripods and machine levelling feet use the same idea.',
      lesson: 'Four vertical legs only control 3 freedoms (lift, pitch, roll). The 4th leg is <b>redundant</b>, and it either rocks or fights. At the same time the top can still slide in X and Z and spin about Y, so it is over- and under-constrained at once.',
      tries: ['Turn on misfit and make one leg 0.1 mm short. Watch the diagonal leg pairs load against each other.', 'Delete one leg. Redundancy drops to 0.', 'Add constraints in X/Z (use the axis buttons) until DOF = 0. Avoid making all three horizontal lines meet at one point.']
    },
    {
      id: 'kelvin', name: 'Kelvin coupling (3 balls, 3 vees)', tag: 'Exact', see: 0.4, // see-through plate: the six contacts sit under it
      body: { parts: [{ type: 'cyl', r: 1.6, len: 0.3, axis: 'y', pos: [0, 1.5, 0] },
        ...[90, 210, 330].map((d) => ({ type: 'sphere', r: 0.18, pos: [1.2 * Math.cos(d * Math.PI / 180), 1.2, 1.2 * Math.sin(d * Math.PI / 180)] }))], center: [0, 1.4, 0] },
      cons: [].concat(vgroove(90, 1.2, 1.2, 0.18), vgroove(210, 1.2, 1.2, 0.18), vgroove(330, 1.2, 1.2, 0.18)),
      goal: { dof: 0, red: 0, text: 'Six contacts, six freedoms removed, and it repeats to under a micron.' },
      real: 'Optical mirror mounts, CMM probe-head change racks, quick-change pallets, telescope segment supports, and wafer-handling end-effectors.',
      lesson: 'Each ball sitting in a V-groove makes <b>two</b> contacts, so three balls make six. The contact lines pass through each ball centre. Because the grooves point toward the centre, no rotation axis can cross all six lines, which gives DOF = 0 with nothing redundant. Lift it off and put it back, and it returns to the same place.',
      tries: ['Delete one contact. A freedom appears, and the animation shows how the plate can move.', 'Compare with the 4-ball coupling preset. Its two extra contacts are redundant.']
    },
    {
      id: 'kelvin4', name: '4 balls in 4 vees (over-constrained)', tag: 'Over', see: 0.4,
      body: { parts: [{ type: 'box', size: [2.6, 0.3, 2.6], pos: [0, 1.5, 0] },
        ...[45, 135, 225, 315].map((d) => ({ type: 'sphere', r: 0.18, pos: [1.2 * Math.cos(d * Math.PI / 180), 1.2, 1.2 * Math.sin(d * Math.PI / 180)] }))], center: [0, 1.4, 0] },
      cons: [].concat(...[45, 135, 225, 315].map((d) => vgroove(d, 1.2, 1.2, 0.18))),
      goal: { dof: 0, red: 0, text: 'Remove contacts until it is exactly constrained again.' },
      real: 'This is what happens when a designer adds a 4th locating ball "for stability". Unless the grooves are perfect, one ball lifts or the plate is strained. Elastic averaging (many compliant contacts, like LEGO studs or curvic couplings) is the deliberate alternative.',
      lesson: 'Eight contacts but only rank 6, so <b>2 redundant</b>. Any manufacturing error must be absorbed by strain, so the contact forces depend on tolerances instead of on your design.',
      tries: ['Set misfit to "random tolerance" and re-roll a few times. Forces appear even with zero external load.', 'Delete both contacts of one ball. Is it exact now?']
    },
    {
      id: 'shaftFF', name: 'Shaft on two fixed bearings', tag: 'Over',
      body: { parts: [{ type: 'cyl', r: 0.25, len: 5, axis: 'x', pos: [0, 2, 0] }, { type: 'cyl', r: 0.45, len: 0.15, axis: 'x', pos: [0.9, 2, 0] }], center: [0, 2, 0] },
      decor: [{ type: 'housing', x: -2, r: 1.34 }, { type: 'housing', x: 2, r: 1.34 }],
      cons: [
        { p: [-2, 1.75, 0], u: [0, 1, 0], tag: 'L-radial' }, { p: [-2, 2, -0.25], u: [0, 0, 1], tag: 'L-radial' },
        { p: [2, 1.75, 0], u: [0, 1, 0], tag: 'R-radial' }, { p: [2, 2, -0.25], u: [0, 0, 1], tag: 'R-radial' },
        { p: [-2.5, 2, 0], u: [1, 0, 0], tag: 'L-axial' }, { p: [2.5, 2, 0], u: [-1, 0, 0], tag: 'R-axial' }],
      goal: { dof: 1, red: 0, free: [{ rot: [1, 0, 0], at: [0, 2, 0] }], text: 'The shaft must spin (1 DOF about its axis) with no redundant constraints.' },
      real: 'Motor and gearbox shafts, pump shafts, machine-tool spindles. If both bearings are clamped axially, a 20 °C rise in a steel shaft inside an aluminium housing builds kilonewtons of axial load. That load can overload the bearings, and on long shafts it can even buckle them.',
      lesson: 'Both bearings stop axial motion along the <b>same line</b>, so one of those constraints is redundant. Thermal growth then has nowhere to go. The cure is a <b>fixed–floating</b> arrangement: one bearing locates axially and the other is free to slide.',
      tries: ['Set misfit to "thermal" and drag ΔT. Read the axial force.', 'Delete one axial constraint (C5 or C6). The force drops to zero at any ΔT.']
    },
    {
      id: 'shaftFL', name: 'Shaft: fixed–floating bearings', tag: 'Exact',
      body: { parts: [{ type: 'cyl', r: 0.25, len: 5, axis: 'x', pos: [0, 2, 0] }, { type: 'cyl', r: 0.45, len: 0.15, axis: 'x', pos: [0.9, 2, 0] }], center: [0, 2, 0] },
      decor: [{ type: 'housing', x: -2, r: 1.34 }, { type: 'housing', x: 2, r: 1.34 }],
      cons: [
        { p: [-2, 1.75, 0], u: [0, 1, 0] }, { p: [-2, 2, -0.25], u: [0, 0, 1] },
        { p: [2, 1.75, 0], u: [0, 1, 0] }, { p: [2, 2, -0.25], u: [0, 0, 1] },
        { p: [-2.5, 2, 0], u: [1, 0, 0] }],
      goal: { dof: 1, red: 0, free: [{ rot: [1, 0, 0], at: [0, 2, 0] }], text: 'Spin freely, located exactly: 5 constraints for 1 DOF.' },
      real: 'The standard bearing arrangement in nearly every gearbox: a locating bearing (e.g. a deep-groove ball bearing clamped in its housing) plus a non-locating bearing (e.g. a cylindrical roller bearing, or a ball bearing with a sliding fit).',
      lesson: '6 − 1 = 5 constraints leave exactly the spin freedom. Thermal growth just slides the floating end, and no force builds up. This is <b>exact constraint</b> applied to rotating machinery.',
      tries: ['Turn on thermal misfit. The force stays at 0 N at any ΔT.', 'Delete a radial constraint. The shaft can now tilt, which is a new rotation about an axis through the far bearing.']
    },
    {
      id: 'door', name: 'Door on two hinges', tag: 'Over',
      // hinge knuckles sit just outside the door edge, so each hinge's three rods meet at its knuckle, clear of the door leaf
      body: { parts: [{ type: 'box', size: [0.12, 3, 1.6], pos: [0.06, 1.75, 0] },
        { type: 'cyl', r: 0.09, len: 0.5, axis: 'y', pos: [-0.06, 0.6, -0.86] }, { type: 'cyl', r: 0.09, len: 0.5, axis: 'y', pos: [-0.06, 2.9, -0.86] }], center: [0.06, 1.75, 0] }, // r 0.09: each knuckle meets the leaf's corner, no gap
      cons: [
        { p: [-0.06, 0.6, -0.86], u: [1, 0, 0] }, { p: [-0.06, 0.6, -0.86], u: [0, 0, 1] }, { p: [-0.06, 0.35, -0.86], u: [0, 1, 0] },
        { p: [-0.06, 2.9, -0.86], u: [1, 0, 0] }, { p: [-0.06, 2.9, -0.86], u: [0, 0, 1] }, { p: [-0.06, 3.15, -0.86], u: [0, -1, 0] }].map((c) => ({ ...c, len: 1.0 })),
      misfitAt: 2, cam: { pos: [5.26, 5.15, -6.8], target: [0.06, 1.55, 0] }, // seen from the hinge side: from the other side the leaf hides the X rods (C1, C4)
      goal: { dof: 1, red: 0, free: [{ rot: [0, 1, 0], at: [-0.06, 1.75, -0.86] }], text: 'Let the door swing (1 DOF) without hinges that fight.' },
      real: 'Doors bind and hinges squeak or wear out when two hinge pins are not perfectly co-axial. Lift-off hinges carry the weight on one knuckle, and cabinet hinges use slotted adjustment for this reason.',
      lesson: 'Each hinge pin acts like a ball joint (3 constraints). Two of them give 6 constraints but only rank 5, because both vertical constraints lie on the hinge axis. That redundancy means any misalignment is taken up as strain in the pins.',
      tries: ['Random-tolerance misfit: the vertical (weight-bearing) pair fights.', 'Delete one vertical constraint (C3 or C6). Now it is exact, and only one hinge carries the weight.']
    },
    {
      id: 'veeflat', name: 'Vee-and-flat linear slide', tag: 'Exact',
      body: { parts: [{ type: 'box', size: [2.4, 0.4, 1.8], pos: [0, 1.8, 0] }], center: [0, 1.8, 0] },
      // ground: a 90° vee groove whose walls face the vee pads (each rod meets its wall square on) and a flat way under the flat pad
      decor: [{ type: 'vblock', z: -0.6, bottom: 0.469, rim: 1.15 }, { type: 'flat', z: 0.6, top: 1.15, bottom: 0.31, w: 0.3 }],
      cam: { pos: [4.4, 2.9, 6.9], target: [0, 1.25, 0] },
      cons: [
        { p: [-0.8, 1.6, -0.6], u: [0, S2, S2] }, { p: [-0.8, 1.6, -0.6], u: [0, S2, -S2] },
        { p: [0.8, 1.6, -0.6], u: [0, S2, S2] }, { p: [0.8, 1.6, -0.6], u: [0, S2, -S2] },
        { p: [0, 1.6, 0.6], u: [0, 1, 0] }].map((c) => ({ ...c, len: 1.1 })),
      goal: { dof: 1, red: 0, free: [{ trans: [1, 0, 0] }], text: 'Slide along X only: 5 constraints, 1 DOF.' },
      real: 'Classic lathe and surface-grinder ways (vee on one side, flat on the other), precision instrument stages, and Blanding-style optical slides. Gravity or a spring provides the preload that keeps all five contacts touching.',
      lesson: 'Two pads on the vee give 4 constraints (they stop lateral motion, lift, pitch and yaw). One pad on the flat stops roll. Nothing is redundant, so a rail that is slightly bent or warm cannot bind the slide. It just follows.',
      tries: ['Delete the flat pad (C5). The carriage can now roll about the vee: see R1.', 'Add a second flat pad. The slide is now over-constrained.']
    },
    {
      id: 'guide4', name: '4-block linear-guide carriage', tag: 'Over',
      body: { parts: [{ type: 'box', size: [2.4, 0.3, 1.8], pos: [0, 1.9, 0] }], center: [0, 1.9, 0] },
      decor: [{ type: 'rail', z: -0.6, kind: 'profile' }, { type: 'rail', z: 0.6, kind: 'profile' }],
      cons: (function () { const out = []; for (const x of [-0.8, 0.8]) for (const z of [-0.6, 0.6]) { out.push({ p: [x, 1.75, z], u: [0, 1, 0], len: 1.2 }); out.push({ p: [x, 1.86, z < 0 ? -0.9 : 0.9], u: [0, 0, z < 0 ? 1 : -1], len: 0.9 }); } return out; })(), // side rods start on the side faces, clear of the plate
      goal: { dof: 1, red: 0, free: [{ trans: [1, 0, 0] }], text: 'Can you find which 5 of these 8 lines a designer actually needs?' },
      real: 'Nearly every CNC router, 3D printer and pick-and-place uses two profile rails with four blocks. It works because the blocks are compliant and preloaded, and because the rails are carefully aligned. If the rails are misaligned the carriage binds, motor current rises and the blocks wear early.',
      lesson: 'Even counting only 2 constraints per block (real blocks also resist moments), 8 constraints give rank 5, so <b>3 are redundant</b>. This is deliberate <b>elastic averaging</b>: stiffness and load capacity are bought at the cost of strict alignment requirements.',
      tries: ['Use random-tolerance misfit to see the internal forces 10 µm of rail misalignment can create.', 'Delete constraints until it is exact. Compare your answer with the vee-and-flat preset.']
    },
    {
      id: 'roller', name: 'Self-steering web roller', tag: 'Intentional DOF',
      body: { parts: [{ type: 'cyl', r: 0.35, len: 4, axis: 'x', pos: [0, 2, 0] }, { type: 'sphere', r: 0.16, pos: [-2.1, 2, 0] }, { type: 'cyl', r: 0.06, len: 0.2, axis: 'x', pos: [2.05, 2, 0] }], center: [0, 2, 0] },
      cons: [
        { p: [-2.1, 2, 0], u: [0, 1, 0], len: 1.3 }, { p: [-2.1, 2, 0], u: [0, 0, 1], len: 1.3 }, { p: [-2.1, 2, 0], u: [1, 0, 0], len: 1.0 },
        { p: [2.1, 2, 0], u: [0, 1, 0], len: 1.3 }],
      goal: { dof: 2, red: 0, free: [{ rot: [1, 0, 0], at: [0, 2, 0] }, { rot: [0, 1, 0], at: [-2.1, 2, 0] }], text: 'Keep exactly two freedoms: spin, plus steering about a vertical axis through the ball.' },
      real: 'Film, paper, battery-foil and textile web lines. A roller that is free to steer lets the moving web centre itself instead of wrinkling. Blanding developed many of these exact-constraint designs for web handling at Kodak.',
      lesson: 'A ball joint (3 constraints meeting at a point) plus one vertical link leaves 2 freedoms. Both rotation axes pass through the ball centre, and each one crosses every constraint line (<b>Blanding\'s rule</b>). Freedom is something you design in, not just something left over.',
      tries: ['Add a horizontal Z constraint at the right end. Steering is lost, and you have the fixed–floating shaft again.', 'Animate R2 to watch the roller steer.']
    },
    {
      id: 'blank', name: 'Challenge: build a slide from scratch', tag: 'Challenge',
      body: { parts: [{ type: 'box', size: [2.4, 0.8, 1.6], pos: [0, 2, 0] }], center: [0, 2, 0] },
      cons: [],
      goal: { dof: 1, red: 0, free: [{ trans: [1, 0, 0] }], text: 'Constrain the block so it can ONLY translate along X. You need exactly 5 constraints.' },
      real: 'This is the core of every linear stage, drawer slide, and machine axis.',
      lesson: 'Click <b>Add</b>, pick a direction, then click a face of the block. A rotation is only free if its axis crosses every constraint line, so place constraints so that no such axis survives, except the translation along X.',
      tries: ['Hint: lines along Y and Z only. Two Z lines at different X positions stop yaw. Three Y lines not on one line stop pitch and roll.']
    }
  ];

  /* ---------------- Load-path presets (ASCII maps, top row first) -------------
     '.' empty   '#' solid   'G' ground   'x' keep-out (work zone)
     wedges: 'L' = ◣  'J' = ◢  'F' = ◤  '7' = ◥                                    */
  const lp = [
    {
      id: 'cframe', name: 'C-frame press (open throat)',
      map: [
        '........................',
        '.##############.........',
        '.##############.........',
        '.##############.........',
        '.####..xxxxxxxxx........',
        '.####..xxxxxxxxx........',
        '.####..xxxxxxxxx........',
        '.####..xxxxxxxxx........',
        '.####..xxxxxxxxx........',
        '.##############.........',
        '.##############.........',
        '.##############.........',
        '.GGGG...................',
        '........................'],
      loads: [{ i: 13, j: 10, dir: 'up' }, { i: 13, j: 5, dir: 'down' }],
      goal: { type: 'stiff', ratio: 2.5, budget: 20, text: 'Make the structural loop ≥ 2.5× stiffer while adding ≤ 20 blocks. Keep the hatched work zone clear.' },
      real: 'Gap-frame punch presses, bench drill presses, C-clamps, knee mills, and the cantilever arm of bed-slinger 3D printers.',
      lesson: 'The punch force flows from the tool, up the arm, down the column and out along the bed to the work. That path is the <b>structural loop</b>. Because the loop is long and open, the throat "yawns", and the tool tilts as well as moves.',
      tries: ['Look at the force-flow lines: the column is in bending, and the tension (red) and compression (blue) sides are clear.', 'Put material where the stress is high and remove it where it is blue-grey and idle. Gussets in the inner corners help a lot.']
    },
    {
      id: 'oframe', name: 'O-frame press (closed loop)',
      map: [
        '........................',
        '.######################.',
        '.######################.',
        '.######################.',
        '.####xxxxxxxxxxxxxx####.',
        '.####xxxxxxxxxxxxxx####.',
        '.####xxxxxxxxxxxxxx####.',
        '.####xxxxxxxxxxxxxx####.',
        '.####xxxxxxxxxxxxxx####.',
        '.######################.',
        '.######################.',
        '.######################.',
        '.GGGG..............GGGG.',
        '........................'],
      loads: [{ i: 12, j: 10, dir: 'up' }, { i: 12, j: 5, dir: 'down' }],
      compareWith: 'cframe',
      goal: null,
      real: 'Straight-side stamping presses, H-frame hydraulic presses, bridge-type CMMs, double-column (gantry) mills, and tensile-test frames.',
      lesson: 'Closing the loop splits the force between two short paths and turns column bending into simple tension. Compare its loop stiffness and mass with the C-frame. The trade-off is <b>access</b>: you cannot feed a wide sheet through it from the side.',
      tries: ['Cut one column (erase a full row of it) and watch the stiffness collapse to C-frame levels.']
    },
    {
      id: 'bracket', name: 'Shelf bracket: triangulate it',
      map: [
        '........................',
        'GG......................',
        'GG#################.....',
        'GG#################.....',
        'GG......................',
        'GG......................',
        'GG......................',
        'GG......................',
        'GG......................',
        'GG......................',
        'GG......................',
        'GG......................',
        'GG......................',
        '........................'],
      loads: [{ i: 19, j: 12, dir: 'down' }],
      goal: { type: 'stiff', ratio: 3.3, budget: 20, text: 'Cut tip deflection by 70% (≥ 3.3× stiffer) using ≤ 20 extra blocks.' },
      real: 'Shelf and wall brackets, jib cranes, machine-tool arms, bicycle frames, roof trusses: a triangle cannot change shape unless a side changes length.',
      lesson: 'A plain cantilever carries load in <b>bending</b>, which is the least efficient path. A diagonal strut turns bending into <b>tension and compression</b>, so the same material works far harder. To control something, span several characteristic dimensions (Saint-Venant).',
      tries: ['Build a diagonal strut from low on the wall up to near the tip. Use wedges (◤ ◥ ◣ ◢) to smooth the stair-steps.', 'Compare a strut that ends near the wall with one that reaches near the tip.']
    },
    {
      id: 'holes', name: 'Lightening holes: where to drill?',
      map: [
        '........................',
        'GG......................',
        'GG......................',
        'GG......................',
        'GG######################',
        'GG######################',
        'GG######################',
        'GG######################',
        'GG######################',
        'GG######################',
        'GG......................',
        'GG......................',
        'GG......................',
        '........................'],
      loads: [{ i: 24, j: 10, dir: 'down' }],
      goal: { type: 'lighten', remove: 16, keep: 0.85, text: 'Remove ≥ 16 blocks while keeping ≥ 85% of the stiffness.' },
      real: 'Aircraft ribs and spars, ribbed machine-tool castings, robot arms, and race-car uprights: designers drill holes where the material does little work.',
      lesson: 'In bending, the top and bottom fibres do most of the work and the material near the <b>neutral axis</b> (the middle) carries little. That is the parallel-axis theorem: stiffness grows with the <i>square</i> of the distance from the neutral axis.',
      tries: ['Erase a few separate 2×2 holes along the middle rows. Then undo, and erase the same number from the top row instead.']
    },
    {
      id: 'stvenant', name: "Saint-Venant: how far does a load reach?",
      map: [
        '........................',
        '.........######.........',
        '.........######.........',
        '.........######.........',
        '.........######.........',
        '.........######.........',
        '.........######.........',
        '.........######.........',
        '.........######.........',
        '.........######.........',
        '.........######.........',
        '.........######.........',
        '.........######.........',
        '.........GGGGGG.........'],
      loads: [{ i: 12, j: 13, dir: 'down' }],
      goal: null, stvenant: true,
      real: 'Bolts placed too close to a bearing bore distort it. Keep about 3 plate thicknesses away. Strain gauges belong away from load points, and clamp pads should sit several characteristic lengths from a precision surface.',
      lesson: 'Right under a point load the stress is highly concentrated. About <b>one width</b> below it the stress is almost uniform: the local details have "averaged out". Saint-Venant suggests 3–5 characteristic dimensions to stop feeling local effects.',
      tries: ['Watch the non-uniformity chart in the panel drop toward 1.0 as you move down the column.', 'Move the load to the column edge with the Load tool. Does the far-field change?']
    },
    {
      id: 'lbracket', name: 'L-bracket: the re-entrant corner',
      map: [
        '........................',
        '...##...................',
        '...##...................',
        '...##...................',
        '...##...................',
        '...##...................',
        '...##...................',
        '...##...................',
        '...##...................',
        '...##...................',
        '...###########..........',
        '...###########..........',
        '...GGGGGGGGGGG..........',
        '........................'],
      loads: [{ i: 5, j: 13, dir: 'right' }],
      goal: { type: 'stress', ratio: 0.7, budget: 6, text: 'Cut the peak stress by ≥ 30% using ≤ 6 blocks (wedges count ½).' },
      real: 'Welded brackets, sheet-metal bends, keyways and shaft shoulders. Fatigue cracks start at sharp inside corners, which is why drawings call for fillet radii and gussets.',
      lesson: 'Force-flow lines have to turn the corner. At a sharp inside corner they crowd together, and that crowding is a <b>stress concentration</b>. A fillet or gusset lets the flow turn gradually.',
      tries: ['Find the red hot-spot. Is it where you expected?', 'Place one ◣ wedge in the inside corner, then try a solid block plus two wedges.']
    },
    {
      id: 'bridge', name: 'Bridge challenge (block budget)',
      map: [
        '........................',
        '........................',
        '........................',
        '........................',
        '........................',
        '........................',
        '........................',
        '########################',
        'GGG..................GGG',
        'GGG..................GGG',
        'GGG..................GGG',
        'GGG..................GGG',
        'GGG..................GGG',
        'GGG..................GGG'],
      loads: [{ i: 12, j: 7, dir: 'down' }],
      goal: { type: 'stiff', ratio: 10, budget: 40, text: 'Make the deck ≥ 10× stiffer at mid-span using ≤ 40 extra blocks.' },
      real: 'Truss, arch and girder bridges, gantry beams and crane bridges all face the same question: depth is cheap and material is expensive.',
      lesson: 'Material the force-flow bars avoid is dead weight. Every block should be on a load path.',
      tries: ['Try an arch below the deck, then a truss above it. Which is more efficient?', 'Remove one diagonal from your truss: does it become a mechanism?']
    },
    {
      id: 'sandbox', name: 'Sandbox: free build',
      map: [
        '........................',
        '........................',
        '........................',
        '........................',
        '........................',
        '........................',
        '..........####..........',
        '..........####..........',
        '..........####..........',
        '..........####..........',
        '..........####..........',
        '..........####..........',
        '..........####..........',
        'GGGGGGGGGGGGGGGGGGGGGGGG'],
      loads: [{ i: 14, j: 8, dir: 'left' }],
      goal: null,
      real: 'Sketch anything: a robot arm, a lathe bed cross-section, a gantry upright.',
      lesson: 'Build with blocks and wedges, ground it, load it, and read the force flow. Use Ground blocks for supports.',
      tries: []
    }
  ];

  const CH = { '.': 0, '#': 1, '7': 2, 'F': 3, 'L': 4, 'J': 5, 'G': 6, 'x': 0 };
  function decodeMap(map, nx, ny) {
    const cells = new Int8Array(nx * ny), keepout = new Uint8Array(nx * ny);
    for (let r = 0; r < ny; r++) { const row = map[r] || ''; const j = ny - 1 - r;
      for (let i = 0; i < nx; i++) { const ch = row[i] || '.'; cells[j * nx + i] = CH[ch] || 0; if (ch === 'x') keepout[j * nx + i] = 1; } }
    return { cells, keepout };
  }
  return { constraint, lp, decodeMap };
})();
if (typeof module !== 'undefined') module.exports = PRESETS;
