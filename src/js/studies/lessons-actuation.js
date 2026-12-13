/* @file lessons-actuation.js
   Chapter "Actuators & dynamics" (ch: 'act'): series elastic actuators, natural dynamics, gear-ratio choice.
   Themes from C. David Remy's work on legged robots (StarlETH, RAMone): what in the design of an
   actuator sets its robustness, its force control and its energy economy.
   All motor, gear and load numbers are representative, not from a datasheet. */
(function () {
  if (!CHAPTERS.some((c) => c.id === 'act')) CHAPTERS.push({ id: 'act', title: (CHAPTERS.length + 1) + ' · Actuators & dynamics', sub: 'Springs, natural dynamics and gear ratios', color: '#0891b2' });

  const TAU = Math.PI * 2;
  const setLab = (l, text, color) => { if (color && l.userData.o.color !== color) { l.userData.o.color = color; l.userData.text = null; } G3.setLabel(l, text); };
  const hexU = (u) => (u < 0.7 ? COL.good : u < 1 ? 0xf59e0b : COL.hot);
  const cssU = (u) => (u < 0.7 ? 'var(--good)' : u < 1 ? 'var(--warn)' : 'var(--bad)');
  const tint = (c, color) => c.children.forEach((m) => m.material.color.setHex(color));
  // G3.curl turns about +Z; aim it about +/- the given axis
  function aimCurl(c, axis, sign) {
    const s = sign < 0 ? -1 : 1;
    if (axis === 'y') c.rotation.set(-s * Math.PI / 2, 0, 0);
    else if (axis === 'x') c.rotation.set(0, s * Math.PI / 2, 0);
    else c.rotation.set(0, s > 0 ? 0 : Math.PI, 0);
  }
  const bar = (name, v, max, u, txt) => `<div class="lbar"><span>${name}</span><div class="t"><div style="width:${clamp(v / max * 100, 2, 100)}%;background:${cssU(u)}"></div></div><b>${txt}</b></div>`;
  const stat = (v, k, color) => `<div class="stat"><div class="v"${color ? ` style="color:${color}"` : ''}>${v}</div><div class="k">${k}</div></div>`;

  /* =====================================================================
     1 · Series elastic actuator.  Two-mass model, output-side units (rad, N·m):
     motor side J_r = N²·J_m (angle qm = motor angle / N), gear teeth k_g in series
     with the spring k, arm J_L (angle ql).  A striker on a rail knocks the arm tip,
     or the arm presses on a wall under torque control.  Gear friction is stick-slip.
     ===================================================================== */
  const SEAK = (function () {
    const C = { JM: 3e-6, JL: 0.02, R: 0.3, KG: 9000, TMOM: 60, TREP: 30, TMOT: 0.4, MUF: 0.012, ENC: TAU / 131072,
      MS: 0.15, V0: 3, KC: 3e5, S0: -0.12, ARET: 3, KWL: 2e5, H: 2e-5, WEPS: 0.02, TLO: 3, THI: 12 };
    C.VL = Math.sqrt(C.V0 * C.V0 + 2 * C.ARET * -C.S0);   // launch speed so it arrives at V0 against the return spring
    const q = (x) => Math.round(x / C.ENC) * C.ENC;           // encoder quantisation
    function params(o) {
      const sea = o.mode === 'sea', Jr = o.N * o.N * C.JM, kt = sea ? o.k * C.KG / (o.k + C.KG) : C.KG;
      const Jred = Jr * C.JL / (Jr + C.JL), Jt = Jr + C.JL, wc = 40, Kw = C.KWL * C.R * C.R, Krw = C.KG * Kw / (C.KG + Kw);
      const mL = C.JL / (C.R * C.R), mEff = C.MS * mL / (C.MS + mL);
      return { sea, task: o.task, k: o.k, N: o.N, Jr, Jt, kt, ct: 2 * 0.08 * Math.sqrt(kt * Jred),
        tmax: C.TMOT * o.N, tc: C.MUF * o.N, cc: 2 * 0.05 * Math.sqrt(C.KC * mEff), Kw, cw: 2 * 0.3 * Math.sqrt(Kw * C.JL),
        Kp: Jt * wc * wc, Kd: 1.6 * Jt * wc, Kf: 4, Df: 1.4 * Math.sqrt(5 * kt * Jr), Dr: 1.4 * Math.sqrt(Krw * Jt) };
    }
    const rest = (P) => ({ qm: 0, wm: 0, ql: 0, wl: 0, s: C.S0, v: 0, cmd: P.task === 'force' ? C.TLO : 0, tt: 0, F: 0, tw: 0 });
    function step(S, P, h) {
      const tt = P.kt * (S.qm - S.ql) + P.ct * (S.wm - S.wl);   // torque through gear teeth and spring (in series)
      let F = 0, tw = 0, tm;
      if (P.task === 'knock') {
        const d = S.s - C.R * S.ql;                              // striker penetration into the arm tip, m
        if (d > 0) F = Math.max(0, C.KC * d + P.cc * (S.v - C.R * S.wl));
        tm = -P.Kp * S.qm - P.Kd * S.wm;                         // hold position (motor-side PD)
      } else {
        if (S.ql > 0) tw = Math.max(0, P.Kw * S.ql + P.cw * S.wl);
        tm = P.sea ? S.cmd + P.Kf * (S.cmd - P.kt * (q(S.qm) - q(S.ql))) - P.Df * S.wm   // torque loop on the spring twist
          : S.cmd - P.Dr * S.wm;                                                          // rigid: torque from motor current only
      }
      tm = clamp(tm, -P.tmax, P.tmax);
      const net = tm - tt, slow = Math.abs(S.wm) < C.WEPS; let am;
      if (slow && Math.abs(net) <= P.tc) { S.wm = 0; am = 0; }   // gear friction sticks
      else am = (net - P.tc * Math.sign(slow ? net : S.wm)) / P.Jr;
      const al = (tt + F * C.R - tw) / C.JL;
      S.wm += am * h; S.wl += al * h; S.qm += S.wm * h; S.ql += S.wl * h;   // semi-implicit Euler
      if (P.task === 'knock') {
        S.v += (-F / C.MS - (S.s > C.S0 ? C.ARET : 0)) * h; S.s += S.v * h;
        if (S.s <= C.S0 && S.v < 0) { S.s = C.S0; S.v = 0; }   // caught by the end stop
      }
      S.tt = tt; S.F = F; S.tw = tw;
    }
    function impact(o) {
      const P = params(Object.assign({}, o, { task: 'knock' })), S = rest(P); S.v = C.VL;
      const t0 = (C.VL - C.V0) / C.ARET - 0.005, dtS = 2.5e-4, n = 320, tr = new Float32Array(n);
      let t = 0, j = 0, next = t0, pk = 0, def = 0;
      while (t < 0.3) {
        step(S, P, C.H); t += C.H;
        const a = Math.abs(S.tt); if (a > pk) pk = a;
        const d = Math.abs(S.qm - S.ql); if (d > def) def = d;
        if (t >= next && j < n) { tr[j++] = a; next += dtS; }
      }
      return { tr, pk, def, t0, dtS };
    }
    function force(o) {
      const P = params(Object.assign({}, o, { task: 'force' })), S = rest(P);
      const n = 400, dtS = 0.002, tr = new Float32Array(n), cm = new Float32Array(n);
      let t = 0, j = 0, next = 0.2, rise = NaN, e1 = 0, e2 = 0;
      while (t < 1.0) {
        S.cmd = t < 0.3 ? C.TLO : t < 0.65 ? C.THI : C.TLO;
        step(S, P, C.H); t += C.H;
        if (isNaN(rise) && t > 0.3 && S.tw >= C.TLO + 0.9 * (C.THI - C.TLO)) rise = t - 0.3;
        if (t >= next && j < n) { tr[j] = S.tw; cm[j] = S.cmd; j++; next += dtS; }
        if (t > 0.6 && t < 0.65) e1 = S.tw - C.THI;
        if (t > 0.95) e2 = S.tw - C.TLO;
      }
      return { tr, cm, rise, err: Math.max(Math.abs(e1), Math.abs(e2)), dtS };
    }
    return { C, params, rest, step, impact, force };
  })();

  SCENES.sea = function (ctx) {
    const K = SEAK, C = K.C, U = 0.05, XT = C.R / U, yF = 3.82, yA = 5.85, ZF = 0.23; // 1 unit = 50 mm; arm tip at 300 mm
    const Wd = new THREE.Group(); ctx.root.add(Wd); Wd.add(G3.floor(0, 30));
    const st = { mode: 'sea', task: 'knock', k: 100, N: 100 };
    const add = (o, x, y, z, p) => { o.position.set(x, y, z); (p || Wd).add(o); return o; };
    const uQ = (T) => (T > C.TMOM ? 1.1 : T > C.TREP ? 0.85 : 0.3);   // tooth torque → colour band
    const tcol = (T) => cssU(uQ(T));

    /* ---------- fixed frame: base, motor, gearbox, two posts, output-bearing plate ---------- */
    add(G3.box(3.2, 0.3, 3.2, COL.anchor), 0, 0.15, 0);
    add(G3.cyl(0.85, 2.2, 0x334155), 0, 1.4, 0);
    add(G3.cyl(1.05, 1.2, 0x64748b), 0, 3.1, 0);
    [-0.95, 0.95].forEach((x) => add(G3.box(0.16, 1.375, 0.3, COL.anchor), x, 4.3875, 0));
    add(G3.box(2.2, 0.15, 0.9, COL.anchor), 0, 5.15, 0);
    /* ---------- gearbox output flange: turns with qm ---------- */
    const gOut = add(new THREE.Group(), 0, yF, 0);
    gOut.add(G3.cyl(0.78, 0.2, COL.steel)); add(G3.box(0.42, 0.24, 0.14, 0xf97316), 0.55, 0, 0, gOut);
    /* ---------- series spring: a torsion bar, drawn as tabbed discs that fan out as it twists ---------- */
    const spr = new THREE.Group(); Wd.add(spr);
    add(G3.cyl(0.12, 1.08, 0xb45309), 0, 4.46, 0, spr);
    const discs = [];
    for (let i = 0; i <= 8; i++) {
      const d = add(new THREE.Group(), 0, 4.02 + i * 0.115, 0, spr);
      d.add(G3.cyl(0.28, 0.05, 0xfbbf24)); add(G3.box(0.26, 0.05, 0.09, 0xf97316), 0.4, 0, 0, d); discs.push(d);
    }
    /* ---------- rigid alternative: a solid coupling sleeve ---------- */
    const sleeve = add(new THREE.Group(), 0, 4.46, 0);
    sleeve.add(G3.cyl(0.42, 1.08, 0x475569)); add(G3.box(0.12, 1.08, 0.12, 0xf97316), 0.42, 0, 0, sleeve);
    /* ---------- output: hub + arm, turns with ql ---------- */
    const gArm = add(new THREE.Group(), 0, 0, 0);
    add(G3.cyl(0.4, 1.05, COL.dark), 0, 5.525, 0, gArm);
    add(G3.box(6.0, 0.35, 0.4, COL.body), 3.3, yA, 0, gArm);
    add(G3.box(0.3, 0.42, 2 * ZF, 0x1d4ed8), XT, yA, 0, gArm);
    /* ---------- knock task: striker on a rail with an end stop ---------- */
    const rig = new THREE.Group(); Wd.add(rig);
    add(G3.box(0.2, 5.48, 0.2, COL.anchor), XT, 2.74, 2.1, rig);
    add(G3.box(0.3, 0.12, 3.0, COL.steel), XT, 5.54, 2.1, rig);
    add(G3.box(0.5, 0.35, 0.15, COL.dark), XT, yA - 0.075, ZF - C.S0 / U + 0.6 + 0.075, rig);   // end stop seated on the rail top
    const striker = add(G3.box(0.5, 0.5, 0.6, COL.load), XT, yA, ZF - C.S0 / U + 0.3, rig);
    /* ---------- force task: a wall the arm presses on ---------- */
    const wall = new THREE.Group(); Wd.add(wall);
    add(G3.box(0.2, 5.5, 0.2, COL.anchor), XT, 2.75, -ZF - 0.2, wall);
    add(G3.box(0.7, 0.7, 0.4, 0x94a3b8), XT, yA, -ZF - 0.2, wall);
    /* ---------- torque curl around the gearbox output, labels ---------- */
    const curl = G3.curl(COL.good, 1.2, 0.05); curl.position.set(0, yF, 0); Wd.add(curl);
    const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.28 }, o)); Wd.add(l); return l; };
    const lMot = lab({ color: '#334155' }), lGear = lab(), lSpr = lab({ color: '#b45309' }), lArm = lab({ color: '#1d4ed8' }), lImp = lab({ color: '#be123c' });
    lMot.position.set(0, 1.4, 0); lGear.position.set(0, 3.1, 0); lSpr.position.set(0, 4.46, 0);
    setLab(lMot, 'motor + encoder'); setLab(lArm, 'arm (output encoder)');

    /* ---------- panel ---------- */
    ctx.ui.seg('Drive train', [{ id: 'rigid', label: 'Rigid' }, { id: 'sea', label: 'Series elastic' }], st.mode, (v) => { st.mode = v; changed(); });
    const segT = ctx.ui.seg('Task', [{ id: 'knock', label: 'Hold still, get knocked' }, { id: 'force', label: 'Force control' }], st.task, (v) => { st.task = v; changed(); });
    ctx.ui.buttons([{ label: 'Knock the arm', primary: true, onClick: () => { if (st.task !== 'knock') { st.task = 'knock'; segT.set('knock'); changed(); } want = true; } }]);
    const sK = ctx.ui.slider({ label: 'Spring stiffness k', min: Math.log10(20), max: Math.log10(3000), step: 0.01, value: Math.log10(st.k), fmt: (v) => Math.round(Math.pow(10, v)) + ' N·m/rad' }, (v) => { st.k = Math.round(Math.pow(10, v)); dirty = true; });   // recomputed once per frame in update()
    ctx.ui.slider({ label: 'Gear ratio N', min: 30, max: 160, step: 1, value: st.N, fmt: (v) => v + ' : 1 · N²J_m = ' + (v * v * C.JM).toFixed(3) + ' kg·m²' }, (v) => { st.N = v; dirty = true; });
    const out = ctx.ui.out(), chart = ctx.ui.chart();

    let P = null, S = null, RR = null, FR = null, clk = 0, evt = -1, pk = 0, want = false, nextKnock = 0.8, dirty = false;
    function reset() {
      P = K.params(st); S = K.rest(P); evt = -1; pk = 0; want = false;
      if (st.task === 'force') for (let i = 0; i < 10000; i++) K.step(S, P, C.H);   // settle on the wall
      nextKnock = clk + 0.6;
    }
    function changed() {
      sK.enable(st.mode === 'sea');
      RR = { rigid: K.impact({ mode: 'rigid', k: st.k, N: st.N }), sea: K.impact({ mode: 'sea', k: st.k, N: st.N }) };
      FR = st.task === 'force' ? { rigid: K.force({ mode: 'rigid', k: st.k, N: st.N }), sea: K.force({ mode: 'sea', k: st.k, N: st.N }) } : null;
      reset(); render();
    }
    function render() {
      const sea = st.mode === 'sea', Jr = st.N * st.N * C.JM, kS = st.k * C.KG / (st.k + C.KG);
      const fnS = Math.sqrt(kS / Jr) / TAU, fnC = Math.sqrt(P.kt / Jr) / TAU, resS = kS * C.ENC, resC = P.kt * C.ENC;
      const cur = sea ? RR.sea : RR.rigid, oth = sea ? RR.rigid : RR.sea, tq = (pk) => (pk > C.TMOM ? 'bad' : pk > C.TREP ? 'warn' : 'good');
      let kind, title, msg, stats, short;
      if (st.task === 'knock') {
        kind = tq(cur.pk);
        if (!sea) {
          title = kind === 'good' ? `Rigid, yet only ${fmt(cur.pk, 0)} N·m: little reflected inertia` : `Rigid: the knock puts ${fmt(cur.pk, 0)} N·m through the gear teeth`;
          short = `Rigid: ${fmt(cur.pk, 0)} N·m tooth spike`;
          msg = `The arm is tied through stiff teeth (${C.KG} N·m/rad) to the motor's reflected inertia N²J<sub>m</sub> = ${fmt(Jr, 3)} kg·m² (${fmt(Jr / C.JL, 1)}× the arm). The striker has to stop both within milliseconds, so the teeth take the spike. Repeated-peak rating ${C.TREP} N·m, momentary ${C.TMOM} N·m (representative).`;
        } else {
          const tq4 = 1000 * (Math.PI / 2) / Math.sqrt(kS * (1 / Jr + 1 / C.JL));
          title = kind === 'good' ? `The spring takes the knock: the gears see ${fmt(cur.pk, 0)} N·m` : `Stiff spring: the gears still see ${fmt(cur.pk, 0)} N·m`;
          short = kind === 'good' ? `Spring takes the knock: ${fmt(cur.pk, 0)} N·m` : `Stiff spring: ${fmt(cur.pk, 0)} N·m on the teeth`;
          msg = `The contact lasts about 2 ms, too short for the spring to pass much torque, so the striker only meets the arm. The spring then slows the arm over about ${fmt(tq4, 0)} ms (it twists up to ${fmt(cur.def * 180 / Math.PI, 1)}°) instead of the teeth stopping the rotor at once.`;
        }
        stats = stat(fmt(cur.pk, 0) + ' N·m', 'gearbox peak, this drive', tcol(cur.pk)) + stat(fmt(oth.pk, 0) + ' N·m', sea ? 'same knock, rigid' : 'same knock, with spring')
          + stat(fmt(fnC, 1) + ' Hz', 'f<sub>n</sub> = √(k/N²J<sub>m</sub>)/2π') + stat(fmt(resC * 1000, resC < 0.01 ? 1 : 0) + ' mN·m', 'torque per encoder count');
      } else {
        const fr = sea ? FR.sea : FR.rigid, rise = isNaN(fr.rise) ? 'never' : fmt(fr.rise * 1000, 0) + ' ms';
        if (sea) {
          kind = fr.err <= 0.5 ? 'good' : 'warn';
          title = `The spring is the torque sensor: error ±${fmt(fr.err, 2)} N·m`; short = `Spring = torque sensor: ±${fmt(fr.err, 2)} N·m`;
          msg = `Two encoders read the twist Δθ, so <span class="eq">τ = k·Δθ</span> is measured after the gear friction and the loop corrects it. Resolution k × one encoder count = ${fmt(resS * 1000, 1)} mN·m. The price is speed: a ${C.TLO}→${C.THI} N·m step takes ${rise} to reach 90% (f<sub>n</sub> ≈ ${fmt(fnS, 1)} Hz).`;
        } else {
          kind = fr.err > 1 ? 'bad' : 'warn';
          title = `No torque sensor: ±${fmt(fr.err, 1)} N·m error from gear friction`; short = `No sensor: ±${fmt(fr.err, 1)} N·m friction error`;
          msg = `With a stiff drive the torque estimate is motor current × ratio, which cannot see the gear friction (about ±${fmt(P.tc, 1)} N·m here) or the rotor's inertia torque. Reading the stiff tooth windup with the same encoders would give ${fmt(resC, 2)} N·m per count.`;
        }
        stats = stat('±' + fmt(fr.err, 2) + ' N·m', 'steady torque error', fr.err > 1 ? 'var(--bad)' : fr.err > 0.5 ? 'var(--warn)' : 'var(--good)') + stat(rise, '90% of a step')
          + stat(fmt(fnC, 1) + ' Hz', 'f<sub>n</sub> = √(k/N²J<sub>m</sub>)/2π') + stat(fmt(resC * 1000, resC < 0.01 ? 1 : 0) + ' mN·m', 'torque per encoder count');
      }
      const mx = Math.max(C.TMOM * 1.15, RR.rigid.pk, RR.sea.pk), goal = fnS >= 10 && resS <= 0.01 && RR.sea.pk <= C.TREP;
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
        <div class="stats" style="margin-top:8px">${stats}</div>
        <div class="minihd">Peak gearbox torque from the same knock</div>
        ${bar('Rigid', RR.rigid.pk, mx, uQ(RR.rigid.pk), fmt(RR.rigid.pk, 0) + ' N·m')}${bar('Series elastic', RR.sea.pk, mx, uQ(RR.sea.pk), fmt(RR.sea.pk, 0) + ' N·m')}
        <div class="kv"><span>Reflected rotor inertia</span><b>N²J<sub>m</sub> = ${fmt(Jr, 3)} kg·m² · ${fmt(Jr / C.JL, 1)}× the arm</b>
        <span>Spring + teeth in series</span><b>${sea ? fmt(kS, 0) : C.KG} N·m/rad</b>
        <span>Striker</span><b>${C.MS} kg at ${C.V0} m/s (${fmt(0.5 * C.MS * C.V0 * C.V0, 2)} J)</b></div>
        <div class="goal ${goal ? 'done' : ''}"><span class="g"></span><span>Goal (series elastic, N = ${st.N}): f<sub>n</sub> ≥ 10 Hz (now ${fmt(fnS, 1)}), resolution ≤ 10 mN·m per count (now ${fmt(resS * 1000, 1)}), knock peak ≤ ${C.TREP} N·m (now ${fmt(RR.sea.pk, 0)}).</span></div>`;
      ctx.banner(short, kind);
      drawChart();
    }
    function drawChart() {
      miniChart(chart, (g, W, H) => {
        const x0 = 30, x1 = W - 8, y0 = 18, y1 = H - 16;
        g.strokeStyle = '#e2e8f0'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y1); g.lineTo(x1, y1); g.stroke();
        const line = (arr, n, X, Y, color, w, dash) => { g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath(); for (let j = 0; j < n; j++) { const px = X(j), py = Y(arr[j]); j ? g.lineTo(px, py) : g.moveTo(px, py); } g.stroke(); g.setLineDash([]); g.lineWidth = 1; };
        const hline = (v, Y, color, txt) => { const py = Y(v); g.strokeStyle = color; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x0, py); g.lineTo(x1, py); g.stroke(); g.setLineDash([]); g.fillStyle = color; g.textAlign = 'right'; g.fillText(txt, x1, py - 3); g.textAlign = 'left'; };
        const sea = st.mode === 'sea';
        g.fillStyle = '#475569';
        if (st.task === 'knock') {
          const a = RR.rigid, b = RR.sea, n = a.tr.length, ymax = Math.max(C.TMOM * 1.15, a.pk * 1.08, b.pk * 1.08);
          const X = (j) => x0 + j / (n - 1) * (x1 - x0), Y = (v) => y1 - v / ymax * (y1 - y0);
          g.fillText('gearbox torque |τ|, N·m, from 5 ms before the hit (80 ms)', 6, 12);
          hline(C.TMOM, Y, '#dc2626', 'momentary limit ' + C.TMOM); hline(C.TREP, Y, '#d97706', 'repeated-peak ' + C.TREP);
          line(a.tr, n, X, Y, '#dc2626', sea ? 1.2 : 2.4); line(b.tr, n, X, Y, '#059669', sea ? 2.4 : 1.2);
          g.fillStyle = '#dc2626'; g.fillText('rigid', x0 + 4, y0 + 10); g.fillStyle = '#059669'; g.fillText('series elastic', x0 + 40, y0 + 10);
          g.fillStyle = '#475569'; g.fillText('0', 18, y1);
        } else {
          const a = FR.rigid, b = FR.sea, n = a.tr.length, ymax = C.THI * 1.25;
          const X = (j) => x0 + j / (n - 1) * (x1 - x0), Y = (v) => y1 - clamp(v, 0, ymax) / ymax * (y1 - y0);
          g.fillText('torque on the wall, N·m, over 0.8 s (dashed = command)', 6, 12);
          line(a.cm, n, X, Y, '#0f172a', 1.2, [4, 3]); line(a.tr, n, X, Y, '#dc2626', sea ? 1.2 : 2.4); line(b.tr, n, X, Y, '#059669', sea ? 2.4 : 1.2);
          g.fillStyle = '#dc2626'; g.fillText('rigid (current)', x0 + 4, y0 + 10); g.fillStyle = '#059669'; g.fillText('series elastic (spring)', x0 + 92, y0 + 10);
          g.fillStyle = '#475569'; g.fillText(String(C.THI), 12, Y(C.THI) + 4); g.fillText(String(C.TLO), 18, Y(C.TLO) + 4);
        }
      });
    }
    changed();
    ctx.frame([10.5, 8.5, 13], [2.6, 3.2, 0.6]);
    ctx.hint('Drag to orbit · every 8 s the striker knocks the arm (shown at 1/15 speed)');

    return {
      update(t, dt) {
        if (dirty) { dirty = false; changed(); }   // slider drags: at most one ~140k-step recompute per frame
        clk += dt;
        if (st.task === 'knock' && clk >= nextKnock) { want = true; nextKnock = clk + 8; }
        if (want && st.task === 'knock' && S.s <= C.S0 + 1e-9 && S.v === 0 && (evt < 0 || evt > 0.3)) { S.v = C.VL; evt = 0; pk = 0; want = false; }
        if (st.task === 'force') S.cmd = Math.floor(clk / 1.5) % 2 ? C.THI : C.TLO;
        const simDt = dt * (evt >= 0 && evt < 0.32 ? 1 / 15 : 1), n = Math.max(1, Math.ceil(simDt / C.H)), hh = simDt / n;
        for (let i = 0; i < n; i++) { K.step(S, P, hh); if (evt >= 0) pk = Math.max(pk, Math.abs(S.tt)); }
        if (evt >= 0) evt += simDt;
        // one kinematic state (qm, ql, striker s) places every part
        const sea = st.mode === 'sea', knock = st.task === 'knock';
        gOut.rotation.y = S.qm; gArm.rotation.y = S.ql; sleeve.rotation.y = S.ql;
        discs.forEach((d, i) => { d.rotation.y = S.qm + (S.ql - S.qm) * i / 8; });
        spr.visible = sea; sleeve.visible = !sea; rig.visible = knock; wall.visible = !knock;
        striker.position.z = ZF - S.s / U + 0.3;
        const a = Math.abs(S.tt);
        // knock: the torque the arm drives into the teeth; force task: the torque the gearbox delivers to the arm
        curl.visible = a > 0.3; aimCurl(curl, 'y', knock ? -S.tt : S.tt); curl.scale.setScalar(0.9 + 0.5 * Math.min(1, a / C.TMOM)); tint(curl, hexU(uQ(a)));
        lArm.position.set(3.3 * Math.cos(S.ql), yA, -3.3 * Math.sin(S.ql));
        if (knock && evt >= 0) setLab(lGear, `gearbox ${st.N}:1 · peak ${fmt(pk, 0)} N·m`, pk > C.TMOM ? '#b91c1c' : pk > C.TREP ? '#9a5b00' : '#047857');
        else setLab(lGear, `gearbox ${st.N}:1`, '#0f172a');
        setLab(lSpr, sea ? `spring: τ = kΔθ = ${fmt(Math.abs(P.kt * (S.qm - S.ql)), 1)} N·m` : 'rigid coupling (no sensor)');
        if (knock) { lImp.position.copy(striker.position); setLab(lImp, `striker ${C.MS} kg · ${C.V0} m/s`); }
        else { lImp.position.set(XT, yA + 0.35, -ZF - 0.2); setLab(lImp, `wall ${fmt(S.tw, 1)} N·m · cmd ${S.cmd}`); }
      }
    };
  };

  /* =====================================================================
     2 · Natural dynamics.  A swing leg (pendulum) follows θ = A·sin(ωt), driven by a hip
     motor through a gearbox, optionally with a parallel torsion spring k_p.  The motion is
     prescribed, so the torque follows exactly from the equation of motion (no integration).
     ===================================================================== */
  const RESK = (function () {
    const C = { M: 2.0, LC: 0.30, JLEG: 0.22, G: 9.81, B: 0.25, N: 25, JM: 2.5e-5, KT: 0.06, RW: 0.6, ICONT: 4, A: 25 * Math.PI / 180, NS: 96 };
    C.JT = C.JLEG + C.N * C.N * C.JM; C.MGL = C.M * C.G * C.LC; C.PCONT = C.RW * C.ICONT * C.ICONT;
    let num = 0, den = 0;   // gravity's effective stiffness at this amplitude: <θ·sinθ>/<θ²>·mgl
    for (let i = 0; i < C.NS; i++) { const th = C.A * Math.sin(TAU * i / C.NS); num += th * Math.sin(th); den += th * th; }
    C.KG = C.MGL * num / den;
    // joint torque the motor must supply at phase ph (θ = A sin ph)
    function torque(ph, f, kp) {
      const w = TAU * f, th = C.A * Math.sin(ph), om = C.A * w * Math.cos(ph), al = -C.A * w * w * Math.sin(ph);
      return { th, om, tau: C.JT * al + C.B * om + C.MGL * Math.sin(th) + kp * th };
    }
    function cycle(f, kp) {
      let pk = 0, pcu = 0, ppos = 0, pel = 0, pnet = 0;
      for (let i = 0; i < C.NS; i++) {
        const r = torque(TAU * i / C.NS, f, kp), cur = r.tau / (C.N * C.KT), pc = C.RW * cur * cur, pm = r.tau * r.om;
        pk = Math.max(pk, Math.abs(r.tau)); pcu += pc; ppos += Math.max(0, pm); pel += Math.max(0, pc + pm); pnet += pm;
      }
      const n = C.NS;
      return { f, kp, tauPk: pk, iPk: pk / (C.N * C.KT), Pcu: pcu / n, Ppos: ppos / n, Pel: pel / n, Pmech: pnet / n, Wpos: ppos / n / f, Ecyc: pel / n / f };
    }
    const tuned = (f) => Math.max(0, C.JT * Math.pow(TAU * f, 2) - C.KG);            // minimises ∫τ² over the cycle
    const fn = (kp) => Math.sqrt((kp + C.KG) / C.JT) / TAU;                            // natural frequency of leg + spring
    return { C, torque, cycle, tuned, fn };
  })();

  SCENES.resonance = function (ctx) {
    const K = RESK, C = K.C, yH = 6.5, LL = 5.0, LCOM = C.LC / 0.1;   // 1 unit = 100 mm; leg 500 mm
    const Wd = new THREE.Group(); ctx.root.add(Wd); Wd.add(G3.floor(0, 30));
    const st = { spring: 'on', f: 1.6, kp: Math.round(K.tuned(1.6) * 2) / 2 };
    const add = (o, x, y, z, p) => { o.position.set(x, y, z); (p || Wd).add(o); return o; };
    /* ---------- frame: post, gearbox and motor on the hip axis (z) ---------- */
    add(G3.box(0.9, yH - 0.8, 0.9, COL.anchor), 0, (yH - 0.8) / 2, -1.3);
    add(G3.cyl(0.8, 1.2, 0x64748b, 'z'), 0, yH, -1.3);
    add(G3.cyl(0.65, 1.7, 0x334155, 'z'), 0, yH, -2.75);
    add(G3.cyl(0.16, 0.9, COL.steel, 'z'), 0, yH, -0.25);
    /* ---------- parallel spring: a spiral, outer end pinned to the gearbox face, inner end on the shaft ---------- */
    const NP = 180, RI = 0.26, RO = 0.72, TURNS = 3, PHO = Math.PI / 2, ZS = -0.45;
    const sgeo = new THREE.BufferGeometry(); sgeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((NP + 1) * 3), 3));
    const sprW = new THREE.Group(); Wd.add(sprW);
    sprW.add(new THREE.Line(sgeo, new THREE.LineBasicMaterial({ color: 0x92400e })));
    add(G3.cyl(0.06, 0.3, COL.dark, 'z'), RO * Math.cos(PHO), yH + RO * Math.sin(PHO), -0.55, sprW);
    function setSpiral(th) {
      const a = sgeo.attributes.position.array, phi = PHO - TURNS * TAU + th;
      for (let j = 0; j <= NP; j++) { const u = j / NP, r = RI + (RO - RI) * u, an = phi + (PHO - phi) * u; a[3 * j] = r * Math.cos(an); a[3 * j + 1] = yH + r * Math.sin(an); a[3 * j + 2] = ZS; }
      sgeo.attributes.position.needsUpdate = true; sgeo.computeBoundingSphere();
    }
    /* ---------- the leg: everything on it turns with θ about the hip ---------- */
    const leg = add(new THREE.Group(), 0, yH, 0);
    add(G3.cyl(0.42, 0.4, COL.dark, 'z'), 0, 0, 0.15, leg);
    add(G3.box(0.34, LL, 0.34, COL.body), 0, -LL / 2, 0.15, leg);
    add(G3.sphere(0.42, COL.dark), 0, -LL, 0.15, leg);
    const sprL = new THREE.Group(); leg.add(sprL);   // spring collar on the shaft + the pin holding the spiral's inner end
    add(G3.cyl(RI, 0.14, 0xb45309, 'z'), 0, 0, ZS, sprL); add(G3.box(0.12, 0.12, 0.16, 0x92400e), 0, RI, ZS, sprL);
    const curl = G3.curl(COL.load, 0.75, 0.05); curl.position.set(0, yH, 0.5); Wd.add(curl);
    const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.28 }, o)); Wd.add(l); return l; };
    const lMot = lab({ color: '#334155' }), lSpr = lab({ color: '#92400e' }), lLeg = lab({ color: '#1d4ed8' }), lTau = lab({ color: '#be123c' });
    lMot.position.set(0, yH, -1.3); lSpr.position.set(0, yH + RO, ZS); lTau.position.set(0, yH, 0.5);
    setLab(lMot, `hip motor + ${C.N}:1 gearbox`); setLab(lLeg, `leg ${C.M} kg · ±${Math.round(C.A * 180 / Math.PI)}°`);

    /* ---------- panel ---------- */
    const segS = ctx.ui.seg('Parallel spring at the hip', [{ id: 'off', label: 'None (motor only)' }, { id: 'on', label: 'Parallel spring' }], st.spring, (v) => { st.spring = v; render(); });
    ctx.ui.slider({ label: 'Swing (stride) frequency', min: 0.4, max: 3, step: 0.05, value: st.f, fmt: (v) => v.toFixed(2) + ' Hz' }, (v) => { st.f = v; render(); });
    const sK = ctx.ui.slider({ label: 'Spring stiffness k_p', min: 0, max: 90, step: 0.5, value: st.kp, fmt: (v) => v.toFixed(1) + ' N·m/rad' }, (v) => { st.kp = v; render(); });
    ctx.ui.buttons([{ label: 'Tune the spring to this frequency', primary: true, onClick: () => { st.spring = 'on'; segS.set('on'); st.kp = clamp(Math.round(K.tuned(st.f) * 2) / 2, 0, 90); sK.set(st.kp); render(); } }]);
    const out = ctx.ui.out(), chart = ctx.ui.chart();
    const kpEff = () => (st.spring === 'on' ? st.kp : 0);

    function render() {
      const kp = kpEff(), r = K.cycle(st.f, kp), r0 = K.cycle(st.f, 0), kt = K.tuned(st.f), rt = K.cycle(st.f, kt), fN = K.fn(kp);
      sK.enable(st.spring === 'on'); sprW.visible = sprL.visible = lSpr.visible = st.spring === 'on';
      const ratio = r.Pel / rt.Pel;
      let kind = ratio <= 1.15 ? 'good' : ratio <= 2 ? 'warn' : 'bad', title, short;
      if (kt === 0) {
        kind = kp === 0 ? 'warn' : 'bad'; short = 'Slower than the pendulum';
        title = kp === 0 ? `Slower than the ${fmt(K.fn(0), 2)} Hz pendulum: gravity is already too stiff` : 'Below the pendulum frequency: any spring only makes it worse';
      } else if (kind === 'good') { title = 'Tuned: spring and gravity swing the leg; the motor only pays the losses'; short = 'Tuned: motor pays only losses'; }
      else if (kp < kt) { title = kp === 0 ? 'No spring: the motor accelerates the leg every stroke' : 'Spring too soft: the motor still accelerates the leg'; short = kp === 0 ? 'No spring: motor swings the leg' : 'Spring too soft'; }
      else { title = 'Spring too stiff: now the motor fights the spring'; short = 'Spring too stiff'; }
      const msg = `Leg${kp > 0 ? ' + spring' : ''} natural frequency ${fmt(fN, 2)} Hz vs swing ${fmt(st.f, 2)} Hz. Copper loss ${fmt(r.Pcu, 2)} W is ${fmt(r.Pcu / Math.max(rt.Pcu, 1e-6), 0)}× the tuned value; the leg itself only needs ${fmt(r.Pmech, 2)} W (its damping).`;
      const mx = Math.max(r0.Pcu, r.Pcu, rt.Pcu) || 1, hot = r.Pcu / C.PCONT;
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
        <div class="stats" style="margin-top:8px">${stat(fmt(r.tauPk, 1) + ' N·m', 'peak hip torque')}${stat(fmt(r.iPk, 1) + ' A', 'peak motor current')}
        ${stat(fmt(r.Pcu, 2) + ' W', 'copper loss I²R', cssU(hot))}${stat(fmt(r.Pel, 1) + ' W', 'electrical power')}${stat(fmt(r.Ecyc, 2) + ' J', 'electrical energy per stride')}</div>
        <div class="minihd">Copper loss at ${fmt(st.f, 2)} Hz (∝ torque²)</div>
        ${bar('No spring', r0.Pcu, mx, r0.Pcu / C.PCONT, fmt(r0.Pcu, 2) + ' W')}${bar('Your setting', r.Pcu, mx, hot, fmt(r.Pcu, 2) + ' W')}${bar('Tuned spring', rt.Pcu, mx, rt.Pcu / C.PCONT, fmt(rt.Pcu, 2) + ' W')}
        <div class="kv"><span>Tuned stiffness</span><b>k<sub>p</sub> = (J+N²J<sub>m</sub>)ω² − m g l ≈ ${fmt(kt, 1)} N·m/rad</b>
        <span>Gravity is already a spring</span><b>m g l = ${fmt(C.MGL, 1)} N·m/rad → pendulum ${fmt(K.fn(0), 2)} Hz</b>
        <span>Positive work per stride</span><b>${fmt(r.Wpos, 2)} J (negative work is burned, no regeneration)</b>
        <span>Reflected rotor inertia</span><b>N²J<sub>m</sub> = ${fmt(C.N * C.N * C.JM, 4)} kg·m² (${Math.round(C.N * C.N * C.JM / C.JLEG * 100)}% of the leg)</b>
        <span>Motor heating</span><b style="color:${cssU(hot)}">${Math.round(hot * 100)}% of its ${fmt(C.PCONT, 1)} W continuous rating</b></div>`;
      ctx.banner(short, kind);
      setLab(lSpr, `parallel spring ${fmt(kp, 1)} N·m/rad`); setLab(lTau, `hip torque peak ${fmt(r.tauPk, 1)} N·m`);
      miniChart(chart, (g, W, H) => {
        const x0 = 30, x1 = W - 8, y0 = 18, y1 = H - 16, fa = 0.3, fb = 3.0, n = 80;
        const c0 = [], c1 = []; let ymax = 2;
        for (let i = 0; i <= n; i++) { const f = fa + (fb - fa) * i / n; c0.push(K.cycle(f, 0).tauPk); c1.push(K.cycle(f, kp).tauPk); }
        ymax = Math.max(8, Math.min(40, Math.max(r0.tauPk, r.tauPk) * 1.3));
        const X = (f) => x0 + (f - fa) / (fb - fa) * (x1 - x0), Y = (v) => y1 - clamp(v, 0, ymax) / ymax * (y1 - y0);
        g.fillStyle = '#475569'; g.fillText('peak hip torque, N·m, vs swing frequency (grey: no spring)', 6, 12);
        g.strokeStyle = '#e2e8f0'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y1); g.lineTo(x1, y1); g.stroke();
        const curve = (arr, color, w) => { g.strokeStyle = color; g.lineWidth = w; g.beginPath(); arr.forEach((v, i) => { const px = X(fa + (fb - fa) * i / n), py = Y(v); i ? g.lineTo(px, py) : g.moveTo(px, py); }); g.stroke(); g.lineWidth = 1; };
        curve(c0, '#94a3b8', 1.4); if (kp > 0) curve(c1, '#2563eb', 2.2);
        if (fN >= fa && fN <= fb) { const px = X(fN); g.strokeStyle = '#059669'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(px, y0); g.lineTo(px, y1); g.stroke(); g.setLineDash([]); g.fillStyle = '#059669'; g.fillText('resonance ' + fN.toFixed(2) + ' Hz', Math.min(px + 3, x1 - 90), y0 + 10); }
        g.fillStyle = '#0f172a'; g.beginPath(); g.arc(X(st.f), Y(r.tauPk), 4, 0, 7); g.fill();
        g.fillStyle = '#475569'; g.fillText(String(fa), x0 - 6, H - 3); g.textAlign = 'right'; g.fillText(fb + ' Hz', x1, H - 3); g.fillText(String(Math.round(ymax)), x0 - 3, y0 + 4); g.textAlign = 'left';
      });
    }
    render();
    ctx.frame([8, 7, 12], [0, 4.0, -1.0]);
    ctx.hint('Drag to orbit · the curl at the hip is the motor torque, live');
    let ph = 0;
    return {
      update(t, dt) {
        ph = (ph + TAU * st.f * dt) % TAU;
        const r = K.torque(ph, st.f, kpEff());
        leg.rotation.z = r.th; if (st.spring === 'on') setSpiral(r.th);
        lLeg.position.set(LCOM * Math.sin(r.th), yH - LCOM * Math.cos(r.th), 0.15);
        const a = Math.abs(r.tau);
        curl.visible = a > 0.15; aimCurl(curl, 'z', r.tau); curl.scale.setScalar(0.6 + 0.6 * Math.min(1, a / 8));
      }
    };
  };

  /* =====================================================================
     3 · Gear ratio.  Motor (k_t, R, J_m, max speed) + ideal gearbox N drive a load J through
     a 90° out-and-back move (triangular speed profile, dwell at each end) against a constant
     load torque from a hanging weight.  Motor torque τ_m = (J_m + J/N²)·N·α + τ_L/N.
     ===================================================================== */
  const GRK = (function () {
    const C = { KT: 0.035, RW: 0.4, JM: 1.5e-5, WMAX: 8000 * TAU / 60, TCONT: 0.25, TPK: 1.0, G: 9.81, RD: 0.04, DW: 0.4, NLO: 2, NHI: 500 };
    C.PCONT = C.RW * Math.pow(C.TCONT / C.KT, 2);
    function ev(N, c) {
      const mw = c.TL / (C.G * C.RD), J = c.JL + mw * C.RD * C.RD;   // the weight's m·r² adds to the load inertia
      const al = 4 * c.th / (c.T * c.T), wpk = 2 * c.th / c.T, Jm = C.JM + J / (N * N);
      const ta = Jm * N * al + c.TL / N, td = -Jm * N * al + c.TL / N, th = c.TL / N, Tc = 2 * c.T + 2 * C.DW;
      const rms = Math.sqrt((c.T * ta * ta + c.T * td * td + 2 * C.DW * th * th) / Tc);
      const pk = Math.max(Math.abs(ta), Math.abs(td)), wm = N * wpk;
      return { N, J, mw, al, wpk, rms, pk, wm, Tc, Pcu: C.RW * Math.pow(rms / C.KT, 2), heat: Math.pow(rms / C.TCONT, 2),
        okT: rms <= C.TCONT, okP: pk <= C.TPK, okW: wm <= C.WMAX, ratio: J / (N * N * C.JM), refl: N * N * C.JM };
    }
    function scan(c) {
      const pts = []; let best = null, any = null, lo = null, hi = null;
      for (let i = 0; i <= 200; i++) {
        const N = C.NLO * Math.pow(C.NHI / C.NLO, i / 200), r = ev(N, c); r.ok = r.okT && r.okP && r.okW; pts.push(r);
        if (r.ok) { if (lo === null) lo = N; hi = N; }
        if (r.okW && r.okP && (!best || r.rms < best.rms)) best = r;
        if (!any || r.rms < any.rms) any = r;
      }
      return { pts, lo, hi, best: best || any, nOpt: Math.sqrt(pts[0].J / C.JM), nSpd: C.WMAX / pts[0].wpk };
    }
    // load angle, speed and acceleration at time p (s) into the cycle: up, dwell, down, dwell
    function prof(p, c) {
      const T = c.T, D = C.DW, a = 4 / (T * T);
      const mv = (u) => (u < 0.5 ? { x: 2 * u * u, v: 4 * u / T, a } : { x: 1 - 2 * (1 - u) * (1 - u), v: 4 * (1 - u) / T, a: -a });
      let r;
      if (p < T) r = mv(p / T);
      else if (p < T + D) r = { x: 1, v: 0, a: 0 };
      else if (p < 2 * T + D) { const m = mv((p - T - D) / T); r = { x: 1 - m.x, v: -m.v, a: -m.a }; }
      else r = { x: 0, v: 0, a: 0 };
      return { th: r.x * c.th, om: r.v * c.th, al: r.a * c.th };
    }
    return { C, ev, scan, prof };
  })();

  SCENES.gearratio = function (ctx) {
    const K = GRK, C = K.C, y0 = 4.0, RDU = C.RD / 0.1, XB = -0.6, XD = 1.4, YW0 = 2.0;   // 1 unit = 100 mm
    const Wd = new THREE.Group(); ctx.root.add(Wd); Wd.add(G3.floor(0, 30));
    const PRE = { swing: { JL: 0.05, T: 0.3, TL: 1.5, th: Math.PI / 2 }, hold: { JL: 0.05, T: 1.0, TL: 12, th: Math.PI / 2 } };
    const st = Object.assign({ task: 'swing', N: 8 }, PRE.swing);
    const add = (o, x, y, z, p) => { o.position.set(x, y, z); (p || Wd).add(o); return o; };
    const fmtR = (N) => (N < 10 ? N.toFixed(1) : String(Math.round(N)));
    /* ---------- fixed: motor and gearbox on stands, output bearing pedestal ---------- */
    const motorMat = G3.mat(0x475569, { unique: true }), cCool = new THREE.Color(0x475569), cHot = new THREE.Color(0xef4444);
    add(G3.mesh(new THREE.CylinderGeometry(0.75, 0.75, 2.4, 32).rotateZ(Math.PI / 2), motorMat), -5.0, y0, 0);
    add(G3.box(1.6, y0 - 0.75, 1.2, COL.anchor), -5.0, (y0 - 0.75) / 2, 0);
    add(G3.cyl(0.95, 1.4, 0x64748b, 'x'), -3.1, y0, 0);
    add(G3.box(1.2, y0 - 0.95, 1.4, COL.anchor), -3.1, (y0 - 0.95) / 2, 0);
    add(G3.box(0.4, y0 - 0.45, 0.8, COL.anchor), 0.5, (y0 - 0.45) / 2, 0);
    add(G3.box(0.45, 0.9, 0.9, 0x94a3b8), 0.5, y0, 0);
    /* ---------- output: shaft, coupling, balanced inertia bar and cable drum all turn with θ ---------- */
    const gOut = add(new THREE.Group(), 0, y0, 0);
    add(G3.cyl(0.16, 4.3, COL.steel, 'x'), -0.25, 0, 0, gOut);
    add(G3.cyl(0.4, 0.25, COL.dark, 'x'), -2.2, 0, 0, gOut); add(G3.box(0.27, 0.12, 0.12, 0xf97316), -2.2, 0.42, 0, gOut);
    const barG = add(new THREE.Group(), XB, 0, 0, gOut);
    barG.add(G3.box(0.3, 4.6, 0.4, COL.body));
    const m1 = add(G3.sphere(0.42, COL.dark), 0, 2.2, 0, barG), m2 = add(G3.sphere(0.42, COL.dark), 0, -2.2, 0, barG);
    add(G3.cyl(RDU, 0.5, COL.dark, 'x'), XD, 0, 0, gOut);
    add(G3.cyl(RDU + 0.15, 0.06, COL.steel, 'x'), XD - 0.28, 0, 0, gOut); add(G3.cyl(RDU + 0.15, 0.06, COL.steel, 'x'), XD + 0.28, 0, 0, gOut);
    add(G3.box(0.5, 0.05, 0.08, 0xf97316), XD, RDU, 0, gOut);
    /* ---------- hanging weight: constant load torque m·g·r on the drum ---------- */
    const wt = add(G3.box(1, 1, 1, 0x78716c), XD, YW0, -RDU), cable = G3.rod(0.025, COL.dark); Wd.add(cable);
    const curl = G3.curl(COL.load, 0.55, 0.05); curl.position.set(-1.6, y0, 0); Wd.add(curl);
    const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.28 }, o)); Wd.add(l); return l; };
    const lMot = lab(), lGear = lab(), lLoad = lab({ color: '#1d4ed8' }), lW = lab({ color: '#57534e' });
    lMot.position.set(-5.0, y0, 0); lGear.position.set(-3.1, y0, 0);

    /* ---------- panel ---------- */
    ctx.ui.seg('Task', [{ id: 'swing', label: 'Fast swing (leg)' }, { id: 'hold', label: 'Lift and hold (heavy)' }], st.task, (v) => { st.task = v; Object.assign(st, PRE[v]); sT.set(st.T); sL.set(st.TL); sJ.set(Math.log10(st.JL)); render(); });
    const sN = ctx.ui.slider({ label: 'Gear ratio N (log scale)', min: Math.log10(C.NLO), max: Math.log10(C.NHI), step: 0.005, value: Math.log10(st.N), fmt: (v) => fmtR(Math.pow(10, v)) + ' : 1' }, (v) => { st.N = Math.pow(10, v); render(); });
    ctx.ui.buttons([{ label: 'Inertia match N = √(J/J_m)', onClick: () => setN(SC.nOpt) }, { label: 'Least heat', primary: true, onClick: () => setN(SC.best.N) }]);
    const sT = ctx.ui.slider({ label: 'Move time (90° out, then back)', min: 0.15, max: 1.5, step: 0.05, value: st.T, fmt: (v) => v.toFixed(2) + ' s' }, (v) => { st.T = v; render(); });
    const sL = ctx.ui.slider({ label: 'Load torque (hanging weight)', min: 0, max: 20, step: 0.5, value: st.TL, fmt: (v) => v.toFixed(1) + ' N·m · ' + (v / (C.G * C.RD)).toFixed(1) + ' kg' }, (v) => { st.TL = v; render(); });
    const sJ = ctx.ui.slider({ label: 'Load inertia (bar)', min: Math.log10(0.005), max: Math.log10(0.5), step: 0.01, value: Math.log10(st.JL), fmt: (v) => Math.pow(10, v).toFixed(3) + ' kg·m²' }, (v) => { st.JL = Math.pow(10, v); render(); });
    const out = ctx.ui.out(), chart = ctx.ui.chart();
    function setN(N) { st.N = clamp(N, C.NLO, C.NHI); sN.set(Math.log10(st.N)); render(); }

    let R = null, SC = null;
    function render() {
      const r = R = K.ev(st.N, st), sc = SC = K.scan(st), rpm = (w) => Math.round(w * 60 / TAU);
      let kind, title, short;
      const dir = st.N < sc.best.N ? 'low' : 'high';   // at high N with short moves the rotor's own inertia can also break the torque limits
      if (!r.okW) { kind = 'bad'; title = `Ratio too high: the motor would need ${rpm(r.wm)} rpm (max 8000)`; short = 'Ratio too high: too fast'; }
      else if (!r.okP) { kind = 'bad'; title = `Ratio too ${dir}: ${fmt(r.pk, 2)} N·m peak is past the motor's ${C.TPK} N·m`; short = 'Not enough torque'; }
      else if (!r.okT) { kind = 'bad'; title = `Ratio too ${dir}: the motor overheats (${Math.round(r.heat * 100)}% of its rating)`; short = `Ratio too ${dir}: overheats`; }
      else {
        const near = r.rms <= sc.best.rms * 1.1;
        kind = r.heat > 0.8 || r.wm > 0.9 * C.WMAX ? 'warn' : 'good';
        title = `${near ? 'Sweet spot' : 'Feasible'}: heat ${Math.round(r.heat * 100)}% of rating, speed ${Math.round(r.wm / C.WMAX * 100)}% of max`; short = near ? 'Sweet spot' : kind === 'good' ? 'Feasible ratio' : 'Feasible, little margin';
      }
      const share = r.J / (st.N * st.N) / C.JM;
      const msg = `Motor torque <span class="eq">τ<sub>m</sub> = (J<sub>m</sub> + J/N²)·N·α + τ<sub>L</sub>/N</span>. At ${fmtR(st.N)}:1 the load's reflected inertia J/N² is ${share >= 1 ? fmt(share, 1) + '×' : fmt(share, 2) + '×'} the rotor's own: ${share > 2 ? 'the motor is pushing the load (raise N)' : share < 0.5 ? 'the motor mostly spins its own rotor (lower N)' : 'close to an inertia match'}.`;
      motorMat.color.copy(cCool).lerp(cHot, clamp((r.heat - 0.5) / 0.7, 0, 1));
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
        <div class="stats" style="margin-top:8px">${stat(fmt(r.rms, 3) + ' N·m', 'RMS motor torque (cont. ' + C.TCONT + ' N·m)', cssU(r.heat))}${stat(fmt(r.pk, 2) + ' N·m', 'peak motor torque (max ' + C.TPK + ' N·m)', cssU(r.pk / C.TPK))}
        ${stat(rpm(r.wm) + ' rpm', 'peak motor speed (max 8000)', cssU(r.wm / C.WMAX))}${stat(fmt(r.Pcu, 1) + ' W', 'copper loss (rated ' + fmt(C.PCONT, 0) + ' W)', cssU(r.heat))}${stat(fmt(r.ratio, 2), 'inertia ratio J/(N²J<sub>m</sub>)')}</div>
        <div class="kv"><span>Inertia match</span><b>N = √(J/J<sub>m</sub>) = ${fmtR(sc.nOpt)}:1 (least torque for pure acceleration)</b>
        <span>Least heat, this task</span><b>N ≈ ${fmtR(sc.best.N)}:1${sc.best.N > sc.nOpt * 1.1 ? ' (above the match: the load torque wants more ratio)' : sc.best.N < sc.nOpt * 0.9 ? ' (below the match: capped by motor speed)' : ''}</b>
        <span>Feasible band</span><b style="color:${sc.lo ? 'var(--good)' : 'var(--bad)'}">${sc.lo ? `${fmtR(sc.lo)} – ${fmtR(sc.hi)} : 1` : 'none: pick a bigger motor'}</b>
        <span>Felt at the output</span><b>rotor inertia N²J<sub>m</sub> = ${fmt(r.refl, 3)} kg·m² (${fmt(r.refl / r.J, 2)}× the load), friction × N</b>
        <span>The move</span><b>90° in ${fmt(st.T, 2)} s: α = ${fmt(r.al, 0)} rad/s², ${fmt(r.wpk, 1)} rad/s peak; dwell ${C.DW} s</b></div>
        <div class="sub" style="margin-top:6px">Legged robots favour low ratios (quasi-direct drive, ~6–10:1) with bigger motors: the leg stays back-drivable and touchdown impacts are not multiplied by N². Holding tasks favour high ratios, because holding costs heat ∝ (τ<sub>L</sub>/N)².</div>`;
      ctx.banner(short, kind);
      setLab(lMot, `motor ${rpm(r.wm)} rpm · heat ${Math.round(r.heat * 100)}%`, r.okW && r.okT ? '#0f172a' : '#b91c1c');
      setLab(lGear, `gearbox ${fmtR(st.N)}:1`); setLab(lLoad, `load J = ${fmt(r.J, 3)} kg·m²`); setLab(lW, `load torque ${fmt(st.TL, 1)} N·m`);
      const sm = clamp(Math.cbrt(st.JL / 0.05), 0.6, 1.8); m1.scale.setScalar(sm); m2.scale.setScalar(sm);
      const sw = 0.55 * Math.cbrt(Math.max(r.mw, 0.01) / 3.82); wt.scale.setScalar(sw); wt.userData.s = sw;
      wt.visible = cable.visible = lW.visible = st.TL > 0;
      miniChart(chart, (g, W, H) => {
        const x0 = 34, x1 = W - 8, y0c = 18, y1 = H - 16, lx0 = Math.log10(C.NLO), lx1 = Math.log10(C.NHI), ly0 = -1, ly1 = 3.5;
        const X = (N) => x0 + (Math.log10(N) - lx0) / (lx1 - lx0) * (x1 - x0), Y = (P) => y1 - (clamp(Math.log10(Math.max(P, 1e-3)), ly0, ly1) - ly0) / (ly1 - ly0) * (y1 - y0c);
        if (sc.lo) { g.fillStyle = 'rgba(5,150,105,0.13)'; g.fillRect(X(sc.lo), y0c, X(sc.hi) - X(sc.lo), y1 - y0c); }
        if (sc.nSpd < C.NHI) { const xs = X(Math.max(sc.nSpd, C.NLO)); g.fillStyle = 'rgba(220,38,38,0.08)'; g.fillRect(xs, y0c, x1 - xs, y1 - y0c); g.fillStyle = '#b91c1c'; g.fillText('too fast', Math.min(xs + 3, x1 - 44), y1 - 4); }
        g.strokeStyle = '#e2e8f0'; g.beginPath(); g.moveTo(x0, y0c); g.lineTo(x0, y1); g.lineTo(x1, y1); g.stroke();
        const yr = Y(C.PCONT); g.strokeStyle = '#d97706'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(x0, yr); g.lineTo(x1, yr); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#9a5b00'; g.fillText('rated heat', x0 + 3, yr - 3);
        g.lineWidth = 2.2; for (let i = 1; i < sc.pts.length; i++) { const a = sc.pts[i - 1], b = sc.pts[i]; g.strokeStyle = a.ok && b.ok ? '#2563eb' : '#94a3b8'; g.beginPath(); g.moveTo(X(a.N), Y(a.Pcu)); g.lineTo(X(b.N), Y(b.Pcu)); g.stroke(); } g.lineWidth = 1;
        const xo = X(clamp(sc.nOpt, C.NLO, C.NHI)); g.strokeStyle = '#7c3aed'; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(xo, y0c); g.lineTo(xo, y1); g.stroke(); g.setLineDash([]);
        g.fillStyle = '#7c3aed'; g.fillText('√(J/Jm)', Math.min(xo + 3, x1 - 40), y0c + 10);
        g.fillStyle = '#0f172a'; g.beginPath(); g.arc(X(st.N), Y(r.Pcu), 4, 0, 7); g.fill();
        g.fillStyle = '#475569'; g.fillText('copper heating (W, log) vs gear ratio N (log)', 6, 12);
        g.fillText(String(C.NLO), x0 - 4, H - 3); g.textAlign = 'right'; g.fillText(C.NHI + ' : 1', x1, H - 3); g.fillText('1 kW', x0 - 3, Y(1000) + 4); g.fillText('1 W', x0 - 3, Y(1) + 4); g.textAlign = 'left';
      });
    }
    render();
    ctx.frame([4.5, 7.5, 13.5], [-1.8, 3.2, 0]);
    ctx.hint('Drag to orbit · the move plays at half speed');
    let p = 0; const a0 = new THREE.Vector3(XD, y0, -RDU), a1 = new THREE.Vector3();
    return {
      update(t, dt) {
        const Tc = 2 * st.T + 2 * C.DW; p = (p + dt * 0.5) % Tc;
        const m = K.prof(p, st);
        gOut.rotation.x = m.th;   // shaft, bar and drum share one angle
        const top = YW0 + RDU * m.th, sw = wt.userData.s || 0.55;   // cable winds onto the drum: the weight rises r·θ
        wt.position.y = top - sw / 2; G3.placeRod(cable, a0, a1.set(XD, top, -RDU)); lW.position.copy(wt.position);
        lLoad.position.set(XB, y0 + 2.2 * Math.cos(m.th), 2.2 * Math.sin(m.th));
        const tq = R.J * m.al + st.TL, mx = R.J * R.al + st.TL;   // torque the gearbox output delivers
        curl.visible = Math.abs(tq) > 0.02 * Math.max(mx, 0.1); aimCurl(curl, 'x', tq); curl.scale.setScalar(0.7 + 0.6 * Math.min(1, Math.abs(tq) / Math.max(mx, 0.1)));
      }
    };
  };

  /* =====================================================================
     Offline animated diagrams for the "In practice" cards (SMIL, viewBox 0 0 320 150)
     ===================================================================== */
  const SV = (function () {
    const open = '<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="11">';
    const an = (attr, vals, keys, dur, extra) => `<animate attributeName="${attr}" values="${vals}" keyTimes="${keys}" dur="${dur}" repeatCount="indefinite"${extra || ''}/>`;
    const mv = (vals, keys, dur) => `<animateTransform attributeName="transform" type="translate" values="${vals}" keyTimes="${keys}" dur="${dur}" repeatCount="indefinite"/>`;
    const Z = (L) => { let d = 'M80 112'; for (let i = 1; i < 8; i++) d += ` L${(80 + L * i / 8).toFixed(1)} ${i % 2 ? 105 : 119}`; return d + ` L${80 + L} 112`; };
    const d1 = '2.4s', KH = '0;0.2;0.4;0.62;1', HM = '0 0;0 0;-54 0;0 0;0 0', KL = '0;0.4;0.55;0.72;0.88;1';
    const hammer = (y) => `<g>${mv(HM, KH, d1)}<rect x="236" y="${y}" width="24" height="24" rx="3" fill="#e11d48"/><rect x="260" y="${y + 9}" width="40" height="6" fill="#94a3b8"/></g>`;
    const sea = open + `<text x="10" y="24" font-weight="700" fill="#dc2626">rigid: the teeth must stop the rotor</text>
<g>${mv('0 0;0 0;-2 0;0 0;0 0', '0;0.4;0.43;0.5;1', d1)}<rect x="10" y="40" width="40" height="24" rx="3" fill="#334155"/><rect x="50" y="36" width="30" height="32" rx="3" fill="#64748b"/>
<rect x="50" y="36" width="30" height="32" rx="3" fill="#ef4444" opacity="0">${an('opacity', '0;0;1;0;0', '0;0.4;0.43;0.56;1', d1)}</rect>
<rect x="80" y="49" width="70" height="6" fill="#475569"/><rect x="150" y="38" width="32" height="28" rx="3" fill="#5b8def"/></g>${hammer(40)}
<text x="10" y="88" font-weight="700" fill="#059669">series elastic: the spring takes the knock</text>
<rect x="10" y="100" width="40" height="24" rx="3" fill="#334155"/><rect x="50" y="96" width="30" height="32" rx="3" fill="#64748b"/>
<path d="${Z(70)}" fill="none" stroke="#b45309" stroke-width="2.5">${an('d', [70, 70, 56, 74, 70, 70].map(Z).join(';'), KL, d1)}</path>
<g>${mv('0 0;0 0;-14 0;4 0;0 0;0 0', KL, d1)}<rect x="150" y="98" width="32" height="28" rx="3" fill="#5b8def"/></g>${hammer(100)}
<text x="160" y="146" text-anchor="middle" fill="#64748b">same knock, same motor, same gearbox</text></svg>`;
    const d2 = '1.2s', SPL = ' calcMode="spline" keySplines=".45 0 .55 1;.45 0 .55 1"';
    const legA = (cx) => `<rect x="${cx - 12}" y="20" width="24" height="12" rx="2" fill="#475569"/><g><animateTransform attributeName="transform" type="rotate" values="-25 ${cx} 30;25 ${cx} 30;-25 ${cx} 30" keyTimes="0;0.5;1" dur="${d2}" repeatCount="indefinite"${SPL}/><rect x="${cx - 4}" y="30" width="8" height="66" rx="3" fill="#5b8def"/><circle cx="${cx}" cy="100" r="8" fill="#1e293b"/></g><circle cx="${cx}" cy="30" r="5" fill="#0f172a"/>`;
    const res = open + `<text x="80" y="13" text-anchor="middle" font-weight="700" fill="#dc2626">no spring</text><text x="240" y="13" text-anchor="middle" font-weight="700" fill="#059669">tuned parallel spring</text>
${legA(80)}<circle cx="240" cy="30" r="10" fill="none" stroke="#b45309" stroke-width="1.5"/><circle cx="240" cy="30" r="15" fill="none" stroke="#b45309" stroke-width="1.5" stroke-dasharray="20 4"/>${legA(240)}
<rect x="48" y="122" width="64" height="9" rx="2" fill="#e11d48">${an('width', '64;0;64;0;64', '0;0.25;0.5;0.75;1', d2)}${an('x', '48;80;48;80;48', '0;0.25;0.5;0.75;1', d2)}</rect>
<rect x="240" y="122" width="0" height="9" rx="2" fill="#e11d48">${an('width', '0;10;0;10;0', '0;0.25;0.5;0.75;1', d2)}${an('x', '240;235;240;235;240', '0;0.25;0.5;0.75;1', d2)}</rect>
<line x1="80" y1="118" x2="80" y2="135" stroke="#94a3b8"/><line x1="240" y1="118" x2="240" y2="135" stroke="#94a3b8"/>
<text x="80" y="146" text-anchor="middle" fill="#dc2626">motor torque: large</text><text x="240" y="146" text-anchor="middle" fill="#059669">motor only pays losses</text></svg>`;
    const P3 = 'M24 22 C70 96 120 112 160 112 C200 112 236 100 250 84 C270 70 290 52 304 36';
    const gr = open + `<rect x="52" y="18" width="198" height="110" fill="#059669" fill-opacity="0.12"/><rect x="250" y="18" width="60" height="110" fill="#dc2626" fill-opacity="0.1"/>
<text x="160" y="12" text-anchor="middle" font-weight="700" fill="#0f172a">copper heat vs gear ratio (log scales)</text>
<line x1="20" y1="128" x2="310" y2="128" stroke="#94a3b8"/><line x1="20" y1="18" x2="20" y2="128" stroke="#94a3b8"/>
<line x1="20" y1="60" x2="310" y2="60" stroke="#d97706" stroke-dasharray="4 3"/><text x="150" y="55" text-anchor="middle" fill="#9a5b00">rated heat</text>
<path d="M24 22 C70 96 120 112 160 112 C200 112 236 100 250 84" fill="none" stroke="#2563eb" stroke-width="3"/><path d="M250 84 C270 70 290 52 304 36" fill="none" stroke="#94a3b8" stroke-width="3" stroke-dasharray="5 4"/>
<line x1="150" y1="18" x2="150" y2="128" stroke="#7c3aed" stroke-dasharray="2 3"/><text x="154" y="32" fill="#7c3aed">√(J/Jm)</text>
<circle r="5" fill="#0f172a"><animateMotion dur="6s" repeatCount="indefinite" path="${P3}" keyPoints="0;1;0" keyTimes="0;0.5;1" calcMode="linear"/></circle>
<text x="24" y="122" fill="#b91c1c">too hot</text><text x="256" y="122" fill="#b91c1c">too fast</text><text x="100" y="92" text-anchor="middle" fill="#047857">sweet spot</text>
<text x="300" y="142" text-anchor="end" fill="#64748b">gear ratio N →</text><text x="24" y="142" fill="#64748b">low N: back-drivable</text></svg>`;
    return { sea, res, gr };
  })();

  /* =====================================================================
     Lessons and practice cards
     ===================================================================== */
  LESSONS.push({ id: 'sea', ch: 'act', title: 'Springs in the drive: series elastic actuators', blurb: 'A spring between gearbox and load protects the gears and measures force.',
    take: 'A spring between the gearbox and the load protects the gears from impacts and turns two position encoders into a force sensor, at the cost of bandwidth.',
    scene: 'sea',
    idea: 'A motor and a <b>100:1 gearbox</b> hold an arm still while a striker knocks its tip. In the <b>rigid</b> drive the arm is tied through stiff gear teeth to the motor\'s <b>reflected inertia N²·J<sub>m</sub></b>, so the teeth take a huge spike. Put a <b>torsion spring</b> between gearbox and arm (a <b>series elastic actuator</b>) and the spring takes the hit, and its twist tells you the torque: <span class="eq">τ = k·Δθ</span>.',
    real: 'StarlETH, the ETH Zurich quadruped that C. David Remy helped build during his PhD, has series elastic actuators in all 12 joints; its successor ANYmal, the Baxter cobot and many exoskeletons also put a spring in each joint. MIT\'s Cheetah robots take the other route: very low gear ratios (quasi-direct drive), so there is little reflected inertia to begin with.',
    tries: ['Watch the default knock with <b>Series elastic</b>: the arm swings and the tabs on the spring fan out, while the gearbox flange hardly moves. Now pick <b>Rigid</b>: the same knock sends the gearbox torque past its rating.',
      'In <b>Rigid</b>, drag <b>Gear ratio N</b> from 160 down to 30. The reflected inertia N²·J<sub>m</sub> falls with N², and so does the spike. This is one reason legged robots use low ratios.',
      'Back in <b>Series elastic</b>, drag <b>Spring stiffness k</b> up to 3000 N·m/rad. ω<sub>n</sub> rises, but the knock reaches the teeth again: a stiff spring is fast but protects less.',
      'Pick <b>Force control</b>. The arm presses on a wall: with the spring, the motor flange turns a few degrees while the arm stays put, and that twist is the force. In <b>Rigid</b>, the torque estimated from motor current is off by the gear friction.',
      'Goal: find a stiffness with f<sub>n</sub> ≥ 10 Hz, ≤ 10 mN·m per encoder count and a knock peak ≤ 30 N·m (the panel ticks it off).'],
    deeper: 'Two-mass model in output-side units: rotor plus gearbox input <span class="eq">J<sub>r</sub> = N²·J<sub>m</sub></span> (J<sub>m</sub> = 3×10⁻⁶ kg·m²), gear teeth 9000 N·m/rad in series with the spring k, arm J<sub>L</sub> = 0.02 kg·m², stick–slip gear friction 0.012·N N·m, a 0.15 kg striker at 3 m/s on a 3×10⁵ N/m contact. All values are representative; the model is integrated in 20 µs steps. The contact lasts about 2 ms, too short for a soft spring to pass much torque, so the striker meets only J<sub>L</sub>. Afterwards the peak spring torque is roughly <span class="eq">ω<sub>arm</sub>·√(k·J<sub>red</sub>)</span> with J<sub>red</sub> = J<sub>r</sub>J<sub>L</sub>/(J<sub>r</sub>+J<sub>L</sub>). Rigid, the same formula holds with the much higher tooth stiffness. Force sensing: <span class="eq">τ = k·(θ<sub>motor</sub>/N − θ<sub>out</sub>)</span>, so the resolution is k × encoder resolution (17-bit, 48 µrad here). Bandwidth: with the output held, <span class="eq">ω<sub>n</sub> = √(k/(N²J<sub>m</sub>))</span>. Feedback can push small-signal bandwidth above ω<sub>n</sub>, but a large torque τ at frequency ω needs motor torque of about <span class="eq">τ·(1 + J<sub>r</sub>ω²/k)</span>, so the large-force bandwidth is <span class="eq">√((τ<sub>max</sub>/τ − 1)·k/J<sub>r</sub>)</span> (Pratt and Williamson\'s argument). The force loop here is proportional only; integral action would remove the remaining small error. A series spring also stores energy, which hopping and running robots use.' });

  LESSONS.push({ id: 'resonance', ch: 'act', title: 'Let natural dynamics do the work', blurb: 'Tune a spring to the motion and the motor only pays for losses.',
    take: 'Match the spring to the motion and the motor only supplies the losses: the spring swings the inertia, not the copper.',
    scene: 'resonance',
    idea: 'A leg swings ±25° at a stride frequency you choose, driven by a hip motor through a 25:1 gearbox. Swinging a leg is mostly <b>accelerating inertia</b>, and gravity already acts as a weak spring. Add a <b>parallel spring</b> tuned so the leg\'s <b>natural frequency</b> equals the stride: the spring swaps kinetic and elastic energy every stroke, and the motor only covers the <b>damping losses</b>.',
    real: 'This is the core of C. David Remy\'s PhD work on exploiting natural dynamics in legged locomotion: shape the leg so its passive dynamics already produce the gait, and the actuators only correct it and replace losses. His group\'s RAMone biped, with series elastic joints, was used to study how gait choice changes the electrical cost of transport. Vibratory feeders, resonant scanners and flapping-wing robots run at resonance for the same reason.',
    tries: ['The default spring is tuned for 1.6 Hz, so the torque curl at the hip stays small. Pick <b>None (motor only)</b>: peak torque jumps about 7× and copper loss about 50×.',
      'With no spring, slide <b>Swing (stride) frequency</b> down to about 0.8 Hz. The torque collapses, because that is the leg\'s pendulum frequency: gravity is the spring.',
      'Pick <b>Parallel spring</b> and set the frequency to 2.5 Hz. Press <b>Tune the spring to this frequency</b> and watch the dip in the chart move under the dot.',
      'Back at 1.6 Hz, make the spring far too stiff (60 N·m/rad). Now the motor fights the spring instead of the inertia: a badly matched spring can be worse than none.'],
    deeper: '<span class="eq">τ = (J<sub>leg</sub> + N²J<sub>m</sub>)·θ̈ + b·θ̇ + m g l·sin θ + k<sub>p</sub>·θ</span> with θ = A sin ωt. The inertia, gravity and spring terms are in phase with θ and cancel when <span class="eq">k<sub>p</sub> + m g l ≈ (J<sub>leg</sub> + N²J<sub>m</sub>)·ω²</span>. "Tune" uses the k<sub>p</sub> that minimises ∫τ² over the cycle, which accounts for sin θ not being linear. What is left is b·θ̇: the real losses. Copper loss is <span class="eq">P<sub>cu</sub> = R·(τ/(N·k<sub>t</sub>))²</span> averaged over the cycle. Electrical power is <span class="eq">P<sub>cu</sub> + τ·θ̇</span>, assuming negative work is burned in a brake resistor (no regeneration), as in many robots. Representative values: leg 2 kg, centre of mass 0.30 m, J = 0.22 kg·m², b = 0.25 N·m·s/rad, k<sub>t</sub> = 0.06 N·m/A, R = 0.6 Ω, J<sub>m</sub> = 2.5×10⁻⁵ kg·m², N = 25. The rotor inertia, reflected by N², adds to the leg and lowers its natural frequency. A fixed spring matches only one frequency and amplitude. That is why legged robots pick gaits and speeds that suit their springs (Remy\'s group studied exactly this gait selection for energy economy), or use series springs whose effective stiffness the controller can shape.' });

  LESSONS.push({ id: 'gearratio', ch: 'act', title: 'Choosing a gear ratio', blurb: 'Heat, speed and reflected inertia set a sweet spot: more ratio is not better.',
    take: 'The right gear ratio balances motor heat, the motor\'s speed limit and reflected inertia: there is a sweet spot, and more ratio is not better.',
    scene: 'gearratio',
    idea: 'One small motor (representative, about 100 W) drives a load through a gearbox of ratio <b>N</b>: a 90° move out and back, plus a hanging weight that adds a constant <b>load torque</b>. With too low a ratio the motor needs too much torque and <b>overheats</b>. With too high a ratio it must spin too fast, and it spends its torque accelerating its <b>own rotor</b> (reflected inertia N²J<sub>m</sub>). The chart shows copper heating against N, with the <b>feasible band</b> in green.',
    real: 'Legged robots such as the MIT Cheetah use low ratios (about 6–10:1, "quasi-direct drive") with large-diameter motors: the leg stays back-drivable and transparent for force control, and touchdown impacts are not multiplied by N². Arms and lifts that hold weight all day use high ratios (harmonic drives at 50–160:1, worm gears), because holding costs heat ∝ (τ/N)². See the <i>hold a load with the power off</i> study. Servo sizing tools run exactly this calculation.',
    tries: ['At the default <b>8:1</b> the motor runs hot (it turns red). Drag <b>Gear ratio N</b> up and watch the heating fall into the green band.',
      'Press <b>Inertia match N = √(J/J_m)</b>. For pure acceleration this ratio needs the least motor torque: the reflected rotor inertia equals the load inertia.',
      'Keep going past about 80:1: the motor would need more than 8000 rpm. More ratio is not better.',
      'Switch the task to <b>Lift and hold (heavy)</b> and press <b>Least heat</b>. Holding torque now dominates, so the best ratio moves high: holding tasks want high ratios, fast legs want low ones.'],
    deeper: '<span class="eq">τ<sub>m</sub> = (J<sub>m</sub> + J/N²)·N·α + τ<sub>L</sub>/N</span> with a triangular speed profile (α = 4Δθ/T², ω<sub>peak</sub> = 2Δθ/T) and a 0.4 s dwell at each end. For pure inertia the torque is least at <span class="eq">N<sub>opt</sub> = √(J/J<sub>m</sub>)</span>, where the reflected rotor inertia N²J<sub>m</sub> equals the load (inertia ratio 1). Heating uses the RMS torque over the cycle, <span class="eq">P<sub>cu</sub> = R·(τ<sub>rms</sub>/k<sub>t</sub>)²</span>, compared with the continuous rating. Limits: peak speed N·ω<sub>peak</sub> ≤ 8000 rpm, peak torque ≤ 1.0 N·m, τ<sub>rms</sub> ≤ 0.25 N·m. Motor: k<sub>t</sub> = 0.035 N·m/A, R = 0.4 Ω, J<sub>m</sub> = 1.5×10⁻⁵ kg·m² (representative). The hanging weight\'s m·r² is included in J. The gearbox is ideal; real high-ratio gearboxes lose 10–40% to friction and add backlash, which pushes the sweet spot lower. The supply voltage limit (back-EMF) is not modelled. Back-drivability: a push at the output must accelerate N²J<sub>m</sub> and overcome gear friction multiplied by N, so a low ratio keeps a leg compliant at touchdown, while a high ratio holds weight on little current.' });

  Object.assign(PRACTICE, {
    sea: { title: 'Series elastic actuators in legged and collaborative robots',
      how: 'A rotary SEA puts a calibrated spring (a torsion bar, a flat spiral or a ring of compression springs) between the gearbox output and the joint, with an encoder on each side. The difference between the two encoder readings gives the joint torque. StarlETH and ANYmal (ETH Zurich, then ANYbotics) use one in every joint; so do the Baxter cobot, many rehabilitation exoskeletons and research bipeds such as RAMone.',
      steps: ['Pick k from the torque resolution you need: k ≈ torque resolution ÷ encoder resolution. Check that the spring can deflect enough to carry the peak torque.', 'Check the bandwidth: ω<sub>n</sub> = √(k/(N²J<sub>m</sub>)) should be a few times the force bandwidth the task needs.', 'Use a high-resolution absolute encoder on the output, and keep the spring free of friction and backlash (a flexure, or preloaded springs), or the twist reading lies.', 'Close the torque loop on k·Δθ, and add hard stops so an impact cannot overload the spring.'],
      svg: SV.sea, svgCap: 'The same knock. Rigid: the gear teeth have to stop the motor\'s inertia. With a spring: the arm moves and the gears hardly notice.',
      photos: [{ f: 'ANYbotics robot dog ANYmal.jpg', cap: 'ANYmal (ANYbotics, an ETH Zurich spin-off): every joint is a series elastic drive.' },
        { f: 'Rethink Robotics — Brooks and Baxter (8000143255).jpg', cap: 'Rodney Brooks with Baxter, a collaborative robot with series elastic actuators in its joints.', by: 'Steve Jurvetson', lic: 'CC BY 2.0', licUrl: 'https://creativecommons.org/licenses/by/2.0/' }] },
    resonance: { title: 'Springs tuned to the motion: leg springs, gravity balancers and resonant drives',
      how: 'Size the spring from the motion. Compute the inertia and gravity torques along the planned trajectory, then choose a parallel spring (or the stiffness of a series spring) that cancels most of them. Running robots and exoskeletons use leg springs and tendons, robot arms use gravity-balancing springs, and machines run vibratory feeders, shakers and scanning mirrors at resonance.',
      steps: ['Write the joint torque for the planned motion: τ = J·θ̈ + b·θ̇ + gravity.', 'Pick k to cancel the in-phase part at the operating frequency: k ≈ J·ω² − m g l.', 'Compare RMS motor torque, copper loss and electrical energy per cycle, with and without regeneration.', 'Check the other speeds and amplitudes you need. Choose a gait or speed that suits the spring, or use a series spring the controller can shape.'],
      svg: SV.res, svgCap: 'The same swing. Without a spring the motor accelerates the leg every stroke; with a tuned spring it only tops up the losses.',
      photos: [{ f: 'Animated-mass-spring.gif', cap: 'A mass on a spring oscillates on its own at its natural frequency: once it is moving, only the losses need replacing.' }] },
    gearratio: { title: 'Motor and gearbox sizing: RMS torque, speed and inertia ratio',
      how: 'Servo vendors\' sizing tools (Siemens SIZER, Kollmorgen Motioneering, maxon\'s motor selection and others) take the motion profile and load, then check each motor and ratio for RMS torque (heating), peak torque, peak speed and inertia ratio. Legged robots often choose quasi-direct drive: a large-diameter, high-torque motor with a single 6–10:1 planetary stage, so the leg stays back-drivable.',
      steps: ['Write down the cycle: move angle, move time, dwell, load inertia and load torque.', 'For each candidate ratio, compute the motor torque over the cycle, its RMS and peak, and the peak motor speed.', 'Keep ratios with τ<sub>rms</sub> below the continuous torque, τ<sub>peak</sub> below the peak torque and speed below the maximum, with margin. For inertia-dominated moves, start near N = √(J<sub>L</sub>/J<sub>m</sub>).', 'Within the band, prefer low N for back-drivability, impact tolerance and force control, and high N if the job is mostly holding load.'],
      svg: SV.gr, svgCap: 'Copper heating against gear ratio: too low overheats, too high runs out of speed, and the sweet spot is in between.',
      photos: [{ f: 'Planetary gear with fixed sun gear.gif', cap: 'A planetary stage, the usual single-stage reducer in quasi-direct-drive leg actuators.' }] }
  });
})();
