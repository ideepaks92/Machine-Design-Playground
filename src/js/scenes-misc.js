/* =====================================================================
   Smaller animated lessons
   ===================================================================== */
const V = (x, y, z) => new THREE.Vector3(x, y, z);
function gauss() { let u = 0, v = 0; while (!u) u = Math.random(); while (!v) v = Math.random(); return Math.sqrt(-2 * Math.log(u)) * Math.cos(2 * Math.PI * v); }
function segBeam(len, w, hh, d, color, segs, axis) { // box subdivided along its length for bending
  const g = axis === 'y' ? new THREE.BoxGeometry(w, len, d, 1, segs, 1) : new THREE.BoxGeometry(len, hh, d, segs, 1, 1);
  const m = G3.mesh(g, G3.mat(color, { unique: true })); m.userData.base = g.attributes.position.array.slice(); return m;
}
function miniChart(canvas, draw) { const dpr = window.devicePixelRatio || 1, W = canvas.clientWidth || 300, H = canvas.clientHeight || 120; canvas.width = W * dpr; canvas.height = H * dpr; const g = canvas.getContext('2d'); g.scale(dpr, dpr); g.clearRect(0, 0, W, H); g.font = '11px ui-sans-serif, sans-serif'; draw(g, W, H); }

/* ---------------- Elastic averaging ---------------- */
SCENES.elastic = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 16));
  const basePl = G3.box(6, 0.3, 6, COL.anchor); basePl.position.y = 0.15; W.add(basePl);
  const plate = G3.box(5.6, 0.3, 5.6, COL.body, { transparent: true, opacity: 0.92 }); W.add(plate);
  const postsG = new THREE.Group(); W.add(postsG);
  let N = 3, errs = [], target = { a: 0, b: 0, c: 0 }, cur = { a: 0.6, b: 0, c: 0 }, sigma = 10; const EX = 0.03; // units per µm
  const out = ctx.ui.out();
  ctx.ui.seg('Number of contacts', [3, 4, 9, 16, 36].map((n) => ({ id: String(n), label: n === 3 ? '3 (exact)' : String(n) })), '3', (v) => { N = +v; roll(); });
  ctx.ui.buttons([{ label: 'New random errors', primary: true, onClick: () => roll() }]);
  function pts() { if (N === 3) return [0, 120, 240].map((d) => [2 * Math.cos(d * Math.PI / 180), 2 * Math.sin(d * Math.PI / 180)]); const n = Math.round(Math.sqrt(N)); const P = []; for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) P.push([-2.2 + 4.4 * i / (n - 1), -2.2 + 4.4 * j / (n - 1)]); return P; }
  function roll() {
    const P = pts(); errs = P.map(() => gauss() * sigma);
    // least-squares plane z = a + b x + c y
    let S = [[0, 0, 0], [0, 0, 0], [0, 0, 0]], r = [0, 0, 0];
    P.forEach(([x, y], i) => { const v = [1, x, y]; for (let a = 0; a < 3; a++) { r[a] += v[a] * errs[i]; for (let b = 0; b < 3; b++) S[a][b] += v[a] * v[b]; } });
    const sol = solve3(S, r); target = { a: sol[0], b: sol[1], c: sol[2] }; cur.a += 0.5;
    postsG.clear();
    P.forEach(([x, y], i) => { const g = new THREE.Group(); const sp = G3.rod(N > 16 ? 0.07 : 0.1, errs[i] > 0 ? 0xf87171 : 0x60a5fa); g.add(sp); const cap = G3.cyl(N > 16 ? 0.12 : 0.17, 0.08, errs[i] > 0 ? COL.hot : COL.accent, null, { unique: true }); g.add(cap); g.userData = { x, y, e: errs[i], sp, cap }; postsG.add(g); });
    const resid = P.map(([x, y], i) => errs[i] - (target.a + target.b * x + target.c * y));
    const spread = Math.max(0, ...resid.map(Math.abs)) * 20; // k = 20 N/µm
    out.innerHTML = `<div class="sub">Plate height error at the centre (this trial)</div><div class="big">${fmt(Math.abs(target.a), 1)} µm</div>
      <div class="sub">each contact on its own has ±${sigma} µm error (1σ)</div>
      <div class="stats" style="margin-top:8px"><div class="stat"><div class="v">${fmt(sigma / Math.sqrt(N), 1)} µm</div><div class="k">expected (σ/√N)</div></div>
      <div class="stat"><div class="v" style="color:${spread > 1 ? 'var(--warn)' : 'var(--good)'}">${spread > 1 ? '± ' + fmtN(spread) : '0 N'}</div><div class="k">contact-force fight</div></div></div>
      <div class="sub" style="margin-top:8px">${N === 3 ? 'Three contacts: exact constraint. The plate simply follows the three tips, with no internal fight.' : `With ${N} compliant contacts the errors <b>average out</b>, but the contacts now push against each other, so the design needs compliance and preload.`}</div>`;
  }
  function solve3(M, b) { const A = M.map((r, i) => [...r, b[i]]); for (let c = 0; c < 3; c++) { let p = c; for (let r = c + 1; r < 3; r++) if (Math.abs(A[r][c]) > Math.abs(A[p][c])) p = r; [A[c], A[p]] = [A[p], A[c]]; for (let r = 0; r < 3; r++) if (r !== c) { const f = A[r][c] / A[c][c]; for (let k = c; k < 4; k++) A[r][k] -= f * A[c][k]; } } return A.map((r, i) => r[3] / r[i]); }
  roll();
  ctx.frame([7, 5.5, 8], [0, 1.2, 0]);
  return {
    update(t, dt) {
      const k = 1 - Math.exp(-dt * 4); cur.a = lerp(cur.a, target.a * EX, k); cur.b = lerp(cur.b, target.b * EX, k); cur.c = lerp(cur.c, target.c * EX, k);
      // a rare extreme roll is shown flattened so the plate's lowest corner stays above the base plate (top 0.3)
      const sv = Math.min(1, 1.2 / Math.max(1e-6, 2.8 * (Math.abs(cur.b) + Math.abs(cur.c)) - cur.a)), pa = cur.a * sv, pb = cur.b * sv, pc = cur.c * sv;
      const y0 = 1.6; plate.position.y = y0 + 0.15 + pa; plate.rotation.set(-pc, 0, pb); // small-angle tilt
      postsG.children.forEach((g) => { const { x, y, e, sp, cap } = g.userData; const top = y0 + pa + pb * x + pc * y; G3.placeRod(sp, V(x, 0.3, y), V(x, top, y)); cap.position.set(x, top - 0.04, y); });
    }
  };
};

/* ---------------- Sections: parallel-axis theorem ---------------- */
SCENES.sections = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 30));
  const wall = G3.box(0.8, 5, 4, COL.anchor); wall.position.set(-0.4, 2.5, 0); W.add(wall);
  const A = Math.PI * 40 * 40 / 4, L = 12, U = 50, Y0 = 2.6; // 1 unit = 50 mm
  const ref = { I: A * A / (4 * Math.PI), J: A * A / (2 * Math.PI) };
  let kind = 'round', size = 80, mode = 'bend', beam = null, props = null;
  const arrow = G3.arrow(COL.load, { r: 0.07, head: 0.4 }); W.add(arrow);
  const twistA = G3.curl(COL.load, 1.3, 0.06); W.add(twistA);
  const tipLab = G3.label('', { size: 0.42 }); W.add(tipLab);
  ctx.ui.seg('Cross-section (all have the same mass)', [{ id: 'round', label: '● Solid' }, { id: 'square', label: '■ Square' }, { id: 'tube', label: '◯ Tube' }, { id: 'slit', label: 'C Slit tube' }, { id: 'box', label: '▢ Box' }, { id: 'ibeam', label: 'I-beam' }], kind, (v) => { kind = v; build(); });
  const sz = ctx.ui.slider({ label: 'Outer size (hollow shapes)', min: 50, max: 120, step: 1, value: size, fmt: (v) => v + ' mm' }, (v) => { size = v; build(); });
  ctx.ui.seg('Load', [{ id: 'bend', label: 'Bend it' }, { id: 'twist', label: 'Twist it' }], mode, (v) => { mode = v; build(); });
  const out = ctx.ui.out();
  function shape(p) {
    const s = new THREE.Shape(), mm = (x) => x / U;
    if (kind === 'round') s.absarc(0, 0, mm(p.D / 2), 0, Math.PI * 2, false);
    else if (kind === 'square') { const b = mm(p.b / 2); s.moveTo(-b, -b); s.lineTo(b, -b); s.lineTo(b, b); s.lineTo(-b, b); s.closePath(); }
    else if (kind === 'tube') { s.absarc(0, 0, mm(p.Do / 2), 0, Math.PI * 2, false); const hp = new THREE.Path(); hp.absarc(0, 0, mm(p.Di / 2), 0, Math.PI * 2, true); s.holes.push(hp); }
    else if (kind === 'slit') { const Ro = mm(p.Do / 2), Ri = mm(p.Di / 2), g = Math.asin(Math.min(0.5, mm(2.5) / Ri)); const a0 = Math.PI / 2 + g, a1 = Math.PI / 2 + 2 * Math.PI - g; s.absarc(0, 0, Ro, a0, a1, false); s.absarc(0, 0, Ri, a1, a0, true); s.closePath(); }
    else if (kind === 'box') { const b = mm(p.b / 2), bi = mm(p.bi / 2); s.moveTo(-b, -b); s.lineTo(b, -b); s.lineTo(b, b); s.lineTo(-b, b); s.closePath(); const hp = new THREE.Path(); hp.moveTo(-bi, -bi); hp.lineTo(-bi, bi); hp.lineTo(bi, bi); hp.lineTo(bi, -bi); hp.closePath(); s.holes.push(hp); }
    else { const hh = mm(p.h / 2), bf = mm(p.bf / 2), t = mm(p.t), tw = t / 2; const P = [[-bf, -hh], [bf, -hh], [bf, -hh + t], [tw, -hh + t], [tw, hh - t], [bf, hh - t], [bf, hh], [-bf, hh], [-bf, hh - t], [-tw, hh - t], [-tw, -hh + t], [-bf, -hh + t]]; s.moveTo(...P[0]); P.slice(1).forEach((q) => s.lineTo(...q)); s.closePath(); }
    return s;
  }
  function build() {
    sz.enable(kind !== 'round' && kind !== 'square');
    props = MD.sectionProps(kind, size, A);
    if (!props.ok) { props = MD.sectionProps(kind, 120, A); }
    if (beam) { W.remove(beam); beam.geometry.dispose(); }
    const g = new THREE.ExtrudeGeometry(shape(props), { depth: L, steps: 60, bevelEnabled: false, curveSegments: 40 });
    g.rotateY(Math.PI / 2); // extrusion axis -> +X
    g.computeBoundingBox();
    beam = G3.mesh(g, G3.mat(COL.steel, { metalness: 0.35, roughness: 0.4, unique: true })); beam.position.y = Y0; beam.userData.base = g.attributes.position.array.slice(); W.add(beam);
    beam.userData.top = g.boundingBox.max.y; // height of the top face above the beam axis (the load lands there)
    const rb = ref.I / props.I, rt = ref.J / props.J;
    out.innerHTML = `
      <div class="lbl"><span>Bending stiffness vs solid round</span><b>×${fmt(props.I / ref.I, 2)}</b></div><div class="bar"><div style="width:${clamp(props.I / ref.I / 12 * 100, 2, 100)}%"></div></div>
      <div class="lbl"><span>Twisting stiffness vs solid round</span><b style="color:${props.J / ref.J < 0.2 ? 'var(--bad)' : 'inherit'}">×${fmt(props.J / ref.J, props.J / ref.J < 0.1 ? 3 : 2)}</b></div><div class="bar"><div style="width:${clamp(props.J / ref.J / 12 * 100, 1, 100)}%;background:${props.J / ref.J < 0.2 ? 'var(--bad)' : 'var(--rot)'}"></div></div>
      <div class="sub">Same steel, same mass (${fmt(A * 7.85e-3, 1)} kg/m). 600 mm cantilever: tip deflection under 500 N is <b>${fmt(500 * 600 ** 3 / (3 * 200000 * props.I), 2)} mm</b>, twist under 50 N·m is <b>${fmt(50000 * 600 / (77000 * props.J) * 180 / Math.PI, 2)}°</b>.</div>
      ${kind === 'slit' ? '<div class="sub" style="margin-top:6px;color:var(--bad)"><b>One thin slit</b> leaves bending almost unchanged but destroys torsional stiffness. Open sections cannot carry shear flow around the loop.</div>' : ''}`;
    beam.userData.vis = { bend: clamp(0.35 * rb, 0.02, 3.2), twist: clamp((10 * Math.PI / 180) * rt, 0.01, Math.PI * 0.85) };
    G3.setLabel(tipLab, mode === 'bend' ? `×${fmt(props.I / ref.I, 1)} stiff` : `×${fmt(props.J / ref.J, props.J / ref.J < 0.1 ? 3 : 1)} stiff`);
  }
  build(); ctx.frame([7, 7, 19], [6, 1.8, 0]);
  return {
    update(t) {
      const f = 0.5 - 0.5 * Math.cos(t * 2.2), p = beam.geometry.attributes.position, b = beam.userData.base, vis = beam.userData.vis;
      for (let i = 0; i < p.count; i++) { const x = b[3 * i], y = b[3 * i + 1], z = b[3 * i + 2], s = clamp(x / L, 0, 1);
        if (mode === 'bend') { p.array[3 * i + 1] = y - vis.bend * f * (3 * s * s - s * s * s) / 2; p.array[3 * i + 2] = z; }
        else { const a = vis.twist * f * s, c = Math.cos(a), sn = Math.sin(a); p.array[3 * i + 1] = y * c - z * sn; p.array[3 * i + 2] = y * sn + z * c; } }
      p.needsUpdate = true; beam.geometry.computeVertexNormals();
      arrow.visible = mode === 'bend'; twistA.visible = mode === 'twist';
      const tipY = Y0 - (mode === 'bend' ? vis.bend * f : 0);
      // load point just inside the free end: the arrow tip sits on the deflected top face there
      const xa = L - 0.25, sa = xa / L, la = 1.9 + 0.3 * f, ya = Y0 + beam.userData.top - (mode === 'bend' ? vis.bend * f * (3 * sa * sa - sa * sa * sa) / 2 : 0);
      G3.setArrow(arrow, V(xa, ya + la, 0), V(0, -1, 0), la);
      twistA.position.set(L + 0.3, Y0, 0); twistA.rotation.set(0, Math.PI / 2, f * 0.6);
      tipLab.position.set(L, tipY, 0); // on the free end
    }
  };
};

