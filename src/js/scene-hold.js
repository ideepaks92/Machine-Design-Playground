/* =====================================================================
   Challenge: hold a load with the power off.  A motor lifts an arm with a
   bag on the end.  While powered it only has to pass torque; when the
   power goes, something must hold the load torque with margin, at
   temperature, without the gearbox shaft carrying the bag.
   Physics in N, m, N·m (arm radius in mm).  3D view: 1 unit = 25 mm.
   ===================================================================== */
const HOLD = (function () {
  const g = 9.81, PA = 20 * Math.PI / 180;          // worm normal pressure angle
  const MU = { quiet: 0.09, vib: 0.045 }, MU_RUN = 0.06; // static mesh friction; vibration roughly halves it
  const OLDHAM = 18, LIM_MAX = 4.5, TM = 0.32, ETA_PL = 0.9, KIMP = 200, DYN = 1.25, PROTECT = 1.5;
  const BACK = { spur: 0.25, worm: 0.4 };            // drag at the output when the gears are back-driven, N·m
  // Gearbox output bearings: allowable radial load at REF mm from the face, bearing span SPAN mm (representative).
  const SPAN = 15, REF = 10, GBA = { spur: 50, worm: 50, brake: 150, latch: 150 }, EARM = { spur: 20, worm: 40, brake: 20, latch: 20 };
  const METHODS = {
    spur: { label: 'Spur gearmotor', motor: 'dc', amb: null },
    worm: { label: 'Worm + torque limiter', motor: 'dc', amb: null },
    brake: { label: 'Servo + brake', motor: 'servo', amb: 40 },
    latch: { label: 'Servo + latch', motor: 'servo', amb: 60 }
  };
  const rad = (d) => d * Math.PI / 180, deg = (r) => r * 180 / Math.PI;
  const derateDC = (T) => { const d = T - 20; return (1 - 0.002 * d) / (1 + 0.0039 * d); };   // ferrite magnet + copper, fixed voltage
  const derateServo = (T) => (T <= 40 ? 1 : Math.sqrt(Math.max(0, 155 - T) / 115));          // continuous torque, class-F winding

  // s = { method, fos, mount: 'gear'|'own', env: 'quiet'|'vib', m kg, r mm, T °C, lead °, lim, gb, bt N·m, N, pitch °, cap N·m, park }
  function compute(s) {
    const M = METHODS[s.method], W = s.m * g, TL = W * s.r / 1000, own = s.mount === 'own';
    const r = { M, W, TL, Treq: s.fos * TL, Tlift: DYN * TL, chain: [], own };
    // powered: can it lift?
    r.kT = M.motor === 'dc' ? derateDC(s.T) : derateServo(s.T);
    r.Trated = M.motor === 'dc' ? s.gb : Math.min(s.gb, TM * s.N * ETA_PL);
    r.Tdrive = r.Trated * r.kT;
    // power off: every link between the arm and the frame
    if (s.method === 'spur') {
      r.chain.push({ id: 'gear', name: 'Spur gears (back-driven)', T: BACK.spur });
      r.chain.push({ id: 'teeth', name: 'Gearbox teeth', T: s.gb });
      if (own) r.chain.push({ id: 'old', name: 'Oldham disc', T: OLDHAM });
      r.path = 'arm → gears → motor turns freely';
    } else if (s.method === 'worm') {
      r.phi = deg(Math.atan(MU[s.env] / Math.cos(PA)));
      r.lock = s.lead <= r.phi;
      const lam = rad(s.lead), phR = Math.atan(MU_RUN / Math.cos(PA));
      r.etaF = Math.tan(lam) / Math.tan(lam + phR);
      r.etaB = r.lock ? 0 : Math.tan(lam - rad(r.phi)) / Math.tan(lam);
      if (own) r.chain.push({ id: 'old', name: 'Oldham disc', T: OLDHAM });
      r.chain.push({ id: 'lim', name: 'Torque limiter (slips)', T: s.lim });
      r.chain.push({ id: 'worm', name: r.lock ? 'Worm (self-locked)' : 'Worm (back-drives)', T: r.lock ? s.gb : BACK.worm });
      r.win = [Math.max(r.Treq, r.Tlift), s.gb / PROTECT]; r.winOK = r.win[0] <= r.win[1];
      r.protects = s.lim <= r.win[1] + 1e-9; r.limBig = s.lim > LIM_MAX;
      r.path = own ? 'arm → Oldham → limiter → worm → frame' : 'arm → limiter → worm → frame';
    } else if (s.method === 'brake') {
      r.Tbrake = s.bt * s.N;
      if (own) r.chain.push({ id: 'old', name: 'Oldham disc', T: OLDHAM });
      r.chain.push({ id: 'teeth', name: 'Gearhead teeth', T: s.gb });
      r.chain.push({ id: 'brake', name: 'Brake × ratio', T: r.Tbrake });
      r.path = own ? 'arm → Oldham → gearhead → brake → frame' : 'arm → gearhead → brake → frame';
    } else {
      r.chain.push({ id: 'pin', name: 'Latch pawl / pin', T: s.cap });
      r.path = 'arm → latch wheel → pawl → frame (the gearbox is not in the path)';
    }
    let wi = 0; r.chain.forEach((c, i) => { if (c.T < r.chain[wi].T) wi = i; });
    r.weak = r.chain[wi]; r.hold = r.weak.T;
    // latch: an unplanned power cut can let the arm drop up to one tooth onto the pawl
    r.drop = s.method === 'latch' && !s.park ? s.pitch : 0;
    r.E = TL * Math.sin(rad(r.drop));
    r.Tpk = TL + Math.sqrt(2 * r.E * KIMP);
    r.need = s.fos * r.Tpk;
    r.fos = r.Tpk > 0 ? r.hold / r.Tpk : Infinity;
    r.ok = r.fos >= s.fos - 1e-9;
    // what happens: lifting, then power off
    r.lift = r.Tdrive < r.Tlift ? 'stall' : s.method === 'worm' && s.lim < r.Tlift ? 'slip' : 'ok';
    if (r.hold >= r.Tpk) r.mode = r.drop ? 'drop' : 'hold';
    else r.mode = s.method === 'worm' ? (r.weak.id === 'lim' ? 'slip' : 'creep') : s.method === 'latch' ? 'break' : 'fall';
    // bearings: does the bag hang on the gearbox shaft?
    r.eArm = EARM[s.method];
    r.gbAllow = GBA[s.method] * (SPAN + REF) / (SPAN + r.eArm);
    r.gbF = own ? 0 : W; r.uGB = r.gbF / r.gbAllow;
    r.brgM = own ? W * 0.015 : 0;
    r.hot = M.amb !== null && s.T > M.amb;
    return r;
  }
  return { METHODS, compute, LIM_MAX, OLDHAM, KIMP, PROTECT, TM, MU };
})();

