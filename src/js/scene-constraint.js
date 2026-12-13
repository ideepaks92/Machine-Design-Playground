/* =====================================================================
   Constraint scene — ideal constraint rods on a rigid body, live
   screw-theory analysis, animated freedoms, misfit / thermal forces.
   cfg: { variants:[{id,label}], edit:bool, misfit:'floor'|'thermal'|'tolerance', reseat:bool }
   ===================================================================== */
SCENES.constraint = function (ctx, cfg) {
  const V3 = (a) => new THREE.Vector3(a[0], a[1], a[2]);
  const world = new THREE.Group(); ctx.root.add(world);
  const variants = cfg.variants || [{ id: cfg.preset, label: '' }];
  let pre, cons = [], body, bodyMeshes = [], consG, freeG, staticG, A = null, sel = -1, forces = null, misVal = 0, seed = 1;
  let mode = 'look', addDir = 'normal', ghost = null, reseat = null, misPose = null;
  let outEl, goalEl, misSlider = null;
  let hoverI = -1, coach = null, coachI = -1, visAge = 99, floorY = 0;
  const decor = [], vray = new THREE.Raycaster(), _cv = new THREE.Vector3(), _pv = new THREE.Vector3();
  const LAB_T = [0.5, 0.35, 0.65, 0.2, 0.8]; // where along a rod (anchor → body) its name may sit; the first visible spot wins

  /* ---------- UI ---------- */
  if (variants.length > 1) ctx.ui.seg(null, variants, variants[0].id, (id) => load(id));
  ctx.ui.note(cfg.edit
    ? 'Choose <b>＋ Add constraint</b> at the top left of the model, then click a face of the block. Click any <b>grey rod</b> to remove it.'
    : 'Each <b>grey rod</b> is one constraint. Click a rod in the model to remove it, and click it again to put it back.');
  if (cfg.misfit) {
    const M = {
      floor: { label: 'Misfit (uneven floor / misaligned hinge)', min: 0, max: 2, step: 0.05, fmt: (v) => v.toFixed(2) + ' mm' },
      thermal: { label: 'Temperature rise ΔT (steel shaft, aluminium housing)', min: 0, max: 40, step: 1, fmt: (v) => '+' + v + ' °C' },
      tolerance: { label: 'Manufacturing error per contact', min: 0, max: 20, step: 1, fmt: (v) => '± ' + v + ' µm' }
    }[cfg.misfit];
    misSlider = ctx.ui.slider({ ...M, value: 0 }, (v) => { misVal = v; computeMisfit(); });
    if (cfg.misfit === 'tolerance') ctx.ui.buttons([{ label: 'Re-roll errors', onClick: () => { seed++; computeMisfit(); } }]);
  }
  if (cfg.reseat) ctx.ui.buttons([{ label: 'Lift it off & set it back down', primary: true, onClick: () => { reseat = { t: 0 }; } }]);
  outEl = ctx.ui.out();
  if (cfg.edit) {
    let tb = null;
    const sync = () => { ['look', 'add'].forEach((k) => tb.btns[k].classList.toggle('on', k === mode)); ['normal', 'x', 'y', 'z'].forEach((k) => tb.btns[k].classList.toggle('on', k === addDir)); };
    tb = ctx.tools([[{ id: 'look', label: 'View', title: 'Orbit the view; click rods to remove them' }, { id: 'add', label: '＋ Add constraint', title: 'Click a face of the body to add a constraint' }],
      [{ id: 'normal', label: '⊥ Normal', title: 'Constraint perpendicular to the face you click' }, { id: 'x', label: 'X' }, { id: 'y', label: 'Y' }, { id: 'z', label: 'Z' }]], 'look', (id) => {
      if (id === 'look' || id === 'add') { mode = id; if (ghost) ghost.visible = false; ctx.hint(mode === 'add' ? 'Click a face to add a constraint · drag to orbit' : 'Click a rod to remove it · drag to orbit'); }
      else addDir = id;
      sync();
    });
    sync();
  }
  ctx.hint('Click a rod to remove or restore it · drag to orbit');

  /* ---------- build ---------- */
  function load(id) {
    pre = PRESETS.constraint.find((p) => p.id === id);
    cons = pre.cons.map((c) => ({ p: c.p.slice(), u: MD.unit(c.u), len: c.len || 1.2, on: true, user: false }));
    sel = -1; reseat = null; seed = 1;
    world.clear(); G3.disposeTree(world);
    staticG = new THREE.Group(); consG = new THREE.Group(); freeG = new THREE.Group(); world.add(staticG, consG, freeG);
    // body
    body = new THREE.Group(); body.matrixAutoUpdate = false; bodyMeshes = [];
    // pre.see: a see-through plate, so contacts underneath stay visible and clickable (labels still keep off it: mask)
    const seeO = pre.see ? { transparent: true, opacity: pre.see, depthWrite: false } : null;
    for (const part of pre.body.parts) {
      let m;
      if (part.type === 'box') m = G3.box(...part.size, COL.body, seeO);
      else if (part.type === 'cyl') m = G3.cyl(part.r, part.len, part.r > 1 ? COL.body2 : COL.body, part.axis, seeO, 40);
      else m = G3.sphere(part.r, COL.steel, { metalness: 0.5, roughness: 0.3 });
      if (seeO && part.type !== 'sphere') { m.castShadow = false; m.userData.mask = true; }
      m.position.set(...part.pos); body.add(m); bodyMeshes.push(m);
      const e = new THREE.LineSegments(new THREE.EdgesGeometry(m.geometry, 30), new THREE.LineBasicMaterial({ color: 0x1e3a8a, transparent: true, opacity: 0.35 }));
      e.position.copy(m.position); body.add(e);
    }
    world.add(body);
    // decor: solid ground parts (rails, housings). A rod whose line meets one ends on it, so nothing passes through.
    decor.length = 0; let minY = Infinity;
    const addDecor = (m, bottom) => { staticG.add(m); decor.push(m); minY = Math.min(minY, bottom); };
    for (const d of pre.decor || []) {
      if (d.type === 'housing') { // bearing housing ring around the shaft; the radial rods end on its inner face
        const R = d.r || 0.42, ring = G3.mesh(new THREE.TorusGeometry(R, 0.09, 12, 48), G3.mat(COL.alu, { transparent: true, opacity: 0.55 }));
        ring.rotation.y = Math.PI / 2; ring.position.set(d.x, pre.body.center[1], 0); addDecor(ring, pre.body.center[1] - R - 0.09);
      } else if (d.type === 'rail') {
        const r = G3.box(6.5, 0.18, d.kind === 'profile' ? 0.22 : 0.3, COL.steel, { metalness: 0.4 }); r.position.set(0, 1.25, d.z); addDecor(r, 1.16);
      } else if (d.type === 'vblock') { // vee way: a 90° groove whose two walls face the two vee pads
        const z0 = d.z, yb = d.bottom, yr = d.rim, half = yr - yb, base = yb - 0.16, lip = 0.12, s = new THREE.Shape();
        s.moveTo(z0 - half - lip, base); s.lineTo(z0 + half + lip, base); s.lineTo(z0 + half + lip, yr); s.lineTo(z0 + half, yr);
        s.lineTo(z0, yb); s.lineTo(z0 - half, yr); s.lineTo(z0 - half - lip, yr); s.closePath();
        const g = new THREE.ExtrudeGeometry(s, { depth: 6.5, bevelEnabled: false }); g.translate(0, 0, -3.25); g.rotateY(-Math.PI / 2);
        addDecor(G3.mesh(g, G3.mat(COL.steel, { metalness: 0.4 })), base);
      } else if (d.type === 'flat') { // flat way
        const r = G3.box(6.5, d.top - d.bottom, d.w || 0.3, COL.steel, { metalness: 0.4 }); r.position.set(0, (d.top + d.bottom) / 2, d.z); addDecor(r, d.bottom);
      }
    }
    staticG.updateMatrixWorld(true);
    if (ghost) ghost = null; coach = null;
    buildRods();
    // floor under everything: anchors, body and ground parts
    for (const c of cons) minY = Math.min(minY, c.p[1] - c.u[1] * c.gl - 0.1);
    for (const part of pre.body.parts) minY = Math.min(minY, part.pos[1] - (part.size ? part.size[1] / 2 : part.r || 0.3));
    floorY = Math.min(minY - 0.12, 0.25); staticG.add(G3.floor(floorY, 14));
    const c = pre.body.center, cam = pre.cam || { pos: [c[0] + 5.2, c[1] + 3.4, c[2] + 6.8], target: [c[0], c[1] - 0.2, c[2]] };
    ctx.frame(cam.pos, cam.target);
    ctx.setInfo({ real: pre.real, idea: ctx.lesson.idea + (pre.lesson && variants.length > 1 ? '<br><span class="sub">' + pre.lesson + '</span>' : ''), tries: pre.tries || [] });
    analyze();
  }

  // how far the body reaches from point o along unit direction d (rest pose, part bounding boxes)
  function reach(o, d) {
    let m = -Infinity;
    for (const p of pre.body.parts) {
      const ax = p.type === 'cyl' ? p.axis || 'y' : null;
      const hx = p.size ? p.size[0] / 2 : ax === 'x' ? p.len / 2 : p.r, hy = p.size ? p.size[1] / 2 : ax === 'y' ? p.len / 2 : p.r, hz = p.size ? p.size[2] / 2 : ax === 'z' ? p.len / 2 : p.r;
      for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) m = Math.max(m, (p.pos[0] + sx * hx - o.x) * d.x + (p.pos[1] + sy * hy - o.y) * d.y + (p.pos[2] + sz * hz - o.z) * d.z);
    }
    return m;
  }
  // free length (at most 0.85) for a freedom arrow from o along dir, before it would reach the floor or a ground part
  function room(o, dir) {
    let L = dir.y < -1e-6 ? Math.min(0.85, (o.y - floorY - 0.03) / -dir.y) : 0.85;
    vray.set(o, dir); vray.near = 0; vray.far = L;
    const hit = vray.intersectObjects(decor, false)[0]; if (hit) L = hit.distance - 0.05;
    return L;
  }
  // a rod ends where its line first meets a ground part; otherwise at its own length, on a grey anchor block
  function groundLen(c) {
    if (!decor.length) return c.len;
    vray.set(V3(c.p), V3(c.u).negate()); vray.near = 0; vray.far = c.len + 0.4;
    const hit = vray.intersectObjects(decor, false)[0];
    return hit && hit.distance > 0.2 ? hit.distance : c.len;
  }
  function buildRods() {
    consG.clear(); hoverI = -1;
    cons.forEach((c, i) => {
      c.gl = groundLen(c); const onGround = c.gl < c.len - 1e-6;
      const g = new THREE.Group(); const anchor = V3(c.p).addScaledVector(V3(c.u), -c.gl);
      const rod = G3.rod(0.035, COL.rod, { unique: true });
      const ballA = G3.sphere(0.075, COL.dark), ballB = G3.sphere(0.075, COL.dark);
      ballA.position.copy(anchor); g.add(rod, ballA, ballB);
      let base = null;
      if (!onGround) { base = G3.box(0.2, 0.2, 0.2, COL.anchor); base.position.copy(anchor); base.userData.ci = i; g.add(base); }
      const lab = G3.label('C' + (i + 1), { size: 0.26 });
      g.add(lab); g.userData = { i, rod, ballA, ballB, base, lab, anchor, t: 0.5 };
      rod.userData.ci = i; ballA.userData.ci = i; ballB.userData.ci = i;
      consG.add(g);
    });
    visAge = 99;
  }

  function analyze() {
    const act = []; cons.forEach((c, i) => { if (c.on) act.push(i); });
    A = MD.analyzeConstraints(act.map((i) => cons[i]), pre.body.center); A.map = act;
    buildFreedoms(); computeMisfit();
  }

  function buildFreedoms() {
    freeG.clear(); G3.disposeTree(freeG);
    const c = V3(pre.body.center);
    A.freedoms.forEach((f, k) => {
      const g = new THREE.Group(); const color = f.kind === 'T' ? COL.trans : f.kind === 'R' ? COL.rot : COL.screw;
      let lab;
      if (f.kind === 'T') { // two arrows that start clear of the body (even at the end of its animated slide) and point outward
        const d = V3(f.v).normalize(), a1 = G3.arrow(color, { r: 0.04, mat: { unique: true } }), a2 = G3.arrow(color, { r: 0.04, mat: { unique: true } });
        const e1 = reach(c, d) + 0.49, e2 = reach(c, d.clone().negate()) + 0.49, nd = d.clone().negate();
        const o1 = c.clone().addScaledVector(d, e1), o2 = c.clone().addScaledVector(d, -e2), L1 = room(o1, d), L2 = room(o2, nd); // each arrow stops short of the floor and the ground parts; with no room it is left out
        G3.setArrow(a1, o1, d, L1); G3.setArrow(a2, o2, nd, L2); a1.visible = L1 > 0.4; a2.visible = L2 > 0.4; g.add(a1, a2);
        lab = G3.label(f.label + ' slide', { color: '#0d9488', size: 0.28 }); lab.position.copy(a1.visible || !a2.visible ? o1.addScaledVector(d, L1) : o2.addScaledVector(nd, L2)); g.add(lab); // on an arrow tip
      } else {
        const d = V3(f.dir), q = V3(f.point);
        g.add(G3.dashed(q.clone().addScaledVector(d, -4.5), q.clone().addScaledVector(d, 4.5), color, 0.16));
        const cu = G3.curl(color, 0.32); cu.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), d);
        // the curl sits on the axis just beyond where the axis leaves the body, so it never cuts through the part
        const s = Math.max(reach(q, d) + 0.42, 0.6); cu.position.copy(q).addScaledVector(d, s); g.add(cu);
        lab = G3.label(f.label + (f.kind === 'S' ? ' screw' : ' rotate'), { color: f.kind === 'R' ? '#7c3aed' : '#c2410c', size: 0.28 });
        lab.position.copy(cu.position); g.add(lab); // on the curl
      }
      g.userData.k = k; g.userData.lab = lab; freeG.add(g);
    });
  }

  function rng(i) { const x = Math.sin((i + 1) * 12.9898 * seed + seed * 78.233) * 43758.5453; return (x - Math.floor(x)) * 2 - 1; }
  function computeMisfit() {
    const act = A.map; let e = null;
    if (cfg.misfit && misVal > 0) {
      if (cfg.misfit === 'floor') e = act.map((i) => (i === (pre.misfitAt || 0) ? -misVal : 0));
      else if (cfg.misfit === 'thermal') e = MD.thermalMisfit(act.map((i) => cons[i]), pre.body.center, 11e-6 * misVal, 100);
      else e = act.map((i) => rng(i) * misVal / 1000);
    }
    forces = e ? MD.misfitForces(A, e, 50) : null;
    // rigid-body response (how the body shifts instead of straining): least squares twist
    misPose = null;
    if (e) {
      const M = MD.jacobiEig((function () { const G = []; for (let a = 0; a < 6; a++) { G.push([]); for (let b = 0; b < 6; b++) { let s = 0; for (const r of A.rows) s += r[a] * r[b]; G[a].push(s); } } return G; })());
      const Ate = [0, 0, 0, 0, 0, 0]; A.rows.forEach((r, i) => { for (let a = 0; a < 6; a++) Ate[a] += r[a] * e[i]; });
      const lmax = Math.max(1, M[5].val); const t = [0, 0, 0, 0, 0, 0];
      for (const p of M) { if (p.val < 1e-9 * lmax) continue; const c = p.vec.reduce((s, x, j) => s + x * Ate[j], 0) / p.val; for (let a = 0; a < 6; a++) t[a] += c * p.vec[a]; }
      // exaggerate so the largest attachment-point motion is ~0.12 units
      let mx = 0; for (const c of cons) { const v = MD.add([t[3], t[4], t[5]], MD.cross([t[0], t[1], t[2]], c.p)); mx = Math.max(mx, MD.norm(v)); }
      if (mx > 1e-9) misPose = { w: [t[0], t[1], t[2]], v: [t[3], t[4], t[5]], s: 0.12 / mx };
    }
    renderOut();
  }

  function goalMet() {
    const g = pre.goal; if (!g) return false;
    if (A.dof !== g.dof || A.redundant !== g.red) return false;
    for (const f of g.free || []) { const tw = f.trans ? MD.translationTwist(f.trans) : MD.rotationTwist(f.rot, f.at); if (!MD.twistAllowed(A.rows, tw)) return false; }
    return true;
  }

  function renderOut() {
    let cls, txt;
    if (A.dof === 0 && A.redundant === 0) { cls = 'good'; txt = '✓ Exactly constrained'; }
    else if (A.redundant === 0) { cls = 'info'; txt = `Under-constrained · ${A.dof} free`; }
    else if (A.dof === 0) { cls = 'bad'; txt = `Over-constrained · ${A.redundant} redundant`; }
    else { cls = 'warn'; txt = `${A.dof} free and ${A.redundant} redundant`; }
    const fchips = A.freedoms.map((f, k) => `<button class="fchip ${f.kind}${sel === k ? ' on' : ''}" data-k="${k}"><i>${f.label}</i>${f.kind === 'T' ? 'slide' + (axisName(f.v) ? ' along ' + axisName(f.v) : '') : (f.kind === 'R' ? 'rotate' : 'screw') + (axisName(f.dir) ? ' about ' + axisName(f.dir) : '')}</button>`).join('');
    let mis = '';
    if (forces) {
      const mx = Math.max(0, ...forces.map(Math.abs));
      mis = `<div style="margin-top:10px" class="sub">Internal force with <b>no external load</b>:</div><div class="big" style="color:${mx > 1 ? 'var(--bad)' : 'var(--good)'}">${fmtN(mx)}</div>` +
        `<div class="sub">${mx > 1 ? 'Redundant constraints fight. The error has to be absorbed as strain.' : 'Nothing fights: the body just shifts slightly (shown exaggerated).'}</div>`;
    }
    const g = pre.goal; const done = goalMet();
    outEl.innerHTML = `<div class="status ${cls}">${txt}</div>
      <div class="stats"><div class="stat"><div class="v">${A.n}</div><div class="k">constraints</div></div><div class="stat"><div class="v">${A.rank}</div><div class="k">independent</div></div><div class="stat"><div class="v" style="color:var(--rot)">${A.dof}</div><div class="k">freedoms</div></div><div class="stat"><div class="v" style="color:${A.redundant ? 'var(--warn)' : 'inherit'}">${A.redundant}</div><div class="k">redundant</div></div></div>
      ${A.freedoms.length ? `<div class="chips">${fchips}<button class="fchip${sel === -1 ? ' on' : ''}" data-k="-1">cycle all</button></div>` : '<div class="sub" style="margin-top:8px">No freedoms left: the body cannot move without stretching a constraint.</div>'}
      ${mis}
      ${g ? `<div class="goal${done ? ' done' : ''}"><div class="g"></div><div>${g.text}</div></div>` : ''}`;
    outEl.querySelectorAll('.fchip').forEach((b) => b.onclick = () => { sel = +b.dataset.k; renderOut(); });
    ctx.banner(done && g ? '✓ Goal reached: ' + (g.dof === 0 ? 'exactly constrained.' : 'exactly the freedoms you wanted, nothing redundant.') : null, 'good');
    // rod colouring
    const mxF = forces ? Math.max(1, ...forces.map(Math.abs)) : 1;
    consG.children.forEach((g) => {
      const i = g.userData.i, c = cons[i], ai = A.map.indexOf(i);
      const m = g.userData.rod.material; let col = COL.rod, op = 1;
      if (!c.on) { col = COL.rodOff; op = 0.35; }
      else if (forces && Math.abs(forces[ai]) > 1) { const f = Math.abs(forces[ai]) / mxF; col = new THREE.Color(COL.fight).lerp(new THREE.Color(COL.hot), f).getHex(); }
      else if (A.fighting[ai]) col = COL.fight;
      m.color.setHex(col); m.transparent = op < 1; m.opacity = op;
      g.userData.rod.userData.r0 = c.on && forces && Math.abs(forces[ai]) > 1 ? 0.035 + 0.05 * Math.abs(forces[ai]) / mxF : 0.035;
      g.userData.ballB.visible = g.userData.ballA.visible = c.on; if (g.userData.base) g.userData.base.visible = c.on; // a removed rod stays only as a faint ghost, so a freedom arrow along its line meets no solid block
      G3.setLabel(g.userData.lab, 'C' + (i + 1) + (c.on && forces && Math.abs(forces[ai]) > 1 ? '  ' + fmtN(Math.abs(forces[ai])) : ''));
      g.userData.lab.material.opacity = c.on ? 1 : 0.5;
      // name every rod on small presets (the tips refer to C1…C6); on big ones only label rods that carry a fight force
      g.userData.lab.visible = cons.length <= 6 || !!(c.on && forces && Math.abs(forces[ai]) > 1);
    });
    placeCoach();
  }
  // coach mark: until you have clicked once, point at a real rod (or, in edit mode, at the block) and say what a click does
  function placeCoach() {
    if (coach && coach.parent) coach.parent.remove(coach);
    coach = null; coachI = -1;
    if (cfg.edit ? SCENES.constraint.coachedAdd : SCENES.constraint.coached) return;
    if (cfg.edit && !cons.length) {
      const top = V3(pre.body.center); top.y += reach(top, new THREE.Vector3(0, 1, 0));
      coach = G3.label('Choose ＋ Add constraint, then click the block', { coach: true }); coach.userData.local = top; world.add(coach); return;
    }
    let i = -1, best = Infinity; // the active rod nearest the camera: C1 can sit under or behind the body
    cons.forEach((c, k) => { if (!c.on) return; const dd = ctx.camera.position.distanceToSquared(V3(c.p).addScaledVector(V3(c.u), -c.gl / 2)); if (dd < best) { best = dd; i = k; } });
    if (i < 0) return;
    coachI = i; coach = G3.label('Click C' + (i + 1) + ' to remove it', { coach: true }); world.add(coach);
  }
  // the spot along a rod (anchor → body end) that the camera can actually see, so a name never points at a hidden point
  function visibleT(u, p) {
    const cam = ctx.camera.position, objs = bodyMeshes.filter((m) => !(m.material.transparent && m.material.opacity < 0.5)).concat(decor); // you can see through a see-through plate
    consG.children.forEach((g) => { const w = g.userData; if (w !== u) { objs.push(w.rod, w.ballA, w.ballB); if (w.base) objs.push(w.base); } });
    for (const t of LAB_T) {
      _pv.copy(u.anchor).lerp(p, t); _cv.subVectors(_pv, cam); const dist = _cv.length(); _cv.divideScalar(dist);
      vray.set(cam, _cv); vray.near = 0; vray.far = Math.max(0.01, dist - 0.08);
      if (!vray.intersectObjects(objs, false).length) return t;
    }
    return u.t;
  }
  const axisName = (d) => { const a = d.map(Math.abs); const i = a.indexOf(Math.max(...a)); return a[i] > 0.999 ? 'XYZ'[i] : ''; };

  /* ---------- motion ---------- */
  function twistMatrix(w, v, s) {
    const M = new THREE.Matrix4(); const wn = Math.hypot(...w);
    if (wn < 1e-9) return M.makeTranslation(v[0] * s, v[1] * s, v[2] * s);
    const wh = V3(w).divideScalar(wn); const q = V3(MD.cross(w, v)).divideScalar(wn * wn); const pitch = MD.dot(w, v) / (wn * wn);
    const th = wn * s;
    const T1 = new THREE.Matrix4().makeTranslation(q.x, q.y, q.z), R = new THREE.Matrix4().makeRotationAxis(wh, th), T2 = new THREE.Matrix4().makeTranslation(-q.x, -q.y, -q.z);
    const Tp = new THREE.Matrix4().makeTranslation(wh.x * pitch * th, wh.y * pitch * th, wh.z * pitch * th);
    return M.multiplyMatrices(Tp, T1).multiply(R).multiply(T2);
  }

  function update(t, dt) {
    let M = new THREE.Matrix4();
    const nF = A.freedoms.length;
    let active = -2;
    if (reseat) {
      reseat.t += dt; const r = reseat.t; let y = 0, rock = 0;
      if (r < 0.6) y = ease(r / 0.6) * 0.9; else if (r < 1.0) y = 0.9; else if (r < 1.5) y = 0.9 * (1 - ease((r - 1.0) / 0.5)); else y = 0;
      const jig = r > 0.6 && r < 1.5 ? Math.sin(r * 9) * 0.06 * (r < 1.0 ? 1 : 1 - (r - 1) / 0.5) : 0;
      if (r > 1.5 && A.redundant > 0) rock = 0.06 * Math.sin((r - 1.5) * 14) * Math.exp(-(r - 1.5) * 1.2);
      M.makeTranslation(jig, y, jig * 0.6);
      if (rock) { const ax = new THREE.Vector3(1, 0, 1).normalize(); const c = V3(pre.body.center); M.multiply(new THREE.Matrix4().makeTranslation(c.x, c.y - 0.2, c.z)).multiply(new THREE.Matrix4().makeRotationAxis(ax, rock)).multiply(new THREE.Matrix4().makeTranslation(-c.x, -c.y + 0.2, -c.z)); }
      if (r > 1.5 + (A.redundant > 0 ? 3 : 0)) reseat = null;
    } else if (nF > 0 && mode !== 'add') {
      active = sel >= 0 && sel < nF ? sel : Math.floor(t / 3) % nF;
      const f = A.freedoms[active]; const amp = f.kind === 'T' ? 0.35 : 0.16;
      const s = amp * Math.sin((2 * Math.PI * t) / 1.5);
      M = f.kind === 'T' ? twistMatrix([0, 0, 0], f.v, s) : twistMatrix(f.w, f.v, s);
    }
    if (misPose) M.multiply(twistMatrix(misPose.w, misPose.v, misPose.s));
    body.matrix.copy(M); body.matrixWorldNeedsUpdate = true;
    // rods follow; each name sits on a visible stretch of its rod (re-checked a few times a second)
    const recheck = ++visAge > 12; if (recheck) visAge = 0;
    consG.children.forEach((g) => {
      const u = g.userData, c = cons[u.i]; const p = V3(c.p).applyMatrix4(M);
      u.rod.userData.r = (u.rod.userData.r0 || 0.035) * (hoverI === u.i ? 1.7 : 1);
      G3.placeRod(u.rod, u.anchor, p); u.ballB.position.copy(p);
      if (recheck) u.t = visibleT(u, p);
      u.lab.position.copy(u.anchor).lerp(p, u.t);
      if (coach && coachI === u.i) { coach.position.copy(u.lab.position); u.lab.visible = false; }
    });
    if (coach && coach.userData.local) coach.position.copy(coach.userData.local).applyMatrix4(M);
    freeG.children.forEach((g) => { const on = active === g.userData.k || active === -2; g.visible = on || nF <= 2; g.traverse((o) => { if (o.material) { o.material.transparent = true; o.material.opacity = on ? 1 : 0.18; } });
      if (g.userData.lab) g.userData.lab.visible = active === g.userData.k || (active === -2 && nF === 1); }); // only the freedom being animated is named
  }

  /* ---------- picking ---------- */
  function rodHit(ray) {
    const hits = ray.intersectObjects(consG.children, true).filter((x) => x.object.userData.ci !== undefined);
    return hits.length ? hits[0].object.userData.ci : -1;
  }
  function bodyHit(ray) {
    const hits = ray.intersectObjects(bodyMeshes, false); if (!hits.length) return null;
    const hp = hits[0]; const n = hp.face.normal.clone().transformDirection(hp.object.matrixWorld).normalize();
    return { p: hp.point.clone(), n };
  }
  function dirFor(n) {
    if (addDir === 'normal') return n.clone().negate();
    const ax = { x: new THREE.Vector3(1, 0, 0), y: new THREE.Vector3(0, 1, 0), z: new THREE.Vector3(0, 0, 1) }[addDir];
    const d = ax.dot(n); return d > 0.05 ? ax.clone().negate() : ax.clone();
  }
  function onClick(ray) {
    if (reseat) return;
    if (mode === 'add') {
      const b = bodyHit(ray); if (!b) return;
      const u = dirFor(b.n); const p = [b.p.x, b.p.y, b.p.z].map((x) => Math.round(x * 100) / 100);
      cons.push({ p, u: [u.x, u.y, u.z], len: 1.1, on: true, user: true }); SCENES.constraint.coachedAdd = true; sel = -1; buildRods(); analyze(); return;
    }
    const i = rodHit(ray); if (i < 0) return;
    const c = cons[i], name = 'C' + (i + 1), msg = c.user ? name + ' deleted' : c.on ? name + ' removed · click it again to put it back' : name + ' put back';
    if (c.user) cons.splice(i, 1); else c.on = !c.on;
    if (!SCENES.constraint.coached) { SCENES.constraint.coached = true; ctx.toast(msg); }
    sel = -1; buildRods(); analyze();
  }
  function onHover(ray) {
    if (mode === 'add') {
      const b = bodyHit(ray);
      if (!ghost) { ghost = G3.rod(0.035, COL.accent, { transparent: true, opacity: 0.6, unique: true }); world.add(ghost); }
      ghost.visible = !!b; if (b) { const u = dirFor(b.n); G3.placeRod(ghost, b.p.clone().addScaledVector(u, -groundLen({ p: b.p.toArray(), u: u.toArray(), len: 1.1 })), b.p); } // the preview stops on a ground part, like the rod it previews
      ctx.stage.style.cursor = b ? 'crosshair' : 'default';
    } else { const i = rodHit(ray); setHover(i); ctx.stage.style.cursor = i >= 0 ? 'pointer' : 'default'; }
  }
  function setHover(i) { // the rod under the pointer glows and thickens, so you can see what a click will change
    if (i === hoverI) return; hoverI = i;
    consG.children.forEach((g) => { const m = g.userData.rod.material, on = g.userData.i === i; m.emissive.setHex(on ? 0x2f5bea : 0x000000); m.emissiveIntensity = on ? 0.6 : 1; });
  }
  function onLeave() { setHover(-1); if (ghost) ghost.visible = false; ctx.stage.style.cursor = 'default'; }

  load(variants[0].id);
  return { update, onClick, onHover, onLeave, dispose() { ctx.stage.style.cursor = 'default'; } };
};