/* ---------------- Stability: buckling ---------------- */
SCENES.buckling = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 16));
  const Lv = 6, col = segBeam(Lv, 0.22, 0, 0.22, COL.steel, 40, 'y'); col.position.y = Lv / 2; W.add(col);
  const baseB = G3.box(1.6, 0.3, 1.6, COL.anchor); baseB.position.y = 0.15; W.add(baseB);
  const topB = G3.box(1.2, 0.25, 1.2, COL.anchor); W.add(topB);
  const pinB = G3.cyl(0.14, 0.6, COL.dark, 'z'); W.add(pinB); const pinT = G3.cyl(0.14, 0.6, COL.dark, 'z'); W.add(pinT);
  const arrow = G3.arrow(COL.load, { r: 0.08, head: 0.45 }); W.add(arrow);
  const lab = G3.label('', { size: 0.4 }); W.add(lab);
  const ENDS = { free: { K: 2, name: 'flagpole (fixed–free)' }, pinned: { K: 1, name: 'pinned–pinned' }, fixed: { K: 0.5, name: 'fixed–fixed' } };
  let end = 'pinned', P = 400, amp = 0.06;
  const Pcr = (K) => Math.PI ** 2 * 200000 * (Math.PI * 10 ** 4 / 64) / (K * 1000) ** 2; // 10 mm steel rod, 1 m
  ctx.ui.seg('End supports', [{ id: 'free', label: 'Fixed–free' }, { id: 'pinned', label: 'Pinned–pinned' }, { id: 'fixed', label: 'Fixed–fixed' }], end, (v) => { end = v; render(); });
  ctx.ui.slider({ label: 'Axial load on a Ø10 mm × 1 m steel rod', min: 0, max: 4500, step: 10, value: P, fmt: (v) => v + ' N' }, (v) => { P = v; render(); });
  const out = ctx.ui.out();
  function render() {
    const pc = Pcr(ENDS[end].K), r = P / pc;
    const amplif = r < 1 ? 1 / (1 - r) : Infinity;
    out.innerHTML = `<div class="status ${r < 0.5 ? 'good' : r < 1 ? 'warn' : 'bad'}">${r < 1 ? (r < 0.5 ? 'Stable' : 'Getting wobbly…') : 'BUCKLED'}</div>
      <div class="stats"><div class="stat"><div class="v">${fmt(pc, 0)} N</div><div class="k">critical load P<sub>cr</sub></div></div><div class="stat"><div class="v">${fmt(100 * r, 0)}%</div><div class="k">of P<sub>cr</sub></div></div><div class="stat"><div class="v">${Number.isFinite(amplif) ? '×' + fmt(amplif, 1) : '∞'}</div><div class="k">sideways sway amplified</div></div></div>
      <div class="sub" style="margin-top:8px">P<sub>cr</sub> = π²EI/(KL)² with K = ${ENDS[end].K}. Changing only the end supports changes the buckling load by <b>16×</b>, from flagpole to fixed–fixed.</div>`;
  }
  render(); ctx.frame([7, 5, 12.5], [0, 3.4, 0]);
  return {
    update(t) {
      const pc = Pcr(ENDS[end].K), r = P / pc; const target = r < 1 ? 0.06 / (1 - r) : 1.8; amp = lerp(amp, Math.min(target, 1.8), 0.08);
      const sway = amp * (r < 1 ? (0.75 + 0.25 * Math.sin(t * 3)) : 1);
      const pa = col.geometry.attributes.position, b = col.userData.base;
      const shapeF = (s) => (end === 'free' ? 1 - Math.cos(Math.PI * s / 2) : end === 'pinned' ? Math.sin(Math.PI * clamp((s * Lv - 0.32) / (Lv - 0.32), 0, 1)) : (1 - Math.cos(2 * Math.PI * s)) / 2); // pinned: nodes at the two pin centres (y 0.32 and Lv)
      for (let i = 0; i < pa.count; i++) { const y = b[3 * i + 1], s = (y + Lv / 2) / Lv; pa.array[3 * i] = b[3 * i] + sway * shapeF(s); }
      pa.needsUpdate = true; col.geometry.computeVertexNormals();
      const topX = sway * shapeF(1);
      topB.visible = end !== 'free'; pinB.visible = pinT.visible = end === 'pinned';
      pinB.position.set(0, 0.32, 0); pinT.position.set(0, Lv, 0); // top pin centred on the column end
      // the load presses on the column end (free), on the block resting on the top pin (pinned), or on the clamp block (fixed)
      const topY = end === 'free' ? Lv : end === 'pinned' ? Lv + 0.39 : Lv + 0.205;
      topB.position.set(0, topY - 0.125, 0);
      const la = 0.6 + P / 2500; G3.setArrow(arrow, V(topX, topY + la, 0), V(0, -1, 0), la);
      lab.position.set(topX, topY + la / 2, 0); G3.setLabel(lab, `P = ${P} N`);
    }
  };
};

/* ---------------- Accuracy · repeatability · resolution ---------------- */
SCENES.arr = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 20));
  const target = G3.cyl(4.2, 0.2, 0xffffff, null, null, 64); target.position.y = 0.1; W.add(target);
  [1, 2, 3, 4].forEach((r) => { const ring = new THREE.Mesh(new THREE.RingGeometry(r - 0.03, r + 0.03, 64), new THREE.MeshBasicMaterial({ color: 0x94a3b8 })); ring.rotation.x = -Math.PI / 2; ring.position.y = 0.21; W.add(ring); });
  const cross = G3.line([[-4.2, 0.22, 0], [4.2, 0.22, 0]], 0x94a3b8); W.add(cross, G3.line([[0, 0.22, -4.2], [0, 0.22, 4.2]], 0x94a3b8));
  const bull = G3.cyl(0.15, 0.03, COL.good); bull.position.y = 0.23; W.add(bull);
  const gridG = new THREE.Group(); W.add(gridG);
  const tool = new THREE.Group(); const cone = G3.mesh(new THREE.ConeGeometry(0.25, 0.8, 24).rotateX(Math.PI), G3.mat(COL.dark)); cone.position.y = 0.4; const sh = G3.cyl(0.12, 3, COL.steel); sh.position.y = 2.3; tool.add(cone, sh); W.add(tool);
  const dotsG = new THREE.Group(); W.add(dotsG);
  let bias = 1.5, sig = 0.25, step = 0, hits = [], phase = 0, aim = null, next = null;
  const s1 = ctx.ui.slider({ label: 'Systematic error (accuracy)', min: 0, max: 3, step: 0.05, value: bias, fmt: (v) => v.toFixed(2) + ' mm' }, (v) => { bias = v; clear(); });
  const s2 = ctx.ui.slider({ label: 'Random scatter (repeatability)', min: 0, max: 1.5, step: 0.05, value: sig, fmt: (v) => '±' + v.toFixed(2) + ' mm' }, (v) => { sig = v; clear(); });
  const s3 = ctx.ui.slider({ label: 'Smallest step (resolution)', min: 0, max: 1.5, step: 0.25, value: step, fmt: (v) => (v ? v.toFixed(2) + ' mm' : 'very fine') }, (v) => { step = v; drawGrid(); clear(); });
  const out = ctx.ui.out();
  ctx.ui.buttons([{ label: 'Accurate & repeatable', onClick: () => preset(0, 0.12, 0) }, { label: 'Repeatable, not accurate', onClick: () => preset(2, 0.12, 0) }, { label: 'Accurate on average only', onClick: () => preset(0, 1.1, 0) }, { label: 'Coarse resolution', onClick: () => preset(0.3, 0.1, 1) }]);
  function preset(b, s, r) { bias = b; sig = s; step = r; s1.set(b); s2.set(s); s3.set(r); drawGrid(); clear(); }
  // settings changed: shots already on their way used the old settings, so they leave no mark
  function clear() { hits = []; dotsG.clear(); if (aim) { aim.old = true; if (phase < 0.5) next = shot(); else next.old = true; } render(); }
  const dotGeo = new THREE.CylinderGeometry(0.11, 0.11, 0.04, 24);
  function drawGrid() { gridG.clear(); if (!step) return; const pts = []; for (let x = -4; x <= 4.001; x += step) pts.push(V(x, 0.215, -4), V(x, 0.215, 4)); for (let z = -4; z <= 4.001; z += step) pts.push(V(-4, 0.215, z), V(4, 0.215, z)); gridG.add(new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0x2563eb, transparent: true, opacity: 0.35 }))); }
  function shot() { let x = bias * 0.8 + gauss() * sig, z = bias * 0.6 + gauss() * sig; if (step) { x = Math.round(x / step) * step; z = Math.round(z / step) * step; } return V(x, x * x + z * z < 18.06 ? 0.24 : 0.02, z); } // a shot off the target disc (r 4.2) marks the floor
  function render() {
    const n = hits.length; let mx = 0, mz = 0; hits.forEach((p) => { mx += p.x; mz += p.z; }); if (n) { mx /= n; mz /= n; }
    let sd = 0; hits.forEach((p) => { sd += (p.x - mx) ** 2 + (p.z - mz) ** 2; }); sd = n > 1 ? Math.sqrt(sd / (n - 1) / 2) : 0;
    out.innerHTML = `<div class="stats"><div class="stat"><div class="v">${n ? fmt(Math.hypot(mx, mz), 2) : '—'}</div><div class="k">accuracy error (mm)</div></div><div class="stat"><div class="v">${n > 1 ? '±' + fmt(2 * sd, 2) : '—'}</div><div class="k">repeatability (2σ)</div></div><div class="stat"><div class="v">${step ? fmt(step, 2) : 'fine'}</div><div class="k">resolution</div></div></div>
      <div class="sub" style="margin-top:8px">${sig < 0.3 && bias > 0.5 ? '<b>Repeatable but not accurate</b>. This is fixable: measure the error once and compensate for it in software (error mapping).' : sig >= 0.6 ? '<b>Not repeatable</b>. No calibration can fix a machine that tells a different story each time.' : step >= 0.75 ? '<b>Coarse resolution</b>. The machine cannot hit anything between grid steps.' : 'Small bias and small scatter: a good machine.'}</div>`;
  }
  drawGrid(); render(); aim = shot(); next = shot(); ctx.frame([0.5, 9, 7.5], [0, 0, 0.3]);
  return {
    update(t, dt) {
      phase += dt * 1.8; if (phase > 1) { phase = 0; aim = next; next = shot(); }
      const p = phase; const y = p < 0.5 ? lerp(2.2, aim.y + 0.01, ease(p * 2)) : lerp(aim.y + 0.01, 2.2, ease((p - 0.5) * 2)); // tip comes down onto the mark
      tool.position.set(lerp(aim.x, next.x, p < 0.5 ? 0 : ease((p - 0.5) * 2) ** 2), y, lerp(aim.z, next.z, p < 0.5 ? 0 : ease((p - 0.5) * 2) ** 2)); // up first, then across: clears the target's rim
      if (p >= 0.48 && !tool.userData.hit) { tool.userData.hit = true; if (!aim.old) { const d = G3.mesh(dotGeo, G3.mat(COL.hot)); d.position.copy(aim); dotsG.add(d); hits.push(aim.clone()); if (hits.length > 30) { hits.shift(); dotsG.remove(dotsG.children[0]); } render(); } }
      if (p < 0.4) tool.userData.hit = false;
    }
  };
};

