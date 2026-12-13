/* =====================================================================
   Coupling a vertical motor to its load.  Who carries the axial and
   radial loads: the motor's bearings, or bearings made for the job?
   Physics in N, mm, N·mm.  3D view: 1 unit = 50 mm.
   ===================================================================== */
const COUPLING = (function () {
  const g = 9.81, E = 210e3;
  const EIof = (d) => E * Math.PI * Math.pow(d, 4) / 64;
  // Motor (typical 400 W servo): rear-to-front bearing span a, front bearing to coupling centre c.
  const M = { a: 80, c: 40, EI: EIof(14), kF: 30e3, kR: 30e3, kAx: 15e3, tipAllow: 245, axAllow: 74, life: 20000 };
  M.FAllow = M.tipAllow * (M.a + M.c) / M.a; M.RAllow = M.tipAllow * M.c / M.a;
  // Driven shaft in its own housing. Distances below the coupling centre: upper locating pair d1, lower floating bearing d2, body b.
  const D = { d1: 50, d2: 120, b: 160, EI: EIof(15), kU: 60e3, kL: 30e3, kAx: 60e3, radAllow: 2000, axAllow: 2000 };
  // Representative values for ~14 mm bore couplings. allow = [offset mm, angle deg, axial mm].
  const TYPES = {
    rigid: { label: 'Rigid', cons: 6, carry: 'rigid' },
    jaw: { label: 'Jaw (spider)', cons: 1, kr: 900, kb: 15e3, slip: 25, allow: [0.15, 1.0, 1.0], carry: 'slides' },
    oldham: { label: 'Oldham', cons: 3, fr: 25, kb: 8e3, bind: 3e6, slip: 10, allow: [0.4, 0.5, 0.3], carry: 'slides' },
    bellows: { label: 'Bellows', cons: 1, kr: 150, kb: 6e3, ka: 40, allow: [0.2, 1.5, 0.4], carry: 'spring' },
    disc: { label: 'Double disc', cons: 1, kr: 350, kb: 25e3, ka: 120, allow: [0.15, 1.0, 0.3], carry: 'spring' }
  };
  // 2x2 compliance at the tip of a shaft overhanging c beyond two bearings a apart (shaft bending + bearing springs).
  function tipC(a, c, EI, kNear, kFar) {
    function resp(P, Mo) {
      const y = P * c * c * (a + c) / (3 * EI) + Mo * c * (2 * a + 3 * c) / (6 * EI);
      const t = P * c * (2 * a + 3 * c) / (6 * EI) + Mo * (a + 3 * c) / (3 * EI);
      const uN = (P * (a + c) + Mo) / a / kNear, uFar = -(P * c + Mo) / a / kFar, sl = (uN - uFar) / a;
      return [y + uN + sl * c, t + sl];
    }
    const r1 = resp(1, 0), r2 = resp(0, 1);
    return [[r1[0], r2[0]], [r1[1], r2[1]]];
  }
  const Cm = tipC(M.a, M.c, M.EI, M.kF, M.kR);
  const Cd0 = tipC(D.d2 - D.d1, D.d1, D.EI, D.kU, D.kL);
  const Cd = [[Cd0[0][0], -Cd0[0][1]], [-Cd0[1][0], Cd0[1][1]]]; // driven shaft points up: cross terms flip sign
  function solve2(A, b) { const det = A[0][0] * A[1][1] - A[0][1] * A[1][0]; return [(b[0] * A[1][1] - A[0][1] * b[1]) / det, (A[0][0] * b[1] - A[1][0] * b[0]) / det]; }

  // s = { support: 'motor'|'own', type, off (mm), ang (deg), ax (mm), mass (kg), side (N) }
  function compute(s) {
    const C = TYPES[s.type], th = s.ang * Math.PI / 180, W = s.mass * g;
    const r = { C, W, fell: false, stretch: 0, swing: 0, use: 0, dU: 0, dL: 0, dA: 0, own: s.support === 'own' };
    let P = 0, Mo = 0, A = 0; // on the motor shaft at the coupling. A > 0 pulls the shaft out of the motor.
    if (!r.own) {
      if (C.carry === 'rigid') { P = s.side; Mo = s.side * D.b; A = W; }
      else if (C.carry === 'slides' && W > C.slip) { r.fell = true; }
      else {
        A = W; P = s.side;
        r.swing = s.side * D.b / (C.kb + W * D.b); Mo = C.kb * r.swing; // hangs like a pendulum on a soft joint
        if (C.carry === 'spring') r.stretch = W / C.ka;
        r.use = (r.stretch / C.allow[2]) + (r.swing * 180 / Math.PI) / C.allow[1];
      }
    } else {
      if (C.carry === 'rigid') {
        const K = [[Cm[0][0] + Cd[0][0], Cm[0][1] + Cd[0][1]], [Cm[1][0] + Cd[1][0], Cm[1][1] + Cd[1][1]]];
        [P, Mo] = solve2(K, [s.off, th]);
        const kS = 1 / (1 / M.kAx + 1 / D.kAx);
        A = s.ax * kS + W * M.kAx / (D.kAx + M.kAx);
      } else {
        if (s.type === 'oldham') {
          P = s.off > 0.003 ? C.fr : C.fr * s.off / 0.003; // the centre disc slides: friction, not stiffness
          const thA = C.allow[1] * Math.PI / 180; Mo = C.kb * th + (th > thA ? C.bind * (th - thA) : 0);
        } else { P = C.kr * s.off; Mo = C.kb * th; }
        if (C.carry === 'slides') A = Math.sign(s.ax) * Math.min(Math.abs(s.ax) * 2000, C.slip);
        else { const kS = 1 / (1 / M.kAx + 1 / C.ka + 1 / D.kAx), k2 = 1 / (1 / C.ka + 1 / M.kAx); A = s.ax * kS + W * k2 / (D.kAx + k2); }
        r.use = s.off / C.allow[0] + s.ang / C.allow[1] + Math.abs(s.ax) / C.allow[2];
      }
      const RL = -(D.d1 * P + (D.b - D.d1) * s.side - Mo) / (D.d2 - D.d1), RU = P - s.side - RL;
      r.dU = Math.abs(RU); r.dL = Math.abs(RL); r.dA = Math.abs(W - A);
    }
    r.P = P; r.Mo = Mo; r.A = A;
    r.RFs = (P * (M.a + M.c) + Mo) / M.a; r.RRs = -(P * M.c + Mo) / M.a;
    r.RF = Math.abs(r.RFs); r.RR = Math.abs(r.RRs);
    r.uF = r.RF / M.FAllow; r.uR = r.RR / M.RAllow; r.uA = Math.abs(A) / M.axAllow;
    r.u = Math.max(r.uF, r.uR, r.uA);
    r.life = r.u <= 1e-6 ? Infinity : M.life / Math.pow(r.u, 3);
    r.red = r.own ? C.cons - 1 : 0;
    return r;
  }
  return { M, D, TYPES, Cm, Cd, compute };
})();