SCENES.hold = function (ctx) {
  const K = HOLD, Wd = new THREE.Group(); ctx.root.add(Wd); Wd.add(G3.floor(0, 30));
  const U = 25, y0 = 5.2, xF = -2.875; // mm per unit, shaft height, gearbox face (left face of the plate)
  const st = { method: 'worm', fos: 1.5, mount: 'own', env: 'quiet', m: 2.7, r: 100, T: 70, lead: 4, lim: 3.8, gb: 6.9, bt: 0.32, N: 20, pitch: 15, cap: 20, park: false };
  let res = K.compute(st), clk = 0;
  const f2 = (x) => (Number.isFinite(x) ? x.toFixed(2) : '∞');
  class Helix extends THREE.Curve {
    constructor(rr, len, turns) { super(); this.rr = rr; this.len = len; this.turns = turns; }
    getPoint(t, tg) { const a = t * Math.PI * 2 * this.turns; return (tg || new THREE.Vector3()).set(this.rr * Math.cos(a), this.rr * Math.sin(a), (t - 0.5) * this.len); }
  }
  function ratchetGeo(n, Ro, Ri, depth) {
    const s = new THREE.Shape(), p = 2 * Math.PI / n; s.moveTo(Ri, 0);
    for (let i = 0; i < n; i++) { const a = (i + 1) * p; s.lineTo(Ro * Math.cos(a - 0.03), Ro * Math.sin(a - 0.03)); s.lineTo(Ri * Math.cos(a), Ri * Math.sin(a)); }
    const geo = new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false }); geo.translate(0, 0, -depth / 2); geo.rotateY(Math.PI / 2); return geo;
  }

  /* ---------- fixed frame ---------- */
  const base = G3.box(11.5, 0.25, 4.2, COL.anchor); base.position.set(-2.4, 0.125, 0); Wd.add(base);
  const plate = () => { const p = G3.box(0.25, 5.9, 2.4, 0x3b82f6, { transparent: true, opacity: 0.35, depthWrite: false }); p.castShadow = false; return p; };
  const plateA = plate(); plateA.position.set(-2.75, 3.2, 0); Wd.add(plateA);

  /* ---------- labels & arrows (kept across rebuilds) ---------- */
  const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.26 }, o)); Wd.add(l); return l; };
  const setLab = (l, text, color) => { if (color && l.userData.o.color !== color) { l.userData.o.color = color; l.userData.text = null; } G3.setLabel(l, text); };
  const lDrive = lab({ color: '#475569' }), lLim = lab({ color: '#c2410c' }), lOld = lab({ color: '#0f766e' });
  const lBrake = lab({ color: '#b91c1c' }), lLatch = lab({ color: '#be185d' }), lPow = lab({ size: 0.34, free: true }), lOut = lab({ size: 0.34 });
  const lT = lab({ color: '#be123c' }), lW = lab({ color: '#be123c' }), lGB = lab(), lOB = lab({ color: '#6d28d9' });
  lW.visible = false; // the weight arrow on the bag speaks for itself (mass is on the slider): keeps the view to ≤ 6 labels
  const curl = G3.curl(COL.load, 0.8, 0.04); curl.rotation.y = Math.PI / 2; Wd.add(curl);
  const aW = G3.arrow(COL.load, { r: 0.05, head: 0.22 }); Wd.add(aW);
  const aGB = G3.arrow(COL.good, { r: 0.05, head: 0.2, mat: { unique: true } }), aOB = G3.arrow(0x7c3aed, { r: 0.05, head: 0.2 }); Wd.add(aGB, aOB);
  const colOf = (u) => (u < 0.5 ? COL.good : u < 1 ? 0xf59e0b : COL.hot);
  function setA(a, from, len, u) { G3.setArrow(a, from, new THREE.Vector3(0, 1, 0), len); if (u !== undefined) { const c = colOf(u); a.userData.shaft.material.color.setHex(c); a.userData.cone.material.color.setHex(c); } }

  /* ---------- the drive train (rebuilt when the method, mounting or arm change) ---------- */
  let rig = null, R = {};
  function build() {
    if (rig) { Wd.remove(rig); G3.disposeTree(rig); }
    rig = new THREE.Group(); Wd.add(rig); R = {};
    const m = st.method, own = st.mount === 'own', worm = m === 'worm';
    const gb = new THREE.Group(), ar = new THREE.Group(); gb.position.y = ar.position.y = y0; rig.add(gb, ar); R.gb = gb; R.ar = ar;
    const add = (o, x, y, z, parent) => { o.position.set(x || 0, y || 0, z || 0); (parent || rig).add(o); return o; };
    const stub = (x1, x2, parent) => add(G3.cyl(0.16, x2 - x1, COL.steel, 'x'), (x1 + x2) / 2, 0, 0, parent);
    // drive: motor and gearbox, left of the mounting plate
    if (worm) {
      const hs = G3.box(1.6, 2.1, 1.8, COL.dark, { transparent: true, opacity: 0.2, depthWrite: false }); hs.castShadow = false; add(hs, -3.7, y0 + 0.25, 0);
      add(G3.cyl(0.72, 0.42, 0xb45309, 'x', null, 22), -3.7, 0, 0, gb);
      add(G3.box(0.44, 0.16, 0.16, 0xfbbf24), -3.7, 0.62, 0, gb);
      const w = new THREE.Group(); add(w, -3.7, y0 + 0.95, 0); R.worm = w;
      w.add(G3.cyl(0.16, 1.6, COL.steel, 'z'));
      w.add(G3.mesh(new THREE.TubeGeometry(new Helix(0.21, 1.4, 5), 160, 0.06, 6, false), G3.mat(COL.steel, { metalness: 0.5, roughness: 0.3 })));
      add(G3.cyl(0.55, 2.2, 0x334155, 'z'), -3.7, y0 + 0.95, -2.0); add(G3.cyl(0.4, 0.2, COL.dark, 'z'), -3.7, y0 + 0.95, -3.2);
      setLab(lDrive, 'self-locking worm gearmotor'); lDrive.position.set(-3.7, y0 + 1.5, -2.0); // on top of the worm motor
    } else {
      add(G3.cyl(0.7, 1.6, 0x64748b, 'x'), xF - 0.8, y0, 0);
      add(G3.cyl(0.62, 2.6, 0x334155, 'x'), xF - 2.9, y0, 0);
      let xe = xF - 4.2;
      if (m === 'brake') { add(G3.cyl(0.66, 0.6, 0xdc2626, 'x'), xe - 0.3, y0, 0); lBrake.position.set(xe - 0.3, y0 + 0.66, 0); xe -= 0.6; }
      add(G3.cyl(0.5, 0.3, COL.dark, 'x'), xe - 0.15, y0, 0);
      const sp = new THREE.Group(); add(sp, xe - 0.32, y0, 0); sp.add(G3.box(0.03, 0.8, 0.1, 0xfbbf24)); R.spinner = sp;
      setLab(lDrive, m === 'spur' ? 'DC motor + spur gearbox' : 'servo + planetary gearhead'); lDrive.position.set(xF - 2.9, y0 + 0.62, 0); // on top of the motor
    }
    lBrake.visible = m === 'brake'; if (m === 'brake') setLab(lBrake, 'power-off brake');
    lDrive.visible = m === 'spur' || !own; // with the Oldham + own bearing labels showing, the drive label would be one too many
    // output side
    function oldham(xc, pCup, pDrv) {
      add(G3.cyl(0.6, 0.42, COL.alu, 'x'), xc, 0, 0, pCup);
      const wf = new THREE.Group(); add(wf, xc + 0.3, 0, 0, pDrv);
      wf.add(G3.cyl(0.55, 0.1, 0x14b8a6, 'x'));
      const t1 = G3.box(0.1, 0.16, 1.0, 0x0d9488); t1.position.x = -0.1; const t2 = G3.box(0.1, 1.0, 0.16, 0x0d9488); t2.position.x = 0.1; wf.add(t1, t2);
      add(G3.cyl(0.48, 0.28, COL.steel, 'x'), xc + 0.52, 0, 0, pDrv);
      lOld.position.set(xc + 0.3, y0 + 0.55, 0); // on the Oldham disc's rim
    }
    const shaftTo = (x1, x2) => add(G3.cyl(0.2, x2 - x1, COL.steel, 'x'), (x1 + x2) / 2, 0, 0, ar);
    let xArm;
    if (worm) {
      stub(-3.7, -2.4, gb);
      add(G3.cyl(0.45, 0.32, 0xf97316, 'x'), -2.47, 0, 0, gb);
      add(G3.box(0.34, 0.1, 0.1, COL.dark), -2.47, 0.47, 0, gb);
      R.balls = []; for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3, b = G3.sphere(0.08, 0xfde68a, { unique: true }); add(b, -2.28, 0.6 * Math.cos(a), 0.6 * Math.sin(a), gb); R.balls.push(b); }
      add(G3.cyl(0.8, 0.18, 0xfb923c, 'x'), -2.16, 0, 0, ar);
      add(G3.box(0.2, 0.12, 0.12, COL.dark), -2.16, 0.84, 0, ar);
      lLim.position.set(-2.07, y0 + 0.7, 0); // on the limiter's exposed face (its centre is hidden behind the hub beside it)
      if (own) { oldham(-1.86, ar, ar); shaftTo(-1.3, 0.75); xArm = 0.55; }
      else { add(G3.cyl(0.5, 0.36, COL.dark, 'x'), -1.89, 0, 0, ar); xArm = -1.85; }
    } else {
      stub(xF - 0.3, own ? -2.5 : -2.1, gb);
      if (own) { oldham(-2.4, gb, ar); shaftTo(-1.9, 0.75); xArm = 0.55; } else xArm = -2.05; // on the shaft end; the bag swings clear of the plate
    }
    lLim.visible = worm; if (worm) setLab(lLim, 'torque limiter');
    lOld.visible = own; if (own) setLab(lOld, 'Oldham: passes torque only');
    if (own) {
      add(plate(), -0.25, 3.2, 0);
      add(G3.cyl(0.72, 0.7, 0x7c3aed, 'x'), -0.25, y0, 0);
    }
    // arm
    const L = R.L = clamp(st.r / U, 1.6, 6); R.xArm = xArm;
    R.e0 = -Math.asin(Math.min(0.85, (y0 - 2.0) / L)); // rest pose: the bag hangs clear of the base top (0.25), the arm clear of the arrow under its hub
    add(G3.cyl(0.42, 0.4, COL.dark, 'x'), xArm, 0, 0, ar);
    add(G3.box(0.24, 0.34, L + 0.3, COL.body), xArm, 0, L / 2, ar);
    add(G3.cyl(0.08, 0.5, COL.steel, 'x'), xArm, 0, L, ar);
    curl.position.set(xArm + 0.32, y0, 0); lT.position.set(xArm + 0.32, y0 + 0.8, 0); // on the torque curl
    // latch: ratchet wheel on the output, spring pawl, small servo to lift it
    lLatch.visible = m === 'latch';
    if (m === 'latch') {
      const xL = own ? 0.2 : -2.5, n = Math.max(12, Math.round(360 / st.pitch));
      add(G3.mesh(ratchetGeo(n, 0.95, 0.72, 0.14), G3.mat(0x94a3b8, { metalness: 0.4, roughness: 0.35 })), xL, 0, 0, ar);
      const pv = new THREE.Group(); add(pv, xL, y0 + 1.55, -0.55); const pw = G3.box(0.12, 0.8, 0.16, 0xdb2777); pw.position.y = -0.4; pv.add(pw); R.pawl = pv;
      add(G3.box(0.4, 0.45, 0.75, COL.dark), xL, y0 + 2.05, -0.8);
      lLatch.position.set(xL, y0 + 2.05, -0.425); setLab(lLatch, 'latch servo + pawl'); // on the latch servo's front face
    }
    // bag hanging from the arm tip
    R.bag = new THREE.Group(); rig.add(R.bag);
    const bg = G3.box(1.1, 1.0, 0.8, 0xa16207); bg.position.y = -0.85; R.bag.add(bg);
    const hd = G3.mesh(new THREE.TorusGeometry(0.22, 0.04, 8, 20, Math.PI), G3.mat(0x713f12)); hd.position.y = -0.36; R.bag.add(hd);
    R.strap = G3.rod(0.025, 0x713f12); rig.add(R.strap);
  }

  /* ---------- panel ---------- */
  const MM = K.METHODS;
  ctx.ui.seg('Hold the arm with the power off using', Object.keys(MM).map((id) => ({ id, label: MM[id].label })), st.method, (v) => { st.method = v; build(); render(); });
  ctx.ui.seg('Design factor of safety', [{ id: '1.5', label: '1.5×' }, { id: '2', label: '2.0×' }], '1.5', (v) => { st.fos = +v; render(); });
  ctx.ui.seg('The arm and bag are carried by', [{ id: 'gear', label: 'The gearbox shaft' }, { id: 'own', label: 'Own bearing + Oldham' }], st.mount, (v) => { st.mount = v; build(); render(); });
  ctx.ui.seg('Environment', [{ id: 'quiet', label: 'Quiet' }, { id: 'vib', label: 'Vibration & knocks' }], st.env, (v) => { st.env = v; render(); });
  ctx.ui.slider({ label: 'Bag mass', min: 0.5, max: 6, step: 0.1, value: st.m, fmt: (v) => v.toFixed(1) + ' kg · ' + (v * 9.81).toFixed(1) + ' N' }, (v) => { st.m = v; render(); });
  ctx.ui.slider({ label: 'Arm radius (shaft to bag)', min: 40, max: 200, step: 5, value: st.r, fmt: (v) => v + ' mm' }, (v) => { st.r = v; build(); render(); });
  ctx.ui.slider({ label: 'Ambient temperature', min: 20, max: 90, step: 5, value: st.T, fmt: (v) => v + ' °C' }, (v) => { st.T = v; render(); });
  const secW = ctx.ui.section('Worm gearmotor + torque limiter');
  ctx.ui.slider({ label: 'Worm lead angle', min: 1.5, max: 10, step: 0.5, value: st.lead, fmt: (v) => v.toFixed(1) + '°' }, (v) => { st.lead = v; render(); }, secW);
  const sLim = ctx.ui.slider({ label: 'Torque limiter slip setting', min: 1, max: 8, step: 0.1, value: st.lim, fmt: (v) => v.toFixed(1) + ' N·m' }, (v) => { st.lim = v; render(); }, secW);
  ctx.ui.buttons([{ label: 'Factory setting 3.8 N·m', onClick: () => setLim(3.8) }, { label: 'Put the limiter in the window', primary: true, onClick: fitLim }], secW);
  const secS = ctx.ui.section('Servo');
  ctx.ui.slider({ label: 'Gearhead ratio', min: 5, max: 100, step: 1, value: st.N, fmt: (v) => v + ' : 1' }, (v) => { st.N = v; render(); }, secS);
  const secB = ctx.ui.section('Power-off brake');
  ctx.ui.slider({ label: 'Brake holding torque (at the motor)', min: 0.05, max: 1, step: 0.01, value: st.bt, fmt: (v) => v.toFixed(2) + ' N·m' }, (v) => { st.bt = v; render(); }, secB);
  const secL = ctx.ui.section('Latch (ratchet wheel + pawl)');
  ctx.ui.slider({ label: 'Tooth pitch', min: 3, max: 30, step: 1, value: st.pitch, fmt: (v) => v + '°' }, (v) => { st.pitch = v; build(); render(); }, secL);
  ctx.ui.slider({ label: 'Pawl / pin strength', min: 5, max: 40, step: 1, value: st.cap, fmt: (v) => v + ' N·m' }, (v) => { st.cap = v; render(); }, secL);
  ctx.ui.seg('Power is lost', [{ id: 'any', label: 'Anywhere (unplanned)' }, { id: 'park', label: 'After parking on a tooth' }], 'any', (v) => { st.park = v === 'park'; render(); }, secL);
  ctx.ui.slider({ label: 'Gearbox rated torque', min: 2, max: 15, step: 0.1, value: st.gb, fmt: (v) => v.toFixed(1) + ' N·m' }, (v) => { st.gb = v; render(); });
  const out = ctx.ui.out();
  function setLim(v) { st.lim = v; sLim.set(v); render(); }
  function fitLim() {
    const r = K.compute(st);
    if (!r.winOK) { ctx.toast(`No window at FoS ${st.fos}: the gearbox would need ≥ ${f2(r.win[0] * K.PROTECT)} N·m`); return; }
    const lo = Math.ceil(r.win[0] * 10) / 10, hi = Math.floor(r.win[1] * 10) / 10;
    setLim(clamp(Math.round((r.win[0] + r.win[1]) * 5) / 10, lo, Math.max(lo, hi)));
  }

  function verdict(r) {
    const s = st, m = s.method;
    if (r.lift === 'stall') return ['bad', `Can't lift it at ${s.T} °C`, `Hot windings and magnets leave ${f2(r.Tdrive)} N·m of drive (${Math.round(r.kT * 100)}% of rated). Lifting needs about ${f2(r.Tlift)} N·m (1.25 × the load). Choose a bigger motor or ratio.`];
    if (r.lift === 'slip') return ['bad', 'The limiter slips while lifting', `It lets go at ${f2(s.lim)} N·m, but lifting needs about ${f2(r.Tlift)} N·m. Set it higher.`];
    if (m === 'spur' && r.mode === 'fall') return ['bad', 'It falls as soon as the power goes', `A spur gear train back-drives: about ${f2(r.hold)} N·m of drag against a ${f2(r.TL)} N·m load. It only holds while current flows, and that heats the motor all day.`];
    if (r.mode === 'creep') return ['bad', s.env === 'vib' ? 'Vibration lets the worm back-drive' : 'The worm back-drives: the arm creeps down', `Lead angle ${fmt(s.lead, 1)}° is above the friction angle ${fmt(r.phi, 1)}°, so the load can turn the worm. Use a smaller lead angle (single start, higher ratio) or add a brake.`];
    if (r.mode === 'slip') return ['bad', 'The torque limiter slips: the arm falls', `The worm holds, but the limiter in front of it lets go at ${f2(s.lim)} N·m, below the ${f2(r.TL)} N·m load.`];
    if (r.mode === 'fall') return ['bad', r.weak.id === 'brake' ? 'The brake slips' : 'The gearhead is overloaded', r.weak.id === 'brake' ? `${f2(s.bt)} N·m × ${s.N} = ${f2(r.Tbrake)} N·m at the output, less than the ${f2(r.TL)} N·m load.` : `Its ${f2(s.gb)} N·m rating is below the load.`];
    if (r.mode === 'break') return ['bad', 'The drop breaks the latch', `Falling ${s.pitch}° onto the pawl peaks at ${f2(r.Tpk)} N·m, more than its ${f2(s.cap)} N·m.`];
    if (!r.own && r.uGB >= 1) return ['bad', 'The bag is bending the gearbox shaft', `${Math.round(r.W)} N hangs about ${r.eArm} mm out from the gearbox face, past the ~${Math.round(r.gbAllow)} N its small output bearings allow there${m === 'worm' ? ', and it bends the torque limiter too' : ''}. Give the arm its own bearing and join it with an Oldham.`];
    if (m === 'worm') {
      if (!r.protects) return ['warn', 'The limiter can\'t protect the gearbox', `It slips at ${f2(s.lim)} N·m, above the gearbox's ${f2(s.gb)} ÷ ${K.PROTECT} = ${f2(r.win[1])} N·m. A knock on the arm would strip the worm wheel first.`];
      if (!r.ok) return ['warn', `Holds, but only at FoS ${f2(r.fos)}`, r.winOK ? `Set the limiter to slip between ${f2(r.win[0])} and ${f2(r.win[1])} N·m.` : `No setting works: FoS ${s.fos} needs at least ${f2(r.win[0])} N·m of slip, but the gearbox only allows ${f2(r.win[1])}. Use a gearbox rated ≥ ${f2(r.win[0] * K.PROTECT)} N·m (and a limiter that reaches that setting).`];
    } else if (!r.ok) {
      if (m === 'latch') return ['warn', 'Holds, but the drop eats the margin', `An unplanned cut lets the arm fall up to ${s.pitch}° (${Math.round(s.r * Math.sin(s.pitch * Math.PI / 180))} mm at the bag) onto the pawl: ${f2(r.Tpk)} N·m peak, FoS ${f2(r.fos)}. Use finer teeth, a stronger pawl, or park on a tooth before cutting power.`];
      return ['warn', `Holds, but only at FoS ${f2(r.fos)}`, r.weak.id === 'brake' ? `Raise the brake torque or the ratio: you need ${f2(r.need / s.N)} N·m at the motor.` : `The ${r.weak.name.toLowerCase()} is the weak link.`];
    }
    if (r.hot) return ['warn', `Holds (FoS ${f2(r.fos)}), but ${s.T} °C is too hot for it`, m === 'brake' ? `A typical servo is rated for 0–40 °C ambient. Continuous torque drops to about ${Math.round(r.kT * 100)}%, and the brake must be checked at temperature. Use a servo rated for it, cool it, or move it out of the hot zone.` : `Most hobby servos (the main one and the latch servo) are rated to about +60 °C. Use parts rated for ${s.T} °C.`];
    if (m === 'latch' && r.drop) return ['warn', 'Holds, after dropping up to one tooth', `Only at tooth positions: an unplanned cut lets it fall up to ${s.pitch}° onto the pawl (${f2(r.Tpk)} N·m peak).`];
    if (!r.own) return ['warn', 'Holds, but the gearbox shaft carries the bag', `${Math.round(r.uGB * 100)}% of its allowable overhung load, on top of the torque. Give the arm its own bearing.`];
    return ['good', 'Holds with margin; the gearbox carries torque only', m === 'worm' ? `FoS ${f2(r.fos)}. The limiter (${f2(s.lim)} N·m) slips before the gearbox is at risk, and the bag's weight goes into the output bearing.` : `FoS ${f2(r.fos)}, and the bag's weight goes into the output bearing.`];
  }

  function ladder(r) {
    const worm = st.method === 'worm';
    const max = Math.max(r.need * 1.4, r.Tpk * 2.2, worm ? r.win[1] * 1.15 : 0, ...r.chain.map((c) => Math.min(c.T, r.need * 2)));
    const pct = (T) => clamp(T / max * 100, 0, 100);
    const marks = `<i style="left:${pct(r.Tpk)}%;background:var(--ink)"></i><i style="left:${pct(r.need)}%;background:var(--warn)"></i>${worm ? `<i style="left:${pct(r.win[1])}%;background:var(--rot)"></i>` : ''}`;
    const rows = r.chain.map((c) => {
      const col = c.T < r.Tpk ? 'var(--bad)' : c.T < r.need - 1e-9 ? 'var(--warn)' : 'var(--good)', weak = c === r.weak;
      return `<div class="lbar${weak ? ' weak' : ''}"><span>${c.name}</span><div class="t"><div style="width:${Math.max(2, pct(c.T))}%;background:${col};opacity:${weak ? 1 : 0.5}"></div>${marks}</div><b>${f2(c.T)} N·m</b></div>`;
    }).join('');
    return `<div class="lad">${rows}</div><div class="legend"><span><i style="background:var(--ink)"></i>${r.drop ? 'peak load' : 'load'} ${f2(r.Tpk)}</span><span><i style="background:var(--warn)"></i>needed ×${st.fos} = ${f2(r.need)}</span>${worm ? `<span><i style="background:var(--rot)"></i>gearbox ÷ ${K.PROTECT} = ${f2(r.win[1])}</span>` : ''}</div>`;
  }

  function render() {
    const r = res = K.compute(st), m = st.method, [kind, title, msg] = verdict(r);
    secW.style.display = m === 'worm' ? '' : 'none'; secS.style.display = m === 'brake' || m === 'latch' ? '' : 'none';
    secB.style.display = m === 'brake' ? '' : 'none'; secL.style.display = m === 'latch' ? '' : 'none';
    const good = (b) => (b ? 'var(--good)' : 'var(--bad)');
    let info = '';
    if (m === 'worm') {
      info = `<div class="kv"><span>Self-locking</span><b style="color:${good(r.lock)}">lead ${fmt(st.lead, 1)}° ${r.lock ? '≤' : '>'} friction angle ${fmt(r.phi, 1)}° → ${r.lock ? 'locked, margin ' + fmt(r.phi - st.lead, 1) + '°' : 'back-drives (' + Math.round(r.etaB * 100) + '% efficient backwards)'}</b>
        <span>Forward efficiency</span><b>≈ ${Math.round(r.etaF * 100)}%: the price of self-locking</b>
        <span>Limiter window</span><b style="color:${good(r.winOK)}">${r.winOK ? f2(r.win[0]) + ' – ' + f2(r.win[1]) + ' N·m' : 'none at FoS ' + st.fos + ': gearbox ≥ ' + f2(r.win[0] * K.PROTECT) + ' N·m'}</b></div>
        ${r.limBig ? `<div class="sub" style="margin-top:4px">Above ${K.LIM_MAX} N·m is beyond the adjustment range of a 4.5 N·m-size limiter: use the next size up.</div>` : ''}`;
    } else if (m === 'brake') {
      info = `<div class="kv"><span>Brake at the output</span><b>${f2(st.bt)} N·m × ${st.N} = ${f2(r.Tbrake)} N·m</b><span>Fail-safe?</span><b style="color:var(--good)">yes: springs clamp it when power is lost</b></div>`;
    } else if (m === 'latch') {
      info = `<div class="kv"><span>Holds at</span><b>every ${st.pitch}° only</b><span>Power cut</span><b style="color:${r.drop ? 'var(--warn)' : 'var(--good)'}">${r.drop ? `falls up to ${st.pitch}° (${Math.round(st.r * Math.sin(st.pitch * Math.PI / 180))} mm) onto the pawl: ${f2(r.Tpk)} N·m peak` : 'parked on a tooth: no drop'}</b></div>`;
    } else info = `<div class="kv"><span>Back-drive drag</span><b style="color:var(--bad)">≈ ${f2(r.hold)} N·m: nothing holds it</b></div>`;
    const brg = r.own
      ? `<div class="kv"><span>Gearbox shaft</span><b style="color:var(--good)">torque only</b><span>Own bearing</span><b>${Math.round(r.W)} N radial + ${f2(r.brgM)} N·m tilt: tiny for even a 10 mm bearing</b></div>`
      : `${bar('Gearbox shaft', r.gbF, r.uGB)}<div class="sub">Allowable ≈ ${Math.round(r.gbAllow)} N with the bag ${r.eArm} mm from the face (representative small gearbox; check your datasheet).</div>`;
    const ambTxt = m === 'brake' ? 'typical servo rating 0–40 °C' : m === 'latch' ? 'typical hobby servo rating ≈ −20 to +60 °C' : 'check the gearmotor\'s rating and grease; a PEEK Oldham and steel limiter are fine';
    out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
      <div class="stats" style="margin-top:8px"><div class="stat"><div class="v">${f2(r.TL)}</div><div class="k">load torque m·g·r, N·m</div></div>
      <div class="stat"><div class="v">${f2(r.need)}</div><div class="k">needed (×${st.fos})</div></div>
      <div class="stat"><div class="v" style="color:${r.hold >= r.Tpk ? 'var(--ink)' : 'var(--bad)'}">${f2(r.hold)}</div><div class="k">holds up to</div></div>
      <div class="stat"><div class="v" style="color:${r.ok ? 'var(--good)' : r.fos >= 1 ? 'var(--warn)' : 'var(--bad)'}">${f2(r.fos)}</div><div class="k">FoS achieved</div></div></div>
      <div class="minihd">Power off: the weakest link sets the hold</div><div class="sub" style="margin-bottom:4px">${r.path}</div>${ladder(r)}${info}
      <div class="minihd">Bearings: keep the bag off the gearbox</div>${brg}
      <div class="minihd">At ${st.T} °C</div><div class="kv"><span>Drive to lift</span><b style="color:${good(r.lift !== 'stall')}">${f2(r.Tdrive)} N·m available (${Math.round(r.kT * 100)}% of rated) vs ${f2(r.Tlift)} needed</b>
        <span>Ambient</span><b style="color:${r.hot ? 'var(--bad)' : 'var(--ink)'}">${ambTxt}</b></div>
      <div class="goal ${goalOK(kind) ? 'done' : ''}"><span class="g"></span><span>Goal: hold ≥ 2.7 kg at ≥ 100 mm with the power off at ≥ 70 °C, with your chosen FoS, the arm on its own bearing and the gearbox protected.</span></div>`;
    ctx.banner(kind === 'good' ? '✓ ' + title : title, kind);
    setLab(lT, `load torque ${f2(r.TL)} N·m`); setLab(lW, `${st.m.toFixed(1)} kg · ${r.W.toFixed(1)} N`);
    if (r.own) setLab(lGB, 'gearbox: torque only', '#047857'); else setLab(lGB, `gearbox shaft ${Math.round(r.W)} N · ${Math.round(r.uGB * 100)}%`, r.uGB >= 1 ? '#b91c1c' : '#0f172a');
    setLab(lOB, `own bearing ${Math.round(r.W)} N`);
  }
  function bar(name, N, u) {
    const c = u < 0.5 ? 'var(--good)' : u < 1 ? 'var(--warn)' : 'var(--bad)';
    return `<div class="lbar"><span>${name}</span><div class="t"><div style="width:${Math.max(2, Math.min(100, u * 100))}%;background:${c}"></div></div><b style="color:${u >= 1 ? 'var(--bad)' : 'var(--ink)'}">${Math.round(N)} N · ${Math.round(u * 100)}%</b></div>`;
  }
  const goalOK = (kind) => kind === 'good' && st.m >= 2.7 && st.r >= 100 && st.T >= 70 && st.mount === 'own';

  /* ---------- motion: lift, hold, cut the power, see what happens ---------- */
  function pose(ph) {
    const r = res, e0 = R.e0;
    if (r.lift !== 'ok') {
      const u = ease(Math.min(1, ph / 2.2));
      if (r.lift === 'slip') return { e: e0, eg: lerp(e0, 0, u), on: ph < 3, ph: 'liftfail' };
      return { e: lerp(e0, e0 * 0.88, u), eg: lerp(e0, e0 * 0.88, u), on: ph < 3, ph: 'liftfail' };
    }
    if (ph < 2.2) { const e = lerp(e0, 0, ease(ph / 2.2)); return { e, eg: e, on: true, ph: 'lift' }; }
    if (ph < 3) return { e: 0, eg: 0, on: true, ph: 'held' };
    const t = ph - 3, A = 4.5, hit = Math.sqrt(-e0 / A);
    const fall = t < hit ? -A * t * t : e0 + 0.05 * Math.exp(-(t - hit) * 5) * Math.abs(Math.sin((t - hit) * 14));
    if (r.mode === 'hold') { const sb = st.method === 'brake' || st.method === 'worm' ? -0.006 * (1 - Math.exp(-t * 12)) : 0; return { e: sb, eg: sb, on: false, ph: 'off' }; }
    if (r.mode === 'slip') return { e: fall, eg: 0, on: false, ph: 'off' };
    if (r.mode === 'creep') { const e = Math.max(e0, -0.16 * t); return { e, eg: e, on: false, ph: 'off' }; }
    if (r.mode === 'drop') {
      const d = -st.pitch * Math.PI / 180, th = Math.sqrt(-d / A);
      const e = t < th ? -A * t * t : d + 0.03 * Math.exp(-(t - th) * 7) * Math.sin((t - th) * 40); return { e, eg: e, on: false, ph: 'off' };
    }
    return { e: fall, eg: fall, on: false, ph: 'off' };
  }
  const OUT = { hold: ['✓ holds', '#047857'], fall: ['falls', '#b91c1c'], slip: ['limiter slips → falls', '#b91c1c'], creep: ['worm back-drives: creeps down', '#b91c1c'], break: ['pawl overloaded', '#b91c1c'] };

  build(); render();
  ctx.frame([6.2, 7.6, 11.5], [-2.4, 3.4, 1.4]);
  ctx.hint('Drag to orbit · every 8 s it lifts the bag, then cuts the power');
  const tip = new THREE.Vector3(), tmp = new THREE.Vector3(), down = new THREE.Vector3(0, -0.47, 0), dn = new THREE.Vector3(0, -1, 0);
  return {
    update(t, dt) {
      clk += dt; const ph = clk % 8, r = res;
      let p;
      if (ph < 7) p = pose(ph); else { const a = pose(6.999), u = ease(ph - 7); p = { e: lerp(a.e, R.e0, u), eg: lerp(a.eg, R.e0, u), on: true, ph: 'reset' }; }
      R.ar.rotation.x = -p.e; R.gb.rotation.x = -p.eg;
      if (R.worm) R.worm.rotation.z = p.eg * 25; if (R.spinner) R.spinner.rotation.x = p.eg * 20;
      if (R.pawl) R.pawl.rotation.x = lerp(R.pawl.rotation.x, p.on && p.ph !== 'held' ? -1.3 : -0.68, 1 - Math.exp(-dt * 14));
      if (R.balls) { const slipping = Math.abs(p.e - p.eg) > 0.01 && (p.ph === 'off' || p.ph === 'liftfail'); R.balls.forEach((b) => b.material.color.setHex(slipping ? COL.hot : 0xfde68a)); }
      // the bag hangs from the arm tip
      tip.set(R.xArm, y0 + R.L * Math.sin(p.e), R.L * Math.cos(p.e));
      G3.placeRod(R.strap, tip, tmp.copy(tip).add(down)); R.bag.position.set(tip.x, tip.y - 0.35, tip.z);
      // the weight presses on the bag: arrow just beside the strap, tip on the bag's top face (bag top = tip.y − 0.7)
      const wl = 0.35 + r.W / 45; G3.setArrow(aW, tmp.set(tip.x + 0.35, tip.y - 0.7 + wl, tip.z), dn, wl);
      // where the bag's weight goes: up into the arm hub on the gearbox shaft, or into the arm's own bearing (tips on their undersides)
      aGB.visible = lGB.visible = !r.own; aOB.visible = lOB.visible = r.own;
      if (!r.own) { const hb = y0 - (st.method === 'worm' ? 0.5 : 0.42); setA(aGB, tmp.set(R.xArm, hb - 1.3, 0), 1.3, r.uGB); lGB.position.set(R.xArm, hb - 0.65, 0); }
      else { const bb = y0 - 0.72; setA(aOB, tmp.set(0, bb - 1.25, 0), 1.25); lOB.position.set(0, bb - 0.625, 0); }
      // power state and outcome
      setLab(lPow, p.on ? (p.ph === 'reset' ? 'POWER ON · lowering' : p.ph === 'held' ? 'POWER ON · holding' : 'POWER ON · lifting') : 'POWER OFF', p.on ? '#047857' : '#b91c1c');
      lPow.position.set(-6.0, y0 + 2.4, 1.5);
      let o = null;
      if (p.ph === 'liftfail') o = r.lift === 'slip' ? ['limiter slips: can\'t lift', '#b91c1c'] : [`motor stalls at ${st.T} °C`, '#b91c1c'];
      else if (p.ph === 'off') o = r.mode === 'drop' ? [`drops ${st.pitch}° onto the pawl`, '#9a5b00'] : OUT[r.mode];
      lOut.visible = !!o; if (o) { setLab(lOut, o[0], o[1]); lOut.position.set(tip.x, tip.y - 1.2, tip.z + 0.4); } // on the bag's front face
    }
  };
};