/* ---------------- Abbe: caliper vs micrometer ---------------- */
SCENES.abbe = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 20));
  const Y = 4, EXG = 300; // tilt exaggeration
  const scaleG = new THREE.Group(); W.add(scaleG);
  const bar = G3.box(9, 0.4, 0.18, COL.steel, { metalness: 0.4 }); bar.position.set(0, Y, 0); scaleG.add(bar);
  for (let i = 0; i <= 40; i++) { const tk = G3.box(0.02, i % 5 ? 0.12 : 0.22, 0.01, COL.dark); tk.position.set(-4.2 + i * 0.2, Y + 0.1, 0.1); scaleG.add(tk); }
  const axisL = G3.dashed([-5, Y, 0.2], [5, Y, 0.2], COL.accent); scaleG.add(axisL);
  const axLab = G3.label('scale axis', { size: 0.26, color: '#1d4ed8' }); axLab.position.set(4.2, Y, 0.2); scaleG.add(axLab);
  const fixedJaw = G3.box(0.35, 1, 0.18, COL.steel, { unique: true }); W.add(fixedJaw);
  // the jaw sits at the left end of the sliding carriage, so the carriage never runs into the part
  const slider = new THREE.Group(); const carr = G3.box(1.1, 0.76, 0.36, COL.body); carr.position.x = 0.375; const jaw = G3.box(0.35, 1, 0.18, COL.body, { unique: true }); slider.add(carr, jaw); W.add(slider);
  const hDim = G3.line([[0, 0, 0], [0, -1, 0]], 0x1d4ed8); W.add(hDim); // Abbe offset h: scale axis down to the measuring line
  const part = G3.box(1, 0.5, 0.5, COL.good, { unique: true }); W.add(part);
  const measL = G3.dashed([-5, 0, 0.3], [5, 0, 0.3], COL.hot); W.add(measL);
  const errBar = G3.box(0.08, 0.08, 0.08, COL.hot); W.add(errBar);
  const lab = G3.label('', { size: 0.28, color: '#b91c1c' }); W.add(lab);
  const offLab = G3.label('', { size: 0.32, color: '#1d4ed8' }); W.add(offLab);
  let type = 'caliper', hmm = 40, arcsec = 60, ph = 0;
  ctx.ui.seg('Instrument', [{ id: 'caliper', label: 'Caliper (scale offset)' }, { id: 'micro', label: 'Micrometer (in line)' }], type, (v) => { type = v; hs.enable(v === 'caliper'); render(); });
  const hs = ctx.ui.slider({ label: 'Abbe offset: scale ↔ measuring point', min: 5, max: 80, step: 1, value: hmm, fmt: (v) => v + ' mm' }, (v) => { hmm = v; render(); });
  ctx.ui.slider({ label: 'Jaw tilt from play / measuring force', min: 0, max: 120, step: 1, value: arcsec, fmt: (v) => v + '″ (arc-sec)' }, (v) => { arcsec = v; render(); });
  const out = ctx.ui.out();
  const offset = () => (type === 'caliper' ? hmm : 0);
  function render() {
    const th = arcsec * Math.PI / 648000, sine = offset() * Math.tan(th) * 1000, cosE = 25 * (1 - Math.cos(th)) * 1000;
    out.innerHTML = `<div class="sub">Measuring a 25.000 mm gauge block, the scale reads</div><div class="big">${(25 + (type === 'caliper' ? sine : cosE) / 1000).toFixed(4)} mm</div>
      <div class="stats" style="margin-top:8px"><div class="stat"><div class="v" style="color:var(--bad)">${fmt(sine, 2)} µm</div><div class="k">Abbe (sine) error = h·tanθ</div></div><div class="stat"><div class="v" style="color:var(--good)">${cosE < 0.01 ? cosE.toExponential(1) : fmt(cosE, 3)} µm</div><div class="k">cosine error = L(1−cosθ)</div></div></div>
      <div class="sub" style="margin-top:8px">The same angle causes a <b>first-order</b> error when it is multiplied by an offset, but only a <b>second-order</b> error when the scale is in line. Put the scale on the line of measurement.</div>`;
  }
  render(); hs.enable(true); ctx.frame([0, 3, 14], [-0.5, 2.6, 0]);
  return {
    update(t, dt) {
      ph = (ph + dt / 3.2) % 1; // close, squeeze, open
      const open = ph < 0.35 ? 1 - ease(ph / 0.35) : ph < 0.7 ? 0 : ease((ph - 0.7) / 0.3);
      const squeeze = ph > 0.3 && ph < 0.75 ? Math.sin(Math.PI * clamp((ph - 0.3) / 0.45, 0, 1)) : 0;
      const hU = type === 'caliper' ? 0.6 + hmm / 25 : 0; const tip = Y - hU; // 0.6: even at h = 5 mm the part clears the scale bar
      // micrometer: the scale sits behind the measuring line (zb); the carriage rides on it and both jaws reach forward to the part
      const zb = type === 'micro' ? -0.5 : 0;
      fixedJaw.scale.set(1, Math.max(0.3, hU + 0.3), 1 - zb / 0.18); fixedJaw.position.set(-3.6, Y - (hU + 0.3) / 2 + 0.15, zb / 2);
      const partW = 2.0, xc = -3.425 + partW + 0.175 + open * 2.2; // jaw centre when closed
      const th = arcsec * Math.PI / 648000 * EXG * squeeze;
      // in line, the tilted flat jaw bears on its top edge: shift it by that edge's swing so it never cuts into the part
      slider.position.set(xc + (zb ? 0.15 * Math.sin(th) : 0), Y, 0); slider.rotation.z = th; scaleG.position.z = zb;
      jaw.scale.set(1, Math.max(0.3, hU + 0.3), 1 - zb / 0.18); jaw.position.set(0, -(hU + 0.3) / 2 + 0.15, zb / 2); carr.position.z = zb; carr.visible = true;
      part.scale.set(partW, 1, 1); part.position.set(-3.425 + partW / 2, type === 'caliper' ? tip + 0.3 : Y, 0);
      fixedJaw.visible = true; jaw.visible = true;
      const measY = type === 'caliper' ? tip + 0.3 : Y; // line of measurement (centre of the part)
      const tipX = xc + Math.sin(th) * Math.max(0, Y - measY); // jaw face at the measuring line moves by h*sin(theta) as the carriage tilts
      measL.position.y = measY; measL.visible = type === 'caliper';
      errBar.position.set((xc + tipX) / 2 - 0.175, measY, 0.3); errBar.scale.set(Math.max(0.01, Math.abs(tipX - xc)) / 0.08, 1, 1); errBar.visible = squeeze > 0.05 && hU > 0;
      lab.visible = squeeze > 0.2; lab.position.set((xc + tipX) / 2 - 0.175, measY, 0.3); // on the gap the tilt opens
      const thR = arcsec * Math.PI / 648000; G3.setLabel(lab, type === 'caliper' ? `error ${fmt(hmm * Math.tan(thR) * 1000, 1)} µm` : 'error ≈ 0');
      hDim.visible = offLab.visible = type === 'caliper'; hDim.position.set(-4.05, Y, 0.1); hDim.scale.y = Math.max(0.01, Y - measY);
      offLab.position.set(-4.05, (Y + measY) / 2, 0.1); G3.setLabel(offLab, `h = ${hmm} mm`);
    }
  };
};