SCENES.coupling = function (ctx) {
  const K = COUPLING, Wd = new THREE.Group(); ctx.root.add(Wd); Wd.add(G3.floor(0, 26));
  const yC = 4.0, yF = yC + K.M.c / 50, yR = yF + K.M.a / 50; // coupling centre, front and rear motor bearings
  const EXo = 1.5, EXa = 5, EXz = 1.2; // misalignment drawn ×75 (offset), ×5 (angle), ×60 (axial)
  const st = { support: 'motor', type: 'rigid', off: 0.05, ang: 0.2, ax: 0.05, mass: 10, side: 40 };
  let res = K.compute(st), phi = 0;

  /* ---------- frame ---------- */
  const base = G3.box(5, 0.2, 4.4, COL.anchor); base.position.set(0, 0.1, -0.6); Wd.add(base);
  const col = G3.box(0.6, 4.45, 0.6, COL.anchor); col.position.set(0, 2.425, -1.8); Wd.add(col);
  const mPlate = G3.box(1.8, 0.15, 3.0, COL.ground); mPlate.position.set(0, 4.575, -0.6); Wd.add(mPlate);
  const hPlate = G3.box(1.8, 0.15, 3.0, COL.ground); hPlate.position.set(0, 3.275, -0.6); Wd.add(hPlate);
  /* ---------- motor ---------- */
  // the front bearing ring sits on top of the flange (top face 4.73), so its radial-load arrow never enters the flange
  const flange = G3.box(1.3, 0.08, 1.3, COL.dark); flange.position.y = 4.69; Wd.add(flange);
  const body = G3.box(1.2, 2.27, 1.2, COL.dark, { transparent: true, opacity: 0.2, depthWrite: false }); body.castShadow = false; body.position.y = 5.865; Wd.add(body);
  const enc = G3.cyl(0.5, 0.35, COL.dark); enc.position.y = 7.175; Wd.add(enc);
  const ring = () => G3.mesh(new THREE.TorusGeometry(0.3, 0.07, 10, 28).rotateX(Math.PI / 2), G3.mat(COL.steel, { metalness: 0.5, roughness: 0.3 }));
  const bF = ring(), bR = ring(); bF.position.y = yF; bR.position.y = yR; Wd.add(bF, bR);
  const rotor = new THREE.Group(); Wd.add(rotor);
  // the rotor (5.54 … 6.26) leaves a clear gap above the front bearing; the axial-load arrow lives there (AX_MAX long at most)
  const rcore = G3.cyl(0.42, 0.72, 0xb45309); rcore.position.y = 5.9; rotor.add(rcore);
  const rmark = G3.box(0.1, 0.74, 0.1, 0xfbbf24); rmark.position.set(0.4, 5.9, 0); rotor.add(rmark);
  const AX_MAX = 0.6, SH0 = 0.16; // SH0: each shaft ends inside its own hub, so the shafts never touch and only the coupling joins them
  const mshaft = G3.cyl(0.14, yR + 0.25 - yC - SH0, COL.steel); mshaft.position.y = (yR + 0.25 + yC + SH0) / 2; rotor.add(mshaft);
  /* ---------- driven side: frame at the coupling centre ---------- */
  const drv = new THREE.Group(); drv.position.set(0, yC, 0); Wd.add(drv);
  const housing = new THREE.Group(); drv.add(housing);
  const htube = G3.cyl(0.45, 1.8, COL.ground, null, { transparent: true, opacity: 0.35, depthWrite: false }); htube.castShadow = false; htube.position.y = -1.7; housing.add(htube);
  const hfl = G3.cyl(0.75, 0.12, COL.anchor); hfl.position.y = -0.86; housing.add(hfl);
  const bU1 = ring(), bU2 = ring(), bL = ring(); bU1.position.y = -1.0; bU2.position.y = -1.12; bL.position.y = -2.4; housing.add(bU1, bU2, bL);
  const dspin = new THREE.Group(); drv.add(dspin);
  const DSL = 3.35 - SH0, dshaft = G3.cyl(0.15, DSL, COL.steel, null, { unique: true }); dshaft.position.y = -(3.35 + SH0) / 2; dspin.add(dshaft);
  const disk = G3.cyl(1.4, 0.3, COL.body); disk.position.y = -3.2; dspin.add(disk);
  const dmark = G3.box(0.35, 0.32, 0.25, COL.screw); dmark.position.set(1.15, -3.2, 0); dspin.add(dmark);
  const bent = G3.rod(0.15, COL.hot, { unique: true }); Wd.add(bent);
  /* ---------- coupling (rebuilt per type) ---------- */
  let cp = null;
  function hub(parent, y) { const g = new THREE.Group(); g.position.y = y; const c = G3.cyl(0.3, 0.26, COL.alu); g.add(c); const s = G3.box(0.08, 0.08, 0.08, COL.dark); s.position.set(0.3, 0, 0); g.add(s); parent.add(g); return g; }
  function buildCoupling() {
    if (cp) { cp.objs.forEach((o) => { o.parent && o.parent.remove(o); G3.disposeTree(o); }); }
    cp = { objs: [], type: st.type };
    const add = (o, parent) => { (parent || Wd).add(o); cp.objs.push(o); return o; };
    if (st.type === 'rigid') {
      const sl = new THREE.Group(); sl.position.y = yC; add(sl, rotor); cp.sleeve = sl; // render() re-parents it to match the support
      sl.add(G3.cyl(0.3, 0.8, COL.alu)); [-0.25, 0.25].forEach((y) => { const k = G3.cyl(0.305, 0.03, COL.dark); k.position.y = y; sl.add(k); });
      const ss = G3.box(0.08, 0.08, 0.08, COL.dark); ss.position.set(0.3, 0.12, 0); sl.add(ss);
      return;
    }
    cp.up = hub(Wd, yC + 0.27); cp.objs.push(cp.up); cp.lo = hub(dspin, -0.27); cp.objs.push(cp.lo);
    if (st.type === 'bellows') { cp.rings = []; for (let i = 0; i < 7; i++) cp.rings.push(add(G3.mesh(new THREE.TorusGeometry(0.25, 0.035, 8, 26), G3.mat(0xcbd5e1, { metalness: 0.6, roughness: 0.25 })))); }
    if (st.type === 'disc') { cp.d1 = add(G3.cyl(0.3, 0.035, COL.dark)); cp.d2 = add(G3.cyl(0.3, 0.035, COL.dark)); cp.sp = add(G3.rod(0.2, COL.alu)); }
    if (st.type === 'jaw') {
      cp.spider = add(G3.cyl(0.28, 0.12, 0xf97316));
      [0, 120, 240].forEach((d) => { const a = d * Math.PI / 180; const j = G3.box(0.13, 0.16, 0.13, COL.alu); j.position.set(0.17 * Math.cos(a), -0.2, 0.17 * Math.sin(a)); cp.up.add(j); });
      [60, 180, 300].forEach((d) => { const a = d * Math.PI / 180; const j = G3.box(0.13, 0.16, 0.13, COL.alu); j.position.set(0.17 * Math.cos(a), 0.2, 0.17 * Math.sin(a)); cp.lo.add(j); });
    }
    if (st.type === 'oldham') {
      cp.disc = add(new THREE.Group()); cp.disc.add(G3.cyl(0.3, 0.12, 0xf8fafc));
      const t1 = G3.box(0.56, 0.06, 0.12, 0x2563eb); t1.position.y = 0.09; const t2 = G3.box(0.12, 0.06, 0.56, 0x2563eb); t2.position.y = -0.09; cp.disc.add(t1, t2);
    }
  }
  /* ---------- arrows & labels ---------- */
  const arr = () => { const a = G3.arrow(COL.good, { r: 0.045, head: 0.2, mat: { unique: true } }); Wd.add(a); return a; };
  const aF = arr(), aR = arr(), aA = arr(), aU = arr(), aL = arr(), aDA = arr();
  const aW = G3.arrow(COL.dark, { r: 0.05, head: 0.22 }), aS = G3.arrow(COL.load, { r: 0.05, head: 0.22 }); Wd.add(aW, aS);
  const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.24 }, o)); Wd.add(l); return l; };
  const lF = lab(), lR = lab(), lA = lab(), lW = lab(), lS = lab({ color: '#be123c' }), lMsg = lab({ size: 0.3, color: '#b91c1c' });
  const tHous = lab({ color: '#475569' }), tCoup = lab({ color: '#475569' });
  G3.setLabel(tHous, 'housing: fixed + floating');
  lW.visible = false; // the weight arrow speaks for itself (mass is on the slider); keeps the view to ≤ 6 labels
  let msgTxt = '';
  const colOf = (u) => (u < 0.5 ? COL.good : u < 1 ? 0xf59e0b : COL.hot);
  const aTmp = new THREE.Vector3(), alen = (u, max) => Math.min(max || 9, 0.3 + 1.1 * Math.min(u, 2));
  // load arrow whose TIP lands on `at` (or, with tail = true, whose tail starts there); dir is a unit vector
  function setA(a, at, dir, u, show, tail, max) { a.visible = !!show; if (!show) return; const len = alen(u, max); G3.setArrow(a, tail ? at : aTmp.copy(at).addScaledVector(dir, -len), dir, len); const c = colOf(u); a.userData.shaft.material.color.setHex(c); a.userData.cone.material.color.setHex(c); }

  /* ---------- panel ---------- */
  const T = K.TYPES;
  ctx.ui.seg('The driven body is carried by', [{ id: 'motor', label: 'The motor shaft' }, { id: 'own', label: 'Its own bearings' }], st.support, (v) => { st.support = v; render(); });
  ctx.ui.seg('Coupling', Object.keys(T).map((id) => ({ id, label: T[id].label })), st.type, (v) => { st.type = v; buildCoupling(); render(); });
  const sOff = ctx.ui.slider({ label: 'Parallel offset between the shafts', min: 0, max: 0.3, step: 0.005, value: st.off, fmt: (v) => v.toFixed(3) + ' mm' }, (v) => { st.off = v; render(); });
  const sAng = ctx.ui.slider({ label: 'Angular misalignment', min: 0, max: 1.5, step: 0.05, value: st.ang, fmt: (v) => v.toFixed(2) + '°' }, (v) => { st.ang = v; render(); });
  const sAx = ctx.ui.slider({ label: 'Axial error (assembly + thermal growth)', min: -0.3, max: 0.3, step: 0.01, value: st.ax, fmt: (v) => (v > 0 ? '+' : '') + v.toFixed(2) + ' mm' }, (v) => { st.ax = v; render(); });
  const misBtns = ctx.ui.buttons([{ label: 'Typical install error', onClick: () => setMis(0.05, 0.2, 0.05) }, { label: 'Perfect alignment', onClick: () => setMis(0, 0, 0) }]);
  function setMis(o, a, z) { st.off = o; st.ang = a; st.ax = z; sOff.set(o); sAng.set(a); sAx.set(z); render(); }
  ctx.ui.slider({ label: 'Driven body mass', min: 0, max: 30, step: 0.5, value: st.mass, fmt: (v) => v.toFixed(1) + ' kg · ' + Math.round(v * 9.81) + ' N' }, (v) => { st.mass = v; render(); });
  ctx.ui.slider({ label: 'Side load on the driven body', min: 0, max: 200, step: 5, value: st.side, fmt: (v) => v + ' N' }, (v) => { st.side = v; render(); });
  const out = ctx.ui.out();

  function bar(name, N, u) {
    const c = u < 0.5 ? 'var(--good)' : u < 1 ? 'var(--warn)' : 'var(--bad)';
    return `<div class="lbar"><span>${name}</span><div class="t"><div style="width:${Math.max(2, Math.min(100, u * 100))}%;background:${c}"></div></div><b style="color:${u >= 1 ? 'var(--bad)' : 'var(--ink)'}">${Math.round(N)} N · ${Math.round(u * 100)}%</b></div>`;
  }
  function verdict(r) {
    const C = r.C, s = st;
    if (!r.own) {
      if (r.fell) return ['bad', 'The load fell off', `${C.label} couplings are push-fit: their halves slide apart axially, so they can't hold anything up. The coupling is not a bearing.`];
      if (C.carry === 'slides') return ['bad', 'Held up only by friction', `The ${C.label.toLowerCase()} coupling's halves can slide apart. About ${C.slip} N of friction is all that holds the body up; any heavier and it falls.`];
      if (C.carry !== 'rigid') return ['bad', 'The body is hanging on a spring', `The coupling stretches ${fmt(r.stretch, 1)} mm and the body swings ${fmt(r.swing * 180 / Math.PI, 1)}° under the side load. A flexible coupling is not a bearing.`];
      if (r.u >= 1) return ['bad', 'The motor is being used as a bearing', 'The rigid coupling makes motor shaft and body one part, so the motor\'s small bearings carry the whole weight and side load. Give the body its own bearings.'];
      return ['warn', 'Works, but only just', 'The motor bearings carry everything. Fine for a light fan or encoder disc, not for a machine.'];
    }
    if (C.carry === 'rigid') return r.u >= 1 ? ['bad', 'Over-constrained: two bearing sets fight', 'A rigid coupling joins two shafts that each have two bearings, so 5 constraints are redundant. Any misalignment or thermal growth is forced through the motor bearings.'] : ['warn', 'Over-constrained, but aligned well enough for now', 'It only works because the alignment is nearly perfect. Warm-up and wear will change that.'];
    if (r.use > 1) return ['warn', 'Coupling past its misalignment rating', `Offset + angle + axial use ${Math.round(r.use * 100)}% of what the ${C.label.toLowerCase()} coupling allows. It will fatigue. Improve the alignment or choose a more forgiving coupling.`];
    if (r.u >= 1) return ['bad', 'The coupling is too stiff for this misalignment', 'The motor bearings are overloaded by forces the coupling passes on.'];
    if (r.red > 0) return [r.u > 0.5 ? 'warn' : 'good', `Mostly right: ${r.red} redundant`, 'An Oldham coupling still locks both tilts, so angular misalignment fights. Keep the angle small or use a coupling that bends.'];
    return ['good', 'Exact constraint: the motor carries torque only', 'Weight and side loads go to the housing bearings. The coupling passes torque and only small, known spring forces reach the motor.'];
  }
  function render() {
    const r = res = K.compute(st), own = st.support === 'own';
    [sOff, sAng, sAx].forEach((s) => s.enable(own)); misBtns.style.opacity = own ? 1 : 0.45;
    const [kind, title, msg] = verdict(r);
    const life = r.life === Infinity || r.life > 20000 ? '≥ 20,000 h' : Math.round(r.life).toLocaleString() + ' h';
    const goalOK = own && !r.fell && r.u < 0.5 && r.use <= 1 && st.mass >= 10 && st.side >= 40 && st.off >= 0.05 && st.ang >= 0.2 && Math.abs(st.ax) >= 0.05;
    const cons = !own ? (r.C.carry === 'rigid' ? 'Motor bearings 5 + rigid coupling: one body. Exact, but the motor carries it all.' : 'Only the coupling holds the body: it is under-constrained.')
      : `Motor 5 + housing 5 + coupling ${r.C.cons} = ${10 + r.C.cons} on 2 bodies. Rank 11, so ${r.red} redundant.`;
    out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
      <div class="minihd">Motor bearings (allowable loads of a 400 W servo)</div>
      ${bar('Front · radial', r.RF, r.uF)}${bar('Rear · radial', r.RR, r.uR)}${bar('Axial', Math.abs(r.A), r.uA)}
      <div class="stats" style="margin-top:8px"><div class="stat"><div class="v" style="color:${r.u >= 1 ? 'var(--bad)' : 'var(--good)'}">${life}</div><div class="k">motor bearing life</div></div>
      <div class="stat"><div class="v" style="color:${r.use > 1 ? 'var(--bad)' : 'var(--ink)'}">${r.C.carry === 'rigid' ? '—' : Math.round(r.use * 100) + '%'}</div><div class="k">coupling rating used</div></div>
      <div class="stat"><div class="v" style="color:${r.red ? 'var(--warn)' : 'var(--good)'}">${r.red}</div><div class="k">redundant constraints</div></div></div>
      <div class="sub" style="margin-top:6px">${cons}</div>
      ${own ? `<div class="minihd">Housing bearings (support unit)</div>${bar('Upper pair · radial', r.dU, r.dU / K.D.radAllow)}${bar('Lower · radial', r.dL, r.dL / K.D.radAllow)}${bar('Upper pair · axial', r.dA, r.dA / K.D.axAllow)}` : ''}
      <div class="goal ${goalOK ? 'done' : ''}"><span class="g"></span><span>Goal: with ≥ 10 kg, ≥ 40 N side load and at least the typical install error, keep every motor bearing under 50% and the coupling within its rating.</span></div>`;
    ctx.banner(kind === 'good' ? '✓ ' + title : title, kind);
    housing.visible = hPlate.visible = own; tHous.visible = own;
    const rigidOwn = own && r.C.carry === 'rigid';
    bent.visible = rigidOwn; dshaft.material.color.setHex(rigidOwn ? COL.hot : COL.steel);
    dshaft.scale.y = rigidOwn ? (3.35 - 1.0) / DSL : 1; dshaft.position.y = rigidOwn ? -1.0 - (3.35 - 1.0) / 2 : -(3.35 + SH0) / 2;
    // rigid coupling: carried by the motor, sleeve + driven shaft are one part and tilt together; on its own bearings it stays on the motor shaft
    if (cp && cp.sleeve) { const par = own ? rotor : dspin; if (cp.sleeve.parent !== par) { par.add(cp.sleeve); cp.sleeve.position.y = own ? yC : 0; } }
    G3.setLabel(lW, st.mass + ' kg'); G3.setLabel(lS, st.side + ' N side load');
    G3.setLabel(lF, `motor front ${Math.round(r.RF)} N`); G3.setLabel(lR, `motor rear ${Math.round(r.RR)} N`); G3.setLabel(lA, `motor axial ${Math.round(Math.abs(r.A))} N`);
    msgTxt = r.fell ? 'slid out and fell' : rigidOwn && r.u >= 1 ? 'shafts forced into line' : !own && r.C.carry !== 'rigid' ? 'hanging on a spring' : '';
    G3.setLabel(lMsg, msgTxt); lMsg.visible = !!msgTxt; tCoup.visible = !msgTxt; // the message names the coupling's state instead
    G3.setLabel(tCoup, r.C.label + ' coupling');
  }
  function target() {
    const r = res;
    if (st.support === 'own') return [st.off * EXo, yC - st.ax * EXz, st.ang * EXa * Math.PI / 180];
    if (r.fell) return [0.05, 3.55, 0.05];
    if (r.C.carry === 'rigid') { const th = K.Cm[1][0] * r.P + K.Cm[1][1] * r.Mo; return [0, yC, Math.min(0.3, th * 60)]; }
    return [0, yC - Math.min(1.0, r.stretch * 0.25), Math.min(0.7, r.swing)];
  }
  buildCoupling(); render();
  ctx.frame([6.5, 5.6, 8.6], [0, 3.5, 0]);
  ctx.hint('Drag to orbit · misalignment and deflection are exaggerated, the numbers are not');
  const tmp = new THREE.Vector3(), tmp2 = new THREE.Vector3(), Yd = new THREE.Vector3(0, -1, 0), dX = new THREE.Vector3();
  const wpt = (x, y, z) => drv.localToWorld(tmp.set(x, y, z)).clone();
  return {
    update(t, dt) {
      const r = res, k = 1 - Math.exp(-dt * 6), [tx, ty, tz] = target();
      drv.position.x = lerp(drv.position.x, tx, k); drv.position.y = lerp(drv.position.y, ty, r.fell ? 1 - Math.exp(-dt * 9) : k); drv.rotation.z = lerp(drv.rotation.z, tz, k);
      drv.updateMatrixWorld(true);
      phi += dt * 2.2; rotor.rotation.y = phi; if (!r.fell) dspin.rotation.y = phi;
      // coupling middle element between the two hub faces
      if (cp && cp.type !== 'rigid') {
        cp.up.rotation.y = phi;
        const P0 = new THREE.Vector3(0, yC + 0.14, 0), P3 = wpt(0, -0.14, 0);
        const t1 = Yd.clone().applyQuaternion(drv.quaternion), Lc = P0.distanceTo(P3);
        const P1 = P0.clone().addScaledVector(Yd, Lc / 3), P2 = P3.clone().addScaledVector(t1, -Lc / 3);
        const bez = (u) => { const a = 1 - u; return P0.clone().multiplyScalar(a * a * a).addScaledVector(P1, 3 * a * a * u).addScaledVector(P2, 3 * a * u * u).addScaledVector(P3, u * u * u); };
        if (cp.rings) cp.rings.forEach((m, i) => { const u = (i + 0.5) / cp.rings.length; const p = bez(u), q = bez(Math.min(1, u + 0.02)).sub(bez(Math.max(0, u - 0.02))).normalize(); m.position.copy(p); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), q); });
        if (cp.d1) { const A = P0.clone().addScaledVector(Yd, 0.03), B = P3.clone().addScaledVector(t1, -0.03), d = B.clone().sub(A).normalize();
          cp.d1.position.copy(A); cp.d2.position.copy(B); cp.d1.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), d); cp.d2.quaternion.copy(cp.d1.quaternion); G3.placeRod(cp.sp, A, B); }
        if (cp.spider) { cp.spider.position.copy(P0).add(P3).multiplyScalar(0.5); cp.spider.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), P0.clone().sub(P3).normalize()); cp.spider.rotateY(phi); }
        if (cp.disc) { const e = P3.x - P0.x; cp.disc.position.set(0.5 * e * (1 + Math.cos(2 * phi)), (P0.y + P3.y) / 2, 0.5 * e * Math.sin(2 * phi)); cp.disc.rotation.set(0, phi, 0); }
      }
      tCoup.position.set(0.3, yC, 0); // on the coupling (hub / sleeve surface)
      if (bent.visible) G3.placeRod(bent, wpt(0, -1.0, 0), new THREE.Vector3(0, yC - 0.4, 0));
      // motor bearing loads (fixed in space: the offset and side load don't rotate); each tip lands on its bearing ring (r 0.37)
      const sF = Math.sign(r.RFs) || 1, sR = Math.sign(r.RRs) || 1, sA = Math.sign(r.A) || 1;
      setA(aF, tmp2.set(-0.37 * sF, yF, 0), dX.set(sF, 0, 0), r.uF, r.RF > 0.5);
      setA(aR, tmp2.set(-0.37 * sR, yR, 0), dX.set(sR, 0, 0), r.uR, r.RR > 0.5);
      // axial: drawn inside the see-through motor on the front bearing (z 0.3): pressing down on it, or lifting it from its top
      setA(aA, tmp2.set(0, yF + 0.07, 0.3), dX.set(0, -sA, 0), r.uA, Math.abs(r.A) > 0.5, sA < 0, AX_MAX); // stays in the gap below the rotor
      lF.visible = r.RF > 0.5; lR.visible = r.RR > 0.5; lA.visible = Math.abs(r.A) > 0.5;
      lF.position.set(-0.37 * sF, yF, 0); lR.position.set(-0.37 * sR, yR, 0); lA.position.set(0, yF + 0.07 + alen(r.uA, AX_MAX) / 2, 0.3);
      // housing bearing loads: radial arrows come in from −x onto the rings, axial pushes up on the locating pair from inside the housing
      const own = r.own;
      setA(aU, wpt(-0.37, -1.06, 0), dX.set(1, 0, 0), r.dU / K.D.radAllow, own && r.dU > 1);
      setA(aL, wpt(-0.37, -2.4, 0), dX.set(1, 0, 0), r.dL / K.D.radAllow, own && r.dL > 1);
      setA(aDA, wpt(0.3, -1.19, 0), dX.set(0, 1, 0), r.dA / K.D.axAllow, own && r.dA > 1, false, 1.05);
      if (own) tHous.position.copy(wpt(0.45, -1.7, 0));
      // weight (tip on the body's top face) and side load (tip on its rim)
      const pw = wpt(0.9, -3.05, 0), pRim = wpt(-1.4, -3.2, 0), wl = 0.35 + r.W / 250, sl = 0.35 + st.side / 150;
      aW.visible = r.W > 0.5; G3.setArrow(aW, tmp2.set(pw.x, pw.y + wl, pw.z), Yd, wl);
      aS.visible = lS.visible = st.side > 0 && !r.fell; G3.setArrow(aS, tmp2.set(pRim.x - sl, pRim.y, pRim.z), dX.set(1, 0, 0), sl); lS.position.set(pRim.x - sl * 0.7, pRim.y, pRim.z); // on the shaft, clear of the arrowhead
      // status message on the part it is about
      lMsg.visible = !!msgTxt;
      if (msgTxt) { if (r.fell) lMsg.position.copy(wpt(0, -3.2, 0)); else if (bent.visible) lMsg.position.copy(wpt(0, -1.0, 0)).add(tmp2.set(0, yC - 0.4, 0)).multiplyScalar(0.5); else lMsg.position.set(0, yC, 0); }
      if (bent.visible) { const pulse = 0.5 + 0.5 * Math.sin(t * 6); bent.material.emissive && bent.material.emissive.setRGB(0.4 * pulse, 0, 0); }
    }
  };
};
