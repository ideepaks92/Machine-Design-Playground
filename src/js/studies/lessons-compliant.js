/* @file lessons-compliant.js
   Chapter 'flex': compliant mechanisms after Prof. Sridhar Kota (University of Michigan,
   Compliant Systems Design Lab; FlexSys).  Three lessons:
     cmdist   Notch hinges vs distributed compliance
     cmblocks Designing with compliant building blocks
     cmflap   Challenge: a flap with no hinges
   Everything lives inside this IIFE; only SCENES / LESSONS / PRACTICE are touched. */
(function () {
  const NS = 40; // stations along every flexible segment

  /* A subdivided box whose vertices are re-mapped onto a bent centre line every frame.
     The box is built 1 long (x in -0.5..0.5) and 1 thick (y in -0.5..0.5); each vertex
     remembers its station index along the length and its side across the thickness. */
  function strip(segs, depth) {
    const g = new THREE.BoxGeometry(1, 1, depth, segs, 1, 1);
    const n = g.attributes.position.count;
    g.setAttribute('color', new THREE.BufferAttribute(new Float32Array(n * 3).fill(1), 3));
    const m = G3.mesh(g, G3.mat(0xffffff, { unique: true, vertexColors: true, roughness: 0.5 }));
    const b = g.attributes.position.array.slice();
    const idx = new Int16Array(n), side = new Float32Array(n);
    for (let i = 0; i < n; i++) { idx[i] = Math.round((b[3 * i] + 0.5) * segs); side[i] = b[3 * i + 1]; }
    m.userData = { base: b, idx, side, segs };
    m.frustumCulled = false;
    return m;
  }
  // PX, PY: station centres (world), ANG: tangent angles, th: thickness (world), cols: rgb per station or null
  function setStrip(m, PX, PY, ANG, th, cols) {
    const pa = m.geometry.attributes.position, ca = m.geometry.attributes.color, u = m.userData;
    for (let i = 0; i < pa.count; i++) {
      const k = u.idx[i], off = u.side[i] * th, a = ANG[k];
      pa.array[3 * i] = PX[k] - Math.sin(a) * off;
      pa.array[3 * i + 1] = PY[k] + Math.cos(a) * off;
      pa.array[3 * i + 2] = u.base[3 * i + 2];
      if (cols) { ca.array[3 * i] = cols[3 * k]; ca.array[3 * i + 1] = cols[3 * k + 1]; ca.array[3 * i + 2] = cols[3 * k + 2]; }
    }
    pa.needsUpdate = true; if (cols) ca.needsUpdate = true;
    m.geometry.computeVertexNormals();
  }
  const setCol = (l, text, color) => { if (color && l.userData.o.color !== color) { l.userData.o.color = color; l.userData.text = null; } G3.setLabel(l, text); };
  const kindCol = (k) => (k === 'good' ? '#047857' : k === 'warn' ? '#9a5b00' : '#b91c1c');

  /* =====================================================================
     1 · cmdist: notch hinges vs distributed compliance.
     A monolithic two-jaw gripper (acetal, representative values).  Each jaw is a rigid
     arm joined to the clamped base by one flexible segment of length l; squeezing the
     two input pads closes the jaws.  The morph slider changes l from a 2 mm notch to a
     32 mm segment while the controller keeps the jaw stroke the same.
     Beam model: load F square to the arm at D from the root, so along the segment
     M(s) = F(D − s), slope φ(s) = F(Ds − s²/2)/EI, centre line from ∫cos φ, ∫sin φ.
     Units: mm, N, MPa.  3D: 1 unit = 10 mm.
     ===================================================================== */
  SCENES.cmdist = function (ctx) {
    const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 26));
    const U = 10, E = 2800, B = 12, SF = 25, SY = 65, D = 40, LT = 80, LO = 76;
    const XR = -4, YC = 3.6, A0 = 1.5, HA = 0.6, PH = 0.4, TH = 0.3; // world layout
    const st = { m: 0, stroke: 5, t: 1.0 };
    const lenOf = (m) => 2 * Math.pow(16, m);
    const visT = (t) => clamp(t * 0.15, 0.08, 0.3);

    /* ---------- model ---------- */
    const mkS = () => ({ X: new Float64Array(NS + 1), Y: new Float64Array(NS + 1), A: new Float64Array(NS + 1) });
    const S = mkS(), S1 = mkS(), S2 = mkS();
    function shape(o, F, EI, l) { // upper-jaw template in mm; negative y = towards the centre line
      const h = l / NS, c = F / EI; let x = 0, y = 0; o.X[0] = 0; o.Y[0] = 0; o.A[0] = 0;
      for (let i = 0; i < NS; i++) {
        const sm = (i + 0.5) * h, am = -c * (D * sm - sm * sm / 2), s1 = (i + 1) * h;
        x += h * Math.cos(am); y += h * Math.sin(am);
        o.X[i + 1] = x; o.Y[i + 1] = y; o.A[i + 1] = -c * (D * s1 - s1 * s1 / 2);
      }
      return o;
    }
    const along = (o, l, Lp) => [o.X[NS] + (Lp - l) * Math.cos(o.A[NS]), o.Y[NS] + (Lp - l) * Math.sin(o.A[NS])];
    function calc(m) {
      const l = lenOf(m === undefined ? st.m : m), t = st.t, I = B * t * t * t / 12, EI = E * I;
      const Gp = (Lp) => D * l * l / 2 - l * l * l / 6 + (D * l - l * l / 2) * (Lp - l);
      const Go = Gp(LO), Gi = Gp(D);
      const F = st.stroke * EI / Go, din = F * Gi / EI, theta = F * (D * l - l * l / 2) / EI;
      const sig = 6 * F * D / (B * t * t);
      return { l, t, EI, F, din, ga: Go / Gi, theta, sig, sigU: E * t * theta / (2 * l), U: F * din, // U: both jaws, N·mm = mJ
        leff: (D * D * D - (D - l) * (D - l) * (D - l)) / (3 * D * D), safe: st.stroke * SF / sig, kr: EI / l, kin: EI / Gi };
    }
    function icr(F, c) { // instantaneous centre of rotation of the arm, mm (template frame)
      const dF = Math.max(1e-7, c.F * 1e-3);
      shape(S1, F, c.EI, c.l); shape(S2, F + dF, c.EI, c.l);
      const vx = S2.X[NS] - S1.X[NS], vy = S2.Y[NS] - S1.Y[NS], w = S2.A[NS] - S1.A[NS];
      return [S1.X[NS] - vy / w, S1.Y[NS] + vx / w];
    }

    /* ---------- 3D ---------- */
    const base = G3.box(1.3, 5.6, 1.7, COL.anchor); base.position.set(XR - 0.65, 2.8, 0); W.add(base);
    const jaws = [1, -1].map((sg) => {
      const seg = strip(NS, B / U); W.add(seg);
      const g = new THREE.Group(); W.add(g);
      const arm = G3.box(1, HA, B / U, COL.body); g.add(arm);
      const pad = G3.box(0.8, PH, B / U, COL.body2); g.add(pad);
      const tab = G3.box(0.6, TH, B / U, COL.body2); g.add(tab);
      const ar = G3.arrow(COL.load, { r: 0.06, head: 0.32 }); W.add(ar);
      return { sg, seg, g, arm, pad, tab, ar, PX: new Float32Array(NS + 1), PY: new Float32Array(NS + 1), PA: new Float32Array(NS + 1) };
    });
    const cols = new Float32Array((NS + 1) * 3), tc = new THREE.Color();
    const piv = G3.sphere(0.11, COL.rot); W.add(piv);
    const NT = 25, trace = G3.line(new Array(NT).fill(0).map(() => V(0, 0, 0)), 0x7c3aed); W.add(trace);
    const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.26 }, o)); W.add(l); return l; };
    const lSeg = lab({}), lIn = lab({ color: '#be123c' }), lTip = lab({ color: '#1d4ed8' }), lPiv = lab({ color: '#6d28d9' });

    /* ---------- panel ---------- */
    const sM = ctx.ui.slider({ label: 'Compliance: lumped ↔ distributed', min: 0, max: 1, step: 0.01, value: st.m,
      fmt: (v) => { const l = lenOf(v); return (l < 4 ? 'lumped: ' : l > 16 ? 'distributed: ' : '') + fmt(l, l < 10 ? 1 : 0) + ' mm segment'; } }, (v) => { st.m = v; render(); });
    ctx.ui.buttons([{ label: 'Notch hinges (2 mm)', onClick: () => { st.m = 0; sM.set(0); render(); } },
      { label: 'Distributed (32 mm)', primary: true, onClick: () => { st.m = 1; sM.set(1); render(); } }]);
    ctx.ui.slider({ label: 'Jaw stroke (each jaw, same for every design)', min: 1, max: 7, step: 0.5, value: st.stroke, fmt: (v) => v.toFixed(1) + ' mm' }, (v) => { st.stroke = v; render(); });
    ctx.ui.slider({ label: 'Segment thickness t', min: 0.6, max: 2, step: 0.1, value: st.t, fmt: (v) => v.toFixed(1) + ' mm (width 12 mm)' }, (v) => { st.t = v; render(); });
    const out = ctx.ui.out(), chart = ctx.ui.chart();

    let c = calc(), pivInfo = { x0: 0, drift: 0, dev: 0 };
    function render() {
      c = calc();
      // pivot position, drift over the stroke and jaw-path error vs a pin joint at the initial pivot
      const C0 = icr(0, c), C1 = icr(c.F, c);
      const t0 = [LO, 0], r0 = Math.hypot(t0[0] - C0[0], t0[1] - C0[1]); let dev = 0;
      const pa = trace.geometry.attributes.position;
      for (let k = 0; k < NT; k++) {
        shape(S, c.F * k / (NT - 1), c.EI, c.l); const p = along(S, c.l, LO), a = S.A[NS], off = HA / 2 + PH;
        dev = Math.max(dev, Math.abs(Math.hypot(p[0] - C0[0], p[1] - C0[1]) - r0));
        pa.setXYZ(k, XR + p[0] / U + off * Math.sin(a), YC + A0 + p[1] / U - off * Math.cos(a), B / U / 2 + 0.03); // inner face of the upper pad
      }
      pa.needsUpdate = true; trace.geometry.computeBoundingSphere();
      pivInfo = { x0: C0[0], drift: Math.hypot(C1[0] - C0[0], C1[1] - C0[1]), dev };
      // arm lengths follow the segment length
      jaws.forEach((J) => {
        const La = (LT - c.l) / U; J.arm.scale.x = La; J.arm.position.set(La / 2, 0, 0);
        J.pad.position.set((LO - c.l) / U, -J.sg * (HA / 2 + PH / 2), 0);
        J.tab.position.set((D - c.l) / U, J.sg * (HA / 2 + TH / 2), 0);
      });
      const kind = c.sig > SF ? 'bad' : c.sig > 0.7 * SF ? 'warn' : 'good';
      const title = c.sig > SY ? 'Yields: the hinge takes a permanent set' : c.sig > SF ? 'Cracks in fatigue: the strain is concentrated'
        : c.sig > 0.7 * SF ? 'Close to the fatigue limit' : `Long life: ${fmt(SF / c.sig, 1)}× fatigue margin`;
      const lumped = c.l < 4;
      const msg = lumped ? `All the bending happens in a ${fmt(c.l, 1)} mm neck. To swing the jaw ${fmt(c.theta * 180 / Math.PI, 1)}° its surface strain is t·θ/(2l), so a short l means a high peak.`
        : `The same jaw motion is spread over ${fmt(c.l, 0)} mm of material, so each fibre strains a little. The price: the pivot sits ${fmt(pivInfo.x0, 1)} mm out along the segment and is less sharply defined.`;
      const bar = (name, v, max, col, txt) => `<div class="lbar"><span>${name}</span><div class="t"><div style="width:${clamp(v / max * 100, 2, 100)}%;background:${col}"></div></div><b>${txt}</b></div>`;
      const sc = c.sig > SF ? 'var(--bad)' : c.sig > 0.7 * SF ? 'var(--warn)' : 'var(--good)';
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
        <div class="stats" style="margin-top:8px"><div class="stat"><div class="v" style="color:${sc}">${fmt(c.sig, 1)} MPa</div><div class="k">peak stress (fatigue limit ${SF})</div></div>
        <div class="stat"><div class="v">${fmt(c.safe, 1)} mm</div><div class="k">max safe jaw stroke</div></div>
        <div class="stat"><div class="v">${fmt(c.F, 2)} N</div><div class="k">input force per pad</div></div>
        <div class="stat"><div class="v">${fmt(pivInfo.drift * 1000, 0)} µm</div><div class="k">pivot drift over the stroke</div></div></div>
        ${bar('Peak stress', c.sig, SY, sc, fmt(c.sig, 1) + ' MPa')}${bar('Fatigue margin', Math.min(SF / c.sig, 6), 6, sc, '×' + fmt(SF / c.sig, 2))}
        <div class="minihd">Same output, different strain</div>
        <div class="kv"><span>Segment length l / thickness t</span><b>${fmt(c.l, 1)} mm / ${fmt(c.t, 1)} mm</b>
        <span>Segment end rotation θ</span><b>${fmt(c.theta * 180 / Math.PI, 2)}°</b>
        <span>Uniform-curvature stress E·t·θ/(2l)</span><b>${fmt(c.sigU, 1)} MPa (× ${fmt(D / (D - c.l / 2), 2)} for the moment gradient)</b>
        <span>Rotational stiffness EI/l</span><b>${fmt(c.kr, 0)} N·mm/rad</b>
        <span>Input stiffness · geometric advantage</span><b>${fmt(c.kin, 2)} N/mm · ×${fmt(c.ga, 2)} (pad ${fmt(c.din, 2)} mm → jaw ${fmt(st.stroke, 1)} mm)</b>
        <span>Strain energy (both jaws)</span><b>${fmt(c.U, 1)} mJ, spread over ≈ ${fmt(c.leff, 1)} mm of each segment</b>
        <span>Jaw path vs an ideal pin arc</span><b>${fmt(pivInfo.dev * 1000, 1)} µm off</b></div>
        <div class="legend"><span><i style="background:#3b54d9"></i>low stress</span><span><i style="background:#facc26"></i>near the fatigue limit</span><span><i style="background:#e62626"></i>above it</span></div>
        <div class="sub">Acetal (POM), E = 2.8 GPa, fatigue limit ≈ 25 MPa, yield ≈ 65 MPa: representative values.</div>`;
      ctx.banner(kind === 'good' ? '✓ ' + title : title, kind);
      setCol(lSeg, lumped ? `notch hinge ${fmt(c.sig, 0)} MPa` : `flexible segment ${fmt(c.sig, 0)} MPa`, kindCol(kind));
      G3.setLabel(lIn, `input ${fmt(c.F, 2)} N`); G3.setLabel(lTip, `jaw closes ${fmt(st.stroke, 1)} mm`); G3.setLabel(lPiv, 'effective pivot');
      miniChart(chart, (g, Wc, H) => {
        const x0 = 34, x1 = Wc - 10, y0 = 18, y1 = H - 18, smax = 80, px = (m) => x0 + m * (x1 - x0), py = (s) => y1 - Math.min(s, smax) / smax * (y1 - y0);
        g.fillStyle = '#475569'; g.fillText('peak stress (MPa) vs segment length, same jaw stroke', 8, 12);
        g.strokeStyle = '#e2e8f0'; g.beginPath(); g.moveTo(x0, y0); g.lineTo(x0, y1); g.lineTo(x1, y1); g.stroke();
        [[SF, '#d97706', 'fatigue'], [SY, '#dc2626', 'yield']].forEach(([s, col, txt]) => { g.strokeStyle = col; g.setLineDash([4, 3]); g.beginPath(); g.moveTo(x0, py(s)); g.lineTo(x1, py(s)); g.stroke(); g.setLineDash([]); g.fillStyle = col; g.fillText(txt, x1 - 42, py(s) - 3); });
        g.strokeStyle = '#2563eb'; g.lineWidth = 2; g.beginPath();
        for (let i = 0; i <= 60; i++) { const m = i / 60, s = calc(m).sig; i ? g.lineTo(px(m), py(s)) : g.moveTo(px(m), py(s)); }
        g.stroke(); g.lineWidth = 1;
        g.fillStyle = '#0f172a'; g.beginPath(); g.arc(px(st.m), py(c.sig), 4, 0, 7); g.fill();
        g.fillStyle = '#475569'; g.fillText('2 mm', x0 - 6, H - 4); g.textAlign = 'right'; g.fillText('32 mm', x1 + 6, H - 4); g.fillText('8', px(0.5) + 3, H - 4); g.fillText('0', x0 - 4, y1 + 3); g.fillText(String(smax), x0 - 4, y0 + 3);
      });
    }
    render();
    ctx.frame([0.6, 4.4, 14.5], [-0.4, 3.4, 0]);
    ctx.hint('Drag to orbit · the input pads are squeezed and released; colour = bending stress');
    const tip = V(0, 0, 0), dir = V(0, 0, 0), from = V(0, 0, 0);

    return {
      update(t) {
        const f = 0.5 - 0.5 * Math.cos(t * 2.1), F = c.F * f;
        shape(S, F, c.EI, c.l);
        for (let k = 0; k <= NS; k++) {
          const s = k * c.l / NS, sg = 6 * F * (D - s) / (B * c.t * c.t);
          G3.cmap(0.75 * sg / SF, tc); cols[3 * k] = tc.r; cols[3 * k + 1] = tc.g; cols[3 * k + 2] = tc.b;
        }
        const ex = S.X[NS], ey = S.Y[NS], ea = S.A[NS], th = visT(c.t);
        jaws.forEach((J) => {
          const sg = J.sg;
          for (let k = 0; k <= NS; k++) { J.PX[k] = XR + S.X[k] / U; J.PY[k] = YC + sg * (A0 + S.Y[k] / U); J.PA[k] = sg * S.A[k]; }
          setStrip(J.seg, J.PX, J.PY, J.PA, th, cols);
          const psi = sg * ea, wx = XR + ex / U, wy = YC + sg * (A0 + ey / U), cs = Math.cos(psi), sn = Math.sin(psi);
          J.g.position.set(wx, wy, 0); J.g.rotation.z = psi;
          const lx = (D - c.l) / U, ly = sg * (HA / 2 + TH); // outer face of the input pad
          const len = 0.9 + 0.35 * f;
          tip.set(wx + cs * lx - sn * ly, wy + sn * lx + cs * ly, 0); dir.set(sg * sn, -sg * cs, 0);
          G3.setArrow(J.ar, from.copy(tip).addScaledVector(dir, -len), dir, len);
          if (sg > 0) {
            lIn.position.copy(tip);
            const ox = (LO - c.l) / U, oy = -(HA / 2 + PH); lTip.position.set(wx + cs * ox - sn * oy, wy + sn * ox + cs * oy, 0);
            const mid = NS >> 1; lSeg.position.set(J.PX[mid], J.PY[mid], B / U / 2); // on the segment's front face
          }
        });
        const C = icr(F, c); piv.position.set(XR + C[0] / U, YC + A0 + C[1] / U, B / U / 2 + 0.06); lPiv.position.copy(piv.position);
      }
    };
  };

  /* ---------- small linear-algebra + 2D frame (beam) solver used by cmblocks ---------- */
  function gsolve(K, n, rhs) { // dense Gaussian elimination with partial pivoting (K and rhs are copied)
    const A = K.slice(), b = rhs.slice();
    for (let k = 0; k < n; k++) {
      let p = k, mx = Math.abs(A[k * n + k]);
      for (let i = k + 1; i < n; i++) { const v = Math.abs(A[i * n + k]); if (v > mx) { mx = v; p = i; } }
      if (p !== k) { for (let j = 0; j < n; j++) { const t = A[k * n + j]; A[k * n + j] = A[p * n + j]; A[p * n + j] = t; } const t = b[k]; b[k] = b[p]; b[p] = t; }
      const d = A[k * n + k]; if (Math.abs(d) < 1e-30) continue;
      for (let i = k + 1; i < n; i++) { const f = A[i * n + k] / d; if (!f) continue; for (let j = k; j < n; j++) A[i * n + j] -= f * A[k * n + j]; b[i] -= f * b[k]; }
    }
    const x = new Float64Array(n);
    for (let i = n - 1; i >= 0; i--) { let s = b[i]; for (let j = i + 1; j < n; j++) s -= A[i * n + j] * x[j]; const d = A[i * n + i]; x[i] = Math.abs(d) < 1e-30 ? 0 : s / d; }
    return x;
  }
  // flat elliptical ring (band) in the XY plane; update with setEll (no new geometry)
  function ellRing(N, color) {
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(new Float32Array((N + 1) * 6), 3));
    const idx = []; for (let i = 0; i < N; i++) { const a = 2 * i; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3); } g.setIndex(idx);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color, side: THREE.DoubleSide })); m.frustumCulled = false; m.renderOrder = 5; return m;
  }
  function setEll(m, ax, by, w) {
    const p = m.geometry.attributes.position, N = p.count / 2 - 1;
    for (let i = 0; i <= N; i++) { const t = i / N * Math.PI * 2, c = Math.cos(t), s = Math.sin(t); p.setXYZ(2 * i, (ax - w) * c, (by - w) * s, 0); p.setXYZ(2 * i + 1, (ax + w) * c, (by + w) * s, 0); }
    p.needsUpdate = true;
  }

  /* =====================================================================
     2 · cmblocks: designing with compliant building blocks (Krishnan, Kim & Kota 2012).
     Each block is a real little steel flexure mechanism solved as a 2D frame:
     2 mm × 0.5 mm notch-type hinges, 6 mm rigid links, a 0.8 mm coupling blade and a
     piezo stack (30 µm free stroke, 50 N/µm).  All numbers representative.
     From the solution: geometric advantage, input stiffness, output stiffness, and the
     2×2 output compliance matrix (stack acting as a spring) → compliance ellipse.
     Units: mm, N, MPa.  3D: 1 unit = 10 mm; displacements magnified for display.
     ===================================================================== */
  SCENES.cmblocks = function (ctx) {
    const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 28));
    const U = 10, Es = 200000, Bd = 10, KA = 50000, DF = 0.03, SA = 450, HL = 2, RR = 0.07;
    function sect(t) { return { EA: Es * Bd * t, EI: Es * Bd * t * t * t / 12, t }; }
    const SECT = { h: sect(0.5), b: sect(0.8), r: sect(6), p: { EA: 0, EI: 1e10, t: 10 } };
    const st = { kind: 'bridge', al: 10, b: 60 };
    const cot = (d) => 1 / Math.tan(d * Math.PI / 180);
    const BLK = {
      lever: { label: 'Lever', rel: 'same way as the input', ideq: 'b/a', ideal: () => st.b / 10,
        msg: 'A lever trades force for stroke: gain ≈ b/a. The output inherits the stack\'s compliance multiplied by gain², so it is soft <b>along the motion</b>.' },
      bridge: { label: 'Bridge amplifier', rel: 'at 90° to the input', ideq: 'cot α', ideal: () => cot(st.al),
        msg: 'The stack pushes the ends apart and the bridge flattens, so the output moves ≈ <b>cot α</b> times the input, at right angles. A small α gives a big gain and a soft output. Held only at its base, the top also sways sideways easily.' },
      inverter: { label: 'Inverter', rel: 'opposite to the input', ideq: '−b/a', ideal: () => -st.b / 15,
        msg: 'The pivot sits between input and output, so the output moves <b>the other way</b>: the block that turns a push into a pull.' },
      combo: { label: 'Bridge + lever', rel: 'at 90°, amplified twice', ideq: 'cot α · b/a', ideal: () => cot(st.al) * st.b / 12,
        msg: 'Blocks in series <b>multiply</b> their gains (cot α × b/a), and the output compliance grows with the square of the total gain.' }
    };

    /* ---------- model: nodes (mm), elements, fixed nodes ---------- */
    function model() {
      const N = [], E = [], fix = [], k = st.kind, al = st.al * Math.PI / 180;
      const node = (x, y) => { N.push([x, y]); return N.length - 1; };
      const el = (i, j, type) => { E.push({ i, j, type }); return E.length - 1; };
      const link = (i, j) => { // hinge – rigid link – hinge
        const a = N[i], b = N[j], L = Math.hypot(b[0] - a[0], b[1] - a[1]), ex = (b[0] - a[0]) / L, ey = (b[1] - a[1]) / L;
        const p1 = node(a[0] + HL * ex, a[1] + HL * ey), p2 = node(b[0] - HL * ex, b[1] - HL * ey);
        el(i, p1, 'h'); el(p1, p2, 'r'); el(p2, j, 'h');
      };
      const M = { N, E, fix, out: -1, pz: -1, piv: -1, alA: -1, alB: -1, hh: 0 };
      if (k === 'lever' || k === 'inverter') {
        const xi = k === 'lever' ? 10 : -15;
        const G0 = node(0, -HL), P = node(0, 0), I = node(xi, 0), O = node(st.b, 0), A = node(xi, -12), A0 = node(xi, -32);
        el(G0, P, 'h');
        if (k === 'lever') { el(P, I, 'r'); el(I, O, 'r'); } else { el(I, P, 'r'); el(P, O, 'r'); }
        el(A, I, 'b'); M.pz = el(A0, A, 'p'); fix.push(G0, A0); M.out = O; M.piv = P;
      } else {
        // end blocks (3 mm above and below the stack axis) carry the four inclined links at angle α
        const e3 = 3, hh = e3 + 26 * Math.tan(al); M.hh = hh;
        const Lt = node(-30, e3), L = node(-30, 0), Lb = node(-30, -e3), Rt = node(30, e3), R = node(30, 0), Rb = node(30, -e3);
        const TL = node(-4, hh), T = node(0, hh), TR = node(4, hh), BL = node(-4, -hh), Bc = node(0, -hh), BR = node(4, -hh);
        el(Lt, L, 'r'); el(L, Lb, 'r'); el(Rt, R, 'r'); el(R, Rb, 'r');
        link(Lt, TL); link(Rt, TR); link(Lb, BL); link(Rb, BR);
        el(TL, T, 'r'); el(T, TR, 'r'); el(BL, Bc, 'r'); el(Bc, BR, 'r');
        M.pz = el(L, R, 'p'); fix.push(BL, Bc, BR); M.out = T; M.alA = Lt; M.alB = TL;
        if (k === 'combo') {
          const yl = hh + 12, G1 = node(-12, yl - HL), P = node(-12, yl), I = node(0, yl), O = node(-12 + st.b, yl);
          el(G1, P, 'h'); el(P, I, 'r'); el(I, O, 'r'); el(T, I, 'b'); fix.push(G1); M.out = O; M.piv = P;
        }
      }
      return M;
    }

    /* ---------- linear frame analysis ---------- */
    function analyse(M) {
      const nn = M.N.length, nd = nn * 3, K = new Float64Array(nd * nd), EK = [];
      M.E.forEach((e) => {
        const a = M.N[e.i], b = M.N[e.j], dx = b[0] - a[0], dy = b[1] - a[1], L = Math.hypot(dx, dy), c = dx / L, s = dy / L, sc = SECT[e.type];
        const EA = e.type === 'p' ? KA * L : sc.EA, EI = sc.EI;
        const k1 = EA / L, k2 = 12 * EI / (L * L * L), k3 = 6 * EI / (L * L), k4 = 4 * EI / L, k5 = 2 * EI / L;
        const kl = [k1, 0, 0, -k1, 0, 0, 0, k2, k3, 0, -k2, k3, 0, k3, k4, 0, -k3, k5, -k1, 0, 0, k1, 0, 0, 0, -k2, -k3, 0, k2, -k3, 0, k3, k5, 0, -k3, k4];
        const T = [c, s, 0, 0, 0, 0, -s, c, 0, 0, 0, 0, 0, 0, 1, 0, 0, 0, 0, 0, 0, c, s, 0, 0, 0, 0, -s, c, 0, 0, 0, 0, 0, 0, 1];
        const KT = new Float64Array(36); // kl·T: local end forces from global end displacements
        for (let r = 0; r < 6; r++) for (let q = 0; q < 6; q++) { let v = 0; for (let m = 0; m < 6; m++) v += kl[r * 6 + m] * T[m * 6 + q]; KT[r * 6 + q] = v; }
        const dof = [3 * e.i, 3 * e.i + 1, 3 * e.i + 2, 3 * e.j, 3 * e.j + 1, 3 * e.j + 2];
        for (let p = 0; p < 6; p++) for (let q = 0; q < 6; q++) { let v = 0; for (let r = 0; r < 6; r++) v += T[r * 6 + p] * KT[r * 6 + q]; K[dof[p] * nd + dof[q]] += v; }
        EK.push({ KT, dof, ex: c, ey: s });
      });
      const isFix = new Uint8Array(nn); M.fix.forEach((i) => { isFix[i] = 1; });
      const free = []; for (let d = 0; d < nd; d++) if (!isFix[Math.floor(d / 3)]) free.push(d);
      const nf = free.length, Kf = new Float64Array(nf * nf);
      for (let p = 0; p < nf; p++) for (let q = 0; q < nf; q++) Kf[p * nf + q] = K[free[p] * nd + free[q]];
      const run = (F) => { const r = new Float64Array(nf); for (let p = 0; p < nf; p++) r[p] = F[free[p]]; const x = gsolve(Kf, nf, r), u = new Float64Array(nd); for (let p = 0; p < nf; p++) u[free[p]] = x[p]; return u; };
      // 1 · the stack expands by DF (equivalent forces ±KA·DF on its ends), output free
      const pe = M.E[M.pz], ep = EK[M.pz], Fa = new Float64Array(nd), fz = KA * DF;
      Fa[3 * pe.i] -= fz * ep.ex; Fa[3 * pe.i + 1] -= fz * ep.ey; Fa[3 * pe.j] += fz * ep.ex; Fa[3 * pe.j + 1] += fz * ep.ey;
      const ua = run(Fa);
      const ext = (ua[3 * pe.j] - ua[3 * pe.i]) * ep.ex + (ua[3 * pe.j + 1] - ua[3 * pe.i + 1]) * ep.ey;
      const o = M.out, uox = ua[3 * o], uoy = ua[3 * o + 1], uo = Math.hypot(uox, uoy) || 1e-12;
      // 2 · output compliance matrix with the stack acting as a spring
      const Fx = new Float64Array(nd), Fy = new Float64Array(nd); Fx[3 * o] = 1; Fy[3 * o + 1] = 1;
      const ux = run(Fx), uy = run(Fy);
      const cxx = ux[3 * o], cyy = uy[3 * o + 1], cb = (ux[3 * o + 1] + uy[3 * o]) / 2;
      const mid = (cxx + cyy) / 2, rad = Math.sqrt((cxx - cyy) * (cxx - cyy) / 4 + cb * cb);
      const c1 = mid + rad, c2 = Math.max(1e-12, mid - rad), phi = 0.5 * Math.atan2(2 * cb, cxx - cyy);
      const dx = uox / uo, dy = uoy / uo, cm = dx * dx * cxx + 2 * dx * dy * cb + dy * dy * cyy;
      // 3 · flexure stresses during actuation (axial + bending)
      const sig = M.E.map((e, n) => {
        if (e.type !== 'h' && e.type !== 'b') return 0;
        const k = EK[n], f = [0, 0, 0, 0, 0, 0];
        for (let r = 0; r < 6; r++) { let v = 0; for (let q = 0; q < 6; q++) v += k.KT[r * 6 + q] * ua[k.dof[q]]; f[r] = v; }
        const t = SECT[e.type].t; return Math.abs(f[0]) / (Bd * t) + Math.max(Math.abs(f[2]), Math.abs(f[5])) * 6 / (Bd * t * t);
      });
      return { ua, ext, uo, uoy, dx, dy, c1, c2, phi, cm, kout: 1 / cm, kin: KA * (DF - ext) / ext, ga: uo / ext, sig, smax: Math.max.apply(null, sig), ex: ep.ex, ey: ep.ey };
    }

    /* ---------- persistent 3D: arrows, ellipse, labels (inside group G, re-centred per block) ---------- */
    const G = new THREE.Group(); W.add(G);
    const aIn = [G3.arrow(COL.load, { r: 0.05, head: 0.26 }), G3.arrow(COL.load, { r: 0.05, head: 0.26 })], aOut = G3.arrow(COL.trans, { r: 0.06, head: 0.3 });
    G.add(aIn[0], aIn[1], aOut);
    const ellG = new THREE.Group(); G.add(ellG);
    const ring = ellRing(72, 0x7c3aed); ellG.add(ring);
    const fill = new THREE.Mesh(new THREE.CircleGeometry(1, 48), new THREE.MeshBasicMaterial({ color: 0x8b5cf6, transparent: true, opacity: 0.14, depthWrite: false, side: THREE.DoubleSide })); ellG.add(fill);
    const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.26 }, o)); G.add(l); return l; };
    const lIn = lab({ color: '#be123c' }), lOut = lab({ color: '#0f766e' }), lEll = lab({ color: '#6d28d9' }), lK = lab({ color: '#334155' });

    /* ---------- panel ---------- */
    ctx.ui.seg('Building block', Object.keys(BLK).map((id) => ({ id, label: BLK[id].label })), st.kind, (v) => { st.kind = v; build(); });
    const sAl = ctx.ui.slider({ label: 'Bridge flexure angle α', min: 6, max: 25, step: 1, value: st.al, fmt: (v) => v + '° · cot α = ' + fmt(cot(v), 1) }, (v) => { st.al = v; build(); });
    const sB = ctx.ui.slider({ label: 'Lever output arm b (from the pivot)', min: 30, max: 80, step: 5, value: st.b, fmt: (v) => v + ' mm' }, (v) => { st.b = v; build(); });
    const out = ctx.ui.out();

    let rig = null, mdl = null, res = null, P = [], RS = null, VIS = 1, ellAx = 0.9, ellBy = 0.3, ellSgn = 1;
    function build() {
      if (rig) { G.remove(rig); G3.disposeTree(rig); }
      rig = new THREE.Group(); G.add(rig);
      mdl = model(); res = analyse(mdl);
      let x0 = 1e9, x1 = -1e9, y0 = 1e9, y1 = -1e9;
      mdl.N.forEach(([x, y]) => { x0 = Math.min(x0, x); x1 = Math.max(x1, x); y0 = Math.min(y0, y); y1 = Math.max(y1, y); });
      G.position.set(-(x0 + x1) / 2 / U, 4.2 - (y0 + y1) / 2 / U, 0);
      // mounting plate behind the mechanism, standing on the floor
      const pw = (x1 - x0) / U + 2.4, top = 4.2 + (y1 - y0) / 2 / U + 1.2;
      const plate = G3.box(pw, top, 0.2, 0xe2e8f0); plate.position.set(-G.position.x, top / 2 - G.position.y, -0.85); rig.add(plate);
      // fixed nodes: posts from the plate up to the mechanism plane (just behind the rods)
      mdl.fix.forEach((i) => { const a = G3.box(0.42, 0.42, 0.82, COL.anchor); a.position.set(mdl.N[i][0] / U, mdl.N[i][1] / U, -0.435); rig.add(a); });
      // elements
      const pzR = mdl.hh ? 0.2 : 0.25; // stack radius (bridge stack sits between the 3 mm end-block arms)
      RS = { rods: [], hm: [], js: [] };
      mdl.E.forEach((e, n) => {
        const r = e.type === 'r' ? G3.rod(RR, COL.body) : e.type === 'h' ? G3.rod(0.025, COL.dark) : e.type === 'b' ? G3.rod(0.03, COL.rod) : G3.rod(pzR, COL.screw);
        rig.add(r); RS.rods.push(r);
        if (e.type === 'h') { const mat = G3.mat(0x3b54d9, { unique: true }), m = G3.mesh(new THREE.SphereGeometry(0.075, 14, 10), mat); rig.add(m); RS.hm.push({ m, n, mat }); }
      });
      const rigidNode = new Uint8Array(mdl.N.length); mdl.E.forEach((e) => { if (e.type === 'r') { rigidNode[e.i] = 1; rigidNode[e.j] = 1; } });
      mdl.N.forEach((_, i) => { if (rigidNode[i]) { const m = G3.sphere(RR, COL.body); rig.add(m); RS.js.push({ m, i }); } });
      P = mdl.N.map(() => V(0, 0, 0));
      VIS = 0.7 / res.uo;
      // bridge: the stack drops toward the base posts and the top bar toward the stack; cap the magnification so they stay clear
      if (mdl.hh) { const ua = res.ua, yL = ua[3 * mdl.E[mdl.pz].i + 1], g = mdl.hh / U - pzR - 0.03; [[yL, g - 0.21], [ua[3 * mdl.alB + 1] - yL, g - RR]].forEach(([d, c]) => { if (Math.abs(d) > 1e-12) VIS = Math.min(VIS, c / Math.abs(d)); }); }
      aIn[1].visible = st.kind === 'bridge' || st.kind === 'combo';
      RS.pzR = pzR;
      sAl.enable(st.kind === 'bridge' || st.kind === 'combo'); sB.enable(st.kind !== 'bridge');
      render();
    }
    function render() {
      const B = BLK[st.kind], r = res, ideal = B.ideal();
      const gaS = (st.kind === 'lever' || st.kind === 'inverter') ? r.uoy / r.ext : r.ga;
      const mis = Math.acos(clamp(Math.abs(r.dx * Math.cos(r.phi) + r.dy * Math.sin(r.phi)), 0, 1)) * 180 / Math.PI;
      let kind = 'good', title = `Gain ×${fmt(Math.abs(gaS), 1)}: ${fmt(r.uo * 1000, 0)} µm out of a ${fmt(DF * 1000, 0)} µm stack`;
      if (r.smax > SA) { kind = 'bad'; title = `Hinges overstressed: ${fmt(r.smax, 0)} MPa`; }
      else if (mis > 30) { kind = 'warn'; title = `Gain ×${fmt(Math.abs(gaS), 1)}, but soft sideways: guide it`; }
      else if (r.kout / 1000 < 0.5) { kind = 'warn'; title = `High gain, soft output: ${fmt(r.kout / 1000, 2)} N/µm`; }
      // ellipse: semi-axes with √ of the compliance ratio, long axis = soft direction
      ellAx = 0.9; ellBy = 0.9 * clamp(Math.sqrt(r.c2 / r.c1), 0.1, 1);
      ellSgn = (Math.cos(r.phi) * r.dx + Math.sin(r.phi) * r.dy) < 0 ? -1 : 1;
      setEll(ring, ellAx, ellBy, 0.03); fill.scale.set(ellAx, ellBy, 1); ellG.rotation.z = r.phi;
      const ang = ((r.phi * 180 / Math.PI) % 180 + 180) % 180;
      const sc = r.smax > SA ? 'var(--bad)' : r.smax > 0.7 * SA ? 'var(--warn)' : 'var(--good)';
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${B.msg}</div>
        <div class="stats" style="margin-top:8px"><div class="stat"><div class="v">${gaS < 0 ? '−' : ''}×${fmt(Math.abs(gaS), 2)}</div><div class="k">geometric advantage (ideal ${B.ideq} = ${fmt(ideal, 1)})</div></div>
        <div class="stat"><div class="v">${fmt(r.uo * 1000, 0)} µm</div><div class="k">output stroke, ${B.rel}</div></div>
        <div class="stat"><div class="v">${fmt(r.kin / 1000, 2)} N/µm</div><div class="k">input stiffness (felt by the stack)</div></div>
        <div class="stat"><div class="v">${fmt(r.kout / 1000, 2)} N/µm</div><div class="k">output stiffness along the motion</div></div></div>
        <div class="minihd">Output compliance ellipse (stack holding)</div>
        <div class="kv"><span>Soft axis</span><b>${fmt(r.c1 * 1000, 3)} µm/N at ${fmt(ang, 0)}°: ${mis < 30 ? 'along the output motion' : 'across the output motion'}</b>
        <span>Stiff axis</span><b>${fmt(r.c2 * 1000, 4)} µm/N (${fmt(r.c1 / r.c2, 0)}× stiffer)</b>
        <span>Blocked output force</span><b>≈ ${fmt(r.kout * r.uo, 0)} N</b>
        <span>Stack extension</span><b>${fmt(r.ext * 1000, 1)} of ${fmt(DF * 1000, 0)} µm free stroke (the rest is lost pushing the mechanism)</b>
        <span>Peak flexure stress</span><b style="color:${sc}">${fmt(r.smax, 0)} MPa (allow ≈ ${SA})</b></div>
        <div class="legend"><span><i style="background:#7c3aed"></i>compliance ellipse: long axis = soft</span><span><i style="background:#e11d48"></i>input</span><span><i style="background:#0d9488"></i>output</span></div>
        <div class="sub">Steel hinges 2 × 0.5 mm (10 mm wide), 6 mm links, piezo stack 30 µm / 50 N/µm: representative. The ellipse is drawn with the square root of the compliance ratio so the stiff axis stays visible.</div>`;
      ctx.banner(kind === 'good' ? '✓ ' + title : title, kind);
      G3.setLabel(lIn, `input ${fmt(r.ext * 1000, 1)} µm`);
      G3.setLabel(lOut, `output ${fmt(r.uo * 1000, 0)} µm`);
      G3.setLabel(lEll, 'soft direction');
      G3.setLabel(lK, mdl.piv >= 0 && st.kind !== 'combo' ? 'flexure pivot' : `α = ${st.al}°`);
      ctx.hint(`Drag to orbit · motion magnified ×${fmt(VIS * U, 0)} · the stack extends and relaxes`);
    }
    build();
    ctx.frame([0, 4.8, 13.5], [0, 4.0, 0]);
    const tip = V(0, 0, 0), dir = V(0, 0, 0), from = V(0, 0, 0);

    return {
      update(t) {
        if (!res) return;
        const f = 0.5 - 0.5 * Math.cos(t * 2.2), s = VIS * f, ua = res.ua;
        mdl.N.forEach((n, i) => P[i].set(n[0] / U + s * ua[3 * i], n[1] / U + s * ua[3 * i + 1], 0));
        RS.rods.forEach((r, n) => { const e = mdl.E[n]; G3.placeRod(r, P[e.i], P[e.j]); });
        RS.hm.forEach((h) => { const e = mdl.E[h.n]; h.m.position.copy(P[e.i]).add(P[e.j]).multiplyScalar(0.5); G3.cmap(0.75 * res.sig[h.n] * f / SA, h.mat.color); });
        RS.js.forEach((j) => j.m.position.copy(P[j.i]));
        // input arrow(s): along the front of the stack, tips on its moving end(s)
        const pe = mdl.E[mdl.pz], zf = RS.pzR + 0.14, len = 0.9; // head (r 0.13) clears the stack's front
        dir.set(res.ex, res.ey, 0); tip.copy(P[pe.j]); tip.z = zf;
        G3.setArrow(aIn[0], from.copy(tip).addScaledVector(dir, -len), dir, len); lIn.position.copy(tip);
        if (aIn[1].visible) { dir.multiplyScalar(-1); tip.copy(P[pe.i]); tip.z = zf; G3.setArrow(aIn[1], from.copy(tip).addScaledVector(dir, -len), dir, len); }
        // output arrow: tip on the output node's surface, pointing the way it moves
        const o = P[mdl.out], ol = clamp(0.6 + 0.04 * res.ga, 0.7, 1.6);
        dir.set(res.dx, res.dy, 0); tip.copy(o).addScaledVector(dir, -RR);
        G3.setArrow(aOut, from.copy(tip).addScaledVector(dir, -ol), dir, ol); lOut.position.copy(o);
        // compliance ellipse centred on the output
        ellG.position.set(o.x, o.y, 0.3);
        lEll.position.set(o.x + ellSgn * ellAx * Math.cos(res.phi), o.y + ellSgn * ellAx * Math.sin(res.phi), 0.3);
        if (mdl.piv >= 0 && st.kind !== 'combo') lK.position.copy(P[mdl.piv]);
        else lK.position.copy(P[mdl.alA]).add(P[mdl.alB]).multiplyScalar(0.5);
      }
    };
  };

  /* =====================================================================
     3 · cmflap: a flap with no hinges (after FlexSys FlexFoil / NASA–AFRL ACTE).
     A 1 m-chord wing section (NACA 2412 shape) with the aft 30 % as the flap.
     Hinged: a rigid flap turns about a hinge on the lower skin, 4 mm seam.
     Compliant: the camber line of the aft section bends with uniform curvature over the
     front fraction q of the flap and stays straight behind it; thickness is kept normal to
     the camber line.  Both are set to the same flap-chord angle δ.
     Skin bending strain ε = t/(2R), R = qL/φ, total turning φ = δ/(1 − q/2).
     Aerodynamics is qualitative only.  3D: 1 unit = 100 mm.
     ===================================================================== */
  SCENES.cmflap = function (ctx) {
    const W = new THREE.Group(); ctx.root.add(W); W.add(G3.floor(0, 30));
    const CH = 10, X0 = -6, Y0 = 3.2, XH = 0.7, LF = 1 - XH, Z = 2, NF = 40, G0 = 0.004; // chord fractions; seam 4 mm
    const TS = 1.5, EAL = 0.005, LFmm = 300;                                                // skin mm, allowable strain, flap chord mm
    const st = { mode: 'hinged', d: 20, q: 1 };
    const rad = (d) => d * Math.PI / 180;
    const yt = (x) => 0.6 * (0.2969 * Math.sqrt(Math.max(0, x)) - 0.126 * x - 0.3516 * x * x + 0.2843 * x * x * x - 0.1036 * x * x * x * x);
    const yc = (x) => (x < 0.4 ? 0.02 / 0.16 * (0.8 * x - x * x) : 0.02 / 0.36 * (0.2 + 0.8 * x - x * x));
    const dyc = (x) => (x < 0.4 ? 0.02 / 0.16 * (0.8 - 2 * x) : 0.02 / 0.36 * (0.8 - 2 * x));
    const wx = (x) => X0 + CH * x, wy = (y) => Y0 + CH * y;

    /* ---------- fixed wing ahead of the flap ---------- */
    const sh = new THREE.Shape(), NW = 48;
    for (let i = 0; i <= NW; i++) { const x = XH * (1 - Math.cos(Math.PI * i / (2 * NW))); i ? sh.lineTo(wx(x), wy(yc(x) + yt(x))) : sh.moveTo(wx(x), wy(yc(x) + yt(x))); }
    for (let i = NW; i >= 1; i--) { const x = XH * (1 - Math.cos(Math.PI * i / (2 * NW))); sh.lineTo(wx(x), wy(yc(x) - yt(x))); }
    const wingGeo = new THREE.ExtrudeGeometry(sh, { depth: 2 * Z, bevelEnabled: false, curveSegments: 1 }); wingGeo.translate(0, 0, -Z);
    W.add(G3.mesh(wingGeo, G3.mat(COL.alu, { roughness: 0.45, metalness: 0.2 })));

    /* ---------- hinged flap: rigid, turns about H on the lower skin ---------- */
    const xf0 = XH + G0, HX = wx(xf0), HY = wy(yc(xf0) - yt(xf0)), HF = CH * 2 * yt(xf0);
    const fs = new THREE.Shape();
    for (let i = 0; i <= NF; i++) { const x = xf0 + (1 - xf0) * i / NF; i ? fs.lineTo(wx(x) - HX, wy(yc(x) + yt(x)) - HY) : fs.moveTo(wx(x) - HX, wy(yc(x) + yt(x)) - HY); }
    for (let i = NF - 1; i >= 0; i--) { const x = xf0 + (1 - xf0) * i / NF; fs.lineTo(wx(x) - HX, wy(yc(x) - yt(x)) - HY); }
    const flapGeo = new THREE.ExtrudeGeometry(fs, { depth: 2 * Z - 0.1, bevelEnabled: false, curveSegments: 1 }); flapGeo.translate(0, 0, -Z + 0.05);
    const hinged = new THREE.Group(); W.add(hinged);
    const flap = new THREE.Group(); flap.position.set(HX, HY, 0); hinged.add(flap);
    flap.add(G3.mesh(flapGeo, G3.mat(COL.body2, { roughness: 0.45 })));
    // hinge fittings on the lower skin (the near one pokes out of the end face so the pin is visible)
    [-1.5, 0, Z - 0.05].forEach((z) => { const f = G3.cyl(0.075, 0.4, COL.hot, 'z'); f.position.set(HX, HY, z); hinged.add(f); });

    /* ---------- compliant trailing edge: one continuous skin + internal ribs (cut away at +z) ---------- */
    const nv = NF + 1, mg = new THREE.BufferGeometry();
    mg.setAttribute('position', new THREE.BufferAttribute(new Float32Array(nv * 6 * 3), 3));
    mg.setAttribute('color', new THREE.BufferAttribute(new Float32Array(nv * 6 * 3).fill(1), 3));
    const mi = [];
    for (let k = 0; k < NF; k++) {
      const a = 2 * k; mi.push(a, a + 2, a + 1, a + 1, a + 2, a + 3);                 // upper skin
      const b = 2 * nv + 2 * k; mi.push(b, b + 1, b + 2, b + 1, b + 3, b + 2);         // lower skin
      const c = 4 * nv + 2 * k; mi.push(c, c + 1, c + 2, c + 1, c + 3, c + 2);         // back side (z = −Z)
    }
    mg.setIndex(mi);
    const skin = G3.mesh(mg, G3.mat(0xffffff, { unique: true, vertexColors: true, side: THREE.DoubleSide, roughness: 0.45 })); skin.frustumCulled = false;
    const compliant = new THREE.Group(); W.add(compliant); compliant.add(skin);
    const RIBS = [[2, 6, 1], [6, 10, 0], [10, 14, 1], [14, 18, 0], [18, 22, 1], [22, 26, 0], [26, 30, 1], [6, 6, 2], [14, 14, 2], [22, 22, 2]]; // [from, to, 1: upper→lower, 0: lower→upper, 2: post]
    const ribs = RIBS.map(() => { const m = G3.rod(0.035, 0xffffff, { unique: true }); compliant.add(m); return m; });
    const drive = G3.rod(0.05, COL.screw); compliant.add(drive);
    const UX = new Float64Array(nv), UY = new Float64Array(nv), LX = new Float64Array(nv), LY = new Float64Array(nv), CX = new Float64Array(nv), CY = new Float64Array(nv), EPS = new Float64Array(nv);
    const tc = new THREE.Color(), pa = V(0, 0, 0), pb = V(0, 0, 0);
    function morph(dRad, q) {
      const phi = dRad / (1 - q / 2), kap = Math.abs(phi) / (q * LFmm), eps = TS * kap / 2;
      CX[0] = wx(XH); CY[0] = wy(yc(XH));
      for (let k = 0; k <= NF; k++) {
        const x = XH + LF * k / NF, xi = k / NF;
        if (k > 0) {
          const xp = XH + LF * (k - 1) / NF, xm = (x + xp) / 2, s = dyc(xm), am = Math.atan(s) - phi * Math.min((xm - XH) / LF / q, 1), ds = CH * (x - xp) * Math.sqrt(1 + s * s);
          CX[k] = CX[k - 1] + ds * Math.cos(am); CY[k] = CY[k - 1] + ds * Math.sin(am);
        }
        const a = Math.atan(dyc(x)) - phi * Math.min(xi / q, 1), h = CH * yt(x), nx = -Math.sin(a), ny = Math.cos(a);
        UX[k] = CX[k] + h * nx; UY[k] = CY[k] + h * ny; LX[k] = CX[k] - h * nx; LY[k] = CY[k] - h * ny;
        EPS[k] = (k > 0 ? (k - 0.5) / NF : 0) < q ? eps : 0;
      }
      return { phi, eps, R: kap > 0 ? 1 / kap : Infinity };
    }
    function setSkin() {
      const p = mg.attributes.position, c = mg.attributes.color;
      for (let k = 0; k <= NF; k++) {
        G3.cmap(0.75 * EPS[k] / EAL, tc);
        const v = [[0, UX[k], UY[k], -Z], [1, UX[k], UY[k], Z], [2 * nv, LX[k], LY[k], -Z], [2 * nv + 1, LX[k], LY[k], Z], [4 * nv, UX[k], UY[k], -Z], [4 * nv + 1, LX[k], LY[k], -Z]];
        v.forEach(([o, x, y, z]) => { const i = o + 2 * k; p.setXYZ(i, x, y, z); c.setXYZ(i, tc.r, tc.g, tc.b); });
      }
      p.needsUpdate = true; c.needsUpdate = true; mg.computeVertexNormals();
      const zr = Z - 0.08;
      RIBS.forEach(([i, j, up], n) => {
        if (up === 2) { pa.set(UX[i], UY[i], zr); pb.set(LX[j], LY[j], zr); }
        else if (up === 1) { pa.set(UX[i], UY[i], zr); pb.set(LX[j], LY[j], zr); }
        else { pa.set(LX[i], LY[i], zr); pb.set(UX[j], UY[j], zr); }
        G3.placeRod(ribs[n], pa, pb); G3.cmap(0.75 * EPS[Math.round((i + j) / 2)] / EAL, ribs[n].material.color);
      });
      G3.placeRod(drive, pa.set(CX[0], CY[0], zr), pb.set(LX[6], LY[6], zr)); // ends on the rib node at lower station 6, so it crosses no rib
    }

    /* ---------- references and labels ---------- */
    const TE0 = V(wx(1), wy(0), Z + 0.03), REF = V(wx(XH), wy(yc(XH)), Z + 0.03);
    W.add(G3.dashed(REF, TE0, 0x64748b));
    const chordL = G3.line([REF, TE0], 0x2563eb); W.add(chordL);
    const WU = V(wx(XH), wy(yc(XH) + yt(XH)), Z);
    const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.28 }, o)); W.add(l); return l; };
    const lSlope = lab({}), lMid = lab({}), lJoint = lab({ color: '#334155' }), lTE = lab({ color: '#1d4ed8' });

    /* ---------- panel ---------- */
    ctx.ui.seg('Trailing edge', [{ id: 'hinged', label: 'Hinged flap' }, { id: 'compliant', label: 'Compliant morphing' }], st.mode, (v) => { st.mode = v; render(); });
    ctx.ui.slider({ label: 'Flap deflection δ', min: -2, max: 30, step: 0.5, value: st.d, fmt: (v) => (v > 0 ? '+' : '') + v.toFixed(1) + '° ' + (v < 0 ? '(up)' : '(down)') }, (v) => { st.d = v; render(); });
    const sQ = ctx.ui.slider({ label: 'Bending spread (compliant)', min: 0.15, max: 1, step: 0.05, value: st.q, fmt: (v) => Math.round(v * 100) + '% of the flap chord · ' + Math.round(v * LFmm) + ' mm' }, (v) => { st.q = v; render(); });
    const out = ctx.ui.out();

    const gapAt = (dR) => Math.hypot(HX + HF * Math.sin(dR) - WU.x, HY + HF * Math.cos(dR) - WU.y) * 100; // mm between the wing's upper lip and the flap's front corner
    let dShow = st.d, dirty = true;
    function render() {
      const hg = st.mode === 'hinged', dR = rad(st.d), m = morph(dR, st.q), gap = gapAt(dR), ok = m.eps <= EAL;
      hinged.visible = hg; compliant.visible = !hg; sQ.enable(!hg); dirty = true;
      let kind, title, msg;
      if (hg) {
        kind = Math.abs(st.d) < 0.5 ? 'warn' : 'bad';
        title = Math.abs(st.d) < 0.5 ? `Hinged: a ${fmt(gap, 0)} mm seam even when stowed` : `Hinged: ${fmt(gap, 0)} mm gap, ${fmt(Math.abs(st.d), 1)}° slope break`;
        msg = 'The rigid flap turns about a hinge line, so the surface kinks by the full deflection and a slot opens over the hinge. Gaps and kinks disturb the flow and make noise, and the hinges need bearings, seals and maintenance.';
      } else {
        kind = ok ? 'good' : 'bad';
        title = ok ? `Seamless: no gap, no kink, skin strain ${fmt(m.eps * 100, 2)}%` : `Skin overstrained: ${fmt(m.eps * 100, 2)}% > ${fmt(EAL * 100, 1)}%`;
        msg = ok ? 'The camber changes smoothly: the slope is continuous at the hinge line and there is no gap. The bending is spread over ' + Math.round(st.q * LFmm) + ' mm of chord, so the skin strain stays low.'
          : 'All the turning is squeezed into a short length, so the skin curves tightly (small R) and ε = t/(2R) is too high. Spread the bending over more of the flap chord.';
      }
      const goal = !hg && st.d >= 29.9 && ok;
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
        <div class="stats" style="margin-top:8px"><div class="stat"><div class="v" style="color:${hg && Math.abs(st.d) >= 0.5 ? 'var(--bad)' : 'var(--good)'}">${hg ? fmt(Math.abs(st.d), 1) : '0.0'}°</div><div class="k">surface slope break at the hinge line</div></div>
        <div class="stat"><div class="v" style="color:${hg ? 'var(--bad)' : 'var(--good)'}">${hg ? fmt(gap, 0) : '0'} mm</div><div class="k">gap in the upper surface</div></div>
        <div class="stat"><div class="v" style="color:${hg ? 'var(--ink)' : ok ? 'var(--good)' : 'var(--bad)'}">${hg ? '0 (rigid)' : fmt(m.eps * 100, 2) + '%'}</div><div class="k">peak skin strain (allow ${fmt(EAL * 100, 1)}%)</div></div>
        <div class="stat"><div class="v">${hg ? '≈ 6' : '0'}</div><div class="k">moving joints at the flap</div></div></div>
        <div class="kv">${hg ? `<span>Parts that move against each other</span><b>flap, 3 hinge fittings, actuator rod ends, seals</b>
          <span>Over life</span><b>bearing wear, play, lubrication, seal replacement</b>`
          : `<span>Skin radius R</span><b>${Number.isFinite(m.R) ? fmt(m.R, 0) + ' mm' : '∞'} over ${Math.round(st.q * LFmm)} mm of chord (turning ${fmt(Math.abs(m.phi) * 180 / Math.PI, 1)}°)</b>
          <span>Strain ε = t/(2R)</span><b>${fmt(TS, 1)} mm / (2 × ${Number.isFinite(m.R) ? fmt(m.R, 0) : '∞'} mm) = ${fmt(m.eps * 100, 3)}%</b>
          <span>Joints in the surface</span><b>none: one continuous skin, the actuator drives internal compliant ribs</b>`}</div>
        <div class="goal ${goal ? 'done' : ''}"><span class="g"></span><span>Goal: +30° of flap with no gap, no slope break and the skin strain below ${fmt(EAL * 100, 1)}%.</span></div>
        <div class="sub">1 m chord section, 300 mm flap, 1.5 mm skin, allowable strain 0.5%: representative. Aerodynamic effects are described qualitatively.</div>`;
      ctx.banner(kind === 'good' ? '✓ ' + title : title, kind);
    }
    render();
    ctx.frame([-0.5, 5.2, 13], [-0.6, 2.6, 0]);
    ctx.hint('Drag to orbit · the compliant trailing edge is shown cut away so you can see its internal ribs');

    let lastD = null, lastQ = null, lastMode = null;
    return {
      update(t, dt) {
        dShow = lerp(dShow, st.d, 1 - Math.exp(-dt * 6));
        if (Math.abs(dShow - st.d) < 0.01) dShow = st.d;
        const hg = st.mode === 'hinged', dR = rad(dShow);
        if (!dirty && lastD === dShow && lastQ === st.q && lastMode === st.mode) return;
        dirty = false; lastD = dShow; lastQ = st.q; lastMode = st.mode;
        let tx, ty;
        if (hg) {
          flap.rotation.z = -dR;
          const ex = wx(1) - HX, ey = wy(0) - HY, c = Math.cos(-dR), s = Math.sin(-dR); tx = HX + c * ex - s * ey; ty = HY + s * ex + c * ey;
          const fx = HX + HF * Math.sin(dR), fy = HY + HF * Math.cos(dR), g = gapAt(dR);
          lMid.visible = true; setCol(lMid, `gap ${fmt(g, 0)} mm`, '#b91c1c'); lMid.position.set((fx + WU.x) / 2, (fy + WU.y) / 2, Z);
          setCol(lSlope, `slope break ${fmt(Math.abs(dShow), 0)}°`, Math.abs(dShow) >= 0.5 ? '#b91c1c' : '#334155'); lSlope.position.copy(WU);
          G3.setLabel(lJoint, 'hinge: friction, wear'); lJoint.position.set(HX, HY, Z + 0.15);
        } else {
          const m = morph(dR, st.q); setSkin(); tx = UX[NF]; ty = UY[NF];
          const k = Math.max(1, Math.round(NF * st.q / 2));
          setCol(lMid, `skin strain ${fmt(m.eps * 100, 2)}%`, m.eps <= EAL ? '#047857' : '#b91c1c'); lMid.position.set(UX[k], UY[k], Z);
          setCol(lSlope, 'smooth: no slope break', '#047857'); lSlope.position.copy(WU);
          G3.setLabel(lJoint, 'drive link to compliant ribs'); lJoint.position.set((CX[0] + LX[6]) / 2, (CY[0] + LY[6]) / 2, Z - 0.08);
        }
        const cp = chordL.geometry.attributes.position; cp.setXYZ(1, tx, ty, Z + 0.03); cp.needsUpdate = true; chordL.geometry.computeBoundingSphere();
        G3.setLabel(lTE, `δ ${dShow > 0 ? '+' : ''}${fmt(dShow, 0)}°`); lTE.position.set(tx, ty, Z);
      }
    };
  };

  /* =====================================================================
     Offline animated diagrams (SMIL) for the practice cards
     ===================================================================== */
  const open = '<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="11">';
  const rep = (d) => `dur="${d}" repeatCount="indefinite"`;
  const SVG_DIST = open + `<text x="80" y="18" text-anchor="middle" font-weight="700" fill="#dc2626">notch hinge</text><text x="240" y="18" text-anchor="middle" font-weight="700" fill="#059669">distributed compliance</text>
<rect x="14" y="40" width="22" height="44" rx="2" fill="#64748b"/>
<g><animateTransform attributeName="transform" type="rotate" values="0 40 62;12 40 62;0 40 62" ${rep('2.4s')}/><rect x="44" y="57" width="104" height="10" rx="2" fill="#5b8def"/><rect x="138" y="67" width="10" height="10" fill="#93b4f5"/></g>
<rect x="36" y="60" width="9" height="4" fill="#ef4444"/>
<circle cx="40" cy="62" r="8" fill="none" stroke="#ef4444" stroke-width="2" opacity="0"><animate attributeName="opacity" values="0;1;0" ${rep('2.4s')}/></circle>
<text x="80" y="118" text-anchor="middle" fill="#64748b">all the bending in 1–2 mm</text><text x="80" y="134" text-anchor="middle" fill="#b91c1c" font-weight="600">high peak strain, short life</text>
<rect x="174" y="40" width="22" height="44" rx="2" fill="#64748b"/>
<path d="M196 62 Q224 62 252 62" fill="none" stroke="#22c55e" stroke-width="3"><animate attributeName="d" values="M196 62 Q224 62 252 62;M196 62 Q224 62 251 70.5;M196 62 Q224 62 252 62" ${rep('2.4s')}/></path>
<path d="M252 62 L304 62" fill="none" stroke="#5b8def" stroke-width="10"><animate attributeName="d" values="M252 62 L304 62;M251 70.5 L300.6 86;M252 62 L304 62" ${rep('2.4s')}/></path>
<text x="240" y="118" text-anchor="middle" fill="#64748b">same jaw motion, spread out</text><text x="240" y="134" text-anchor="middle" fill="#059669" font-weight="600">low strain, more range and life</text></svg>`;
  const SVG_BLOCKS = open + `<text x="160" y="16" text-anchor="middle" font-weight="700" fill="#0f172a">Bridge amplifier: gain ≈ cot α</text>
<polyline points="100,75 150,45 170,45 220,75" fill="none" stroke="#5b8def" stroke-width="4" stroke-linejoin="round"><animate attributeName="points" values="100,75 150,45 170,45 220,75;94,75 150,55 170,55 226,75;100,75 150,45 170,45 220,75" ${rep('2.2s')}/></polyline>
<polyline points="100,75 150,105 170,105 220,75" fill="none" stroke="#5b8def" stroke-width="4" stroke-linejoin="round"><animate attributeName="points" values="100,75 150,105 170,105 220,75;94,75 150,95 170,95 226,75;100,75 150,105 170,105 220,75" ${rep('2.2s')}/></polyline>
<rect x="105" y="70" width="110" height="10" rx="2" fill="#ea580c"><animate attributeName="x" values="105;99;105" ${rep('2.2s')}/><animate attributeName="width" values="110;122;110" ${rep('2.2s')}/></rect>
<rect x="95" y="68" width="10" height="14" fill="#334155"><animate attributeName="x" values="95;89;95" ${rep('2.2s')}/></rect><rect x="215" y="68" width="10" height="14" fill="#334155"><animate attributeName="x" values="215;221;215" ${rep('2.2s')}/></rect>
<g><animateTransform attributeName="transform" type="translate" values="0 0;0 10;0 0" ${rep('2.2s')}/><ellipse cx="160" cy="45" rx="14" ry="5" fill="#8b5cf6" fill-opacity="0.15" stroke="#7c3aed"/><path d="M160 22 V38" stroke="#0d9488" stroke-width="2.5"/><path d="M155 36 L160 43 L165 36 Z" fill="#0d9488"/></g>
<text x="128" y="68" fill="#334155">α</text><text x="160" y="93" text-anchor="middle" fill="#c2410c" font-weight="600">piezo</text>
<text x="314" y="40" text-anchor="end" fill="#6d28d9">ellipse: soft</text><text x="314" y="53" text-anchor="end" fill="#6d28d9">sideways: guide it</text>
<text x="160" y="134" text-anchor="middle" fill="#64748b">the stack pushes the ends apart, the bridge flattens:</text><text x="160" y="147" text-anchor="middle" fill="#334155" font-weight="600">top and bottom move in, ≈ cot α times as far</text></svg>`;
  const SVG_FLAP = open + `<text x="12" y="18" font-weight="700" fill="#dc2626">hinged flap: gap + kink</text>
<path d="M20 45 Q24 31 70 30 L190 35 L190 53 L70 57 Q24 58 20 45 Z" fill="#d5dde6" stroke="#64748b"/>
<g><animateTransform attributeName="transform" type="rotate" values="0 193 53;20 193 53;0 193 53" ${rep('3s')}/><path d="M193 35 L290 44 L193 53 Z" fill="#93b4f5" stroke="#64748b"/></g>
<circle cx="193" cy="53" r="3" fill="#ef4444"/>
<text x="12" y="84" font-weight="700" fill="#059669">compliant trailing edge: seamless</text>
<path d="M20 112 Q24 98 70 97 L190 102 Q240 106 290 111 Q240 115 190 120 L70 124 Q24 125 20 112 Z" fill="#d5dde6" stroke="#64748b"><animate attributeName="d" values="M20 112 Q24 98 70 97 L190 102 Q240 106 290 111 Q240 115 190 120 L70 124 Q24 125 20 112 Z;M20 112 Q24 98 70 97 L190 102 Q245 107 284 134 Q240 116 190 120 L70 124 Q24 125 20 112 Z;M20 112 Q24 98 70 97 L190 102 Q240 106 290 111 Q240 115 190 120 L70 124 Q24 125 20 112 Z" ${rep('3s')}/></path>
<text x="160" y="146" text-anchor="middle" fill="#64748b">−2° to +30°, flight-tested by NASA and AFRL (ACTE)</text></svg>`;

  /* =====================================================================
     Lessons and practice cards
     ===================================================================== */
  LESSONS.push({ id: 'cmdist', ch: 'flex', title: 'Notch hinges vs distributed compliance', blurb: 'Spread the bending out: more range, lower stress, longer life.',
    take: 'Spread the strain: for the same jaw motion, long flexible segments see a fraction of a notch hinge\'s peak stress, so they give more range and longer life.',
    scene: 'cmdist',
    idea: 'A <b>compliant mechanism</b> moves by bending instead of sliding in joints: no backlash, friction, wear or assembly. Put all the bending in a short <b>notch hinge</b> and the strain piles up there; spread it along <b>long flexible segments</b> (distributed compliance) and the same motion costs far less stress.',
    real: 'Prof. Sridhar Kota\'s Compliant Systems Design Lab at the University of Michigan made distributed compliance a design method: one-piece grippers, clips and staplers, and flexure mechanisms that run for millions of cycles. Polypropylene living hinges are the lumped extreme and only survive because that plastic is unusually fatigue-tough.',
    tries: ['At the start the jaws hang on 2 mm <b>notch hinges</b>: the necks glow red at about 48 MPa, above the 25 MPa fatigue limit. The jaw swings in a clean arc about the notch.',
      'Drag <b>Compliance: lumped ↔ distributed</b> to the right. The jaw still closes 5 mm, but the peak stress falls about 8× and the <b>max safe jaw stroke</b> grows past 20 mm.',
      'Watch the purple <b>effective pivot</b>. With a 32 mm segment it sits about 12 mm out from the root and drifts a little during the stroke. This is the price of distributed compliance: the centre of rotation is less sharply defined.',
      'Set <b>Segment thickness t</b> to 2 mm. The notch hinge now yields, but the distributed design is still safe. Spreading the strain lets you use thicker members that carry more load.',
      'Raise the <b>Jaw stroke</b> to 7 mm and read the chart: stress grows in proportion to the stroke, but the long segments stay under the fatigue line.'],
    deeper: 'A segment of length l bent through θ with uniform curvature has surface stress <span class="eq">σ = E·t·θ/(2l)</span>, rotational stiffness <span class="eq">k = EI/l</span> and strain energy <span class="eq">U = ½(EI/l)θ²</span>. Here the pads push square to the arm at D = 40 mm from the root, so the moment falls along the segment, <span class="eq">M = F(D − s)</span>, and the root stress is the uniform value × <span class="eq">D/(D − l/2)</span>. The jaw stroke δ is held fixed, so <span class="eq">F = δ·EI/G</span> with <span class="eq">G = Dl²/2 − l³/6 + (Dl − l²/2)(L − l)</span>. The effective pivot is the arm\'s instantaneous centre of rotation, taken from the beam solution. Kota and Ananthasuresh (1995) argued for distributing compliance through the mechanism instead of lumping it in hinges; a 2013 <i>Journal of Mechanical Design</i> paper proposed a metric of how evenly the strain energy is spread. The "spread over ≈ x mm" readout is a simple version of that idea: <span class="eq">∫M²ds / M²max</span>. Small-deflection beam theory; acetal properties are representative.' });

  LESSONS.push({ id: 'cmblocks', ch: 'flex', title: 'Designing with compliant building blocks', blurb: 'Levers, bridges and inverters: pick by direction and gain.',
    take: 'Pick building blocks by the direction and gain you need, and read the output compliance ellipse to see where the output is soft.',
    scene: 'cmblocks',
    idea: 'Kota\'s group builds compliant mechanisms from <b>building blocks</b> whose behaviour is summed up by a few vectors and a <b>compliance ellipse</b>. A <b>lever</b> amplifies, a <b>bridge</b> amplifies by about cot α and turns the motion through 90°, and an <b>inverter</b> reverses it. Chain blocks and their gains multiply.',
    real: 'A piezo stack gives a large force but only tens of µm of stroke, so nanopositioners, piezo valves and optical mounts add a flexure bridge or lever amplifier (amplified piezo actuators often use an elliptical steel shell as the bridge). The same blocks appear in MEMS grippers and sensors etched from silicon.',
    tries: ['The default is a <b>Bridge amplifier</b> at α = 10°. The stack extends about 30 µm and the top moves down several times as far, at right angles (ideal cot 10° = 5.7). But the purple ellipse lies <b>across</b> the motion: held only at its base, the top sways sideways easily, so a real stage adds a guide.',
      'Drag <b>Bridge flexure angle α</b> down to 6°. The gain rises (cot 6° ≈ 9.5), but the output stiffness falls with the square of the gain.',
      'Pick <b>Inverter</b>. The output now moves opposite to the input (a negative geometric advantage): the block that turns a push into a pull.',
      'Pick <b>Bridge + lever</b>. The gains multiply (ideal cot α · b/a ≈ 28), and the status warns that the output has gone soft. Big gain always costs output stiffness and blocked force.',
      'On the <b>Lever</b>, change <b>Lever output arm b</b> and compare the real geometric advantage with the ideal b/a: the hinges and the coupling blade give a little.'],
    deeper: 'Each block is solved as a 2D frame. The hinges are 2 mm × 0.5 mm steel beams, the links are 6 mm thick, a 0.8 mm blade couples blocks, and the stack is a 50 N/µm spring that expands 30 µm. Geometric advantage <span class="eq">GA = δout/δin</span>; the ideal values are <span class="eq">b/a</span> for a lever and <span class="eq">cot α</span> for a bridge (each half of the stack stroke, δ/2, lowers each link by (δ/2)·cot α, and the top and bottom halves add). With the stack holding, unit forces at the output give the 2×2 compliance matrix <span class="eq">C</span>. Its eigenvectors are the axes of the <b>compliance ellipse</b>, and the long axis is the soft direction. Along the motion <span class="eq">C ≈ GA²/k_stack + hinge terms</span>, so gain is paid for in stiffness: blocked force ≈ stroke × output stiffness. Krishnan, Kim and Kota (<i>Mechanical Sciences</i>, 2012) describe building blocks by compliance ellipses and vectors and assemble them to meet a motion specification. Linear small-deflection analysis; all values are representative.' });

  LESSONS.push({ id: 'cmflap', ch: 'flex', title: 'Challenge: a flap with no hinges', blurb: 'Change camber with one seamless, flexing surface.',
    take: 'Designing the compliance into the structure removes the gaps, joints and wear of a hinged flap, provided the bending is spread out enough to keep the skin strain low.',
    scene: 'cmflap',
    idea: 'A conventional flap is a rigid surface on <b>hinges</b>, so it leaves a <b>gap</b> and a <b>slope break</b> at the hinge line. A <b>compliant morphing trailing edge</b>, like FlexSys\'s <b>FlexFoil</b>, bends the camber smoothly instead. Your challenge: reach +30° with no gap, no kink and the skin strain under its limit.',
    real: 'FlexSys (founded by Prof. Kota) and the Air Force Research Laboratory flight-tested FlexFoil as the Adaptive Compliant Trailing Edge (ACTE) on NASA Armstrong\'s Gulfstream III testbed from 2014. Seamless compliant surfaces replaced its Fowler flaps and were flown at settings from −2° up to +30°.',
    tries: ['Start with the <b>Hinged flap</b> at +20°. The upper surface kinks by the full 20°, and a slot of about 30 mm opens above the hinge.',
      'Switch to <b>Compliant morphing</b>. The same 20° is now a smooth curve: slope break and gap both read 0, and the skin strain is under 0.2%.',
      'Push <b>Flap deflection δ</b> to +30°. It stays seamless, at about 0.26% strain against the 0.5% allowable, and the goal ticks.',
      'Now squeeze <b>Bending spread</b> below about 30%. All the turning crowds into a short length, R shrinks and the skin overstrains: the notch-hinge study again, on a wing.',
      'Try −2°. The compliant edge reflexes up just as smoothly, the bottom of the range flown on the Gulfstream III.'],
    deeper: 'Model: a 1 m NACA 2412 section with the aft 300 mm as the flap. The hinged flap turns rigidly about a hinge on its lower skin, so the upper-surface slot is about <span class="eq">g₀ + h·sin δ</span> (h = local thickness, g₀ = 4 mm seam) and the slope breaks by δ. The compliant edge bends its camber line with uniform curvature over the front fraction q of the flap. For the same flap-chord angle δ the total turning is <span class="eq">φ = δ/(1 − q/2)</span>, the radius is <span class="eq">R = qL/φ</span> and the skin bending strain is <span class="eq">ε = t/(2R)</span>. Thickness is kept normal to the camber line here; a real design must also let the upper and lower skins shorten and lengthen relative to each other, which its internal compliant structure is tailored to do with distributed strain. In the ACTE experiment (NASA Armstrong, AFRL and FlexSys, 2014–2015) the aims were better aerodynamic efficiency and less airframe noise from the flaps. Aerodynamics here is qualitative only; the skin values are representative.' });

  Object.assign(PRACTICE, {
    cmdist: { title: 'Compliant grippers, clips and snap-fits',
      how: 'One-piece plastic grippers, clips, snap-fits and flexure pivots get their motion from bending. Following Kota, designers spread the bending over long, gently curved segments instead of one thin neck, so the same part takes a bigger stroke and survives many more cycles.',
      steps: ['Decide the output motion (jaw stroke, snap deflection) and how many cycles it must survive.',
        'Estimate the strain: ε ≈ t·θ/(2l) for a segment of length l turning through θ. Keep the peak well below the material\'s fatigue strain.',
        'If one hinge is overstrained, lengthen it, taper it, or split the rotation over several segments (distributed compliance).',
        'Check the side effects: a long segment shifts the pivot and is softer in other directions. Add stiffness where precision matters, then test a printed or moulded prototype.'],
      svg: SVG_DIST, svgCap: 'Same jaw motion: the notch hinge concentrates the strain, the long segment spreads it.' },
    cmblocks: { title: 'Piezo amplifiers and MEMS flexure stages',
      how: 'Piezo stacks are stiff and strong but move only tens of µm, so precision stages, valves and optical mounts multiply the stroke with flexure bridges or levers, and MEMS grippers do the same in etched silicon. Kota\'s building-block method picks and chains such blocks by their gain and compliance ellipses.',
      steps: ['Write down the output you need: stroke, its direction relative to the input, and the force or stiffness it must hold.',
        'Pick blocks: a lever for gain in the same direction, a bridge for ≈ cot α gain at 90°, an inverter to reverse. Chain them so the gains multiply.',
        'Check the cost of gain: output stiffness ≈ k_stack / GA², and the stack loses stroke pushing against the mechanism\'s input stiffness.',
        'Draw the output compliance ellipse. If it is soft in a direction that will be loaded, add a guide (parallel blades) or change the block.'],
      svg: SVG_BLOCKS, svgCap: 'Bridge amplifier: the stack pushes the ends apart and the top and bottom move in, ≈ cot α times as far.',
      photos: [{ f: 'Pressure actuated compliant mechanism.gif', cap: 'Design evolution of a pressure-actuated compliant mechanism: material ends up only where the motion needs it.', by: 'Auserchoice', lic: 'CC BY-SA 4.0', licUrl: 'https://creativecommons.org/licenses/by-sa/4.0/' }] },
    cmflap: { title: 'FlexFoil: the Adaptive Compliant Trailing Edge',
      how: 'FlexSys built FlexFoil, a seamless trailing edge whose internal compliant structure bends the skin to change camber. NASA Armstrong and AFRL flew it as ACTE on a Gulfstream III in place of the Fowler flaps, at settings from −2° to +30°. The same idea is being applied to other wings and to rotor and wind-turbine blades.',
      steps: ['Specify the shape change (camber, deflection range) and the air loads the surface must carry.',
        'Design the skin and the internal structure as one compliant system, and spread the bending along the chord so the skin strain ε = t/(2R) stays below its fatigue allowable.',
        'Drive it with actuators inside the wing: no hinges, tracks or gaps in the surface.',
        'Prove it on the ground (fatigue, loads, temperature), then in flight.'],
      svg: SVG_FLAP, svgCap: 'A hinged flap opens a gap and a kink; the compliant trailing edge bends smoothly.',
      photos: [{ f: 'FlexFoil-Flight-Test.jpg', cap: 'NASA\'s Gulfstream III testbed on an ACTE flight, its flaps replaced by seamless FlexFoil surfaces (November 2014).', by: 'NASA/Ken Ulbrich', lic: 'Public domain (NASA)' }] }
  });
})();