/* ---------------- Cascading errors: tall column on a pitching slide ---------------- */
SCENES.cascade = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 30));
  const rail = G3.box(12, 0.55, 1.2, COL.steel, { metalness: 0.4 }); rail.position.y = 0.275; W.add(rail); // sits on the floor, top at 0.55
  const car = new THREE.Group(); const blk = G3.box(1.8, 0.5, 1.6, COL.body); blk.position.y = 0.25; car.add(blk);
  const colm = G3.box(0.5, 1, 0.5, COL.body2, { unique: true }); car.add(colm); const toolT = G3.mesh(new THREE.ConeGeometry(0.18, 0.5, 18).rotateZ(-Math.PI / 2), G3.mat(COL.dark)); car.add(toolT);
  const scaleM = G3.box(0.4, 0.12, 0.12, COL.accent, { unique: true }); car.add(scaleM); W.add(car);
  const BY = 9.4, BH = 3.6, BC = 1.6; // plot board centre / height / half-range: above the tallest column, so the plot is never hidden behind it
  const board = new THREE.Mesh(new THREE.PlaneGeometry(13, BH), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })); board.position.set(0, BY, -1.2); W.add(board);
  const zero = G3.line([[-6, BY, -1.19], [6, BY, -1.19]], 0x94a3b8); W.add(zero);
  const NP = 240, trace = new Float32Array(NP * 3), traceS = new Float32Array(NP * 3);
  const tG = new THREE.BufferGeometry(); tG.setAttribute('position', new THREE.BufferAttribute(trace, 3)); const tL = new THREE.Points(tG, new THREE.PointsMaterial({ color: 0xdc2626, size: 0.09 })); tL.frustumCulled = false; W.add(tL);
  const sG = new THREE.BufferGeometry(); sG.setAttribute('position', new THREE.BufferAttribute(traceS, 3)); const sL = new THREE.Points(sG, new THREE.PointsMaterial({ color: 0x2563eb, size: 0.09 })); sL.frustumCulled = false; W.add(sL);
  const bl = G3.label('Tool position error →', { size: 0.3, bg: null, color: '#475569', free: true }); bl.position.set(-4.4, BY + BH / 2 + 0.35, -1.2); W.add(bl); // plot title, just above the board
  let H = 400, amp = 5, where = 'rail', idx = 0;
  ctx.ui.slider({ label: 'Tool height above the rail', min: 50, max: 800, step: 10, value: H, fmt: (v) => v + ' mm' }, (v) => { H = v; render(); });
  ctx.ui.slider({ label: 'Rail waviness → carriage pitch', min: 1, max: 20, step: 1, value: amp, fmt: (v) => '±' + v + '″' }, (v) => { amp = v; render(); });
  ctx.ui.seg('Scale (encoder) mounted', [{ id: 'rail', label: 'Down at the rail' }, { id: 'tool', label: 'Up at tool height' }], where, (v) => { where = v; render(); });
  const out = ctx.ui.out();
  function render() {
    const th = amp * Math.PI / 648000, eTool = H * th * 1000, eMeas = (where === 'rail' ? H : 0) * th * 1000;
    out.innerHTML = `<div class="sub">Peak position error at the tool that the controller cannot see</div><div class="big" style="color:${eMeas > 1 ? 'var(--bad)' : 'var(--good)'}">${fmt(eMeas, 1)} µm</div>
      <div class="sub">${where === 'rail' ? `The carriage tips by ±${amp}″, and ${H} mm of column turns that into ±${fmt(eTool, 1)} µm at the tool. The encoder at the rail never sees it.` : 'With the scale at tool height, the measured position includes the tilt, so the controller can correct it.'}</div>
      <div class="legend"><span><i style="background:#dc2626"></i>error at tool</span><span><i style="background:#2563eb"></i>error seen by scale</span></div>`;
  }
  render(); ctx.frame([2, 7, 22], [0, 5.6, 0]);
  const EXG = 1600, PLOT = 0.06; // tilt exaggeration, µm -> plot units
  return {
    update(t) {
      const x = 4.5 * Math.sin(t * 0.6); const th = amp * Math.PI / 648000 * Math.sin(x * 1.3 + 0.7);
      const hU = H / 130; car.position.set(x, 0.55 + 0.9 * Math.abs(Math.sin(th * EXG)), 0); car.rotation.z = th * EXG; // pitches on its low corner, never into the rail // 1 unit = 130 mm of column (tallest column tops out below the plot)
      colm.scale.y = hU; colm.position.y = 0.5 + hU / 2; toolT.position.set(0.45, 0.5 + hU - 0.15, 0);
      // read head on the carriage side (rail) or on the column face at tool height: always attached to the moving part
      scaleM.position.set(0, where === 'rail' ? 0.08 : 0.5 + hU - 0.15, where === 'rail' ? 0.86 : 0.31);
      const eTool = H * th * 1000, eMeas = (where === 'rail' ? H : 0) * th * 1000;
      const k = idx % NP; trace[3 * k] = x; trace[3 * k + 1] = BY + clamp(eTool * PLOT, -BC, BC); trace[3 * k + 2] = -1.18;
      traceS[3 * k] = x; traceS[3 * k + 1] = BY + clamp((eTool - eMeas) * PLOT, -BC, BC); traceS[3 * k + 2] = -1.17; idx++;
      const n = Math.min(idx, NP); tG.setDrawRange(0, n); sG.setDrawRange(0, n);
      // keep chronological order for line drawing: rebuild sorted copy
      if (idx > NP) { /* ring buffer wraps: draw as points by x is fine since motion is back-and-forth */ }
      tG.attributes.position.needsUpdate = true; sG.attributes.position.needsUpdate = true;
    }
  };
};

/* ---------------- Sensitive directions (lathe) ---------------- */
SCENES.sensitive = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 20));
  const R = 1.25; const cv = document.createElement('canvas'); cv.width = 256; cv.height = 64; const c2 = cv.getContext('2d'); c2.fillStyle = '#cbd5e1'; c2.fillRect(0, 0, 256, 64); c2.fillStyle = '#94a3b8'; for (let i = 0; i < 8; i++) c2.fillRect(i * 32, 0, 12, 64);
  const work = new THREE.Mesh(new THREE.CylinderGeometry(R, R, 5, 64, 1).rotateZ(Math.PI / 2), new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(cv), metalness: 0.3, roughness: 0.4 })); work.position.y = 2.5; work.castShadow = true; W.add(work);
  const chuck = G3.cyl(1.7, 0.8, COL.anchor, 'x'); chuck.position.set(-2.9, 2.5, 0); W.add(chuck);
  const tool = new THREE.Group(); const shank = G3.box(0.4, 0.4, 2.4, 0x475569); shank.position.z = 1.2 + 0.25; const tipM = G3.mesh(new THREE.ConeGeometry(0.26, 0.5, 4).rotateX(-Math.PI / 2), G3.mat(0xf59e0b)); tipM.position.z = 0.25; tool.add(shank, tipM); W.add(tool);
  const ideal = new THREE.Mesh(new THREE.TorusGeometry(R, 0.015, 6, 100), new THREE.MeshBasicMaterial({ color: 0x059669 })); ideal.rotation.y = Math.PI / 2; ideal.position.set(1.4, 2.5, 0); W.add(ideal);
  const actual = new THREE.Mesh(new THREE.TorusGeometry(R, 0.03, 6, 100), new THREE.MeshBasicMaterial({ color: 0xdc2626 })); actual.rotation.y = Math.PI / 2; actual.position.set(1.4, 2.5, 0); W.add(actual);
  let dir = 'radial', um = 50;
  ctx.ui.seg('Tool error direction', [{ id: 'radial', label: 'In / out (radial)' }, { id: 'tan', label: 'Up / down (tangential)' }], dir, (v) => { dir = v; render(); });
  ctx.ui.slider({ label: 'Tool position error', min: 0, max: 200, step: 5, value: um, fmt: (v) => v + ' µm' }, (v) => { um = v; render(); });
  const out = ctx.ui.out();
  function render() { const Rm = 25, d = um / 1000; const dd = dir === 'radial' ? 2 * d * 1000 : 2 * (Math.sqrt(Rm * Rm + d * d) - Rm) * 1000;
    out.innerHTML = `<div class="sub">Error in the finished diameter (Ø50 mm part)</div><div class="big" style="color:${dd > 1 ? 'var(--bad)' : 'var(--good)'}">${dd < 0.01 ? dd.toExponential(1) : fmt(dd, 2)} µm</div>
    <div class="sub">${dir === 'radial' ? 'Radial is the <b>sensitive direction</b>: every micron of tool error becomes two microns of diameter error.' : `Tangential is <b>non-sensitive</b>: the error is only δ²/R, about ${fmt(dd > 0 ? 2 * um / dd : 0, 0)}× smaller than the same error radially.`}</div>`; }
  render(); ctx.frame([7, 5, 9.5], [0.6, 2.4, 0.6]);
  return {
    update(t) {
      work.rotation.x = t * 4;
      const vis = um / 1000 * 4; const off = 0.6 + 0.4 * Math.sin(t * 1.5); // ×80 exaggeration: even 200 µm stays well inside the radius
      if (dir === 'radial') { tool.position.set(1.4, 2.5, R - vis * off); actual.scale.setScalar((R - vis * off) / R); }
      else { tool.position.set(1.4, 2.5 + vis * off, R); actual.scale.setScalar(Math.sqrt(R * R + (vis * off) ** 2) / R); }
      // radial: the part comes out at the radius the tool cuts, so the tip sits on its surface and the red ring stays visible
      const sw = dir === 'radial' ? (R - vis * off) / R : 1; work.scale.set(1, sw, sw);
    }
  };
};

/* ---------------- Error budget ---------------- */
SCENES.budget = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 20));
  const SRC = [{ k: 'Angular (Abbe)', v: 6, c: 0x8b5cf6 }, { k: 'Thermal growth', v: 10, c: 0xef4444 }, { k: 'Structural deflection', v: 4, c: 0x0ea5e9 }, { k: 'Encoder & servo', v: 2, c: 0x10b981 }];
  const sumG = new THREE.Group(), rssG = new THREE.Group(); sumG.position.x = -1.6; rssG.position.x = 1.6; W.add(sumG, rssG);
  const blocksS = SRC.map((s) => { const b = G3.box(1.6, 1, 1.6, s.c, { unique: true }); sumG.add(b); return b; });
  const blocksR = SRC.map((s) => { const b = G3.box(1.6, 1, 1.6, s.c, { unique: true }); rssG.add(b); return b; });
  const l1 = G3.label('', { size: 0.36 }), l2 = G3.label('', { size: 0.36 }); W.add(l1, l2);
  const n1 = G3.label('Worst case: add them up', { size: 0.3, bg: null, color: '#475569' }); n1.position.set(-1.6, 0.05, 0.8); const n2 = G3.label('Probable: root-sum-square', { size: 0.3, bg: null, color: '#475569' }); n2.position.set(1.6, 0.05, 0.8); W.add(n1, n2); // foot of each stack
  SRC.forEach((s, i) => ctx.ui.slider({ label: s.k, min: 0, max: 20, step: 0.5, value: s.v, fmt: (v) => v.toFixed(1) + ' µm' }, (v) => { s.v = v; render(); }));
  const out = ctx.ui.out(); const cur = SRC.map(() => ({ s: 1, r: 1 }));
  let SC = 0.18;
  function totals() { const sum = SRC.reduce((a, s) => a + s.v, 0), ss = SRC.reduce((a, s) => a + s.v * s.v, 0); return { sum, rss: Math.sqrt(ss), ss }; }
  function render() { const { sum, rss, ss } = totals(); const top = SRC.map((s, i) => [s.v * s.v / Math.max(ss, 1e-9), i]).sort((a, b) => b[0] - a[0])[0];
    out.innerHTML = `<div class="stats"><div class="stat"><div class="v">${fmt(sum, 1)} µm</div><div class="k">worst case (sum)</div></div><div class="stat"><div class="v">${fmt(rss, 1)} µm</div><div class="k">probable (RSS)</div></div></div>
    ${SRC.map((s) => `<div class="lbl" style="margin-top:6px"><span>${s.k}</span><b>${fmt(100 * s.v * s.v / Math.max(ss, 1e-9), 0)}% of variance</b></div><div class="bar"><div style="width:${100 * s.v * s.v / Math.max(ss, 1e-9)}%;background:#${s.c.toString(16).padStart(6, '0')}"></div></div>`).join('')}
    <div class="sub">Biggest lever: <b>${SRC[top[1]].k}</b>. Halving it does more than perfecting everything else. Slocum's advice: build the budget <i>before</i> you design the details.</div>`; }
  render(); ctx.frame([0, 4.5, 13], [0, 2.8, 0]);
  return {
    update(t, dt) {
      const { sum, rss, ss } = totals(); SC = 5.5 / Math.max(sum, 22); let ys = 0, yr = 0; const k = 1 - Math.exp(-dt * 6);
      SRC.forEach((s, i) => { cur[i].s = lerp(cur[i].s, Math.max(0.001, s.v * SC), k); cur[i].r = lerp(cur[i].r, Math.max(0.001, (s.v * s.v / Math.max(ss, 1e-9)) * rss * SC), k);
        blocksS[i].scale.y = cur[i].s; blocksS[i].position.y = ys + cur[i].s / 2; ys += cur[i].s; blocksR[i].scale.y = cur[i].r; blocksR[i].position.y = yr + cur[i].r / 2; yr += cur[i].r; });
      l1.position.set(-1.6, ys, 0.8); G3.setLabel(l1, fmt(sum, 1) + ' µm'); l2.position.set(1.6, yr, 0.8); G3.setLabel(l2, fmt(rss, 1) + ' µm'); // top of each stack
    }
  };
};

