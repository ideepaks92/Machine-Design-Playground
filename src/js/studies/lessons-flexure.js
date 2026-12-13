/* @file lessons-flexure.js
   Chapter 'flex' (Flexures & compliant mechanisms): three lessons after the teaching of
   Prof. Shorya Awtar (University of Michigan, Precision Systems Design Lab).
     fxtrade  range vs motion stiffness vs bearing stiffness vs error (Beam Constraint Model)
     fxdp     the double parallelogram, its free secondary stage, and the clamped-paired cure
     fxxy     XY stages from flexure modules: serial stack, parallel asymmetric, parallel symmetric
   Physics in mm, N, N/mm² (= MPa). Stiffness readouts in N/mm (motion) or N/µm (bearing). */
(function () {
  const E = 200000, SIG_A = 600, BW = 20;      // steel modulus N/mm², representative allowable stress MPa, blade width mm
  const CUBIC = (s) => s * s * (3 - 2 * s);    // fixed-guided S-shape with no axial load

  // Fixed-guided S-shape φ(s) (φ(0)=0, φ(1)=1, zero slope at both ends) under normalised axial load p = P·L²/EI (tension +).
  function shapeFn(p) {
    if (Math.abs(p) < 0.01) return CUBIC;
    if (p > 0) {
      const k = Math.sqrt(p), ch = Math.cosh(k / 2), den = 2 * Math.sinh(k / 2) - k * ch;
      return (s) => 0.5 + (Math.sinh(k * (s - 0.5)) - k * ch * (s - 0.5)) / den;
    }
    const k = Math.sqrt(Math.min(-p, 0.95 * Math.PI * Math.PI)), cs = Math.cos(k / 2), den = 2 * Math.sin(k / 2) - k * cs;
    return (s) => 0.5 + (Math.sin(k * (s - 0.5)) - k * cs * (s - 0.5)) / den;
  }
  // A blade: unit box subdivided along its length. axis 'y': length along local y, bends in x. axis 'x': length along x, bends in y.
  function blade(axis, depth, color) {
    const m = axis === 'y' ? segBeam(1, 1, 0, depth, color, 32, 'y') : segBeam(1, 0, 1, depth, color, 32);
    m.frustumCulled = false; m.material.side = THREE.DoubleSide; m.userData.axis = axis;
    return m;
  }
  // Place blade m between end points A=(ax,ay) and B=(bx,by) (parent-local), both ends clamped parallel to the blade axis.
  // tv = drawn thickness, z = centre of its depth, phi = shape function. Ends land exactly on A and B.
  function bend(m, ax, ay, bx, by, tv, z, phi) {
    phi = phi || CUBIC; z = z || 0;
    const ya = m.userData.axis === 'y';
    if (ya ? by < ay : bx < ax) { let q = ax; ax = bx; bx = q; q = ay; ay = by; by = q; }
    const pa = m.geometry.attributes.position, a = pa.array, bs = m.userData.base, dx = bx - ax, dy = by - ay;
    for (let i = 0, j = 0; i < pa.count; i++, j += 3) {
      if (ya) { const s = bs[j + 1] + 0.5; a[j] = ax + dx * phi(s) + bs[j] * tv; a[j + 1] = ay + dy * s; }
      else { const s = bs[j] + 0.5; a[j] = ax + dx * s; a[j + 1] = ay + dy * phi(s) + bs[j + 1] * tv; }
      a[j + 2] = z + bs[j + 2];
    }
    pa.needsUpdate = true; m.geometry.computeVertexNormals();
  }
  // box given by its extents
  function slab(x0, x1, y0, y1, z0, z1, color, o) {
    const b = G3.box(x1 - x0, y1 - y0, z1 - z0, color, o); b.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); return b;
  }
  function lab(parent, o) { const l = G3.label('', Object.assign({ size: 0.26 }, o || {})); parent.add(l); return l; }
  function setLab(l, text, color) { if (color && l.userData.o.color !== color) { l.userData.o.color = color; l.userData.text = null; } G3.setLabel(l, text); }
  function niceMax(v) { const p = Math.pow(10, Math.floor(Math.log10(Math.max(v, 1e-9)))), m = v / p; return (m <= 1 ? 1 : m <= 2 ? 2 : m <= 5 ? 5 : 10) * p; }
  // chart frame for miniChart: returns value -> pixel maps
  function plotFrame(g, W, H, xmax, ymax, title) {
    const L0 = 34, R0 = W - 10, T0 = 22, B0 = H - 18;
    g.textAlign = 'left'; g.fillStyle = '#475569'; g.fillText(title, 8, 12);
    g.strokeStyle = '#e2e8f0'; g.lineWidth = 1; g.beginPath();
    for (let i = 0; i <= 4; i++) { const y = B0 - (B0 - T0) * i / 4; g.moveTo(L0, y); g.lineTo(R0, y); }
    g.stroke();
    g.fillStyle = '#94a3b8'; g.textAlign = 'right';
    for (let i = 0; i <= 4; i += 2) { const v = ymax * i / 4; g.fillText(v >= 10 ? String(Math.round(v)) : String(+v.toFixed(1)), L0 - 4, B0 - (B0 - T0) * i / 4 + 4); }
    g.textAlign = 'center';
    const step = xmax > 6 ? 2 : 1;
    for (let x = 0; x <= xmax + 1e-9; x += step) g.fillText(String(x), L0 + (R0 - L0) * x / xmax, B0 + 13);
    g.textAlign = 'left';
    return { L0, R0, T0, B0, X: (x) => L0 + (R0 - L0) * x / xmax, Y: (y) => B0 - (B0 - T0) * clamp(y / ymax, 0, 1) };
  }
  function curve(g, F, f, xmax, color, w, dash) {
    g.strokeStyle = color; g.lineWidth = w; g.setLineDash(dash || []); g.beginPath();
    for (let i = 0; i <= 90; i++) { const x = xmax * i / 90, px = F.X(x), py = F.Y(f(x)); if (i) g.lineTo(px, py); else g.moveTo(px, py); }
    g.stroke(); g.setLineDash([]); g.lineWidth = 1;
  }
  function dot(g, x, y, color) { g.fillStyle = color; g.beginPath(); g.arc(x, y, 4.5, 0, Math.PI * 2); g.fill(); g.strokeStyle = '#ffffff'; g.lineWidth = 1.5; g.stroke(); g.lineWidth = 1; }

  /* =====================================================================
     1. fxtrade: a parallel-blade flexure and its trade-offs.
        Side view in the XY plane: ground block, two S-bent blades, stage on top.
        Drawn: 1 unit = 20 mm, stroke ×4, blade thickness exaggerated.
     ===================================================================== */
  SCENES.fxtrade = function (ctx) {
    const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 20));
    const U = 0.05, EXS = 4, Y0 = 0.6, XB = 1.3, SWD = 3, SHT = 0.6, DEP = 1.0;
    const st = { d: 4, L: 50, t: 0.5, P: -20, mode: 'sweep' };
    W.add(slab(-2.1, 2.1, 0, Y0, -0.8, 0.8, COL.anchor));
    const bl = [blade('y', DEP, COL.steel), blade('y', DEP, COL.steel)]; W.add(bl[0], bl[1]);
    const stage = G3.box(SWD, SHT, 1.6, COL.body); W.add(stage);
    const push = G3.arrow(COL.trans, { r: 0.06, head: 0.3 }), load = G3.arrow(COL.load, { r: 0.07, head: 0.34 }); W.add(push, load);
    const lStage = lab(W, { color: '#1d4ed8' }), lLoad = lab(W, { color: '#be123c' }), lPush = lab(W, { color: '#0f766e' });
    const lBlade = lab(W), lGround = lab(W, { color: '#475569' });
    setLab(lGround, 'ground');

    ctx.ui.seg('Motion', [{ id: 'sweep', label: 'Sweep ±δ' }, { id: 'hold', label: 'Hold at +δ' }], st.mode, (v) => { st.mode = v; });
    ctx.ui.slider({ label: 'Stroke δ', min: 0, max: 8, step: 0.1, value: st.d, fmt: (v) => v.toFixed(1) + ' mm' }, (v) => { st.d = v; render(); });
    ctx.ui.slider({ label: 'Blade length L', min: 20, max: 80, step: 1, value: st.L, fmt: (v) => v + ' mm' }, (v) => { st.L = v; render(); });
    ctx.ui.slider({ label: 'Blade thickness t', min: 0.1, max: 1, step: 0.05, value: st.t, fmt: (v) => v.toFixed(2) + ' mm' }, (v) => { st.t = v; render(); });
    ctx.ui.slider({ label: 'Axial (bearing-direction) load', min: -150, max: 150, step: 5, value: st.P,
      fmt: (v) => (v < 0 ? -v + ' N pushing down (compression)' : v > 0 ? v + ' N pulling up (tension)' : 'none') }, (v) => { st.P = v; render(); });
    const out = ctx.ui.out(), chart = ctx.ui.chart();

    // BCM physics for a two-blade parallelogram (P = total axial load, tension +)
    function calc(dm, tOver) {
      const t = tOver || st.t, L = st.L, P = st.P, A = BW * t, I = BW * t * t * t / 12, EI = E * I;
      const C0 = L / (2 * E * A), Cd = (x) => C0 + L * x * x / (1400 * EI);      // axial compliance, mm/N
      const Pcr = 2 * Math.PI * Math.PI * EI / (L * L), sa = Math.abs(P) / (2 * A);
      return {
        L, t, A, I, EI, Cd, Pcr, kb0: 1 / C0 / 1000, kb: 1 / Cd(dm) / 1000, km: 24 * EI / (L * L * L) + 1.2 * P / L,
        buck: P < 0 && -P >= Pcr, sig: 3 * E * t * dm / (L * L) + sa, dmax: Math.max(0, (SIG_A - sa) * L * L / (3 * E * t)),
        arc: 0.6 * dm * dm / L * 1000, sink: Math.abs(P) * Cd(dm) * 1000, dHalf: Math.sqrt(700 * I / A), pb: P / 2 * L * L / EI
      };
    }
    let phi = CUBIC;
    function render() {
      const c = calc(st.d); phi = shapeFn(c.pb);
      const pct = Math.round(c.kb / c.kb0 * 100), sp = c.sig / SIG_A, d1 = fmt(st.d, 1);
      let kind, title, msg;
      if (c.buck) {
        kind = 'bad'; title = `The blades buckle under ${-st.P} N`;
        msg = `Compression above 2π²EI/L² = ${fmt(c.Pcr, 0)} N makes the parallelogram collapse sideways. Use thicker or shorter blades, or hang the payload so the blades are in tension.`;
      } else if (c.sig > SIG_A) {
        kind = 'bad'; title = `Over-stressed: ${fmt(c.sig, 0)} MPa at ${d1} mm`;
        msg = `The ${SIG_A} MPa allowable limits these blades to ${fmt(c.dmax, 1)} mm. Thinner or longer blades buy range, but at the end of that range they keep less bearing stiffness.`;
      } else if (pct < 50) {
        kind = 'warn'; title = `Bearing stiffness down to ${pct}% at full stroke`;
        msg = `${fmt(c.kb0, 0)} N/µm at zero but ${fmt(c.kb, 1)} N/µm at ${d1} mm: bent blades stretch more easily, so the stage sinks further under the same payload. It halves at δ ≈ 7.6 t = ${fmt(c.dHalf, 1)} mm.`;
      } else {
        kind = 'good'; title = `Bearing stiffness ${pct}% of its zero-stroke value`;
        msg = `Below δ ≈ 7.6 t = ${fmt(c.dHalf, 1)} mm the blades keep most of their axial stiffness. Push the stroke further and watch the chart.`;
      }
      if (!c.buck && st.d > 0.1 * st.L) msg += ' Beyond about 0.1 L the BCM numbers are only indicative.';
      const kbCol = pct < 30 ? 'var(--bad)' : pct < 50 ? 'var(--warn)' : 'var(--good)', sCol = sp > 1 ? 'var(--bad)' : sp > 0.8 ? 'var(--warn)' : 'var(--good)';
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
        <div class="stats" style="margin-top:8px">
          <div class="stat"><div class="v">${c.buck ? '0' : fmt(Math.max(0, c.km), 2)} N/mm</div><div class="k">motion stiffness</div></div>
          <div class="stat"><div class="v" style="color:${kbCol}">${fmt(c.kb, 1)} N/µm</div><div class="k">bearing stiffness at ${d1} mm</div></div>
          <div class="stat"><div class="v">${fmt(c.arc, 0)} µm</div><div class="k">parasitic error (arc)</div></div>
          <div class="stat"><div class="v">${fmt(c.dmax, 1)} mm</div><div class="k">max range (stress)</div></div></div>
        <div class="minihd">Bearing stiffness: now vs at zero stroke</div>
        <div class="lbar"><span>at zero</span><div class="t"><div style="width:100%;background:var(--good)"></div></div><b>${fmt(c.kb0, 0)} N/µm</b></div>
        <div class="lbar"><span>at ${d1} mm</span><div class="t"><div style="width:${Math.max(2, pct)}%;background:${kbCol}"></div></div><b>${fmt(c.kb, 1)} N/µm</b></div>
        <div class="minihd">Blade stress vs allowable</div>
        <div class="lbar"><span>σ at ${d1} mm</span><div class="t"><div style="width:${clamp(sp * 100, 2, 100)}%;background:${sCol}"></div></div><b>${fmt(c.sig, 0)} / ${SIG_A} MPa</b></div>
        <div class="kv"><span>Bearing ÷ motion stiffness</span><b>${c.buck || c.km <= 0 ? '—' : Math.round(c.kb * 1000 / c.km) + ' : 1'}</b>
          <span>${st.P > 0 ? 'Stage lifts under the pull' : 'Stage sinks under the load'}</span><b>${fmt(c.sink, 2)} µm</b>
          <span>Buckling load (compression)</span><b style="color:${c.buck ? 'var(--bad)' : 'var(--ink)'}">${fmt(c.Pcr, 0)} N</b></div>
        <div class="legend"><span><i style="background:#2563eb"></i>these blades</span><span><i style="background:#94a3b8"></i>half as thick</span><span>dotted lines: stress-limited range</span></div>`;
      miniChart(chart, (g, Wc, H) => {
        const thin = calc(st.d, st.t / 2), XM = 8, F = plotFrame(g, Wc, H, XM, niceMax(c.kb0 * 1.05), 'bearing stiffness (N/µm) vs stroke δ (mm)');
        curve(g, F, (x) => 1 / thin.Cd(x) / 1000, XM, '#94a3b8', 1.6, [5, 4]);
        curve(g, F, (x) => 1 / c.Cd(x) / 1000, XM, '#2563eb', 2.4);
        [[c.dmax, '#2563eb'], [thin.dmax, '#94a3b8']].forEach(([x, col]) => {
          if (x > XM) return;
          g.strokeStyle = col; g.setLineDash([2, 3]); g.beginPath(); g.moveTo(F.X(x), F.T0); g.lineTo(F.X(x), F.B0); g.stroke(); g.setLineDash([]);
        });
        dot(g, F.X(Math.min(st.d, XM)), F.Y(c.kb), '#2563eb');
      });
      ctx.banner(title, kind);
    }

    render();
    ctx.frame([1.5, 4.2, 12.5], [0, 2.8, 0]);
    ctx.hint('Drag to orbit · stroke drawn ×4, blade thickness exaggerated, blades coloured by stress');
    let f = 0;
    const tip = V(0, 0, 0), from = V(0, 0, 0), DIR = V(1, 0, 0), tmpC = new THREE.Color();
    return {
      update(t, dt) {
        f = lerp(f, st.mode === 'sweep' ? Math.sin(t * 1.25) : 1, 1 - Math.exp(-dt * 9));
        // drawn ×4, but never more than 0.65 L sideways, so short blades at full stroke cannot fold flat or below the ground
        const dm = st.d * f, Lv = st.L * U, ex = Math.min(EXS, 0.65 * st.L / Math.max(st.d, 1e-6));
        const dv = dm * U * ex, dropv = 0.6 * dv * dv / Lv, yb = Y0 + Lv - dropv, tv = 0.03 + st.t * 0.1;
        const sNow = 3 * E * st.t * Math.abs(dm) / (st.L * st.L) + Math.abs(st.P) / (2 * BW * st.t);
        G3.cmap(clamp(sNow / SIG_A, 0, 1), tmpC);
        bl.forEach((b, i) => { const x = i ? XB : -XB; bend(b, x, Y0, x + dv, yb, tv, 0, phi); b.material.color.copy(tmpC); });
        stage.position.set(dv, yb + SHT / 2, 0);
        // actuator push: tip on the centre of the trailing side face
        const sg = dm >= 0 ? 1 : -1, pl = 0.35 + Math.abs(f);
        push.visible = lPush.visible = st.d > 0 && Math.abs(f) > 0.04;
        tip.set(dv - sg * SWD / 2, yb + SHT / 2, 0); DIR.set(sg, 0, 0); from.copy(tip).addScaledVector(DIR, -pl); G3.setArrow(push, from, DIR, pl);
        lPush.position.copy(tip); setLab(lPush, `δ ${fmt(dm, 1)} mm`);
        // axial load: compression pushes on the top centre; tension pulls up (arrow from below, between the blades)
        load.visible = lLoad.visible = st.P !== 0;
        if (st.P !== 0) {
          const ll = Math.min(0.4 + Math.abs(st.P) / 150 * 1.2, st.P > 0 ? 0.6 * (yb - Y0) : 9);   // tension arrow stays in the upper part, clear of the blade roots at full stroke
          if (st.P < 0) { tip.set(dv, yb + SHT, 0); DIR.set(0, -1, 0); } else { tip.set(dv, yb, 0); DIR.set(0, 1, 0); }
          from.copy(tip).addScaledVector(DIR, -ll); G3.setArrow(load, from, DIR, ll);
          lLoad.position.copy(tip); setLab(lLoad, `${Math.abs(st.P)} N ${st.P < 0 ? 'compression' : 'tension'}`);
        }
        const rh = dm / (st.t * Math.sqrt(700 / 12)), pctNow = Math.round(100 / (1 + rh * rh));   // same rounding as the panel; k_b/k_b0 = 1/(1 + (δ/7.6t)²)
        lStage.position.set(dv, yb + SHT / 2, 0.8); setLab(lStage, `stage · bearing k ${pctNow}%`);
        lBlade.position.set(XB + dv / 2, Y0 + (yb - Y0) / 2, DEP / 2); setLab(lBlade, `σ ${Math.round(sNow / 10) * 10} MPa`);
        lGround.position.set(0, Y0 / 2, 0.8);
      }
    };
  };

  /* =====================================================================
     2. fxdp: single parallelogram vs double parallelogram vs clamped-paired DP.
        Side view in the XY plane, blades vertical, payload acts downward (bearing direction).
        Blades 50 × 20 × 0.5 mm steel. Drawn: stroke ≈ ×4, secondary drift exaggerated.
     ===================================================================== */
  SCENES.fxdp = function (ctx) {
    const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 22));
    const L = 50, T = 0.5, A = BW * T, EI = E * BW * T * T * T / 12, EA = E * A, K0 = EI / (L * L * L);
    const LV = 2.4, DS = 0.2, TV = 0.07, BD = 0.9, ZB = 0.55, Y0 = 1.6, YC = 3.55;
    const st = { v: 'dp', d: 2.5, F: 30, mode: 'sweep' };
    function phys(v, d) {
      const F = st.F;
      if (v === 'p') {
        const C = L / (2 * EA) + L * d * d / (1400 * EI);
        return { C, kb: 1 / C / 1000, kb0: 2 * EA / L / 1000, arc: 0.6 * d * d / L * 1000, frac: null, km: 24 * K0 - 1.2 * F / L, n: 2 };
      }
      if (v === 'dp') {
        const p = F / 2 * L * L / EI, C = L / EA + L * d * d * (0.03 + 1 / 2800) / EI;
        const k1 = (24 - 2.4 * p) * K0, k2 = (24 + 2.4 * p) * K0;
        return { C, kb: 1 / C / 1000, kb0: EA / L / 1000, arc: 0, frac: 0.5 + p / 20, km: k1 * k2 / (k1 + k2), n: 4 };
      }
      const C = L / (2 * EA) + L * d * d / (5600 * EI);
      return { C, kb: 1 / C / 1000, kb0: 2 * EA / L / 1000, arc: 0, frac: 0.5, km: 24 * K0, n: 8 };
    }
    const load = G3.arrow(COL.load, { r: 0.07, head: 0.34 }); W.add(load);
    const lPrim = lab(W, { color: '#1d4ed8' }), lSec = lab(W, { color: '#b45309' }), lLoad = lab(W, { color: '#be123c' });
    const lGround = lab(W, { color: '#475569' }), lClamp = lab(W, { color: '#047857' });
    setLab(lGround, 'ground'); setLab(lClamp, 'clamp ties the secondaries');

    let rig = null, R = null;
    function body(parts, color) { const g = new THREE.Group(); parts.forEach((q) => g.add(slab(q[0], q[1], q[2], q[3], q[4], q[5], color))); rig.add(g); return g; }
    function build() {
      if (rig) { W.remove(rig); G3.disposeTree(rig); }
      rig = new THREE.Group(); W.add(rig); R = { bl: [] };
      const add = (o) => { rig.add(o); return o; };
      const blades = (n) => { for (let i = 0; i < n; i++) R.bl.push(add(blade('y', BD, COL.steel))); };
      const v = st.v;
      if (v === 'p') {
        add(slab(-2.2, 2.2, 0, 0.3, -0.75, 0.75, COL.anchor));
        add(slab(-1.5, 1.5, 0.3, Y0, -ZB, ZB, COL.anchor));
        R.prim = body([[-1.5, 1.5, 0, 0.6, -ZB, ZB]], COL.body);             // origin: bottom centre
        blades(2);
      } else if (v === 'dp') {
        add(slab(-3.0, 3.0, 0, 0.3, -0.75, 0.75, COL.anchor));
        add(slab(-3.0, -2.1, 0.3, Y0, -ZB, ZB, COL.anchor)); add(slab(2.1, 3.0, 0.3, Y0, -ZB, ZB, COL.anchor));
        R.prim = body([[-1.0, 1.0, -0.8, 0, -ZB, ZB]], COL.body);            // origin: top centre (floats above the base)
        R.sec = body([[-3.0, 3.0, 0, 0.35, -ZB, ZB]], COL.body2);             // origin: bottom centre
        blades(4);
      } else {
        [[-3.0, -2.1], [2.1, 3.0]].forEach(([x0, x1]) => {
          add(slab(x0, x1, YC - 0.4, YC + 0.4, -0.7, ZB, COL.anchor));         // ground block between the two DPs
          add(slab(x0, x1, 0, YC + 0.4, -1.05, -0.7, COL.anchor));             // post behind, backing the block's full height, down to the floor
          add(slab(x0 - 0.2, x1 + 0.2, 0, 0.15, -1.3, -0.45, COL.anchor));     // foot
        });
        R.prim = body([[-1.0, 1.0, -0.4, 0.4, -ZB, ZB]], COL.body);           // origin: centre
        const br = (y) => [[-3.45, -3.15, y - 0.17, y + 0.17, ZB, ZB + 0.14], [3.15, 3.45, y - 0.17, y + 0.17, ZB, ZB + 0.14]];
        R.sec = body([[-3.5, 3.5, 0, 0.35, -ZB, ZB]].concat(br(0.175)), COL.body2);     // upper secondary, origin: bottom centre
        R.sec2 = body([[-3.5, 3.5, -0.35, 0, -ZB, ZB]].concat(br(-0.175)), COL.body2);  // lower secondary, origin: top centre
        R.rods = [add(G3.rod(0.06, 0x047857)), add(G3.rod(0.06, 0x047857))];
        blades(8);
      }
      lSec.visible = v !== 'p'; lClamp.visible = v === 'c';
      if (v !== 'p') setLab(lPrim, 'motion stage');
    }

    ctx.ui.seg('Flexure', [{ id: 'p', label: 'Single parallelogram' }, { id: 'dp', label: 'Double parallelogram' }, { id: 'c', label: 'Clamped-paired DP' }], st.v, (v) => { st.v = v; build(); render(); });
    ctx.ui.seg('Motion', [{ id: 'sweep', label: 'Sweep ±δ' }, { id: 'hold', label: 'Hold at +δ' }], st.mode, (v) => { st.mode = v; });
    ctx.ui.slider({ label: 'Stroke δ', min: 0, max: 5, step: 0.1, value: st.d, fmt: (v) => v.toFixed(1) + ' mm' }, (v) => { st.d = v; render(); });
    ctx.ui.slider({ label: 'Bearing-direction load (payload)', min: 0, max: 100, step: 5, value: st.F, fmt: (v) => v + ' N down on the stage' }, (v) => { st.F = v; render(); });
    const out = ctx.ui.out(), chart = ctx.ui.chart();
    let fd = 0.5;   // drawn secondary fraction (drift exaggerated, saturating)

    function render() {
      const c = phys(st.v, st.d), pct = Math.round(c.kb / c.kb0 * 100), d1 = fmt(st.d, 1), sink = st.F * c.C * 1000;
      fd = st.v === 'dp' ? 0.5 + 0.4 * Math.tanh((c.frac - 0.5) * 10) : 0.5;
      let kind, title, msg;
      if (st.v === 'p') {
        kind = 'warn'; title = `No hidden freedom, but the stage arcs ${fmt(c.arc, 0)} µm`;
        msg = `Its bearing stiffness holds up (${pct}% at ${d1} mm), but the blades shorten as they bend, so the stage drops 0.6δ²/L as it moves. Folding a second parallelogram back on the first cancels that drop.`;
      } else if (st.v === 'dp') {
        kind = pct < 25 ? 'bad' : 'warn'; title = `No arc, but bearing stiffness falls to ${pct}%`;
        msg = `Each half bends about δ/2, so the drops cancel. But the secondary stage is free: under ${st.F} N one half is compressed (softer) and one stretched (stiffer), so the secondary drifts to ${Math.round(c.frac * 100)}% of the stroke and the stage sinks ${fmt(sink, 1)} µm: ${fmt(c.kb, 1)} N/µm at ${d1} mm vs ${fmt(c.kb0, 0)} at zero.`;
        if (st.F === 0) msg += ' With no load there is no drift to see, but the stiffness (the slope of load vs sink) is just as low.';
      } else {
        kind = 'good'; title = `No arc, and bearing stiffness stays at ${pct}%`;
        msg = `Two mirror-image double parallelograms with their secondary stages clamped together: the softening in one is cancelled by the stiffening in its mirror, so the secondaries move exactly δ/2 under any load. ${fmt(c.kb, 1)} N/µm at ${d1} mm.`;
      }
      const col = pct < 25 ? 'var(--bad)' : pct < 60 ? 'var(--warn)' : 'var(--good)';
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
        <div class="stats" style="margin-top:8px">
          <div class="stat"><div class="v" style="color:${col}">${fmt(c.kb, 1)} N/µm</div><div class="k">bearing stiffness at ${d1} mm</div></div>
          <div class="stat"><div class="v" style="color:${c.arc > 1 ? 'var(--bad)' : 'var(--good)'}">${fmt(c.arc, 0)} µm</div><div class="k">arc (parasitic) error, unloaded</div></div>
          <div class="stat"><div class="v">${c.frac === null ? '—' : Math.round(c.frac * 100) + '% of δ'}</div><div class="k">secondary travel (drift drawn larger in 3D)</div></div>
          <div class="stat"><div class="v">${fmt(sink, 1)} µm</div><div class="k">stage sinks under ${st.F} N</div></div></div>
        <div class="lbar"><span>at ${d1} mm vs zero</span><div class="t"><div style="width:${Math.max(2, pct)}%;background:${col}"></div></div><b>${pct}%</b></div>
        <div class="kv"><span>Bearing stiffness at zero stroke</span><b>${fmt(c.kb0, 0)} N/µm</b>
          <span>Motion stiffness</span><b>${fmt(c.km, 2)} N/mm</b>
          <span>Blades</span><b>${c.n} × (50 × 20 × 0.5 mm steel)</b></div>
        <div class="legend"><span><i style="background:#64748b"></i>single parallelogram</span><span><i style="background:#dc2626"></i>double parallelogram</span><span><i style="background:#059669"></i>clamped-paired DP</span></div>`;
      miniChart(chart, (g, Wc, H) => {
        const XM = 5, F = plotFrame(g, Wc, H, XM, 100, 'bearing stiffness (N/µm) vs stroke δ (mm)');
        [['p', '#64748b'], ['dp', '#dc2626'], ['c', '#059669']].forEach(([id, cc]) => {
          const on = id === st.v; curve(g, F, (x) => phys(id, x).kb, XM, cc, on ? 2.8 : 1.3, on ? null : [4, 3]);
        });
        dot(g, F.X(st.d), F.Y(c.kb), st.v === 'p' ? '#64748b' : st.v === 'dp' ? '#dc2626' : '#059669');
      });
      setLab(lLoad, `${st.F} N payload`);
      if (st.v === 'dp') setLab(lSec, `secondary: ${Math.round(c.frac * 100)}% of δ (exagg.)`);
      else if (st.v === 'c') setLab(lSec, 'secondary: exactly δ/2');
      ctx.banner(title, kind);
    }

    build(); render();
    ctx.frame([1.2, 4.2, 13.5], [0, 3.2, 0]);
    ctx.hint('Drag to orbit · stroke drawn ×4, secondary drift drawn exaggerated');
    let f = 0;
    const P1 = V(0, 0, 0), P2 = V(0, 0, 0), tip = V(0, 0, 0), from = V(0, 0, 0), DN = V(0, -1, 0);
    return {
      update(t, dt) {
        f = lerp(f, st.mode === 'sweep' ? Math.sin(t * 1.2) : 1, 1 - Math.exp(-dt * 9));
        const D = st.d * DS * f, b = R.bl, dr = (x) => 0.6 * x * x / LV, v = st.v;
        let primTop, primMid, gx, gy, sec = null;
        if (v === 'p') {
          const yb = Y0 + LV - dr(D);
          bend(b[0], -1.1, Y0, -1.1 + D, yb, TV); bend(b[1], 1.1, Y0, 1.1 + D, yb, TV);
          R.prim.position.set(D, yb, 0); primTop = yb + 0.6; primMid = yb + 0.3; gx = 0; gy = 0.95;
          setLab(lPrim, `stage drops ${Math.round(0.6 * (st.d * f) * (st.d * f) / L * 1000)} µm (arc)`);
        } else if (v === 'dp') {
          // one kinematic state: the secondary takes fraction fd of the stroke; each blade pair keeps its length (drop 0.6D²/L)
          const D1 = D * fd, D2 = D - D1, ys = Y0 + LV - dr(D1), yp = ys - LV + dr(D2);
          [-1, 1].forEach((s, i) => { bend(b[i], s * 2.55, Y0, s * 2.55 + D1, ys, TV); bend(b[2 + i], s * 0.75 + D1, ys, s * 0.75 + D, yp, TV); });
          R.sec.position.set(D1, ys, 0); R.prim.position.set(D, yp, 0);
          primTop = yp; primMid = yp - 0.4; gx = 2.55; gy = 0.95; sec = [D1, ys + 0.175];
        } else {
          const Dh = D / 2, yu = YC + 0.4 + LV - dr(Dh), yl = YC - 0.4 - LV + dr(Dh);
          [-1, 1].forEach((s, i) => {
            bend(b[i], s * 2.55, YC + 0.4, s * 2.55 + Dh, yu, TV);           // upper DP, outer blades: ground → upper secondary
            bend(b[2 + i], s * 0.75 + Dh, yu, s * 0.75 + D, YC + 0.4, TV);   // upper DP, inner blades: upper secondary → stage
            bend(b[4 + i], s * 2.55, YC - 0.4, s * 2.55 + Dh, yl, TV);        // lower DP, outer blades: ground → lower secondary
            bend(b[6 + i], s * 0.75 + Dh, yl, s * 0.75 + D, YC - 0.4, TV);    // lower DP, inner blades: lower secondary → stage
            G3.placeRod(R.rods[i], P1.set(s * 3.3 + Dh, yu + 0.175, ZB + 0.07), P2.set(s * 3.3 + Dh, yl - 0.175, ZB + 0.07));
          });
          R.sec.position.set(Dh, yu, 0); R.sec2.position.set(Dh, yl, 0); R.prim.position.set(D, YC, 0);
          primTop = YC + 0.4; primMid = YC; gx = 2.55; gy = YC; sec = [Dh, yu + 0.175];
          lClamp.position.set(3.3 + Dh, YC - 0.9, ZB + 0.07);
        }
        // payload arrow: tip exactly on the top centre of the motion stage
        load.visible = lLoad.visible = st.F > 0;
        if (st.F > 0) { const ll = 0.45 + st.F / 100 * 1.25; tip.set(D, primTop, 0); from.set(D, primTop + ll, 0); G3.setArrow(load, from, DN, ll); lLoad.position.copy(tip); }
        lPrim.position.set(D, primMid, ZB); lGround.position.set(gx, gy, ZB);
        if (sec) lSec.position.set(sec[0], sec[1], ZB);
      }
    };
  };

  /* =====================================================================
     3. fxxy: XY stages from flexure modules (top view of a planar stage).
        Built in a group whose local (x, y) = stage (X, Y) plane and local z = up.
        Drawn: stroke ×5, yaw ×1500. Representative physics (see deeper).
     ===================================================================== */
  SCENES.fxxy = function (ctx) {
    const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 26));
    const XY = new THREE.Group(); XY.rotation.x = -Math.PI / 2; W.add(XY);  // local (u, v, z) → world (u, z, −v)
    const L = 50, KP = 8, KDP = 4, RS = 40, KTH_A = 1e7, KTH_S = 7.2e7, MU = 0.2, CROT = 20, KBG = 80000;
    const SV = 0.125, YAWX = 1500, TVB = 0.05, ZM = 0.6, BH = 0.4;
    const st = { lay: 'serial', X: 2, Y: 0, mode: 'circle' };
    const cur = { X: 2, Y: 0 };
    let rig = null, R = null, clk = 0, rT = 0;
    const lStage = lab(W, { color: '#1d4ed8' }), lAX = lab(W, { color: '#334155' }), lAY = lab(W, { color: '#334155' });
    const lInt = lab(W, { color: '#0f766e' }), lAux = lab(W, { color: '#475569' }), lTip = lab(W, { color: '#b91c1c' });
    const curl = G3.curl(COL.rot, 0.55, 0.045); XY.add(curl);

    // representative model, X and Y in mm → errors in µm, yaw in µrad
    function phys(X, Y) {
      const r = {};
      if (st.lay === 'serial') {
        r.cross = Math.hypot(0.6 * Y * Y / L, 0.6 * X * X / L) * 1000;           // stacked parallelogram arcs
        r.yaw = KP * X * (Y + MU * RS * Math.sign(Y)) / KTH_S * 1e6;             // offset push + tip friction couple
        r.ax = Math.abs(Y) * 1000; r.ay = 0;                                      // other-axis motion at each actuator tip
      } else {
        const asym = st.lay === 'asym';
        r.yaw = asym ? KDP * RS * (Y - X) / KTH_A * 1e6 : 0;                      // one-sided restoring forces twist the stage
        r.cross = Math.abs(r.yaw) * 1e-6 * CROT * 1000;                          // it rotates about a point ≈ 20 mm off centre
        r.ax = KDP * Math.abs(Y) / KBG * 1000; r.ay = KDP * Math.abs(X) / KBG * 1000;   // decoupler side force ÷ guide bearing stiffness
      }
      return r;
    }

    function buildSerial() {
      rig.add(slab(3.3, 3.75, -1.6, 1.6, 0, 0.85, COL.anchor));                 // Y-guide ground block
      R.ys = new THREE.Group(); rig.add(R.ys);
      R.ys.add(slab(-2.0, 2.0, -2.0, 2.0, 0.3, 0.65, COL.body2));               // Y stage plate
      R.ys.add(slab(-1.1, 1.1, 1.45, 1.85, 0.65, 1.45, COL.body2));             // post on the Y stage for the X guide
      R.xs = new THREE.Group(); rig.add(R.xs);
      R.xs.add(slab(-1.0, 1.0, -1.6, 0.25, 1.0, 1.4, COL.body));                // X stage, rides above the Y stage
      for (let i = 0; i < 2; i++) { const b = blade('x', 0.28, COL.steel); rig.add(b); R.bl.push(b); }   // Y guide (blades along X)
      for (let i = 0; i < 2; i++) { const b = blade('y', 0.3, COL.steel); rig.add(b); R.bl.push(b); }    // X guide (blades along Y)
      rig.add(slab(-4.4, -3.4, -1.0, -0.35, 0, 0.95, COL.anchor)); rig.add(slab(-4.4, -3.4, -1.0, -0.35, 0.95, 1.45, COL.dark)); // grounded X actuator
      rig.add(slab(-0.32, 0.32, -4.0, -3.1, 0, 0.85, COL.dark));                // grounded Y actuator
      R.plX = G3.rod(0.09, COL.steel); R.plY = G3.rod(0.09, COL.steel); rig.add(R.plX, R.plY);
      R.tip = G3.sphere(0.12, COL.hot); rig.add(R.tip);
      setLab(lStage, 'X stage'); setLab(lAux, 'Y stage (carries X)'); setLab(lAX, 'X actuator (grounded)'); setLab(lAY, 'Y actuator');
      lInt.visible = false; lTip.visible = true;
    }
    // one chain per side: actuator → intermediate stage (guided along its axis) → decoupling DP → stage
    function buildParallel(sym) {
      const S = 1.5;
      R.stage = new THREE.Group(); rig.add(R.stage); R.chains = [];
      R.stage.add(slab(-S, S, -S, S, 0.35, 0.85, COL.body));
      (sym ? [0, 90, 180, 270] : [0, 90]).forEach((deg) => {
        const al = deg * Math.PI / 180, act = deg === 0 || deg === 90;
        const tg = new THREE.Group(); tg.rotation.z = al; tg.add(slab(-1.8, -S, -0.42, 0.42, 0.35, 0.85, COL.body)); R.stage.add(tg); // stage tab
        const cg = new THREE.Group(); cg.rotation.z = al; rig.add(cg);
        const C = { ca: Math.cos(al), sa: Math.sin(al), bl: [], ui: 0, vi: 0, us: 0, vs: 0 };
        C.int = new THREE.Group(); cg.add(C.int);   // C-shaped intermediate stage wrapping the decoupling DP
        [[-1.8, -1.65, 0.8, 1.38], [-1.8, -1.65, -1.38, -0.8], [-3.75, -1.65, 1.22, 1.38], [-3.75, -1.65, -1.38, -1.22], [-3.75, -3.35, -1.38, 1.38]]
          .forEach((q) => C.int.add(slab(q[0], q[1], q[2], q[3], 0.35, 0.85, COL.trans)));
        C.sec = slab(-3.2, -3.0, -1.0, 1.0, 0.35, 0.85, COL.body2); cg.add(C.sec);          // DP secondary stage
        cg.add(slab(-3.9, -3.2, 2.38, 2.7, 0, 0.85, COL.anchor));                          // guide ground block
        for (let i = 0; i < 4; i++) { const b = blade('x', BH, COL.steel); cg.add(b); C.bl.push(b); }   // 0,1 inner; 2,3 outer (DP)
        for (let i = 0; i < 2; i++) { const b = blade('y', BH, COL.steel); cg.add(b); C.bl.push(b); }   // 4,5 guide parallelogram
        if (act) { cg.add(slab(-5.0, -4.2, -0.32, 0.32, 0, 0.85, COL.dark)); C.pl = G3.rod(0.09, COL.steel); cg.add(C.pl); }
        R.chains.push(C);
      });
      setLab(lStage, 'stage'); setLab(lAX, 'X actuator'); setLab(lAY, 'Y actuator'); setLab(lInt, 'intermediate stage'); setLab(lAux, 'decoupling DP (allows Y)');
      lInt.visible = true; lTip.visible = false;
    }
    function build() {
      if (rig) { XY.remove(rig); G3.disposeTree(rig); }
      rig = new THREE.Group(); XY.add(rig); R = { bl: [] };
      if (st.lay === 'serial') buildSerial(); else buildParallel(st.lay === 'sym');
    }

    ctx.ui.seg('Layout', [{ id: 'serial', label: 'Serial stack' }, { id: 'asym', label: 'Parallel, asymmetric' }, { id: 'sym', label: 'Parallel, symmetric' }], st.lay, (v) => { st.lay = v; build(); render(); });
    ctx.ui.seg('Drive', [{ id: 'circle', label: 'Trace a 2 mm circle' }, { id: 'manual', label: 'Sliders' }], st.mode, (v) => { st.mode = v; sx.enable(v === 'manual'); sy.enable(v === 'manual'); render(); });
    const sx = ctx.ui.slider({ label: 'X command', min: -2, max: 2, step: 0.1, value: st.X, fmt: (v) => v.toFixed(1) + ' mm' }, (v) => { st.X = v; render(); });
    const sy = ctx.ui.slider({ label: 'Y command', min: -2, max: 2, step: 0.1, value: st.Y, fmt: (v) => v.toFixed(1) + ' mm' }, (v) => { st.Y = v; render(); });
    sx.enable(false); sy.enable(false);
    const out = ctx.ui.out();

    function render() {
      const r = phys(st.X, st.Y), lay = st.lay, par = lay !== 'serial';
      const tmax = KDP * RS * 2 * Math.SQRT2 / KTH_A * 1e6;
      let kind, title, msg;
      if (lay === 'serial') {
        kind = 'bad'; title = 'The X actuator has to live with the Y motion';
        msg = 'The X stage sits on the Y stage, so it moves in Y too. A grounded X actuator has its tip dragged sideways by up to 2 mm (side load, friction, wear: piezo stacks crack), or it must ride on the Y stage with its cable. The Y actuator moves both stages, and the stacked parallelograms add their arcs: up to 48 µm of cross-axis error.';
      } else if (lay === 'asym') {
        kind = 'warn'; title = 'Actuators isolated, but the stage twists';
        msg = `Each actuator pushes an intermediate stage that only moves along its own axis; the decoupling double parallelogram soaks up the other axis, so neither actuator feels it. But the restoring forces act on two sides only, so they twist the stage: up to ${fmt(tmax, 0)} µrad on the 2 mm circle, and its centre wanders by up to ${fmt(tmax * CROT / 1000, 1)} µm.`;
      } else {
        kind = 'good'; title = 'Axes decoupled, no twist, actuators protected';
        msg = 'Four identical chains: every restoring force on one side is mirrored on the other, so the moments cancel and the stage translates without yawing. The passive chains (right and top) add stiffness but need no actuators.';
      }
      const crossCol = r.cross > 5 ? 'var(--bad)' : r.cross > 0.2 ? 'var(--warn)' : 'var(--good)';
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
        <div class="stats" style="margin-top:8px">
          <div class="stat"><div class="v" style="color:${crossCol}">${fmt(r.cross, r.cross >= 10 ? 0 : 2)} µm</div><div class="k">cross-axis error</div></div>
          <div class="stat"><div class="v" style="color:${Math.abs(r.yaw) > 5 ? 'var(--warn)' : 'var(--good)'}">${fmt(Math.abs(r.yaw), 1)} µrad</div><div class="k">stage yaw</div></div>
          <div class="stat"><div class="v" style="color:${par ? 'var(--good)' : 'var(--bad)'}">${par ? fmt(r.ax, 2) + ' µm' : fmt(r.ax / 1000, 2) + ' mm'}</div><div class="k">Y motion at the X actuator</div></div>
          <div class="stat"><div class="v" style="color:var(--good)">${fmt(r.ay, 2)} µm</div><div class="k">X motion at the Y actuator</div></div></div>
        <div class="kv"><span>Command now</span><b>X ${fmt(st.X, 2)} mm · Y ${fmt(st.Y, 2)} mm</b>
          <span>X actuator</span><b style="color:${par ? 'var(--good)' : 'var(--bad)'}">${par ? 'grounded, pushes its own intermediate stage' : 'grounded, the X stage slides across its tip'}</b>
          <span>Y actuator</span><b style="color:var(--good)">${par ? 'grounded, pushes its own intermediate stage' : 'grounded, pushes the Y stage'}</b>
          <span>Moving mass</span><b>${par ? 'one stage for both axes' : 'Y carries the X stage too'}</b>
          <span>Modules</span><b>${lay === 'serial' ? '2 simple parallelograms, stacked' : (lay === 'asym' ? '2' : '4') + ' chains: guide + decoupling DP'}</b></div>
        <div class="sub" style="margin-top:6px">Representative numbers (50 × 20 × 0.5 mm steel blades, 80 mm stage, rotational stiffness assumed): use them to compare layouts, not as a data sheet.</div>`;
      ctx.banner(title, kind);
    }

    build(); render();
    ctx.frame([0.5, 11.5, 9.5], [0, 0.4, 0.3]);
    ctx.hint('Drag to orbit · motion drawn ×5, yaw drawn ×1500');
    const P1 = V(0, 0, 0), P2 = V(0, 0, 0), WP = V(0, 0, 0);
    const toW = (u, v, z) => WP.set(u, z, -v);
    return {
      update(t, dt) {
        clk += dt; rT += dt;
        if (st.mode === 'circle') {
          st.X = 2 * Math.cos(clk * 0.9); st.Y = 2 * Math.sin(clk * 0.9);
          if (rT > 0.25) { rT = 0; sx.set(Math.round(st.X * 10) / 10); sy.set(Math.round(st.Y * 10) / 10); render(); }
        }
        const k = 1 - Math.exp(-dt * 8); cur.X = lerp(cur.X, st.X, k); cur.Y = lerp(cur.Y, st.Y, k);
        const r = phys(cur.X, cur.Y), Xd = cur.X * SV, Yd = cur.Y * SV;
        if (st.lay === 'serial') {
          // Y stage arcs toward its ground block (+u); X stage arcs toward its post (+v); both from one state (Xd, Yd)
          const uy = 0.6 * Yd * Yd / 1.3, vy = Yd, ux = uy + Xd, vx = vy + 0.6 * Xd * Xd / 1.2;
          R.ys.position.set(uy, vy, 0); R.xs.position.set(ux, vx, 0);
          bend(R.bl[0], 2.0 + uy, -1.3 + vy, 3.3, -1.3, TVB, 0.475); bend(R.bl[1], 2.0 + uy, 1.3 + vy, 3.3, 1.3, TVB, 0.475);
          bend(R.bl[2], -0.75 + ux, 0.25 + vx, -0.75 + uy, 1.45 + vy, TVB, 1.2); bend(R.bl[3], 0.75 + ux, 0.25 + vx, 0.75 + uy, 1.45 + vy, TVB, 1.2);
          G3.placeRod(R.plX, P1.set(-3.4, -0.675, 1.2), P2.set(-1.0 + ux, -0.675, 1.2));
          G3.placeRod(R.plY, P1.set(0, -3.1, 0.475), P2.set(0, -2.0 + vy, 0.475));
          R.tip.position.set(-1.0 + ux, -0.675, 1.2); R.tip.visible = lTip.visible = Math.abs(cur.Y) > 0.05;
          lStage.position.copy(toW(ux, -0.675 + vx, 1.4));
          lAux.position.copy(toW(1.5 + uy, -1.5 + vy, 0.65));
          lAX.position.copy(toW(-3.9, -0.675, 1.45)); lAY.position.copy(toW(0, -3.55, 0.85));
          lTip.position.copy(toW(-1.0 + ux, -0.675, 1.2)); setLab(lTip, `tip slides ${fmt(Math.abs(cur.Y), 1)} mm`);
          curl.visible = false;
        } else {
          const th = clamp(r.yaw * 1e-6 * YAWX, -0.05, 0.05), cs = Math.cos(th), sn = Math.sin(th);
          R.stage.position.set(Xd, Yd, 0); R.stage.rotation.z = th;
          R.chains.forEach((C) => {
            // chain frame: a = stage motion along the actuator axis, tt = across it
            const a = Xd * C.ca + Yd * C.sa, tt = -Xd * C.sa + Yd * C.ca, ui = a, vi = 0.6 * ui * ui;  // guide blades 1.0 long
            const vs = (vi + tt) / 2, us = ui + 0.6 * (vs - vi) * (vs - vi) / 1.2;                   // DP secondary: half the transverse motion
            C.int.position.set(ui, vi, 0); C.sec.position.set(-3.1 + us, vs, ZM);
            for (let i = 0; i < 2; i++) {
              const q = i ? 0.3 : -0.3, w = i ? 0.9 : -0.9, gxu = i ? -3.45 : -3.65;
              bend(C.bl[i], -3.0 + us, q + vs, a - 1.8 * cs - q * sn, tt - 1.8 * sn + q * cs, TVB, ZM);   // secondary → stage tab
              bend(C.bl[2 + i], -3.0 + us, w + vs, -1.8 + ui, w + vi, TVB, ZM);                          // secondary → intermediate
              bend(C.bl[4 + i], gxu + ui, 1.38 + vi, gxu, 2.38, TVB, ZM);                                // intermediate → ground
            }
            if (C.pl) G3.placeRod(C.pl, P1.set(-4.2, 0, ZM), P2.set(-3.75 + ui, 0, ZM));
            C.ui = ui; C.vi = vi; C.us = us; C.vs = vs;
          });
          const c0 = R.chains[0];
          lStage.position.copy(toW(Xd, Yd, 0.85)); setLab(lStage, `stage · yaw ${Math.round(Math.abs(r.yaw))} µrad`);
          lAX.position.copy(toW(-4.6, 0, 0.85)); lAY.position.copy(toW(0, -4.6, 0.85));
          lInt.position.copy(toW(-3.55 + c0.ui, c0.vi, 0.85)); lAux.position.copy(toW(-3.1 + c0.us, c0.vs, 0.85));
          curl.visible = Math.abs(r.yaw) > 3; curl.position.set(Xd, Yd, 1.0); curl.rotation.set(r.yaw < 0 ? Math.PI : 0, 0, 0);
        }
      }
    };
  };

  /* ------------------------- offline animated diagrams (SMIL) ------------------------- */
  const OPEN = '<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="11">';
  const sBlade = (x, y0, y1, ds, dur) => {
    const ym = (y0 + y1) / 2, P = (d) => `M${x} ${y0} C${x} ${ym} ${x + d} ${ym} ${x + d} ${y1}`;
    return `<path d="${P(0)}" fill="none" stroke="#334155" stroke-width="3"><animate attributeName="d" values="${ds.map(P).join(';')}" dur="${dur}" repeatCount="indefinite"/></path>`;
  };
  const svgTrade = (function () {
    const d = [0, 22, 0, -22, 0], dur = '3.2s', an = (attr, vals) => `<animate attributeName="${attr}" values="${vals}" dur="${dur}" repeatCount="indefinite"/>`;
    return OPEN + `<text x="160" y="14" text-anchor="middle" font-weight="700" fill="#0f172a">Bearing stiffness is highest at zero stroke</text>
<rect x="28" y="118" width="124" height="16" rx="3" fill="#475569"/>${sBlade(48, 118, 54, d, dur)}${sBlade(132, 118, 54, d, dur)}
<g><animateTransform attributeName="transform" type="translate" values="${d.map((x) => x + ' 0').join(';')}" dur="${dur}" repeatCount="indefinite"/>
<rect x="34" y="40" width="112" height="14" rx="2" fill="#5b8def"/><path d="M90 20 V32" stroke="#e11d48" stroke-width="2.5"/><path d="M85 31 L90 40 L95 31 Z" fill="#e11d48"/></g>
<text x="90" y="146" text-anchor="middle" fill="#64748b">payload on S-bent blades</text>
<rect x="222" y="36" width="44" height="84" rx="3" fill="#e2e8f0"/>
<rect x="222" y="36" width="44" height="84" rx="3" fill="#059669">${an('height', '84;34;84;34;84')}${an('y', '36;86;36;86;36')}${an('fill', '#059669;#f59e0b;#059669;#f59e0b;#059669')}</rect>
<text x="244" y="29" text-anchor="middle" fill="#334155" font-weight="600">bearing k</text>
<text x="244" y="134" text-anchor="middle" fill="#64748b">100% at zero</text><text x="244" y="147" text-anchor="middle" fill="#64748b">much less at full stroke</text></svg>`;
  })();
  const svgDP = (function () {
    const dur = '3.2s', dd = [0, 18, 0, -18, 0];
    const tr = (v) => `<animateTransform attributeName="transform" type="translate" values="${v.map((x) => x + ' 0').join(';')}" dur="${dur}" repeatCount="indefinite"/>`;
    function dp(cx, sf, tcol, t1, t2) {
      const s = dd.map((x) => +(x * sf).toFixed(1));
      const outer = (x) => { const P = (q) => `M${x} 112 C${x} 79 ${x + q} 79 ${x + q} 46`; return `<path d="${P(0)}" fill="none" stroke="#334155" stroke-width="2.5"><animate attributeName="d" values="${s.map(P).join(';')}" dur="${dur}" repeatCount="indefinite"/></path>`; };
      const inner = (x) => { const P = (i) => `M${x + s[i]} 46 C${x + s[i]} 79 ${x + dd[i]} 79 ${x + dd[i]} 112`; return `<path d="${P(0)}" fill="none" stroke="#334155" stroke-width="2.5"><animate attributeName="d" values="${dd.map((_, i) => P(i)).join(';')}" dur="${dur}" repeatCount="indefinite"/></path>`; };
      return `<rect x="${cx - 62}" y="112" width="18" height="20" fill="#64748b"/><rect x="${cx + 44}" y="112" width="18" height="20" fill="#64748b"/><rect x="${cx - 62}" y="132" width="124" height="6" fill="#64748b"/>
${outer(cx - 53)}${outer(cx + 53)}${inner(cx - 12)}${inner(cx + 12)}
<g>${tr(s)}<rect x="${cx - 62}" y="34" width="124" height="12" rx="2" fill="#93b4f5"/></g>
<g>${tr(dd)}<rect x="${cx - 20}" y="112" width="40" height="14" rx="2" fill="#5b8def"/><path d="M${cx} 90 V104" stroke="#e11d48" stroke-width="2.5"/><path d="M${cx - 5} 103 L${cx} 112 L${cx + 5} 103 Z" fill="#e11d48"/></g>
<text x="${cx}" y="28" text-anchor="middle" font-weight="700" fill="${tcol}">${t1}</text><text x="${cx}" y="148" text-anchor="middle" fill="#64748b">${t2}</text>`;
    }
    return OPEN + `<text x="160" y="12" text-anchor="middle" font-weight="700" fill="#0f172a">Stage moves δ, secondary about δ/2</text>
${dp(82, 0.68, '#dc2626', 'free secondary (DP)', 'drifts past δ/2 under load')}${dp(238, 0.5, '#059669', 'clamped-paired', 'held at exactly δ/2')}</svg>`;
  })();
  const svgXY = (function () {
    const dur = '4s', N = 8, A = 8, X = [], Y = [];
    for (let k = 0; k <= N; k++) { const a = 2 * Math.PI * k / N; X.push(+(A * Math.cos(a)).toFixed(1)); Y.push(+(-A * Math.sin(a)).toFixed(1)); }
    const sh = (arr, c) => arr.map((v) => +(v + c).toFixed(1)).join(';');
    const an = (attr, arr, c) => `<animate attributeName="${attr}" values="${sh(arr, c)}" dur="${dur}" repeatCount="indefinite"/>`;
    const move = (mx, my) => `<animateTransform attributeName="transform" type="translate" values="${X.map((x, i) => (mx ? x : 0) + ' ' + (my ? Y[i] : 0)).join(';')}" dur="${dur}" repeatCount="indefinite"/>`;
    // line whose two ends follow (mx1, my1) and (mx2, my2): each is X, Y or null (fixed)
    const ln = (x1, y1, x2, y2, mx1, my1, mx2, my2, col, w) => `<line x1="${x1}" y1="${y1}" x2="${x2}" y2="${y2}" stroke="${col || '#334155'}" stroke-width="${w || 2}">${mx1 ? an('x1', mx1, x1) : ''}${my1 ? an('y1', my1, y1) : ''}${mx2 ? an('x2', mx2, x2) : ''}${my2 ? an('y2', my2, y2) : ''}</line>`;
    const G = '#94a3b8', I = '#0d9488';
    return OPEN + `<text x="160" y="13" text-anchor="middle" font-weight="700" fill="#0f172a">Symmetric parallel XY stage (top view)</text>
<rect x="101" y="36" width="14" height="6" fill="${G}"/><rect x="101" y="110" width="14" height="6" fill="${G}"/><rect x="205" y="36" width="14" height="6" fill="${G}"/><rect x="205" y="110" width="14" height="6" fill="${G}"/>
<rect x="120" y="25" width="6" height="14" fill="${G}"/><rect x="194" y="25" width="6" height="14" fill="${G}"/><rect x="120" y="113" width="6" height="14" fill="${G}"/><rect x="194" y="113" width="6" height="14" fill="${G}"/>
${ln(108, 54, 108, 42, X, null, null, null)}${ln(108, 98, 108, 110, X, null, null, null)}${ln(212, 54, 212, 42, X, null, null, null)}${ln(212, 98, 212, 110, X, null, null, null)}
${ln(138, 32, 126, 32, null, Y, null, null)}${ln(182, 32, 194, 32, null, Y, null, null)}${ln(138, 120, 126, 120, null, Y, null, null)}${ln(182, 120, 194, 120, null, Y, null, null)}
${ln(112, 66, 140, 66, X, null, X, Y)}${ln(112, 86, 140, 86, X, null, X, Y)}${ln(208, 66, 180, 66, X, null, X, Y)}${ln(208, 86, 180, 86, X, null, X, Y)}
${ln(150, 36, 150, 56, null, Y, X, Y)}${ln(170, 36, 170, 56, null, Y, X, Y)}${ln(150, 116, 150, 96, null, Y, X, Y)}${ln(170, 116, 170, 96, null, Y, X, Y)}
<g>${move(X, null)}<rect x="104" y="54" width="8" height="44" rx="1" fill="${I}"/><rect x="208" y="54" width="8" height="44" rx="1" fill="${I}"/></g>
<g>${move(null, Y)}<rect x="138" y="28" width="44" height="8" rx="1" fill="${I}"/><rect x="138" y="116" width="44" height="8" rx="1" fill="${I}"/></g>
<g>${move(X, Y)}<rect x="140" y="56" width="40" height="40" rx="3" fill="#5b8def"/></g>
<rect x="62" y="70" width="26" height="12" rx="2" fill="#334155"/>${ln(88, 76, 104, 76, null, null, X, null, '#a3adb8', 4)}
<rect x="154" y="132" width="12" height="14" rx="2" fill="#334155"/>${ln(160, 132, 160, 124, null, null, null, Y, '#a3adb8', 4)}
<text x="75" y="64" text-anchor="middle" fill="#334155">X actuator</text><text x="172" y="143" fill="#334155">Y actuator</text>
<text x="314" y="62" text-anchor="end" fill="#1d4ed8">stage: X and Y</text><text x="314" y="80" text-anchor="end" fill="#0f766e">intermediates:</text><text x="314" y="94" text-anchor="end" fill="#0f766e">own axis only</text></svg>`;
  })();

  /* ------------------------- lessons ------------------------- */
  LESSONS.push(
    { id: 'fxtrade', ch: 'flex', title: 'Flexure trade-offs: range, stiffness and error', blurb: 'Why a flexure holds firm only near zero stroke.',
      take: 'A flexure keeps its bearing stiffness only near zero stroke: thinner or longer blades buy range, but at the end of that range they keep far less bearing stiffness.',
      scene: 'fxtrade',
      idea: 'Two blades make a <b>parallelogram flexure</b>: one <b>degree of freedom</b> (the sideways motion) and stiff <b>bearing directions</b> (along the blades). Prof. Shorya Awtar\'s <b>Beam Constraint Model</b> shows the catch: as the blades bend they get <b>softer along their length</b>, so the stage holds its payload less firmly at the end of its stroke. Range, motion stiffness, bearing stiffness and error motion all trade against each other.',
      real: 'Every flexure stage lives on this trade-off: piezo nanopositioners and AFM scanners, MEMS suspensions, precision balances, optical mounts and space mechanisms.',
      tries: [
        'At the default 4 mm <b>Stroke δ</b> the chart dot sits below half of the zero-stroke bearing stiffness. Choose <b>Hold at +δ</b> and drag the stroke from 0 to 4 mm: the bearing-stiffness bar shrinks while the motion stiffness does not change.',
        'Halve the <b>Blade thickness t</b> to 0.25 mm: the stress-limited range doubles to about 10 mm, but at 4 mm the bearing stiffness is only about 7 N/µm, under 20% of a zero-stroke value that has itself halved. The 20 N payload is also half way to buckling (41 N).',
        'Back to 0.5 mm, set <b>Blade length L</b> to 80 mm: the range grows to about 13 mm and the motion stiffness drops to about 1.7 N/mm, yet at 4 mm the bearing stiffness keeps the same 48%. Its fall depends only on δ/t, and it halves at δ ≈ 7.6 t.',
        'Set t to 0.3 mm and push the <b>Axial (bearing-direction) load</b> further into compression: the motion stiffness falls toward zero and at about 70 N the blades buckle. Now pull (tension): the motion stiffness rises above 24EI/L³. That is load stiffening.'
      ],
      deeper: 'Beam Constraint Model (Awtar, Slocum & Sevincer) for one fixed-guided blade, normalised by its length L and EI: <span class="eq">y = δ/L</span>, <span class="eq">p = P·L²/EI</span> (tension +), <span class="eq">d = 12/(t/L)²</span>. Transverse: <span class="eq">f = (12 + 1.2p)·y</span>, so tension stiffens and compression softens, reaching zero near p ≈ −10 (the exact fixed-guided buckling load is p = π²). Axial: <span class="eq">x = p/d − 0.6y² + p·y²/700</span>. The −0.6y² term is the kinematic arc, the parasitic error <span class="eq">0.6δ²/L</span>; the p·y²/700 term is the elastokinematic compliance that grows with stroke. The two blades share the load, so for the parallelogram <span class="eq">1/k_b = L/(2EA) + Lδ²/(1400EI)</span>: the bearing stiffness halves at <span class="eq">δ = √(700·I/A) ≈ 7.6 t</span>, whatever the length. Motion stiffness <span class="eq">k = 24EI/L³ + 1.2P/L</span>, blade stress <span class="eq">σ = 3Etδ/L² + P/(2bt)</span>, stress-limited range <span class="eq">δ_max = σ_allow·L²/(3Et)</span>, so at full range <span class="eq">δ_max/t ∝ (L/t)²</span>: slender blades reach further and arrive with less bearing stiffness. The blades are drawn in the exact fixed-guided shape for the current axial load (sinh/sin form). Assumptions: identical steel blades (E = 200 GPa, 20 mm wide), rigid stage and ground, load acting midway between the blades, BCM accurate to roughly δ ≈ 0.1 L; 600 MPa is a representative fatigue allowable for spring steel. Stroke drawn ×4, blade thickness exaggerated.' },
    { id: 'fxdp', ch: 'flex', title: 'Double parallelogram and its hidden freedom', blurb: 'Cancelling the arc frees a secondary stage, and bearing stiffness collapses.',
      take: 'A double parallelogram cancels the arc error, but its free secondary stage makes the bearing stiffness collapse with stroke unless the secondary is forced to move exactly half.',
      scene: 'fxdp',
      idea: 'Fold a second parallelogram back on the first: the <b>secondary stage</b> moves about half the stroke, so the two arcs <b>cancel</b> and the stage moves straight. But the secondary stage is an extra, <b>under-constrained</b> freedom. Under a bearing-direction load one half is compressed (softer) and the other stretched (stiffer), the secondary <b>drifts</b> off the halfway point, and the stage sinks. Awtar\'s <b>clamped-paired</b> design (C-DP-DP) pins the secondary at exactly half.',
      real: 'Folded-beam suspensions in MEMS comb drives, accelerometers and resonators; long-stroke flexure guides in nanopositioners and optical instruments.',
      tries: [
        'Start on <b>Double parallelogram</b>: the red curve dives. At 2.5 mm the bearing stiffness is only about 10% of its zero-stroke value, and the stage sinks about 7.6 µm under 30 N.',
        'Switch to <b>Single parallelogram</b>: the bearing stiffness holds up (about 70% at 2.5 mm), but now the stage drops along an arc, about 75 µm at the end of the stroke.',
        'Back on <b>Double parallelogram</b>, raise the <b>Bearing-direction load</b> to 80 N: the secondary drifts to about 62% of the stroke (drawn exaggerated). Set the load to 0: the drift vanishes, but the stiffness curve does not change, because stiffness is the slope of load vs sink.',
        'Pick <b>Clamped-paired DP</b>: no arc, the secondary stages sit at exactly δ/2 whatever the load, and the bearing stiffness is still about 90% at 2.5 mm and 70% at 5 mm.'
      ],
      deeper: 'Model: 50 × 20 × 0.5 mm steel blades, Beam Constraint Model per blade (previous study), first order in the axial load. <b>Double parallelogram:</b> a payload F compresses one parallelogram and stretches the other, with <span class="eq">p = (F/2)·L²/EI</span> per blade. The secondary stage carries no external force, so <span class="eq">(12 − 1.2p)·y₁ = (12 + 1.2p)·y₂</span> with y₁ + y₂ = y: the compressed half takes <span class="eq">y₁ = y·(½ + p/20)</span>. The stage sinks <span class="eq">Δ = L·[2p/d + 0.6(y₁² − y₂²) + p(y₁² + y₂²)/700]</span>, which gives <span class="eq">1/k_b = L/EA + 0.03·Lδ²/EI + Lδ²/(2800EI)</span>. The 0.03 term comes from the unequal split and is about 84× the elastokinematic term, so k_b halves at only δ ≈ 1.7 t (single parallelogram: 7.6 t). With no load the split is even and the arcs cancel exactly (to this order). <b>Clamped-paired DP:</b> the mirror-image DP has the opposite load pattern, so with the secondary stages tied together the balance becomes 24y₁ = 24y₂: y₁ = y₂ = y/2 at any load, the 0.03 term and the arc both vanish, and <span class="eq">1/k_b = L/(2EA) + Lδ²/(5600EI)</span>. Awtar and Mariappan measured these bearing characteristics on real straight-line flexures (Precision Engineering). A lever that forces the secondary to move exactly half (the under-constraint eliminator of Panas &amp; Hopkins) does the same job. Assumptions: the clamp ties the secondaries in the motion direction only (a fully rigid clamp also fights their small inward arcs, an over-constraint that stiffens the motion axis); the variants use 2, 4 and 8 blades, so compare the shapes of the curves as well as the values. Stroke drawn ×4, drift drawn exaggerated.' },
    { id: 'fxxy', ch: 'flex', title: 'An XY stage from flexure modules', blurb: 'Serial or parallel, symmetric or not: who moves, what twists.',
      take: 'Ground both actuators, give each its own guided intermediate stage and arrange the chains symmetrically: the axes decouple, the stage does not twist, and no actuator feels the other axis.',
      scene: 'fxxy',
      idea: 'The same flexure modules, three ways. A <b>serial stack</b> puts the X stage on top of the Y stage. A <b>parallel</b> layout grounds both actuators: each pushes an <b>intermediate stage</b> that only moves along its own axis, and a <b>decoupling double parallelogram</b> passes the other axis\'s motion to the stage. Awtar\'s point: in parallel designs, <b>symmetry</b> relaxes the trade-offs.',
      real: 'XY nanopositioners for AFM, microscopy, lithography and metrology are mostly parallel-kinematic flexure stages with ground-mounted piezo or voice-coil actuators.',
      tries: [
        'Watch the <b>Serial stack</b> trace its circle: the Y motion drags the grounded X actuator\'s tip sideways across the X stage (red dot), up to 2 mm.',
        'Pick <b>Parallel, asymmetric</b>: both actuators now move only along their own axes (well under 1 µm of side motion), but the stage twists back and forth (curl arrow; yaw drawn ×1500) because its X and Y chains act on two sides only.',
        'Pick <b>Parallel, symmetric</b>: four identical chains. The yaw and the cross-axis error drop to zero in this model and the actuators stay isolated.',
        'Set <b>Drive</b> to <b>Sliders</b>, set <b>X command</b> to 2 mm and <b>Y command</b> to 0, and compare the layouts: about 48 µm cross-axis error (serial), 32 µrad yaw (asymmetric), none (symmetric).'
      ],
      deeper: 'Representative model, not a full analysis. Blades 50 × 20 × 0.5 mm steel: a parallelogram is 8 N/mm and a double parallelogram (DP) 4 N/mm in its motion direction. <b>Serial stack:</b> two simple parallelograms, so each stage arcs <span class="eq">0.6δ²/L</span> into the other axis (48 µm at 2 mm); the grounded X actuator\'s tip slides by the full Y motion (friction μ = 0.2 adds a small yaw), or the actuator must ride on the Y stage with its cable. DP guides would remove most of the arc, but not the actuator problem. <b>Parallel:</b> each actuator pushes an intermediate stage guided along its own axis; the decoupling DPs cancel the arc to first order, and the side force they pass back (k·Y ≈ 8 N) is taken by the guide\'s bearing stiffness (≈ 80 N/µm), so the actuator sees about 0.1 µm. <b>Asymmetric:</b> the DP that lets the stage move in X pushes back with k·X at the stage\'s bottom edge (r = 40 mm) and the one for Y at its left edge, so <span class="eq">θ = k·r·(Y − X)/K_θ</span> with an assumed K_θ = 10⁷ N·mm/rad, and the stage turns about a point about 20 mm off centre, giving cross-axis error θ × 20 mm. <b>Symmetric:</b> every restoring force has a mirror image on the opposite side, so the moments and parasitic motions cancel; what remains comes from manufacturing asymmetry (not modelled). Symmetry also helps thermally: the frame and flexures expand equally from both sides, so the stage centre stays put. Not shown: the DPs\' bearing stiffness falls with transverse stroke (previous study), which adds lost motion between actuator and stage in every parallel layout; constrained-secondary modules reduce it. Motion drawn ×5 and yaw ×1500.' }
  );

  /* ------------------------- in practice ------------------------- */
  Object.assign(PRACTICE, {
    fxtrade: { title: 'Sizing blade flexures for nanopositioning stages',
      how: 'Piezo-driven nanopositioners, AFM scanners and precision balances guide their moving part on blade flexures. Designers size the blades for stroke and stress, then check the <b>bearing directions at the end of the stroke</b>, because that is where the stage is softest and most likely to sag, tilt or resonate under its payload.',
      steps: ['List the motion directions (degrees of freedom), the bearing directions (degrees of constraint) and the loads on each, including the payload weight and accelerations.',
        'Choose blade length and thickness for the stroke: σ = 3Etδ/L² must stay well below the fatigue allowable.',
        'Check the bearing stiffness at full stroke, not at zero (1/k_b = L/2EA + Lδ²/1400EI for a parallelogram), and buckling under compression (2π²EI/L²).',
        'If the stroke costs too much bearing stiffness, use more or wider blades, accept less stroke, or arrange the payload so the blades are in tension.'],
      svg: svgTrade, svgCap: 'As the blades bend, the stage gets softer in its bearing (vertical) direction.' },
    fxdp: { title: 'Folded-beam suspensions in MEMS and long-stroke flexure guides',
      how: 'MEMS comb-drive actuators and resonators usually hang on <b>folded-beam suspensions</b>, which are double parallelograms: the arcs cancel, so the shuttle moves straight. Their weakness is the one in this study: the sideways (bearing) stiffness falls with stroke, which limits how far a comb drive can move before it snaps sideways (side pull-in). Precision guides fix it by constraining the secondary stage: clamped, paired double parallelograms or a lever that forces it to move half as far.',
      steps: ['Use a double parallelogram when the arc error of a single parallelogram is too large.',
        'Check its bearing stiffness at full stroke: the free secondary stage makes it fall far faster than a single parallelogram\'s.',
        'If that matters, constrain the secondary stage to move exactly half: pair mirror-image modules and tie their secondaries together, or add a lever.',
        'Re-check for over-constraint: whatever ties the secondaries must not fight their small parasitic motions.'],
      svg: svgDP, svgCap: 'A free secondary drifts away from δ/2 under load; a clamped, paired secondary stays at exactly δ/2.',
      photos: [{ f: 'Comb-drive-digital-holographic-Microscopy-Holographic-MEMS-Analyzer.gif', cap: 'A MEMS comb drive vibrating in-plane, measured with a digital holographic microscope. Comb drives usually hang on folded-beam (double-parallelogram) springs.', by: 'Jejmule' }] },
    fxxy: { title: 'Parallel-kinematic XY nanopositioners',
      how: 'Most high-precision XY flexure stages are <b>parallel-kinematic</b>: both actuators are fixed to the ground, each pushes an intermediate stage that moves only along its own axis, and decoupling flexures connect the intermediate stages to the central motion stage. Repeating the chain on all four sides cancels yaw and keeps the stage centred when the temperature changes.',
      steps: ['Ground every actuator, so none rides on another axis or drags a cable.',
        'Give each actuator an intermediate stage guided along its own axis; the guide, not the actuator, takes the side loads.',
        'Connect each intermediate stage to the motion stage with a module that allows the other axis (a double parallelogram) and is stiff along the actuator axis.',
        'Repeat the chains on the opposite sides (four-fold symmetry), then check the decoupling modules\' bearing stiffness at full transverse stroke.'],
      svg: svgXY, svgCap: 'The stage moves in X and Y; each intermediate stage, and so each actuator, moves along its own axis only.' }
  });
})();
