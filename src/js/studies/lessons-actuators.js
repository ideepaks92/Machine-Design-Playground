/* @file lessons-actuators.js */
(function () {
  /* Study "The world of actuators" (ch: 'act'): five jobs x five actuator families.
     Each family is sized for the job: the highest standard ratio that still reaches the job's top speed
     with 10 % margin, then the smallest frame that meets every working point. It is then checked against
     the job's other needs. All motor, gear and job numbers are representative, not from a datasheet. */
  const TAU = Math.PI * 2;
  const SERVO = [{ n: '100 W', Tc: 0.32, Tp: 0.95, J: 4e-6 }, { n: '400 W', Tc: 1.27, Tp: 3.8, J: 2.6e-5 }, { n: '1 kW', Tc: 3.18, Tp: 9.5, J: 1.6e-4 }, { n: '2 kW', Tc: 6.37, Tp: 19.1, J: 3.5e-4 }];
  const GM = [{ n: '90 W', Tc: 0.57, J: 1.2e-4 }, { n: '250 W', Tc: 1.6, J: 2.5e-4 }, { n: '750 W', Tc: 4.8, J: 5e-4 }, { n: '1.1 kW', Tc: 7.0, J: 1.1e-3 }, { n: '1.5 kW', Tc: 9.6, J: 1.6e-3 }, { n: '3 kW', Tc: 19, J: 4e-3 }];
  const FAM = {
    stepper: { name: 'Stepper', full: 'Stepper motor', kind: 'step', Ns: [1], cost: 1,
      frames: [{ n: 'NEMA 17', Th: 0.45, nc: 450, nx: 1500, J: 5.4e-6 }, { n: 'NEMA 23', Th: 1.9, nc: 300, nx: 1500, J: 4.8e-5 }, { n: 'NEMA 34', Th: 8.5, nc: 200, nx: 1200, J: 2.7e-4 }],
      meet: '3D printers, desktop CNC routers and laser cutters, plotters, camera sliders, valve and damper drives.' },
    servo: { name: 'Servo', full: 'Servo motor (direct drive)', kind: 'servo', Ns: [1], cost: 3, frames: SERVO,
      meet: 'CNC machine axes on ball screws, pick-and-place and packaging machines, printing presses, and inside most robot joints (with a gearbox).' },
    harm: { name: 'Servo + gearbox', full: 'Servo + strain-wave gearbox', kind: 'servo', Ns: [80, 100, 120, 160], cost: 5, frames: SERVO,
      meet: 'Robot arms and cobots (a strain-wave gear in almost every joint), humanoid arms and some legs (ASIMO, HRP), rotary tables, antenna and telescope drives.' },
    planet: { name: 'Planetary gearmotor', full: 'Planetary gearmotor', kind: 'gm', Ns: [3, 5, 9, 25, 100, 300], cost: 2, frames: GM,
      meet: 'Legged robots (one low-ratio stage, "quasi-direct drive": MIT Cheetah, Unitree), crane and winch hoists (with a brake), conveyors, cordless drills and screwdrivers.' },
    worm: { name: 'Worm gearmotor', full: 'Worm gearmotor', kind: 'gm', Ns: [30, 60, 900], cost: 1.5, frames: GM,
      meet: 'Gate and garage-door openers, windscreen wipers, car seat and window adjusters, small lifts: wherever slow, cheap and self-locking wins.' }
  };
  const JOBS = {
    knee: { name: 'Humanoid knee', best: 'planet', Jl: 0.15, acc: 0.1, accT: '0.1° at the knee', hold: 'na', holdNa: 'not needed: the robot may sit down', bd: 'need', eff: 0.85, budget: 6,
      pts: [{ n: 25, T: 35, k: 'c', l: 'walking, squats' }, { n: 45, T: 90, k: 'p', l: 'standing up fast' }, { n: 143, T: 15, k: 'p', l: 'swinging the leg' }],
      why: 'One 9:1 planetary stage on a large motor ("quasi-direct drive") is strong, fast and back-drivable: the leg gives way to a bump, and the motor current tells the controller about it.' },
    cnc: { name: 'CNC mill axis', best: 'servo', acc: 0.036, accT: '1 µm = 0.036° of the 10 mm-lead screw', hold: 'na', holdNa: 'not needed: horizontal axis', bd: 'na', eff: 0.8, budget: 4.5,
      pts: [{ n: 300, T: 2.6, k: 'c', l: 'cutting at 3 m/min' }, { n: 1000, T: 7, k: 'p', l: 'accelerating the table' }, { n: 1500, T: 1.0, k: 'c', l: 'rapids at 15 m/min' }],
      why: 'A servo on the ball screw has flat torque up to 3000 rpm, a 3× overload for fast acceleration, and an encoder that closes the loop, so a heavy cut never costs it its position.' },
    crane: { name: 'Crane hoist', best: 'planet', brake: true, acc: 2.9, accT: '±5 mm at the hook = 2.9° of the drum', hold: 'need', bd: 'na', eff: 0.7, budget: 4,
      pts: [{ n: 12.7, T: 490, k: 'c', l: 'lifting 500 kg at 8 m/min' }, { n: 6, T: 640, k: 'p', l: 'starting the lift' }],
      why: 'A 100:1 planetary gearmotor lifts efficiently on a 1.1 kW motor, and a spring-applied brake clamps the motor shaft whenever the power is off. The brake, not the gears, holds the load.' },
    printer: { name: '3D printer', best: 'stepper', acc: 0.45, accT: '0.05 mm = 0.45° of the 20-tooth pulley', hold: 'na', holdNa: 'not needed: horizontal axis', bd: 'na', eff: 0, effNa: 'small motor, little power', budget: 1.5,
      pts: [{ n: 225, T: 0.1, k: 'c', l: 'printing at 150 mm/s' }, { n: 300, T: 0.18, k: 'p', l: 'accelerating the head' }, { n: 450, T: 0.06, k: 'c', l: 'travel at 300 mm/s' }],
      why: 'A cheap NEMA 17 stepper on a belt has plenty of torque at these speeds and moves in exact 1/16 steps (12.5 µm) without an encoder, as long as it is never overloaded.' },
    gate: { name: 'Gate opener', best: 'worm', acc: 1, accT: '±1° (limit switches)', hold: 'need', bd: 'na', eff: 0, effNa: 'it runs about a minute a day', budget: 2.5,
      pts: [{ n: 1.0, T: 150, k: 'c', l: 'swinging 90° in 15 s' }, { n: 0.5, T: 350, k: 'p', l: 'holding against a gust' }],
      why: 'A worm gearmotor gets a huge ratio cheaply and self-locks: wind cannot push the gate open, and no brake is needed. Its low efficiency hardly matters for a minute a day.' }
  };

  /* ---------- sizing and checks ---------- */
  const stages = (N) => (N <= 10 ? 1 : N <= 30 ? 2 : N <= 100 ? 3 : 4);
  const WETA = { 30: 0.65, 60: 0.45, 900: 0.28 };
  const etaOf = (fid, N) => (fid === 'planet' ? Math.pow(0.97, stages(N)) : fid === 'worm' ? WETA[N] : fid === 'harm' ? 0.7 : 1);
  const accOf = (fid, N) => ({ stepper: 0.11, servo: 0.005, harm: 0.017, worm: 0.5 })[fid] || (stages(N) === 1 ? 0.083 : 0.17);
  // motor-shaft torque at motor speed n (rpm): c = continuous (stepper: usable, 60 % of pull-out), p = peak (stepper: pull-out)
  function motorT(F, kind, n) {
    if (kind === 'step') { if (n > F.nx) return { c: 0, p: 0 }; const po = F.Th / Math.sqrt(1 + (n / F.nc) * (n / F.nc)); return { c: 0.6 * po, p: po }; }
    if (kind === 'servo') { if (n > 5000) return { c: 0, p: 0 }; if (n <= 3000) return { c: F.Tc, p: F.Tp }; const u = (n - 3000) / 2000; return { c: F.Tc * (1 - 0.5 * u), p: F.Tp + (0.5 * F.Tc - F.Tp) * u }; }
    if (n > 1500) return { c: 0, p: 0 };
    return { c: F.Tc, p: F.Tc * (n <= 900 ? 2.5 : 2.5 - 1.5 * (n - 900) / 600) };
  }
  const outT = (S, n) => { const m = motorT(S.F, S.kind, n * S.N); return { c: m.c * S.N * S.eta, p: m.p * S.N * S.eta }; };
  const nxOf = (A, F) => (A.kind === 'step' ? F.nx : A.kind === 'servo' ? 5000 : 1500);
  function size(jid, fid) {
    const J = JOBS[jid], A = FAM[fid], top = Math.max.apply(null, J.pts.map((p) => p.n));
    let N = A.Ns[0], S = null;
    A.Ns.forEach((r) => { if (nxOf(A, A.frames[0]) / r >= 1.1 * top) N = r; });
    const eta = etaOf(fid, N);
    for (let i = 0; i < A.frames.length; i++) {
      const T = { fid, jid, A, F: A.frames[i], fi: i, kind: A.kind, N, eta, nmax: nxOf(A, A.frames[i]) / N, top };
      S = T;
      if (J.pts.every((p) => p.n > T.nmax || p.T <= outT(T, p.n)[p.k])) break;
    }
    return S;
  }
  const fT = (T) => (T < 1 ? T.toFixed(2) : T < 10 ? T.toFixed(1) : String(Math.round(T))) + ' N·m';
  const fR = (n) => (n < 10 ? n.toFixed(1) : String(Math.round(n))) + ' rpm';
  const fD = (d) => (d < 0.05 ? d.toFixed(3) : d < 1 ? d.toFixed(2) : d.toFixed(1)) + '°';
  const pct = (x) => Math.round(x * 100) + ' %';
  function judge(jid, fid) {
    const J = JOBS[jid], A = FAM[fid], S = size(jid, fid), N = S.N, R = [];
    const row = (k, s, t, hard, short) => R.push({ k, s, t, hard, short });
    let w = null;   // tightest working point the drive can reach
    J.pts.forEach((p) => { if (p.n > S.nmax) return; const av = outT(S, p.n)[p.k], r = av / p.T; if (!w || r < w.r) w = { p, av, r }; });
    if (!w) row('Torque', 'no', 'it cannot reach any working speed', true, 'far too slow for this job');
    else if (w.r >= 1) row('Torque', 'ok', `${fT(w.av)} ${w.p.k === 'c' ? 'continuous' : 'peak'} where ${fT(w.p.T)} is needed (${w.p.l})`, true);
    else row('Torque', 'no', `only ${fT(w.av)} where ${fT(w.p.T)} is needed (${w.p.l})`, true, 'not enough torque');
    const tp = J.pts.reduce((a, p) => (p.n > a.n ? p : a));
    if (S.nmax >= S.top) row('Speed', 'ok', `up to ${fR(S.nmax)} at the output (needs ${fR(S.top)})`, true);
    else row('Speed', 'no', `tops out at ${fR(S.nmax)}; ${tp.l} needs ${fR(S.top)}`, true, 'too slow');
    const acc = accOf(fid, N), how = { stepper: 'per 1/16 microstep, open loop', servo: 'encoder, closed loop', harm: 'zero backlash', planet: 'gear backlash', worm: 'gear backlash' }[fid];
    if (acc <= J.acc) row('Precision', 'ok', `${fD(acc)} (${how}); needs ${J.accT}`, true);
    else row('Precision', 'no', `${fD(acc)} (${how}); needs ${J.accT}${fid === 'stepper' ? ', and it cannot tell when it loses steps' : ''}`, true, 'not precise enough');
    const lock = fid === 'worm' && N >= 60, brake = !!J.brake && fid === 'planet', hk = 'Holds with power off';
    const off = brake ? 'brake' : lock ? 'lock' : (fid === 'harm' || fid === 'worm' || (fid === 'planet' && N > 10)) ? 'slow' : 'free';
    if (J.hold === 'na') row(hk, 'na', J.holdNa, true);
    else if (brake) row(hk, 'ok', 'a spring-applied brake clamps the motor shaft whenever the power is off', true);
    else if (lock && jid === 'crane') row(hk, 'warn', 'the worm self-locks, but a hoist needs a fail-safe brake: vibration and wear can let a worm creep', true, 'a self-locking worm is not a hoist brake');
    else if (lock) row(hk, 'ok', `the ${N}:1 worm self-locks: the load cannot turn it backwards`, true);
    else row(hk, 'no', fid === 'stepper' ? 'only a weak detent torque without power' : fid === 'worm' ? `a 2-start ${N}:1 worm still back-drives` : 'it back-drives: it would need a brake or a lock', true, 'does not hold with the power off');
    const Jr = N * N * S.F.J, free = fid === 'servo' || fid === 'stepper' || (fid === 'planet' && N <= 10), bk = 'Back-drivable';
    if (J.bd === 'na') row(bk, 'na', 'not needed for this job', true);
    else if (free && fid === 'stepper') row(bk, 'warn', 'it gives way, but an open-loop stepper loses steps when pushed', true, 'loses steps when bumped');
    else if (free) row(bk, 'ok', `reflected rotor inertia N²J = ${fmt(Jr, 3)} kg·m² (${fmt(Jr / J.Jl, 2)}× the shank)`, true);
    else row(bk, 'no', lock ? 'a self-locking worm does not back-drive: a bump goes straight into the teeth' : `N²J = ${fmt(Jr, 2)} kg·m² (${fmt(Jr / J.Jl, 1)}× the shank) plus gear friction × ${N}: a bump goes into the teeth`, true, 'too stiff for a leg');
    const gtx = N === 1 ? 'direct drive' : fid === 'planet' ? `${stages(N)} planetary stage${stages(N) > 1 ? 's' : ''}` : fid === 'harm' ? 'strain-wave gear' : N >= 900 ? 'two worm stages' : 'worm gear';
    if (!J.eff) row('Efficiency', 'na', `not critical (${J.effNa}); about ${pct(S.eta)}, ${gtx}`, false);
    else if (S.eta >= J.eff) row('Efficiency', 'ok', `about ${pct(S.eta)} (${gtx})`, false);
    else row('Efficiency', 'no', `only about ${pct(S.eta)} (${gtx}): ${pct(1 - S.eta)} of the power heats the gearbox`, false, 'wastes power as heat');
    const cost = A.cost + 0.5 * S.fi;
    if (cost <= J.budget) row('Cost', 'ok', `index ${fmt(cost, 1)} (budget ${J.budget})`, false);
    else row('Cost', 'no', `index ${fmt(cost, 1)}, over the budget of ${J.budget}`, false, 'costs too much for this job');
    const hard = R.filter((r) => r.hard && r.s === 'no'), soft = R.filter((r) => r.s === 'warn' || (!r.hard && r.s === 'no'));
    return { S, R, Jr, free, off, cost, kind: hard.length ? 'bad' : soft.length ? 'warn' : 'good', hard, soft };
  }
  /* ---------- geometry: gears (extruded, trapezoid teeth), rings, helix, motor, gear stages ---------- */
  const HC = 0x94a3b8, GEAR = 0x64748b, OUTC = 0x0f766e, FLEX = 0x93c5fd;
  const GL = (c, o) => G3.mat(c, { transparent: true, opacity: o || 0.2, depthWrite: false, side: THREE.DoubleSide });
  const put = (o, x, y, z, p) => { o.position.set(x, y, z); p.add(o); return o; };
  const zc = (r, len, color, o) => G3.cyl(r, len, color, 'z', o, 40);
  // tooth k is centred on angle 2πk/z; tooth thickness 0.42 of a pitch on the pitch circle (generous backlash), 0.2 at the tip
  function gearGeo(z, m, th, o) {
    o = o || {};
    const tip = o.tip || 0.8, root = o.root || 1.0, r = m * z / 2, pa = TAU / z, inner = !!o.inner;
    const ra = inner ? r - tip * m : r + tip * m, rf = inner ? r + root * m : r - root * m;
    const f = root / (root + tip), tf = (0.42 - 0.2 * f) / (1 - f);
    const ha = 0.1 * Math.PI * m / ra, hf = Math.min(0.5 * tf * Math.PI * m / rf, 0.45 * pa), P = [];
    for (let k = 0; k < z; k++) { const c = k * pa; [[rf, c - hf], [ra, c - ha], [ra, c + ha], [rf, c + hf]].forEach((q) => P.push(new THREE.Vector2(q[0] * Math.cos(q[1]), q[0] * Math.sin(q[1])))); }
    let sh;
    if (inner) { sh = new THREE.Shape(); sh.absarc(0, 0, rf + (o.rim || 1.2) * m, 0, TAU, false); sh.holes.push(new THREE.Path(P)); }
    else { sh = new THREE.Shape(P); if (o.hole) sh.holes.push(new THREE.Path().absarc(0, 0, o.hole, 0, TAU, true)); }
    const g = new THREE.ExtrudeGeometry(sh, { depth: th, bevelEnabled: false, curveSegments: 32 });
    g.translate(0, 0, -th / 2); return g;
  }
  function ringGeo(ri, ro, th) {
    const s = new THREE.Shape(); s.absarc(0, 0, ro, 0, TAU, false); s.holes.push(new THREE.Path().absarc(0, 0, ri, 0, TAU, true));
    const g = new THREE.ExtrudeGeometry(s, { depth: th, bevelEnabled: false, curveSegments: 40 }); g.translate(0, 0, -th / 2); return g;
  }
  // helix along x, centred on x = 0, starting at angle 0 (+y); used for the worm thread and the ball screw
  class Helix extends THREE.Curve {
    constructor(r, pitch, turns) { super(); this.r = r; this.p = pitch; this.n = turns; }
    getPoint(t, out) { const a = t * this.n * TAU; return (out || new THREE.Vector3()).set(this.p * (a / TAU - this.n / 2), this.r * Math.cos(a), this.r * Math.sin(a)); }
  }
  // motor along local z (active part z = -1.25s..-0.25s); s scales it; the rotor group turns about z
  function motor(P, s, o) {
    const R = 0.8 * s, rot = new THREE.Group(); P.add(rot);
    put(G3.mesh(new THREE.CylinderGeometry(R, R, o.zf - o.zr, 48, 1, true).rotateX(Math.PI / 2), GL(HC), false), 0, 0, (o.zr + o.zf) / 2, P);
    put(G3.mesh(new THREE.CylinderGeometry(R, R, 0.02, 48).rotateX(Math.PI / 2), GL(HC), false), 0, 0, o.zr + 0.01, P);
    const nC = o.step ? 8 : 6;
    for (let i = 0; i < nC; i++) { const a = Math.PI / 2 + i * TAU / nC, c = put(G3.box(0.2 * s, 0.26 * s, 1.0 * s, 0xc2410c), 0.6 * s * Math.cos(a), 0.6 * s * Math.sin(a), -0.75 * s, P); c.rotation.z = a; }
    if (o.step) put(G3.mesh(gearGeo(18, 0.04 * s, 0.9 * s), G3.mat(COL.steel)), 0, 0, -0.75 * s, rot);
    else {
      put(zc(0.34 * s, 0.9 * s, COL.steel), 0, 0, -0.75 * s, rot);
      for (let i = 0; i < 4; i++) { const a = i * TAU / 4, t = put(G3.box(0.05 * s, 0.3 * s, 0.9 * s, i % 2 ? 0x2563eb : 0xdc2626), 0.365 * s * Math.cos(a), 0.365 * s * Math.sin(a), -0.75 * s, rot); t.rotation.z = a; }
    }
    const z0 = o.brake ? -1.9 : o.zr + 0.04;
    put(zc(0.06 * s, o.shaftTo - z0, COL.steel), 0, 0, (z0 + o.shaftTo) / 2, rot);
    let arm = null;
    if (o.enc) {   // encoder: slotted disc on the shaft, read head just behind it
      put(zc(0.45, 0.03, COL.dark), 0, 0, -1.35, rot);
      for (let i = 0; i < 6; i++) { const a = i * TAU / 6, k = put(G3.box(0.07, 0.12, 0.012, 0xffffff), 0.36 * Math.cos(a), 0.36 * Math.sin(a), -1.329, rot); k.rotation.z = a; }
      put(G3.box(0.1, 0.12, 0.03, 0x0f172a), 0, 0.42, -1.41, P);
    }
    if (o.brake) {   // spring-applied brake: friction disc on the shaft; the armature is held off by the coil while powered
      put(zc(0.55, 0.06, 0x7f1d1d), 0, 0, -1.59, rot);
      arm = put(G3.mesh(ringGeo(0.12, 0.62, 0.06), G3.mat(0x9ca3af)), 0, 0, -1.77, P);
      put(G3.mesh(ringGeo(0.12, 0.66, 0.23), G3.mat(0x475569)), 0, 0, -1.915, P);   // coil body, bolted to the end cap
    }
    return { rot, arm };
  }
  const ZT = { 3: [24, 12, 48], 5: [12, 18, 48], 9: [8, 28, 64] };   // sun, planet, ring teeth; (zs + zr)/3 is whole
  // the actuator in its housing frame: output axis +z, output flange z = 0.76..0.88; set(q) turns the output by q
  function buildAct(S, brake) {
    const fid = S.fid, N = S.N, g = new THREE.Group(), A = { g, flash: G3.mat(GEAR, { unique: true }), lab: {}, arm: null };
    const flange = (P, z0) => { put(zc(0.12, 0.76 - z0, COL.steel), 0, 0, (z0 + 0.76) / 2, P); put(zc(0.35, 0.12, OUTC), 0, 0, 0.82, P); };   // small flange: the gear stage stays visible from the output side
    if (fid === 'worm') {
      put(G3.mesh(new THREE.CylinderGeometry(0.8, 0.8, 1.03, 48).rotateX(Math.PI / 2), GL(HC, 0.3), false), 0, 0, -0.935, g);   // gearbox body with the wheel bearings
      const mW = 0.03, d = 0.55, out = new THREE.Group(); g.add(out);
      const wh = G3.mesh(gearGeo(30, mW, 0.08), A.flash); wh.rotation.z = -Math.PI / 2; out.add(wh);   // phase for a 5-turn worm
      flange(out, -0.42);   // output shaft runs back into the body's wheel bearings
      const wm = put(new THREE.Group(), 0, -d, 0, g);
      put(G3.cyl(0.068, 0.8, COL.steel, 'x'), 0.1, 0, 0, wm);
      wm.add(G3.mesh(new THREE.TubeGeometry(new Helix(0.09, Math.PI * mW, 5), 200, 0.019, 8, false), G3.mat(COL.steel)));
      const mg = put(new THREE.Group(), 0.5, -d, 0, g); mg.rotation.y = -Math.PI / 2;   // motor beside the wheel, at right angles
      const M = motor(mg, 0.5, { zr: -0.725, zf: 0, shaftTo: 0 });
      A.set = (q) => { out.rotation.z = q; wm.rotation.x = -30 * q; M.rot.rotation.z = 30 * q; };
      Object.assign(A.lab, { coil: [0.875, -0.2, 0], rotor: [0.875, -0.55, 0.215], stage: [0, 0.474, 0] });
      A.stageTxt = N <= 60 ? `worm gear ${N}:1` : `worm ${N}:1 (two stages)`;
      return A;
    }
    const M = motor(g, 1, { zr: brake ? -2.05 : -1.45, zf: 0.75, step: fid === 'stepper', enc: fid === 'servo' || fid === 'harm', brake, shaftTo: fid === 'harm' ? 0.43 : fid === 'planet' ? 0.45 : 0.76 });
    put(G3.mesh(ringGeo(0.2, 0.8, 0.02), GL(HC), false), 0, 0, 0.74, g);   // front cover with the output bore
    A.arm = M.arm;
    const fx = S.jid === 'cnc' || S.jid === 'crane' ? -1 : 1;   // these two jobs view the motor from its local -x side
    Object.assign(A.lab, { coil: [0, 0.7, -0.75], rotor: fid === 'stepper' ? [0.37 * fx, 0.153, -0.75] : [0.43 * fx, 0, -0.75], stage: [0, 0.78, 0.3] });   // coil anchor on its outer face; rotor anchor between two coils, just clear of the teeth / magnets
    if (fid === 'servo' || fid === 'harm') A.lab.enc = [0, 0.45, -1.35];
    if (brake) A.lab.brake = [0, 0.55, -1.59];
    if (N === 1) {
      flange(M.rot, -0.3); A.lab.stage = [0, 0.35, 0.82]; A.stageTxt = 'direct drive: no gearbox';
      A.set = (q) => { M.rot.rotation.z = q; };
    } else if (fid === 'planet') {
      const Nv = N <= 9 ? N : 5, zs = ZT[Nv][0], zp = ZT[Nv][1], zr = ZT[Nv][2], m = 0.78 / (zr / 2 + 2.2), Rc = (zs + zp) * m / 2, pr = Math.min(0.06, 0.3 * (zp / 2 - 1) * m);
      put(G3.mesh(gearGeo(zr, m, 0.3, { inner: true }), A.flash), 0, 0, 0.3, g);
      const sun = put(G3.mesh(gearGeo(zs, m, 0.3), G3.mat(COL.steel)), 0, 0, 0.3, M.rot); sun.rotation.z = -zp * Math.PI / zs;
      const pl = []; for (let i = 0; i < 3; i++) pl.push(put(G3.mesh(gearGeo(zp, m, 0.3, { hole: pr + 0.012 }), G3.mat(0xb8c2cc)), 0, 0, 0.3, g));
      const car = new THREE.Group(); g.add(car);
      put(zc(0.2, 0.06, COL.dark), 0, 0, 0.53, car);   // carrier: hub + three arms, so the planets show between them
      for (let i = 0; i < 3; i++) {
        const a = i * TAU / 3, arm = put(G3.box(Rc + pr, 2 * pr + 0.04, 0.06, COL.dark), (Rc + pr) / 2 * Math.cos(a), (Rc + pr) / 2 * Math.sin(a), 0.53, car); arm.rotation.z = a;
        put(zc(pr, 0.4, COL.dark), Rc * Math.cos(a), Rc * Math.sin(a), 0.3, car);
      }
      flange(car, 0.56);
      // carrier = output; ring fixed; sun = Nv × carrier; each planet phased so its teeth sit in the ring's and the sun's gaps
      A.set = (q) => { car.rotation.z = q; M.rot.rotation.z = Nv * q; for (let i = 0; i < 3; i++) { const ps = q + i * TAU / 3; pl[i].position.set(Rc * Math.cos(ps), Rc * Math.sin(ps), 0.3); pl[i].rotation.z = ps - (zr * ps - Math.PI) / zp; } };
      A.stageTxt = N <= 9 ? `planetary stage ${N}:1` : `${N}:1 planetary (1 of ${stages(N)})`;
    } else {   // strain wave: fixed circular spline 42 teeth, flexspline 40 teeth, elliptical wave generator; drawn 20:1
      const m = 0.78 / 22.75, rin = 18.85 * m;
      put(G3.mesh(gearGeo(42, m, 0.3, { inner: true, tip: 0.45, root: 0.55 }), A.flash), 0, 0, 0.3, g);
      const FO = put(new THREE.Group(), 0, 0, 0.3, g); FO.scale.set(1.05, 0.95, 1);
      const FI = new THREE.Group(); FO.add(FI);
      const fl = G3.mesh(gearGeo(40, m, 0.3, { tip: 0.45, root: 0.55, hole: rin }), G3.mat(FLEX)); fl.rotation.z = Math.PI / 40; FI.add(fl);
      put(zc(rin - 0.25 * m, 0.26, COL.steel), 0, 0, 0, FO);
      put(G3.mesh(new THREE.CylinderGeometry(rin + 0.3 * m, rin + 0.3 * m, 0.15, 48, 1, true).rotateX(Math.PI / 2), G3.mat(FLEX, { side: THREE.DoubleSide })), 0, 0, 0.225, FO);
      const out = new THREE.Group(); g.add(out);
      put(zc(0.7, 0.04, FLEX), 0, 0, 0.62, out); flange(out, 0.64);   // cup bottom: wide enough to close the elliptical cup (r up to 0.69)
      // the ellipse turns with the motor (w); the flexspline's teeth turn slowly backwards with the output (q)
      A.set = (q) => { const w = -20 * q; M.rot.rotation.z = w; FO.rotation.z = w; FI.rotation.z = q - w; out.rotation.z = q; };
      A.stageTxt = `strain-wave gear ${N}:1`;
    }
    return A;
  }
  /* ---------- the five jobs: translucent models, each placed from one state q ----------
     Every job leaves room for the same actuator envelope (radius 0.8 around the output axis, body at local
     z = -1.45..-0.42) and fixes its frame to that body; the worm's side motor is turned (wr) into free space. */
  const JOP = 0.38, GLo = { transparent: true, opacity: JOP, depthWrite: false, side: THREE.DoubleSide };
  const jbox = (w, hh, d, c, x, y, z, p) => put(G3.mesh(new THREE.BoxGeometry(w, hh, d), GL(c, JOP), false), x, y, z, p);
  const jrod = (r, c, p) => { const m = G3.rod(r, c, GLo); m.castShadow = false; p.add(m); return m; };
  const wave = (ph, a, b) => a + (b - a) * (1 - Math.cos(ph)) / 2;
  const D = Math.PI / 180, JM = {};
  JM.knee = function (W, A) {   // q = knee flexion; hip stays above the ankle, foot flat on the floor
    const L = 3.0, ha = 0.65, zs = 1.08, zt = -0.8;
    jbox(1.9, 0.35, 0.8, 0x5b8def, 0.45, 0.175, zs, W); jbox(0.4, 0.2, 0.4, 0x5b8def, 0, 0.45, zs, W);
    put(G3.mesh(new THREE.SphereGeometry(0.22, 20, 14), GL(0x334155, JOP), false), 0, ha, zs, W);
    const shank = jrod(0.2, 0x5b8def, W), thigh = jrod(0.22, 0x5b8def, W);
    const hub = put(G3.mesh(new THREE.CylinderGeometry(0.35, 0.35, 0.4, 28).rotateX(Math.PI / 2), GL(0x334155, JOP), false), 0, 0, zs, W);
    const hip = put(G3.mesh(new THREE.SphereGeometry(0.3, 20, 14), GL(0x334155, JOP), false), 0, 0, zt, W);
    const torso = jbox(1.3, 1.6, 1.2, 0x5b8def, 0, 0, zt + 0.2, W);
    W.add(A.g);
    const K = V(0, 0, 0), H = V(0, 0, 0), mw = V(0, 0, 0), an = V(0, ha, zs), kz = V(0, 0, zs), mid = V(0, 0, 0);
    let h = 0;
    return { period: 3.4, cyc: (ph) => wave(ph, 20 * D, 95 * D), rest: () => 115 * D, dur: { free: 1.4, slow: 5 }, dRel: 1, grav: true,
      cam: [[8.5, 6.2, 12.5], [1.4, 4.0, 0]], labT: 'shank: turned by the flange', lab: mid,
      pose(k) {
        h = k / 2; const s = Math.sin(h), c = Math.cos(h);
        K.set(L * s, ha + L * c, 0); H.set(0, ha + 2 * L * c, zt);
        A.g.position.copy(K); A.g.rotation.set(0, 0, h);                 // housing rides on the thigh
        mw.set(K.x - 0.8 * s, K.y + 0.8 * c, zt); G3.placeRod(thigh, mw, H);
        hip.position.copy(H); torso.position.set(-0.1, H.y + 1.1, zt + 0.2);
        kz.set(K.x, K.y, zs); hub.position.copy(kz); G3.placeRod(shank, an, kz);
        mid.copy(an).add(kz).multiplyScalar(0.5);
        A.set(-k);                                                         // shank relative to thigh
      },
      shin(tg, dir) { dir.set(Math.cos(h), -Math.sin(h), 0); tg.copy(mid).addScaledVector(dir, -0.2); }   // calf surface, pushed forward
    };
  };
  JM.cnc = function (W, A, fid) {   // q = table position; 10 mm lead drawn as 0.6 units per turn
    const ys = 1.1, xA = -3.5, LD = 0.6, wr = fid === 'worm' ? Math.PI : 0;
    jbox(6.9, 0.8, 2.8, 0x64748b, 0.85, 0.4, 0, W);
    [-0.95, 0.95].forEach((z) => put(G3.box(6.6, 0.25, 0.3, COL.steel), 0.85, 0.925, z, W));
    jbox(0.38, 0.65, 0.9, 0x64748b, 4.11, 1.125, 0, W);
    jbox(0.8, 0.3, 1.0, 0x64748b, xA - 0.9, 0.15, 0, W);
    const sg = put(new THREE.Group(), 0.64, ys, 0, W);
    sg.add(G3.cyl(0.15, 6.52, COL.steel, 'x'));
    sg.add(G3.mesh(new THREE.TubeGeometry(new Helix(0.15, LD, 10), 400, 0.035, 6, false), G3.mat(0x475569)));
    const tab = new THREE.Group(); W.add(tab);
    put(G3.mesh(new THREE.CylinderGeometry(0.26, 0.26, 0.7, 28, 1, true).rotateZ(Math.PI / 2), G3.mat(0xea580c, { side: THREE.DoubleSide })), 0, ys, 0, tab);
    jbox(4.4, 0.45, 2.6, 0x5b8def, 0, 1.595, 0, tab);
    [-0.95, 0.95].forEach((z) => put(G3.box(2.0, 0.32, 0.4, COL.dark), 0, 1.21, z, tab));
    jbox(1.6, 0.6, 1.2, 0xf59e0b, 0.3, 2.12, 0, tab);
    jbox(0.8, 5.2, 0.8, 0x64748b, 1.0, 2.6, -2.0, W); jbox(1.0, 0.6, 2.4, 0x64748b, 1.0, 4.5, -0.9, W);
    put(G3.mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.6, 24), GL(0x334155, JOP), false), 1.0, 3.4, 0, W);
    A.g.position.set(xA, ys, 0); A.g.rotation.set(0, Math.PI / 2, wr); W.add(A.g);
    return { period: 5, cyc: (ph) => wave(ph, -0.2, 1.4), rest: (q) => q, dur: { free: 0.6, slow: 0.6 }, dRel: TAU / LD, grav: false,
      cam: [[5.5, 6.8, 11.5], [-0.4, 1.8, 0]], labT: 'ball screw, 10 mm lead', lab: V(2.9, ys, 0.19),
      pose(x) { const th = -x * TAU / LD; tab.position.x = x; sg.rotation.x = th; A.set(th - wr); } };
  };
  JM.crane = function (W, A) {   // q = hook height; rope pays off the drum side, 1 unit of rope per drum radian × r
    const yd = 6.6, rd = 0.55, xA = -1.68, Y0 = 4.0;
    [-4.5, 4.5].forEach((x) => jbox(0.5, 8.4, 0.6, 0x64748b, x, 4.2, 0, W));
    jbox(9.6, 0.5, 0.8, 0x64748b, 0, 8.65, 0, W);
    jbox(0.8, 1.0, 0.6, 0x64748b, xA - 0.9, 7.9, 0, W);
    jbox(0.15, 2.3, 1.4, 0x64748b, 0.925, 7.25, 0, W);
    const dg = put(new THREE.Group(), 0, yd, 0, W);
    dg.add(G3.cyl(rd, 1.6, 0x475569, 'x'));
    dg.add(G3.mesh(new THREE.TubeGeometry(new Helix(rd, 0.13, 12), 360, 0.025, 6, false), G3.mat(0x1e293b)));
    put(G3.cyl(0.1, 0.06, COL.steel, 'x'), 0.83, 0, 0, dg);
    const rope = G3.rod(0.04, 0x1e293b); W.add(rope);
    const load = new THREE.Group(); W.add(load);
    put(G3.box(0.5, 0.6, 0.5, COL.dark), 0, 0, 0, load);
    jbox(1.6, 1.2, 1.2, 0xe11d48, 0, -0.9, 0, load);
    A.g.position.set(xA, yd, 0); A.g.rotation.set(0, Math.PI / 2, 0); W.add(A.g);
    const r0 = V(0, yd, rd), r1 = V(0, 0, rd), lab = V(0, 0, rd);
    return { period: 8, cyc: (ph) => wave(ph, 5.4, 2.4), rest: () => 1.62, dur: { free: 2.2, slow: 5 }, dRel: 1 / rd, grav: true,
      cam: [[6.5, 6.5, 15], [-0.6, 4.4, 0]], labT: '500 kg load', lab,
      pose(y) { load.position.set(0, y, rd); r1.y = y + 0.3; G3.placeRod(rope, r0, r1); lab.y = y - 0.9; const th = -(y - Y0) / rd; dg.rotation.x = th; A.set(th); } };
  };
  JM.printer = function (W, A, fid) {   // q = head position; 20-tooth pulley, belt on the pitch line
    const yb = 5.6, rp = 0.3, zb = 0.4, xm = -3.2, xi = 3.2, wr = fid === 'worm' ? Math.PI : 0;
    jbox(7.4, 0.3, 3.8, 0x64748b, 0, 0.15, 0.1, W); jbox(4.8, 0.2, 2.8, 0x94a3b8, 0, 0.4, 0.5, W);
    jbox(0.5, 4.5, 0.5, 0x64748b, -3.2, 2.55, -1.35, W); jbox(0.5, 5.45, 0.5, 0x64748b, 3.2, 3.025, -1.35, W);
    put(G3.box(6.4, 0.3, 0.3, COL.steel), 0, 4.6, 0, W);
    [-3.2, 3.2].forEach((x) => jbox(0.5, 0.3, 1.25, 0x64748b, x, 4.6, -0.475, W));
    jbox(0.5, 0.3, 1.37, 0x64748b, 3.2, 5.6, -0.415, W);
    const pul = (x) => put(G3.mesh(gearGeo(20, 0.03, 0.25), G3.mat(COL.steel)), x, yb, 0.405, W);
    const dp = pul(xm), ip = pul(xi), bt = G3.rod(0.035, 0x1e293b), bb = G3.rod(0.035, 0x1e293b); W.add(bt, bb);
    G3.placeRod(bt, V(xm, yb + rp, zb), V(xi, yb + rp, zb)); G3.placeRod(bb, V(xm, yb - rp, zb), V(xi, yb - rp, zb));
    const car = new THREE.Group(); W.add(car);
    jbox(1.0, 1.1, 0.19, 0x5b8def, 0, 4.9, 0.265, car);
    put(G3.mesh(new THREE.ConeGeometry(0.18, 0.5, 20).rotateX(Math.PI), G3.mat(0xea580c)), 0, 4.1, 0.265, car);
    A.g.position.set(xm, yb, -0.6); A.g.rotation.set(0, 0, wr); W.add(A.g);
    return { period: 3.2, cyc: (ph) => wave(ph, -2, 2), rest: (q) => q, dur: { free: 0.6, slow: 0.6 }, dRel: 1 / rp, grav: false,
      cam: [[5.5, 6.5, 11.5], [-0.5, 3.4, 0]], labT: 'GT2 belt to the print head', lab: V(0.8, yb + rp, zb + 0.035),
      pose(x) { const th = x / rp; car.position.x = x; dp.rotation.z = th; ip.rotation.z = th; A.set(th - wr); } };
  };
  JM.gate = function (W, A) {   // q = gate angle about the vertical hinge axis
    const xa = 1.2;
    jbox(0.8, 5.0, 0.8, 0x64748b, 0, 2.5, 0, W); jbox(0.8, 5.0, 0.8, 0x64748b, 9.2, 2.5, 0, W);
    jbox(0.95, 0.25, 0.4, 0x64748b, 0.875, 4.275, 0, W);
    const gg = put(new THREE.Group(), xa, 0, 0, W);
    jbox(6.5, 3.6, 0.15, 0x5b8def, 4.25, 2.15, 0, gg);
    jbox(1.05, 0.22, 0.3, 0x334155, 0.525, 3.19, 0, gg); jbox(1.05, 0.2, 0.3, 0x334155, 0.525, 4.05, 0, gg);
    A.g.position.set(xa, 2.2, 0); A.g.rotation.set(-Math.PI / 2, 0, 0); W.add(A.g);
    const lab = V(0, 2.15, 0);
    return { period: 12, cyc: (ph) => wave(ph, 0, 90 * D), rest: (q) => (q > 45 * D ? q - 25 * D : q + 25 * D), dur: { free: 1.6, slow: 4.5 }, dRel: 1, grav: true,
      cam: [[13, 8.5, 9.5], [4.2, 2.0, -2.6]], labT: '150 kg gate leaf', lab,
      pose(a) { gg.rotation.y = a; lab.set(xa + 4.25 * Math.cos(a), 2.15, -4.25 * Math.sin(a)); A.set(a); } };
  };
  /* ---------- the scene ---------- */
  SCENES.actuators = function (ctx) {
    const st = { job: 'knee', fid: JOBS.knee.best };
    let W = null, A = null, JB = null, res = null, jl = null, arrow = null;
    let ph = 0, q = null, qPrev = 0, vq = 0, kRate = 1, kT = 1, pw = null, bp = null, ub = 0, flashT = 0, camT = 9;
    const cG = new THREE.Color(GEAR), cR = new THREE.Color(0xef4444), tg = V(0, 0, 0), dir = V(0, 0, 0), from = V(0, 0, 0);
    const cam0 = V(0, 0, 0), cam1 = V(0, 0, 0), tar0 = V(0, 0, 0), tar1 = V(0, 0, 0);
    const lab = (text, color, at, parent) => { const l = G3.label(text, { size: 0.26, color }); l.position.set(at[0], at[1], at[2]); parent.add(l); return l; };

    /* ---------- panel ---------- */
    const segJ = ctx.ui.seg('Job', Object.keys(JOBS).map((id) => ({ id, label: JOBS[id].name })), st.job, (v) => { st.job = v; st.fid = JOBS[v].best; segA.set(st.fid); build(true); });
    const rec = h('div', { class: 'sub', style: 'margin-top:6px' }); segJ.el.append(rec);
    const segA = ctx.ui.seg('Actuator', Object.keys(FAM).map((id) => ({ id, label: FAM[id].name })), st.fid, (v) => { st.fid = v; build(false); });
    const btns = ctx.ui.buttons([{ label: 'Cut power', primary: true, onClick: () => cut() }, { label: 'Bump the leg', onClick: () => bump() }]);
    const bumpBtn = btns.children[1];
    const out = ctx.ui.out(), chart = ctx.ui.chart(), out2 = ctx.ui.out();

    // slow the motion down if the drawn rotor would spin faster than ~2.5 rev/s (keeps the teeth readable)
    function rateCap() {
      let m = 0; for (let i = 0; i < 24; i++) { const a = i / 24 * TAU; m = Math.max(m, Math.abs(JB.cyc(a + 0.01) - JB.cyc(a)) / 0.01); }
      const N = res.S.N, Nv = N === 1 ? 1 : st.fid === 'planet' ? (N <= 9 ? N : 5) : st.fid === 'harm' ? 20 : 30;
      return Math.min(1, 2.5 / Math.max(1e-6, m * (TAU / JB.period) * JB.dRel * Nv / TAU));
    }
    function build(newJob) {
      if (W) { G3.disposeTree(W); ctx.root.remove(W); }
      W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 30));
      res = judge(st.job, st.fid);
      A = buildAct(res.S, res.off === 'brake');
      JB = JM[st.job](W, A, st.fid);
      const L = A.lab;
      lab('stator coils', '#9a3412', L.coil, A.g);
      lab(st.fid === 'stepper' ? 'toothed magnet rotor' : 'magnet rotor', '#1d4ed8', L.rotor, A.g);
      lab(A.stageTxt, '#0f172a', L.stage, A.g);
      if (L.enc) lab('encoder', '#0f172a', L.enc, A.g);
      if (L.brake) lab('spring-applied brake', '#b91c1c', L.brake, A.g);
      jl = lab(JB.labT, '#1d4ed8', [0, 0, 0], W);
      arrow = G3.arrow(COL.load, { r: 0.07, head: 0.32, mat: { unique: true } }); arrow.visible = false; W.add(arrow);
      kT = rateCap();
      if (newJob) { ph = 0; kRate = kT; pw = null; q = JB.cyc(0); qPrev = q; vq = 0; }
      else if (pw && !pw.back) { pw.back = true; pw.t = 0; pw.from = q; }   // switching drives restores power smoothly
      bp = null; flashT = 0; ub = 0;
      JB.pose(q); jl.position.copy(JB.lab);
      bumpBtn.style.display = st.job === 'knee' ? '' : 'none';
      rec.innerHTML = `Recommended for this job: <b>${FAM[JOBS[st.job].best].full}${st.job === 'crane' ? ' + spring-applied brake' : ''}</b>`;
      ctx.hint('Drag to orbit · each cutaway draws one gear stage (the real ratio is in the panel)' + (kT < 0.99 ? ` · shown at ${Math.round(kT * 100)} % speed` : st.job === 'gate' ? ' · gate shown sped up' : ''));
      if (newJob) frameJob(camT < 9);
      render();
    }
    function frameJob(tween) {
      const c = JB.cam;
      if (!tween) { ctx.frame(c[0], c[1]); camT = 1; return; }
      cam0.copy(ctx.camera.position); tar0.copy(ctx.controls.target);
      ctx.frame(c[0], c[1]); cam1.copy(ctx.camera.position); tar1.copy(ctx.controls.target);
      ctx.camera.position.copy(cam0); ctx.controls.target.copy(tar0); camT = 0;
    }
    function cut() {
      if (pw) return;
      const hold = res.off === 'brake' || res.off === 'lock', qc = q + vq * 0.12;
      pw = { t: 0, q0: q, v0: vq, qc, qT: !hold && JB.grav ? JB.rest(qc) : qc, dur: JB.dur[res.off === 'slow' ? 'slow' : 'free'], back: false };
      pw.hold = Math.max(4, pw.dur + 1.4);
      render();
    }
    function bump() {
      if (st.job !== 'knee') return;
      if (pw) { ctx.toast('The power is off: wait for it to come back'); return; }
      const Jl = JOBS.knee.Jl, share = res.free ? res.Jr / (res.Jr + Jl) : 1;
      const amp = res.free ? 14 * D * Jl / (Jl + res.Jr) : st.fid === 'harm' ? 1.2 * D : 0;
      bp = { t: 0, amp }; if (!res.free) flashT = 0.7;
      ctx.toast(res.free ? `The knee gives way ${Math.round(amp / D)}° and springs back; the drive takes only ${Math.round(share * 100)} % of the hit`
        : `The knee hardly moves: ${res.off === 'lock' ? 'the worm cannot turn backwards, so' : 'with this much friction and N²J,'} the gear teeth take the whole hit`);
    }
    const ICON = { ok: ['✓', 'var(--good)'], no: ['✗', 'var(--bad)'], warn: ['!', 'var(--warn)'], na: ['–', 'var(--ink)'] };
    const lc = (s) => (/^([A-Z]{2}|\d)/.test(s) ? s : s.charAt(0).toLowerCase() + s.slice(1));
    function offText() {
      const o = res.off, j = st.job;
      if (o === 'brake') return 'the spring-applied brake clamps the motor shaft and the load stays where it was. The brake, not the gears, holds it.';
      if (o === 'lock') return j === 'crane' ? 'the worm self-locks and the load stays, but a self-locking worm is not a fail-safe hoist brake.' : `the worm self-locks: the ${j === 'gate' ? 'gate stays put, even in wind' : 'joint stays put'}.`;
      if (!JB.grav) return 'nothing pulls on a horizontal axis, so it simply coasts to a stop.';
      const sl = o === 'slow' ? ' slowly, against the gear friction,' : '';
      return j === 'knee' ? `nothing holds the knee: the robot sinks${sl} into a crouch.` : j === 'crane' ? `nothing holds the drum: the load runs down${sl} to the floor (here it stops just above it).` : `the wind back-drives the ${res.S.N > 1 ? 'gearbox' : 'motor'} and swings the gate${sl.replace(/,$/, '')}.`;
    }
    function render() {
      const J = JOBS[st.job], Af = FAM[st.fid], S = res.S, best = st.fid === J.best, t0 = outT(S, 0), off = pw && !pw.back;
      const title = res.kind === 'good' ? `${Af.full} fits this job${best ? ' (recommended)' : ''}` : res.kind === 'warn' ? `Works, but ${res.soft[0].short}` : `Wrong choice: ${res.hard[0].short}`;
      const held = res.off === 'brake' || res.off === 'lock' || !JB.grav;
      ctx.banner(off ? 'Power off: ' + (res.off === 'brake' ? 'the brake holds' : res.off === 'lock' ? 'the worm holds' : JB.grav ? 'nothing holds it' : 'the axis stops') : res.kind === 'good' ? 'Good fit' : res.kind === 'warn' ? 'Works, with a catch' : 'Wrong actuator', off ? (held ? 'good' : 'bad') : res.kind);
      const pr = res.hard[0] || res.soft[0];
      const sub = best ? J.why : (pr ? `${pr.k}: ${pr.t}. ` : '') + `For this job the usual choice is the <b>${FAM[J.best].full.toLowerCase()}</b>${st.job === 'crane' ? ' with a spring-applied brake' : ''}.`;
      const stat = (v, k) => `<div class="stat"><div class="v">${v}</div><div class="k">${k}</div></div>`, step = S.kind === 'step';
      const stats = stat(S.F.n + (S.N > 1 ? ` + ${S.N}:1` : ''), 'size picked for this job') + stat(fT(t0.c), step ? 'usable torque (60 % of holding)' : 'continuous output torque')
        + stat(fT(t0.p), step ? 'holding torque' : 'peak output torque') + stat(fR(S.nmax), 'top output speed');
      const rows = res.R.map((r) => `<span style="color:${ICON[r.s][1]}">${ICON[r.s][0]} ${r.k}</span><b>${r.t}</b>`).join('');
      out.innerHTML = `<div class="status ${res.kind}">${title}</div><div class="sub">${sub}</div>
        <div class="stats" style="margin-top:8px">${stats}</div>
        <div class="minihd">Requirement check: ${lc(J.name)}</div><div class="kv">${rows}</div>
        <div class="sub" style="margin-top:6px"><b>${off ? 'Power is off' : 'If the power goes off'}:</b> ${offText()}</div>
        <div class="minihd">Output torque vs speed (dots: what the job needs)</div>`;
      out2.innerHTML = `<div class="minihd">Where you meet it</div><div class="sub"><b>${Af.full}:</b> ${Af.meet}</div>
        <div class="sub">A ${lc(J.name)} usually gets a <b>${FAM[J.best].full.toLowerCase()}</b>${st.job === 'crane' ? ' with a spring-applied brake' : ''}.</div>`;
      drawChart();
    }
    function drawChart() {
      const J = JOBS[st.job], S = res.S, yJ = Math.max.apply(null, J.pts.map((p) => p.T)), step = S.kind === 'step';
      miniChart(chart, (g, Wc, Hc) => {
        const x0 = 44, x1 = Wc - 10, y0 = 18, y1 = Hc - 18, xm = Math.max(S.top * 1.35, Math.min(S.nmax * 1.05, S.top * 2.2)), ym = yJ * 1.6;
        const X = (n) => x0 + n / xm * (x1 - x0), Y = (T) => y1 - Math.min(T, ym) / ym * (y1 - y0);
        g.strokeStyle = '#e2e8f0'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y1); g.lineTo(x1, y1); g.stroke();
        const curve = (key, w, dash) => {
          const nE = Math.min(xm, S.nmax); g.strokeStyle = '#2563eb'; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath();
          for (let i = 0; i <= 90; i++) { const n = nE * i / 90, T = outT(S, n)[key]; i ? g.lineTo(X(n), Y(T)) : g.moveTo(X(n), Y(T)); }
          if (S.nmax < xm) g.lineTo(X(S.nmax), Y(0));
          g.stroke(); g.setLineDash([]); g.lineWidth = 1;
        };
        curve('p', 1.4, [5, 3]); curve('c', 2.4);
        g.font = '11px ui-sans-serif, sans-serif';
        J.pts.forEach((p) => {
          const ok = p.n <= S.nmax && p.T <= outT(S, p.n)[p.k], px = X(p.n), py = Y(p.T);
          g.fillStyle = ok ? '#059669' : '#dc2626'; g.beginPath(); g.arc(px, py, 4.5, 0, 7); g.fill();
          if (!ok) { g.textAlign = px > x1 - 110 ? 'right' : 'left'; g.fillText(p.l, px + (px > x1 - 110 ? -7 : 7), py - 6); g.textAlign = 'left'; }
        });
        g.fillStyle = '#475569';
        g.fillText(step ? 'solid: usable (60 % of pull-out) · dashed: pull-out' : 'solid: continuous · dashed: peak', x0 + 4, 12);
        if (outT(S, 0).p > ym) { g.textAlign = 'right'; g.fillText(`curve continues up to ${fT(outT(S, 0).p)}`, x1, y0 + 10); g.textAlign = 'left'; }
        g.fillText('0', x0 - 10, y1 + 12); g.textAlign = 'right';
        g.fillText(fR(xm), x1, y1 + 13); g.fillText(fT(ym).replace(' N·m', ''), x0 - 4, y0 + 8); g.fillText('N·m', x0 - 4, y0 + 20); g.textAlign = 'left';
      });
    }
    build(true);

    return {
      update(t, dt) {
        if (camT < 1) { camT = Math.min(1, camT + dt / 0.9); const u = ease(camT); ctx.camera.position.lerpVectors(cam0, cam1, u); ctx.controls.target.lerpVectors(tar0, tar1, u); }
        let qq;
        if (pw && !pw.back) {   // power off: coast briefly, then hold or drift to the rest pose
          pw.t += dt;
          const qc = pw.q0 + pw.v0 * 0.12 * (1 - Math.exp(-pw.t / 0.12));
          qq = qc + (pw.qT - pw.qc) * ease(Math.min(1, pw.t / pw.dur));
          if (pw.t >= pw.hold) { pw.back = true; pw.t = 0; pw.from = qq; render(); }
        } else {
          kRate += (kT - kRate) * Math.min(1, dt * 3); ph += dt * kRate * TAU / JB.period;
          qq = JB.cyc(ph);
          if (pw) { pw.t += dt; const u = Math.min(1, pw.t / 1.2); qq = lerp(pw.from, qq, ease(u)); if (u >= 1) { pw = null; render(); } }   // power back: blend into the cycle
        }
        vq = dt > 0 ? (qq - qPrev) / dt : 0; qPrev = qq; q = qq;
        let dqb = 0;
        if (bp) { bp.t += dt; const x = bp.t / 0.15; dqb = bp.amp * x * Math.exp(1 - x); if (bp.t > 1.8) bp = null; }
        JB.pose(q + dqb);
        if (bp && bp.t < 0.35 && JB.shin) { JB.shin(tg, dir); from.copy(tg).addScaledVector(dir, -1.3); G3.setArrow(arrow, from, dir, 1.3); arrow.visible = true; }
        else arrow.visible = false;
        if (flashT > 0) { flashT = Math.max(0, flashT - dt); A.flash.color.copy(cG).lerp(cR, Math.min(1, flashT / 0.35)); }
        const bt = pw && !pw.back && res.off === 'brake' ? 1 : 0; ub += (bt - ub) * Math.min(1, dt * 10);
        if (A.arm) A.arm.position.z = -1.77 + 0.12 * ub;   // armature: held back by the coil while powered, springs onto the disc when not
        jl.position.copy(JB.lab);
      }
    };
  };
  /* ---------- practice card diagram (SMIL, viewBox 0 0 320 150) ---------- */
  const SVGA = (function () {
    const open = '<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="11">';
    const Q = ['Torque and speed?', 'Precision, feedback?', 'Power off: hold or yield?', 'Contact, heat, cost?'];
    let rows = '';
    Q.forEach((t, i) => {
      const y = 30 + i * 28, k = [0, i / 4, (i + 0.5) / 4, (i + 1) / 4, 1].map((v) => v.toFixed(3)).join(';');
      rows += `<rect x="166" y="${y - 15}" width="148" height="22" rx="4" fill="#2563eb" opacity="0.08"><animate attributeName="opacity" values="0.08;0.08;0.32;0.08;0.08" keyTimes="${k}" dur="8s" repeatCount="indefinite"/></rect>`
        + `<text x="174" y="${y}" fill="#0f172a">${i + 1}. ${t}</text>`;
    });
    return open + `<text x="166" y="10" font-weight="700" fill="#0f172a">Ask, in this order:</text>${rows}
<line x1="22" y1="128" x2="150" y2="128" stroke="#94a3b8"/><line x1="22" y1="16" x2="22" y2="128" stroke="#94a3b8"/>
<text x="26" y="12" fill="#64748b">torque</text><text x="150" y="143" text-anchor="end" fill="#64748b">speed →</text>
<path d="M22 26 H52 L58 128" fill="none" stroke="#059669" stroke-width="2.2"/><text x="28" y="22" fill="#047857">gearmotor</text>
<path d="M22 46 C52 48 72 74 98 98 S136 120 150 122" fill="none" stroke="#ea580c" stroke-width="2.2"/><text x="96" y="90" fill="#c2410c">stepper</text>
<path d="M22 80 H116 L144 112" fill="none" stroke="#2563eb" stroke-width="2.2"/><path d="M22 58 H110 L144 112" fill="none" stroke="#2563eb" stroke-dasharray="4 3"/><text x="84" y="54" fill="#1d4ed8">servo</text>
<circle r="5" fill="#0f172a"><animateMotion dur="8s" repeatCount="indefinite" calcMode="linear" values="44,100;80,70;147,96;44,100" keyTimes="0;0.33;0.66;1"/><animate attributeName="fill" values="#059669;#d97706;#dc2626;#059669" keyTimes="0;0.33;0.66;1" dur="8s" repeatCount="indefinite"/></circle></svg>`;
  })();

  /* ---------- the study and its practice card ---------- */
  let at = LESSONS.findIndex((L) => L.id === 'gears');
  if (at < 0) at = LESSONS.findIndex((L) => L.ch === 'act');
  if (at < 0) at = LESSONS.length;
  LESSONS.splice(at, 0, { id: 'actuators', ch: 'act', title: 'The world of actuators', blurb: 'Steppers, servos and gearmotors: what each is good at, and where you meet them.', scene: 'actuators',
    take: 'Pick the actuator from the job (its torque, speed, precision and what must happen when the power goes off), not from the motor alone.',
    idea: 'Pick a <b>job</b> and the study sizes each <b>actuator</b> for it, then checks it. A <b>stepper</b> moves in fixed steps with no feedback; a <b>servo</b> closes the loop with an <b>encoder</b>; a <b>gearbox</b> (strain-wave, planetary or worm) trades speed for torque. Every drive has a <b>torque–speed curve</b>, and the job\'s working points (the dots) must sit under it. The curve says nothing about <b>precision</b>, <b>holding with the power off</b> or <b>back-drivability</b>, so the checklist covers those.',
    real: 'Steppers drive almost every desktop 3D printer. Servos on ball screws drive CNC machine axes. Strain-wave gears sit in the joints of most robot arms. Legged robots such as MIT Cheetah and Unitree use one low-ratio planetary stage per joint. Crane hoists use a gearmotor with a spring-applied brake, and gate and garage openers, wipers and car seats use worm gearmotors.',
    tries: ['The default job is <b>Humanoid knee</b> with the recommended <b>Planetary gearmotor</b> (one 9:1 stage). Press <b>Bump the leg</b>: the knee gives way and springs back. Pick <b>Servo + gearbox</b> and bump again: the leg hardly moves and the gear ring flashes red, because the teeth take the hit.',
      'Pick <b>Crane hoist</b> and press <b>Cut power</b>: the brake armature behind the motor snaps onto its disc and the load stays put. Pick <b>Servo + gearbox</b> (no brake) and cut power again: the load runs down to the floor.',
      'Still on the crane, pick <b>Worm gearmotor</b>. It holds too, but it needs a 3 kW motor instead of 1.1 kW (about 45 % efficiency), and the panel warns that a self-locking worm is not a fail-safe brake.',
      'Pick <b>CNC mill axis</b> and try <b>Stepper</b>: the "accelerating the table" dot sits above its falling curve, so it would lose steps. Then pick <b>3D printer</b>: here the stepper wins, and a <b>Servo</b> works but costs about 3× as much.',
      'Pick <b>Gate opener</b>, choose <b>Planetary gearmotor</b> and press <b>Cut power</b>: the wind swings the gate. The recommended <b>Worm gearmotor</b> holds it with no brake.'],
    deeper: 'At the output: <span class="eq">T<sub>out</sub> = T<sub>motor</sub>·N·η</span>, <span class="eq">n<sub>out</sub> = n<sub>motor</sub>/N</span>, and the rotor inertia felt at the output is <span class="eq">N²·J<sub>m</sub></span>. Each family is sized automatically: the highest standard ratio that still reaches the top speed with 10 % margin, then the smallest frame whose curve covers every working point. Curves (representative): servo continuous torque flat to 3000 rpm with a 3× peak (100 W to 2 kW); gearmotor motors flat to 1500 rpm with a 2.5× short-time peak (90 W to 3 kW); stepper pull-out torque <span class="eq">T ≈ T<sub>hold</sub>/√(1 + (n/n<sub>c</sub>)²)</span>, used at 60 % for margin because a stepper has no overload reserve (NEMA 17: 0.45 N·m holding). Efficiency: 97 % per planetary stage, 70 % strain-wave, 65 % (30:1) down to 28 % (two-stage 900:1) for worms. A worm self-locks when its lead angle is below the friction angle, which also means its forward efficiency is below about 50 % (see the power-off study). The jobs: knee 35 N·m continuous at 25 rpm, 90 N·m peak, 143 rpm (15 rad/s) leg swing, shank 0.15 kg·m²; CNC table on a 10 mm-lead screw, <span class="eq">T = F·l/(2πη)</span> = 2.6 N·m for a 1.5 kN cut, rapids at 1500 rpm; hoist 500 kg on a ⌀200 mm drum, <span class="eq">T = m·g·r</span> = 490 N·m at 12.7 rpm (8 m/min); printer 20-tooth GT2 pulley (40 mm per turn), 150–300 mm/s; gate 150 N·m, 90° in 15 s (1 rpm). Cost index: stepper 1, worm 1.5, planetary 2, servo 3, servo + strain-wave 5, plus 0.5 per frame size (representative). The bump is an impulse at the calf; a back-drivable joint gives way in proportion to J<sub>leg</sub>/(J<sub>leg</sub> + N²J<sub>m</sub>), and the gears take the share N²J<sub>m</sub>/(J<sub>leg</sub> + N²J<sub>m</sub>). The cutaways draw one gear stage (planetary 3, 5 or 9:1, strain-wave 20:1 with 40 teeth, worm 30:1) so the teeth stay readable; the panel gives the real ratio. Not modelled: duty-cycle heating, supply voltage, gear torque ratings and control bandwidth.' });

  Object.assign(PRACTICE, {
    actuators: { title: 'Choosing an actuator in four questions',
      how: 'Start from the job, not the catalogue. Write down the working points (torque and speed, continuous and peak), the precision, what must happen when the power fails, and how the machine meets people or the ground. Then size each candidate: a gearbox multiplies torque by N·η and divides speed by N, and the motor sets the shape of the curve.',
      steps: ['Torque and speed: put the working points on the continuous and peak curves of each candidate. A stepper\'s curve falls with speed; keep 30–50 % margin, because it has no overload reserve.',
        'Precision: about 0.1° per microstep open loop (stepper), an encoder in a closed loop (servo), and gear backlash (planetary 5–10 arcmin, worm about 30, strain-wave about 1).',
        'Power off: must it hold? Use a spring-applied brake (hoists, vertical axes, robot arms) or a self-locking worm (gates, small lifts). Must it give way? Then avoid self-locking and high ratios.',
        'Contact, heat and cost: back-drivable low-ratio drives for legs and cobots, efficiency where it runs all day, and then the cheapest drive that passes everything else.'],
      svg: SVGA, svgCap: 'Put the job\'s working points on each torque–speed curve first, then ask the questions the curve cannot answer.' }
  });
})();