/* ---------------- Reversal (Maxwell / reciprocity) ---------------- */
SCENES.reversal = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 24));
  const p = (x) => 0.45 * Math.sin(1.3 * x) + 0.22 * Math.sin(3.1 * x + 1), g = (x) => 0.55 * Math.sin(0.7 * x + 0.5) - 0.2 * Math.sin(2.3 * x);
  const X0 = -5, X1 = 5, NS = 160;
  const part = G3.box(10, 0.5, 0.8, COL.good, { unique: true }); part.position.set(0, 1.0, 0); W.add(part);
  const guide = G3.box(11, 0.25, 0.4, COL.steel); guide.position.set(0, 2.6, -0.45); W.add(guide); // probe head rides against its front face
  const probe = new THREE.Group(); const stem = G3.cyl(0.05, 1.1, COL.dark); stem.position.y = 0.55; const ball = G3.sphere(0.1, COL.hot); const head = G3.box(0.5, 0.35, 0.5, COL.body); head.position.y = 1.2; probe.add(stem, ball, head); W.add(probe);
  const board = new THREE.Mesh(new THREE.PlaneGeometry(11, 4.6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.85 })); board.position.set(0, 5.4, -1); W.add(board);
  const mkLine = (color) => { const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NS * 3), 3)); const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color })); l.frustumCulled = false; W.add(l); return l; };
  const L1 = mkLine(0x7c3aed), L2 = mkLine(0xea580c), Lp = mkLine(0x059669), Lg = mkLine(0x475569);
  const legendL = G3.label('', { size: 0.28, bg: null, color: '#475569' }); legendL.position.set(0, 7.4, -0.95); W.add(legendL);
  let step = '1', prog = 0, flip = 0;
  ctx.ui.seg('Steps', [{ id: '1', label: '① Measure' }, { id: '2', label: '② Flip & re-measure' }, { id: '3', label: '③ Separate' }], step, (v) => { step = v; prog = 0; render(); });
  const out = ctx.ui.out();
  function render() {
    out.innerHTML = {
      '1': '<div class="sub">The probe rides on an imperfect guide. Reading ① = <b>part error + guide error</b>, and the two are mixed together.</div>',
      '2': '<div class="sub">Flip the part over and move the probe to the other side. The part error now enters with the <b>opposite sign</b>: Reading ② = part − guide.</div>',
      '3': '<div class="sub">Part = (① + ②) / 2 and Guide = (① − ②) / 2. Both are recovered <b>exactly</b>, so an instrument can be more accurate than its own reference.</div>'
    }[step] + '<div class="legend"><span><i style="background:#7c3aed"></i>reading ①</span><span><i style="background:#ea580c"></i>reading ②</span><span><i style="background:#059669"></i>part</span><span><i style="background:#475569"></i>guide</span></div>';
  }
  const set = (l, fn, n) => { const a = l.geometry.attributes.position.array; for (let i = 0; i < NS; i++) { const x = X0 + (X1 - X0) * i / (NS - 1); a[3 * i] = x; a[3 * i + 1] = 5.4 + fn(x); a[3 * i + 2] = -0.98; } l.geometry.attributes.position.needsUpdate = true; l.geometry.setDrawRange(0, n); };
  render(); ctx.frame([0, 4.5, 14], [0, 3.6, 0]);
  return {
    update(t, dt) {
      prog = Math.min(1, prog + dt / 3.5); const n = Math.max(2, Math.floor(prog * NS)); const x = X0 + (X1 - X0) * prog;
      flip = lerp(flip, step === '1' ? 0 : 1, 0.06); part.rotation.x = flip * Math.PI; part.material.color.setHex(flip > 0.5 ? 0x34d399 : COL.good);
      probe.position.set(x, 1.35 + 0.3 * Math.sin(Math.PI * flip), 0); probe.visible = step !== '3'; // ball (r 0.1) resting on the part's top face (y 1.25); lifted clear while the part turns over
      set(L1, (x) => p(x) + g(x), step === '1' ? n : NS); set(L2, (x) => p(x) - g(x), step === '2' ? n : step === '3' ? NS : 0);
      set(Lp, (x) => p(x) * 1.0, step === '3' ? n : 0); set(Lg, (x) => g(x), step === '3' ? n : 0);
      L1.visible = true; L2.visible = step !== '1'; L1.material.transparent = L2.material.transparent = true; L1.material.opacity = L2.material.opacity = step === '3' ? 0.22 : 1;
    }
  };
};

/* ---------------- Golden rectangle & drawer jamming ---------------- */
SCENES.drawer = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 30));
  const Wd = 4, CL = 0.05; // carriage width 400 mm  (1 unit = 100 mm); side clearance to each rail
  const railA = G3.box(14, 0.4, 0.2, COL.steel), railB = G3.box(14, 0.4, 0.2, COL.steel); railA.position.set(0, 0.2, -Wd / 2 - CL - 0.1); railB.position.set(0, 0.2, Wd / 2 + CL + 0.1); W.add(railA, railB);
  // cock angle at which two diagonal corners just touch the rails: (L/2)·sin a + (W/2)·cos a = W/2 + CL
  const cockAt = (L) => { const A = L / 2, Bw = Wd / 2, q = (Bw + CL) / Math.hypot(A, Bw); return q >= 1 ? 0.3 : Math.asin(q) - Math.atan2(Bw, A); };
  const car = G3.box(1, 0.5, Wd, COL.body, { unique: true }); W.add(car);
  const pusher = G3.cyl(0.08, 3, COL.dark, 'x'); W.add(pusher); const pusher2 = G3.cyl(0.08, 3, COL.dark, 'x'); W.add(pusher2);
  const arrowP = G3.arrow(COL.load, { r: 0.07, head: 0.4 }); W.add(arrowP); const arrowP2 = G3.arrow(COL.load, { r: 0.07, head: 0.4 }); W.add(arrowP2);
  const cA = G3.sphere(0.16, COL.hot), cB = G3.sphere(0.16, COL.hot); W.add(cA, cB);
  const nA = G3.arrow(COL.fight, { r: 0.05, head: 0.3 }), nB = G3.arrow(COL.fight, { r: 0.05, head: 0.3 }); W.add(nA, nB);
  const lab = G3.label('', { size: 0.5 }); W.add(lab);
  let Lmm = 300, eFrac = 0.8, mu = 0.45, drive = 'one', x = -3, dirn = 1, ry = 0;
  ctx.ui.seg('Drive', [{ id: 'one', label: 'One pusher (off-centre)' }, { id: 'two', label: 'Both sides (balanced)' }], drive, (v) => { drive = v; render(); });
  ctx.ui.slider({ label: 'Bearing length L (width W = 400 mm)', min: 100, max: 900, step: 10, value: Lmm, fmt: (v) => `${v} mm · L/W ${(v / 400).toFixed(2)}` }, (v) => { Lmm = v; render(); });
  ctx.ui.slider({ label: 'Push offset from centre', min: 0, max: 1, step: 0.01, value: eFrac, fmt: (v) => Math.round(v * 200) + ' mm' }, (v) => { eFrac = v; render(); });
  ctx.ui.slider({ label: 'Friction coefficient μ', min: 0.05, max: 0.6, step: 0.01, value: mu, fmt: (v) => v.toFixed(2) }, (v) => { mu = v; render(); });
  const out = ctx.ui.out(); const chart = ctx.ui.chart();
  const state = () => { const e = drive === 'two' ? 0 : eFrac * 200; return MD.drawer(Lmm, e, mu, 1); };
  function render() {
    const s = state(), r = Lmm / 400;
    const rule = r < 1 ? ['bad', 'below 1:1, risky'] : r < 1.55 ? ['warn', 'OK (≥ 1:1)'] : r < 1.95 ? ['good', 'golden ≈ 1.6:1'] : ['good', '2:1 or more, great'];
    out.innerHTML = `<div class="status ${s.jam ? 'bad' : s.J > 0.6 ? 'warn' : 'good'}">${s.jam ? 'JAMMED: pushing harder cannot help' : s.J > 0.6 ? 'Sticky: needs ' + fmt(1 / (1 - s.J), 1) + '× the force' : 'Slides smoothly'}</div>
      <div class="stats"><div class="stat"><div class="v">${fmt(r, 2)}</div><div class="k">L / W · <span style="color:var(--${rule[0] === 'bad' ? 'bad' : rule[0] === 'warn' ? 'warn' : 'good'})">${rule[1]}</span></div></div>
      <div class="stat"><div class="v">${fmt(s.J, 2)}</div><div class="k">jam factor 2μe/L (jams at 1)</div></div></div>`;
    miniChart(chart, (g, Wc, H) => {
      const x0 = 30, x1 = Wc - 10, y0 = 18, y1 = H - 18, ymax = 6;
      g.fillStyle = '#475569'; g.fillText('push force needed vs offset', 8, 12);
      g.strokeStyle = '#e2e8f0'; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y1); g.moveTo(x0, y0); g.lineTo(x0, y1); g.stroke();
      g.strokeStyle = '#2563eb'; g.lineWidth = 2; g.beginPath(); let started = false;
      for (let i = 0; i <= 100; i++) { const f = i / 100; const J = 2 * mu * f * 200 / Lmm; if (J >= 1) break; const y = 1 / (1 - J); const px = x0 + f * (x1 - x0), py = y1 - Math.min(ymax, y) / ymax * (y1 - y0); if (!started) { g.moveTo(px, py); started = true; } else g.lineTo(px, py); }
      g.stroke(); g.lineWidth = 1;
      const fj = Lmm / (2 * mu * 200); if (fj <= 1) { const px = x0 + fj * (x1 - x0); g.strokeStyle = '#dc2626'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(px, y0); g.lineTo(px, y1); g.stroke(); g.setLineDash([]); g.fillStyle = '#dc2626'; g.fillText('jams', px + 3, y0 + 10); }
      const fe = drive === 'two' ? 0 : eFrac, J = 2 * mu * fe * 200 / Lmm, yv = J < 1 ? 1 / (1 - J) : ymax; g.fillStyle = '#0f172a'; g.beginPath(); g.arc(x0 + fe * (x1 - x0), y1 - Math.min(ymax, yv) / ymax * (y1 - y0), 4, 0, 7); g.fill();
      g.fillStyle = '#475569'; g.fillText('×1', 8, y1); g.fillText('×6', 8, y0 + 6); g.fillText('centre', x0, H - 4); g.textAlign = 'right'; g.fillText('edge', x1, H - 4);
    });
  }
  render(); ctx.frame([-2, 13, 6.5], [0, 0, 0]);
  return {
    update(t, dt) {
      const s = state(), L = Lmm / 100, e = drive === 'two' ? 0 : eFrac * 2;
      car.scale.x = L;
      if (s.jam) x = lerp(x, -2, 0.02);
      else { const v = 2.2 * (1 - s.J); x += dirn * v * dt; if (x > 3.5) dirn = -1; if (x < -4) dirn = 1; }
      const pushing = dirn > 0 || s.jam;
      // an off-centre push turns the carriage until two diagonal corners bear on the rails (front on −z, back on +z)
      ry = lerp(ry, e > 0 && pushing ? cockAt(L) : 0, 1 - Math.exp(-dt * 10));
      const xs = x + (s.jam ? 0.015 * Math.sin(t * 30) : 0); // jammed: it only shudders in place
      car.position.set(xs, 0.45, 0); car.rotation.y = ry;
      const c = Math.cos(ry), sn = Math.sin(ry);
      const wx = (lx, lz) => xs + lx * c + lz * sn, wz = (lx, lz) => -lx * sn + lz * c; // carriage-local → world (rotation about Y)
      const backX = (z) => wx(-L / 2, (z - (L / 2) * sn) / c); // x of the back face where it crosses world z
      // each push rod ends on the back face; its last stretch is the force arrow, whose tip touches the face
      const aLen = pushing ? 1.1 : 0.3;
      const place = (rod, arr, z) => { const bx = backX(z); G3.setArrow(arr, V(bx - aLen, 0.6, z), V(1, 0, 0), aLen); rod.scale.x = (3 - aLen) / 3; rod.position.set(bx - aLen - (3 - aLen) / 2, 0.6, z); }; // y 0.6: an edge push clears the rail top (0.4)
      place(pusher, arrowP, drive === 'two' ? -1.4 : e); pusher2.visible = arrowP2.visible = drive === 'two'; if (drive === 'two') place(pusher2, arrowP2, 1.4);
      const showC = e > 0 && pushing; cA.visible = cB.visible = nA.visible = nB.visible = showC;
      if (showC) { const ra = clamp(s.jam ? 1.6 : 0.4 + 1.2 * s.J, 0.3, 1.6), yc = 0.55;
        cA.position.set(wx(L / 2, -Wd / 2), yc, wz(L / 2, -Wd / 2)); cB.position.set(wx(-L / 2, Wd / 2), yc, wz(-L / 2, Wd / 2)); // the two bearing corners
        G3.setArrow(nA, V(cA.position.x, yc, cA.position.z - ra), V(0, 0, 1), ra); G3.setArrow(nB, V(cB.position.x, yc, cB.position.z + ra), V(0, 0, -1), ra); } // rail reactions, tips on the corners
      lab.visible = s.jam; lab.position.set(xs, 0.7, 0); G3.setLabel(lab, 'JAMMED');
    }
  };
};

/* ---------------- Centres of action ---------------- */
SCENES.centers = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 30));
  const rail = G3.box(14, 0.6, 1, COL.steel); rail.position.y = 0.3; W.add(rail); // sits on the floor, top at 0.6
  const car = new THREE.Group(); W.add(car);
  const blk = G3.box(2.6, 0.6, 1.6, COL.body); blk.position.y = 0.3; car.add(blk);
  const payload = G3.box(1.6, 2.2, 1.2, COL.body2, { unique: true }); payload.position.set(0, 1.7, 0); car.add(payload);
  const cg = G3.sphere(0.2, 0xffffff); const cgL = G3.label('centre of mass', { size: 0.28 }); car.add(cg, cgL);
  // ballscrew runs just in front of the carriage (z = ZS, so it never passes through the payload);
  // the nut is tied to the carriage by a bracket at every drive height
  const ZS = 1.0, XN = -0.5, nut = G3.box(0.6, 0.4, 0.4, COL.screw); car.add(nut); // XN small: the pitching nut stays around the screw
  const bracket = G3.box(0.3, 1, 0.2, COL.screw); car.add(bracket);
  const screw = G3.cyl(0.1, 14, COL.dark, 'x'); W.add(screw); const motor = G3.box(0.9, 0.9, 0.9, COL.dark); W.add(motor);
  const toolArm = G3.box(0.7, 0.2, 0.4, COL.body2); toolArm.position.set(1.1, 2.7, 0); car.add(toolArm); // tool holder on the payload top
  const toolT = G3.mesh(new THREE.ConeGeometry(0.15, 0.4, 16), G3.mat(COL.dark)); toolT.rotation.z = Math.PI; toolT.position.set(1.25, 2.4, 0); car.add(toolT);
  const cs = G3.label('stiffness centre (bearings)', { size: 0.26, color: '#1d4ed8' }); car.add(cs);
  const momL = G3.label('', { size: 0.34, color: '#b91c1c' }); W.add(momL);
  let hd = 0.15; const hcg = 1.55; // units above bearing plane (1 unit = 100 mm)
  const sl = ctx.ui.slider({ label: 'Drive (ballscrew) height', min: 0.1, max: 2.6, step: 0.05, value: hd, fmt: (v) => Math.round(v * 100) + ' mm above the bearings' }, (v) => { hd = v; render(); });
  ctx.ui.buttons([{ label: 'Drive through the centre of mass', primary: true, onClick: () => { hd = hcg; sl.set(hd); render(); } }]);
  const out = ctx.ui.out();
  const m = 30, aMax = 5, kth = 1.5e6; // kg, m/s², N·m/rad
  function render() { const off = (hcg - hd) * 0.1, M = m * aMax * Math.abs(off), th = M / kth, tip = th * 0.35 * 1e6;
    out.innerHTML = `<div class="stats"><div class="stat"><div class="v">${fmt(Math.abs(off) * 1000, 0)} mm</div><div class="k">drive ↔ centre of mass</div></div><div class="stat"><div class="v">${fmt(M, 1)} N·m</div><div class="k">pitch moment at ${aMax} m/s²</div></div><div class="stat"><div class="v" style="color:${tip > 0.5 ? 'var(--bad)' : 'var(--good)'}">${fmt(tip, 2)} µm</div><div class="k">tool-tip error</div></div></div>
    <div class="sub" style="margin-top:8px">${Math.abs(off) < 0.01 ? 'Driving through the centre of mass: acceleration creates <b>no moment</b>, so the carriage does not pitch.' : 'An offset drive force tips the carriage every time it accelerates. Abbe then amplifies that tilt at the tool.'}</div>`; }
  render(); ctx.frame([3, 4, 14], [0, 1.7, 0]);
  return {
    update(t) {
      const w = 1.6, x = 3.5 * Math.sin(w * t), a = -3.5 * w * w * Math.sin(w * t);
      const th = -a * (hcg - hd) * 0.0035; // exaggerated pitch, small enough that the nut stays around the screw
      const lift = 1.3 * Math.abs(Math.sin(th)); car.position.set(x, 0.6 + lift, 0); car.rotation.z = th; // rocks on its low corner, never into the rail
      cg.position.set(0, hcg, 0.65); cgL.position.set(0, hcg + 0.14, 0.79); // on the centre-of-mass marker's front-top surface
      nut.position.set(XN, hd, ZS); bracket.scale.y = hd; bracket.position.set(XN, hd / 2, ZS - 0.1); // bracket on the carriage front face, from its base up to the nut
      screw.position.set(0, 0.6 + hd, ZS); motor.position.set(-7.4, 0.6 + hd, ZS);
      cs.position.set(0, 0, 0.8); // bearing plane, front face of the carriage
      momL.visible = Math.abs(hcg - hd) > 0.05; momL.position.set(x - 2.8 * Math.sin(th), 0.6 + lift + 2.8 * Math.cos(th), 0); G3.setLabel(momL, a > 0 ? 'tips back ↺' : 'tips forward ↻'); // on the payload top
    }
  };
};

/* ---------------- Preload ---------------- */
SCENES.preload = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 20));
  const base = G3.box(9, 0.3, 2, COL.anchor); base.position.y = 0.15; W.add(base);
  const wallL = G3.box(0.4, 2.2, 2, COL.anchor), wallR = G3.box(0.4, 2.2, 2, COL.anchor); wallL.position.set(-4.3, 1.4, 0); wallR.position.set(4.3, 1.4, 0); W.add(wallL, wallR);
  const blk = G3.box(1.6, 1.6, 1.6, COL.body); W.add(blk);
  const sL = G3.spring(0x0f172a, 7, 0.35), sR = G3.spring(0x0f172a, 7, 0.35); W.add(sL, sR);
  const fA = G3.arrow(COL.load, { r: 0.07, head: 0.4 }); W.add(fA);
  const gapL = G3.label('gap!', { size: 0.36, color: '#b91c1c' }); W.add(gapL);
  let pre = 4, Fa = 60; const k = 10; // µm, N, N/µm
  ctx.ui.slider({ label: 'Preload (negative = clearance)', min: -4, max: 10, step: 0.5, value: pre, fmt: (v) => (v < 0 ? `${-v} µm clearance` : v === 0 ? 'just touching' : `${v} µm squeeze`) }, (v) => { pre = v; render(); });
  ctx.ui.slider({ label: 'External load (back and forth)', min: 0, max: 200, step: 5, value: Fa, fmt: (v) => '±' + v + ' N' }, (v) => { Fa = v; render(); });
  const out = ctx.ui.out(); const chart = ctx.ui.chart();
  function disp(F) { // µm, positive right
    if (pre >= 0) { if (Math.abs(F) <= 2 * k * pre) return F / (2 * k); return Math.sign(F) * (Math.abs(F) / k - pre); }
    const c = -pre; if (F === 0) return 0; return Math.sign(F) * (c + Math.abs(F) / k);
  }
  function render() {
    const stiff = pre > 0 ? 2 * k : pre === 0 ? k : 0;
    out.innerHTML = `<div class="stats"><div class="stat"><div class="v">${pre > 0 ? fmt(k * pre, 0) + ' N' : '0 N'}</div><div class="k">preload force</div></div><div class="stat"><div class="v">${stiff ? stiff + ' N/µm' : '0 (rattles)'}</div><div class="k">stiffness near zero load</div></div><div class="stat"><div class="v">${pre < 0 ? fmt(-2 * pre, 0) + ' µm' : '0'}</div><div class="k">backlash</div></div></div>
      <div class="sub" style="margin-top:8px">${pre < 0 ? 'Clearance means <b>backlash</b>: the block rattles across the gap before anything resists it.' : pre > 0 ? `Both springs work together, so stiffness <b>doubles</b>, until the load exceeds ${fmt(2 * k * pre, 0)} N and one side lifts off.` : 'Just touching: no backlash, but only one spring resists each direction.'} The price of preload is extra friction, heat and wear.</div>`;
    miniChart(chart, (g, Wc, H) => { const x0 = 30, x1 = Wc - 10, ym = H / 2, Fmax = 200, dmax = 25; g.fillStyle = '#475569'; g.fillText('load (N) vs displacement (µm)', 8, 12);
      g.strokeStyle = '#e2e8f0'; g.beginPath(); g.moveTo(x0, ym); g.lineTo(x1, ym); g.moveTo((x0 + x1) / 2, 16); g.lineTo((x0 + x1) / 2, H - 6); g.stroke();
      g.strokeStyle = '#2563eb'; g.lineWidth = 2; g.beginPath(); for (let i = -100; i <= 100; i++) { const F = i / 100 * Fmax, d = disp(F); const px = (x0 + x1) / 2 + d / dmax * (x1 - x0) / 2, py = ym - F / Fmax * (ym - 18); i === -100 ? g.moveTo(px, py) : g.lineTo(px, py); } g.stroke(); g.lineWidth = 1; });
  }
  render(); ctx.frame([0, 3.5, 12.5], [0, 1.2, 0]);
  return {
    update(t) {
      const F = Fa * Math.sin(t * 1.8); let d = disp(F); if (pre < 0 && Math.abs(F) < 8) d = (-pre) * Math.sin(t * 25) * 0.9;
      const VIS = 0.05, x = d * VIS; blk.position.set(x, 1.1, 0);
      const free = 3.5 / 2 + 0.05 * Math.max(0, -pre) * 0; // geometry: wall inner faces at ±4.1, block faces at x±0.8
      const lFree = 0, rest = 3.3 + pre * VIS; // spring free length (longer than the gap when preloaded)
      const lLen = (x - 0.8) - (-4.1), rLen = 4.1 - (x + 0.8);
      G3.setSpring(sL, [-4.1, 1.1, 0], [-4.1 + Math.min(lLen, rest), 1.1, 0], [0, 1, 0]); G3.setSpring(sR, [4.1 - Math.min(rLen, rest), 1.1, 0], [4.1, 1.1, 0], [0, 1, 0]);
      void free; void lFree;
      // load arrow pushes on the block face it acts on (above the springs), tip on that face
      const sF = Math.sign(F) || 1, la = 0.4 + Math.abs(F) / 120, fx = x - sF * 0.8;
      G3.setArrow(fA, V(fx - sF * la, 1.7, 0), V(sF, 0, 0), la);
      // "gap!" sits in the widest gap between a spring end and the block
      const lift = lLen > rest + 0.01 || rLen > rest + 0.01; gapL.visible = lift;
      if (lLen >= rLen) gapL.position.set((-4.1 + rest + x - 0.8) / 2, 1.1, 0); else gapL.position.set((4.1 - rest + x + 0.8) / 2, 1.1, 0);
    }
  };
};

/* ---------------- Flexures ---------------- */
SCENES.flexure = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 20));
  const base = G3.box(4, 0.6, 1.4, COL.anchor); base.position.y = 0.3; W.add(base);
  const U = 20; // 1 unit = 20 mm
  let Lmm = 50, dmm = 2; const tmm = 0.5, bmm = 20, E = 200000;
  const bl = [segBeam(1, 0.06, 0, 1.2, 0x64748b, 30, 'y'), segBeam(1, 0.06, 0, 1.2, 0x64748b, 30, 'y')]; W.add(...bl);
  const stage = G3.box(3, 0.6, 1.4, COL.body); W.add(stage);
  const push = G3.arrow(COL.load, { r: 0.06, head: 0.35 }); W.add(push);
  const dropL = G3.label('', { size: 0.3, color: '#b91c1c' }); W.add(dropL);
  ctx.ui.slider({ label: 'Stroke (push)', min: 0, max: 4, step: 0.1, value: dmm, fmt: (v) => v.toFixed(1) + ' mm' }, (v) => { dmm = v; render(); });
  ctx.ui.slider({ label: 'Blade length', min: 20, max: 100, step: 1, value: Lmm, fmt: (v) => v + ' mm' }, (v) => { Lmm = v; render(); });
  const out = ctx.ui.out();
  function calc() { const I = bmm * tmm ** 3 / 12; return { k: 24 * E * I / Lmm ** 3, sig: 3 * E * tmm * dmm / Lmm ** 2, drop: 0.6 * dmm * dmm / Lmm }; }
  function render() { const c = calc();
    out.innerHTML = `<div class="stats"><div class="stat"><div class="v">${fmt(c.k, 1)} N/mm</div><div class="k">stiffness (2 blades)</div></div><div class="stat"><div class="v" style="color:${c.sig > 600 ? 'var(--bad)' : 'inherit'}">${fmt(c.sig, 0)} MPa</div><div class="k">blade stress (spring steel ≈ 1000 yield)</div></div><div class="stat"><div class="v">${fmt(c.drop * 1000, 1)} µm</div><div class="k">parasitic drop (arc)</div></div></div>
    <div class="sub" style="margin-top:8px">Motion comes from bending, not sliding: <b>no friction, no backlash, no wear</b>, and repeatable to nanometres. The cost is limited stroke, a spring force, and a small arc-shaped parasitic motion (≈ 0.6δ²/L).</div>`; }
  render(); ctx.frame([1, 3.5, 12], [0, 2.4, 0]);
  return {
    update(t) {
      const c = calc(), L = Lmm / U, f = 0.5 - 0.5 * Math.cos(t * 2), d = dmm / U * 4 * f, drop = c.drop / U * 40 * f * f; // exaggerated
      bl.forEach((b, k) => { const x0 = k ? 1.3 : -1.3; const pa = b.geometry.attributes.position, bs = b.userData.base;
        for (let i = 0; i < pa.count; i++) { const s = bs[3 * i + 1] + 0.5; pa.array[3 * i] = bs[3 * i] + d * (3 * s * s - 2 * s * s * s); pa.array[3 * i + 1] = (bs[3 * i + 1] + 0.5) * (L - drop) ; }
        pa.needsUpdate = true; b.geometry.computeVertexNormals(); b.position.set(x0, 0.6, 0); });
      stage.position.set(d, 0.6 + L - drop + 0.3, 0);
      G3.setArrow(push, V(d - 1.5 - 1.6, 0.6 + L - drop + 0.3, 0), V(1, 0, 0), 1.6); // tip on the stage's left face
      dropL.position.set(d, 0.6 + L - drop + 0.3, 0); // on the stage G3.setLabel(dropL, `δ ${fmt(dmm * f, 1)} mm → drop ${fmt(c.drop * f * f * 1000, 1)} µm`);
    }
  };
};

/* ---------------- Symmetry: bi-material bending ---------------- */
SCENES.symmetry = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 24));
  const al = segBeam(10, 0, 0.8, 1.2, COL.alu, 60), top = segBeam(10, 0, 0.2, 0.6, 0x475569, 60), bot = segBeam(10, 0, 0.2, 0.6, 0x475569, 60); W.add(al, top, bot);
  // knife-edge supports tall enough that the (exaggerated) bow can never reach the floor
  const sup1 = G3.mesh(new THREE.ConeGeometry(0.32, 1.0, 3), G3.mat(COL.anchor)); sup1.position.set(-4.5, 0.5, 0); const sup2 = sup1.clone(); sup2.position.x = 4.5; W.add(sup1, sup2);
  const lab = G3.label('', { size: 0.36 }); W.add(lab);
  let layout = 'top', dT = 10, kv = 0;
  ctx.ui.seg('Layout', [{ id: 'top', label: 'Steel rail on top only' }, { id: 'both', label: 'Steel top & bottom (symmetric)' }], layout, (v) => { layout = v; render(); });
  ctx.ui.slider({ label: 'Temperature change', min: 0, max: 30, step: 1, value: dT, fmt: (v) => '+' + v + ' °C' }, (v) => { dT = v; render(); });
  const out = ctx.ui.out();
  function kappa() { if (layout === 'both') return 0; const m = 10 / 40, n = 200 / 69, hh = 50, da = 11e-6; return 6 * da * dT * (1 + m) ** 2 / (hh * (3 * (1 + m) ** 2 + (1 + m * n) * (m * m + 1 / (m * n)))); }
  function render() { const bow = kappa() * 1000 ** 2 / 8 * 1000;
    out.innerHTML = `<div class="sub">Bow over 1 m of 40 mm aluminium beam with a 10 mm steel rail</div><div class="big" style="color:${bow > 1 ? 'var(--bad)' : 'var(--good)'}">${fmt(bow, 0)} µm</div>
    <div class="sub">${layout === 'top' ? 'Aluminium grows about twice as much as steel (23 vs 12 µm/m/°C). The pair bends like a bimetal thermostat.' : 'Steel on both sides: the thermal stresses balance, so the beam grows but <b>stays straight</b>.'}</div>`; }
  render(); ctx.frame([0, 3.6, 14], [0, 1.4, 0]);
  return {
    update() {
      // the shown bow saturates (tanh) so even +30 °C stays well above the floor; the readout gives the true value
      const bow = kappa() * 1000 ** 2 / 8 * 1000, target = 0.8 * Math.tanh(bow / 490); kv = lerp(kv, target, 0.08);
      // the beam rests on the support tips (y = 1.0) with or without the bottom rail; the bow is zero at the supports (x = ±4.5)
      const y0 = layout === 'both' ? 0 : -0.2;
      [[al, 1.6], [top, 2.1], [bot, 1.1]].forEach(([b, y]) => { const pa = b.geometry.attributes.position, bs = b.userData.base;
        for (let i = 0; i < pa.count; i++) { const x = bs[3 * i] / 5; pa.array[3 * i + 1] = bs[3 * i + 1] - kv * (1 - x * x / 0.81); } pa.needsUpdate = true; b.geometry.computeVertexNormals(); b.position.y = y + y0; });
      bot.visible = layout === 'both'; lab.position.set(0, 2.2 + y0 - kv, 0); // top face, mid-span
      G3.setLabel(lab, layout === 'top' ? `bows ${fmt(bow, 0)} µm per metre` : 'stays straight');
    }
  };
};

/* ---------------- Newton & energy: lever and screw ---------------- */
SCENES.energy = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 24));
  const lev = new THREE.Group(); W.add(lev);
  const beam = G3.box(8, 0.2, 0.5, COL.body); lev.add(beam);
  const fulc = G3.mesh(new THREE.ConeGeometry(0.4, 1.2, 3), G3.mat(COL.anchor)); W.add(fulc);
  const loadB = G3.box(0.9, 0.9, 0.9, COL.good); W.add(loadB);
  const aIn = G3.arrow(COL.load, { r: 0.07, head: 0.4 }), aOut = G3.arrow(COL.trans, { r: 0.07, head: 0.4 }), aR = G3.arrow(COL.rot, { r: 0.07, head: 0.4 }); W.add(aIn, aOut, aR);
  const lIn = G3.label('', { size: 0.3, color: '#be123c' }), lOut = G3.label('', { size: 0.3, color: '#0f766e' }), lR = G3.label('', { size: 0.3, color: '#6d28d9' }); W.add(lIn, lOut, lR);
  const scr = new THREE.Group(); W.add(scr); const rodS = G3.cyl(0.25, 9, COL.steel, 'x'); scr.add(rodS);
  const helixPts = []; for (let i = 0; i <= 600; i++) { const a = i / 600 * Math.PI * 2 * 30, x = -4.5 + 9 * i / 600; helixPts.push(V(x, 0.26 * Math.cos(a), 0.26 * Math.sin(a))); } const hel = G3.line(helixPts, 0x334155); scr.add(hel);
  const nutS = G3.box(0.9, 0.9, 0.9, COL.screw); W.add(nutS); const curlS = G3.curl(COL.load, 0.6, 0.05); W.add(curlS);
  let mode = 'lever', xf = -1.5, lead = 5, eta = 0.3;
  ctx.ui.seg(null, [{ id: 'lever', label: 'Lever' }, { id: 'screw', label: 'Leadscrew' }], mode, (v) => { mode = v; build(); });
  const box = ctx.ui.section(); const out = ctx.ui.out();
  function build() {
    box.innerHTML = '';
    if (mode === 'lever') ctx.ui.slider({ label: 'Fulcrum position', min: -3.5, max: 3.5, step: 0.1, value: xf, fmt: (v) => `a : b = ${fmt((v + 4), 1)} : ${fmt(4 - v, 1)}` }, (v) => { xf = v; render(); }, box);
    else { ctx.ui.slider({ label: 'Lead (travel per turn)', min: 1, max: 20, step: 1, value: lead, fmt: (v) => v + ' mm' }, (v) => { lead = v; render(); }, box); ctx.ui.seg(null, [{ id: '0.3', label: 'Sliding nut (η≈30%)' }, { id: '0.9', label: 'Ballscrew (η≈90%)' }], String(eta), (v) => { eta = +v; render(); }, box); }
    lev.visible = fulc.visible = loadB.visible = aIn.visible = aOut.visible = aR.visible = lIn.visible = lOut.visible = lR.visible = mode === 'lever';
    scr.visible = nutS.visible = curlS.visible = mode === 'screw'; render();
  }
  function render() {
    if (mode === 'lever') { const a = xf + 4, b = 4 - xf, Fin = 100, Fout = Fin * a / b;
      out.innerHTML = `<div class="stats"><div class="stat"><div class="v">${fmt(Fout, 0)} N</div><div class="k">output force (input 100 N)</div></div><div class="stat"><div class="v">×${fmt(b / a, 2)}</div><div class="k">output moves</div></div><div class="stat"><div class="v">${fmt(Fin + Fout, 0)} N</div><div class="k">fulcrum reaction</div></div></div>
      <div class="sub" style="margin-top:8px">Moment balance: F<sub>in</sub>·a = F<sub>out</sub>·b. Energy balance: F<sub>in</sub>·d<sub>in</sub> = F<sub>out</sub>·d<sub>out</sub>. Force is traded for distance, and <b>nothing is free</b>. The arrows are the free-body diagram.</div>`; }
    else { const F = 2 * Math.PI * eta * 1000 / lead;
      out.innerHTML = `<div class="stats"><div class="stat"><div class="v">${fmt(F, 0)} N</div><div class="k">thrust from 1 N·m torque</div></div><div class="stat"><div class="v">${lead} mm</div><div class="k">travel per turn</div></div></div>
      <div class="sub" style="margin-top:8px">F = 2π·η·Γ / lead. A small lead gives big force and fine resolution but slow travel. Low efficiency (η ≲ 50%) also makes a screw <b>self-locking</b>, which can be a useful "self-principle".</div>`; }
  }
  build(); ctx.frame([0, 3.4, 11], [0, 1.6, 0]);
  return {
    update(t) {
      if (mode === 'lever') { const th = (0.18 * Math.sin(t * 1.4) - 0.04) * Math.min(1, 1.18 / (0.22 * (4 - xf))), H = 1.3; /* a long right arm swings less, so its end and the load stay above the floor */ fulc.position.set(xf, 0.6, 0); lev.position.set(xf, H, 0); beam.position.x = -xf; lev.rotation.z = th;
        const a = xf + 4, b = 4 - xf, Fout = 100 * a / b;
        // everything on the lever comes from one pose: lever-local (origin at the pivot) → world
        const c = Math.cos(th), s = Math.sin(th), onLev = (lx, ly) => V(xf + lx * c - ly * s, H + lx * s + ly * c, 0);
        loadB.position.copy(onLev(b - 0.5, 0.55)); loadB.rotation.z = th; // load sits on the beam's top face near the right end
        const pIn = onLev(-a + 0.25, 0.1); G3.setArrow(aIn, V(pIn.x, pIn.y + 1.4, 0), V(0, -1, 0), 1.4); // push down, tip on the top face
        const lo = clamp(1.4 * Fout / 100, 0.3, 3.2), pOut = onLev(b - 0.5, 1.0); G3.setArrow(aOut, pOut, V(0, 1, 0), lo); // force on the load, from its top face
        const lr = clamp(0.3 + (100 + Fout) / 600, 0.4, 0.95); G3.setArrow(aR, V(xf, H - 0.1 - lr, 0.4), V(0, 1, 0), lr); // fulcrum pushes up, tip at the beam's underside at the pivot
        lIn.position.set(pIn.x, pIn.y + 0.7, 0); G3.setLabel(lIn, 'F in 100 N'); lOut.position.set(pOut.x, pOut.y + lo / 2, 0); G3.setLabel(lOut, `F out ${fmt(Fout, 0)} N`); lR.position.set(xf, H - 0.1 - lr / 2, 0.4); G3.setLabel(lR, `reaction ${fmt(100 + Fout, 0)} N`); }
      else { const x = 3.5 * Math.sin(t * 0.5), ang = (x / (lead / 10)) * 2 * Math.PI; scr.position.set(0, 1.5, 0); scr.rotation.x = ang; nutS.position.set(x, 1.5, 0); curlS.position.set(-4.7, 1.5, 0); curlS.rotation.set(0, Math.PI / 2, ang); }
    }
  };
};

/* ---------------- Design thinking: stick figures ---------------- */
SCENES.design = function (ctx) {
  const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 24));
  const sticks = new THREE.Group(), flesh = new THREE.Group(); W.add(sticks, flesh);
  const R = (color) => { const r = G3.rod(0.05, color || COL.dark); sticks.add(r); return r; };
  const J = (color) => { const s = G3.sphere(0.14, color || COL.accent); sticks.add(s); return s; };
  const B = (w, h2, d, color) => { const b = G3.box(w, h2, d, color || COL.body2, { transparent: true, opacity: 0.75, unique: true }); flesh.add(b); return b; };
  // Gantry geometry. Every stick and every block below is placed from ONE kinematic state (gantry x, carriage
  // position yc along the bridge, tool height zt), and each block is centred on the stick it fleshes out.
  const YR = 0.2, ZR = 2, YB = 3, LR = 2.4; // rail line height, rail lines at z = ±ZR, bridge line height, ram length
  const railA = R(), railB = R(); G3.placeRod(railA, V(-4, YR, -ZR), V(4, YR, -ZR)); G3.placeRod(railB, V(-4, YR, ZR), V(4, YR, ZR));
  const colA = R(), colB = R(), bridge = R(), ram = R(); const jA = J(COL.trans), jB = J(COL.trans), jC = J(COL.rot), jT = J(COL.hot);
  const fRa = B(8.4, 0.4, 0.6, COL.alu), fRb = B(8.4, 0.4, 0.6, COL.alu); fRa.position.set(0, YR, -ZR); fRb.position.set(0, YR, ZR); // rails 0 … 0.4
  const fXa = B(1.4, 0.3, 0.8), fXb = B(1.4, 0.3, 0.8);     // X carriages riding on the rails (0.4 … 0.7)
  const fCa = B(1.2, 2.0, 0.5), fCb = B(1.2, 2.0, 0.5);     // columns, carriage top (0.7) up to the bridge (2.7)
  const fBr1 = B(0.3, 0.6, 4.6), fBr2 = B(0.3, 0.6, 4.6);   // twin-beam bridge (2.7 … 3.3), centred on the bridge line
  const fY = B(1.5, 0.8, 0.8, COL.body);                     // Y carriage straddling both beams
  const fRam = B(0.36, LR, 0.36, COL.body);                  // ram: slides vertically through the Y carriage, between the beams
  const labs = [['X axis: bearing + drive', jA], ['Y carriage', jC], ['tool point', jT]].map(([t, j]) => { const l = G3.label(t, { size: 0.26 }); W.add(l); l.userData.j = j; return l; });
  let topic = 'stick', showFlesh = 0, target = 0;
  const TXT = {
    stick: `<div class="sub">Begin every machine as a <b>stick figure</b>: lines for structure, dots for bearings and drives, arrows for motion. It forces you to define the sensitive directions, the structural loop and where the centres of action are, before you have committed to sizes.</div>`,
    frdparrc: `<div class="sub" style="margin-bottom:6px"><b>FRDPARRC</b>: Slocum's design table, one row per idea:</div>
      <table style="font-size:12px;border-collapse:collapse;width:100%">${[['FR', 'Functional Requirement', 'Move tool 300 mm in X, ±10 µm'], ['DP', 'Design Parameter', 'Gantry on 2 profile rails, ballscrew'], ['A', 'Analysis', 'Error budget, stiffness, Abbe offsets'], ['R', 'References', 'Catalogues, prior machines, papers'], ['R', 'Risks', 'Racking if driven on one side'], ['C', 'Countermeasures', 'Dual drive or drive at centre of friction']].map((r) => `<tr><td style="padding:3px 6px 3px 0;font-weight:700;color:var(--accent)">${r[0]}</td><td style="padding:3px 6px;color:var(--ink2)">${r[1]}</td><td style="padding:3px 0">${r[2]}</td></tr>`).join('')}</table>`,
    occam: `<div class="sub"><b>Occam's razor</b>: the simplest design that meets the functional requirements usually wins. Every part you add is another tolerance, cost and failure mode.<br><br><b>Self-principles</b>: let the load help you. An aircraft plug door is pushed <i>tighter</i> into its seal by cabin pressure. Back-to-back angular-contact bearings use axial growth to cancel radial growth. A self-locking screw holds its load with no brake.</div>`
  };
  ctx.ui.seg(null, [{ id: 'stick', label: 'Stick figures' }, { id: 'frdparrc', label: 'FRDPARRC' }, { id: 'occam', label: 'Occam & self-help' }], topic, (v) => { topic = v; out.innerHTML = TXT[v]; });
  ctx.ui.buttons([{ label: 'Flesh it out ↔ back to sticks', primary: true, onClick: () => { target = target ? 0 : 1; } }]);
  const out = ctx.ui.out(); out.innerHTML = TXT.stick;
  ctx.frame([7, 5.5, 8], [0, 2.0, 0]);
  return {
    update(t) {
      // the kinematic state: gantry x, Y carriage yc along the bridge (kept clear of the columns), tool point height zt (0.8 … 1.8)
      const x = 2.8 * Math.sin(t * 0.5), yc = 1.3 * Math.sin(t * 0.8 + 1), zt = 1.3 - 0.5 * Math.sin(t * 1.3);
      // sticks: columns rise from the rail lines to the bridge line; the fixed-length ram passes through the Y-carriage joint
      G3.placeRod(colA, V(x, YR, -ZR), V(x, YB, -ZR)); G3.placeRod(colB, V(x, YR, ZR), V(x, YB, ZR)); G3.placeRod(bridge, V(x, YB, -ZR), V(x, YB, ZR)); G3.placeRod(ram, V(x, zt + LR, yc), V(x, zt, yc));
      jA.position.set(x, YR, -ZR); jB.position.set(x, YR, ZR); jC.position.set(x, YB, yc); jT.position.set(x, zt, yc);
      // blocks: same state, centred on their sticks
      fXa.position.set(x, 0.55, -ZR); fXb.position.set(x, 0.55, ZR); fCa.position.set(x, 1.7, -ZR); fCb.position.set(x, 1.7, ZR);
      fBr1.position.set(x - 0.45, YB, 0); fBr2.position.set(x + 0.45, YB, 0); fY.position.set(x, YB, yc); fRam.position.set(x, zt + LR / 2, yc);
      labs.forEach((l) => l.position.copy(l.userData.j.position)); // labels on their joints
      showFlesh = lerp(showFlesh, target, 0.06);
      flesh.children.forEach((b) => { b.material.opacity = 0.8 * showFlesh; b.visible = showFlesh > 0.02; });
    }
  };
};
