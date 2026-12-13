/* @file lessons-linkage.js
   Chapter "Linkages & mechanisms", after the teaching of Prof. Anurag Purwar (Stony Brook University,
   Design Intelligence Lab, creator of the MotionGen app): the four-bar linkage, three-pose motion
   synthesis, and a crank-driven walking leg.
   Mechanisms are drawn in the XY plane. 1 unit = 20 mm (representative desktop-robot scale). */
(function () {
  'use strict';
  const TAU = Math.PI * 2, D2R = Math.PI / 180, R2D = 180 / Math.PI, UMM = 20;
  const mm = (u, d) => fmt(u * UMM, d || 0) + ' mm';
  const modP = (x, P) => { const r = x % P; return r < 0 ? r + P : r; };
  const wrapPi = (x) => modP(x + Math.PI, TAU) - Math.PI;
  const rd = (r) => Math.round(r * R2D);

  if (typeof CHAPTERS !== 'undefined' && !CHAPTERS.some((c) => c.id === 'links'))
    CHAPTERS.push({ id: 'links', title: (CHAPTERS.length + 1) + ' · Linkages & mechanisms', sub: 'Four-bars, motion synthesis and walking legs', color: '#0d9488' });

  /* ---------------- shared four-bar kinematics ---------------- */
  // Input pivot (gx1,gy1), output pivot (gx2,gy2); input link a, coupler b (A→B), output link c.
  // th = absolute input angle, sg = assembly branch (+1 / −1). Writes o.ax, o.ay, o.bx, o.by.
  // B is where the circle of radius b about A meets the circle of radius c about the output pivot.
  function solve(gx1, gy1, gx2, gy2, a, b, c, th, sg, o) {
    const ax = gx1 + a * Math.cos(th), ay = gy1 + a * Math.sin(th);
    o.ax = ax; o.ay = ay;
    const dx = gx2 - ax, dy = gy2 - ay, D = Math.hypot(dx, dy);
    if (D < 1e-9) return (o.ok = false);
    const al = (b * b - c * c + D * D) / (2 * D);
    let h2 = b * b - al * al;
    if (h2 < 0) { if (h2 < -1e-6 * (b * b + 1)) return (o.ok = false); h2 = 0; }
    const hh = Math.sqrt(h2), ux = dx / D, uy = dy / D;
    o.bx = ax + al * ux - sg * hh * uy; o.by = ay + al * uy + sg * hh * ux;
    return (o.ok = true);
  }
  // Input range relative to the ground line (angle measured from input pivot → output pivot).
  // D² = a² + d² − 2ad·cosθ must stay within [(b−c)², (b+c)²].
  function inRange(a, b, c, d) {
    const E = 1e-9, cU = (a * a + d * d - (b + c) * (b + c)) / (2 * a * d), cL = (a * a + d * d - (b - c) * (b - c)) / (2 * a * d);
    if (cU > 1 + E || cL < -1 - E || cU > cL + E) return { ok: false };
    const up = cU > -1 + E, low = cL < 1 - E;
    if (!up && !low) return { ok: true, full: true };
    const tU = up ? Math.acos(clamp(cU, -1, 1)) : Math.PI, tL = low ? Math.acos(clamp(cL, -1, 1)) : 0, e = 1e-6;
    let r;
    if (!low) r = { lo: -tU + e, hi: tU - e, two: false, thru: 0 };                // rocks through 0°
    else if (!up) r = { lo: tL + e, hi: TAU - tL - e, two: false, thru: Math.PI }; // rocks through 180°
    else r = { lo: tL + e, hi: tU - e, two: true, thru: null };                    // two separate circuits (mirror: −hi…−lo)
    r.hi = Math.max(r.lo, r.hi); r.ok = true; r.full = false;
    return r;
  }
  // Drive along one circuit. full → s is the input angle; rocking → s ∈ [0,2): the input eases to a stop at
  // each dead point and the branch flips there, so the linkage passes smoothly through the toggle.
  function drive(R, s, sg0, o) {
    if (R.full) { o.th = s; o.sg = sg0; return o; }
    const sm = modP(s, 2);
    o.th = R.lo + (R.hi - R.lo) * (1 - Math.cos(Math.PI * sm)) / 2; o.sg = sm < 1 ? sg0 : -sg0; return o;
  }
  // transmission angle μ: the angle at B between the coupler (B→A) and the output link (B→pivot)
  function muAt(ax, ay, bx, by, gx, gy, b, c) { return Math.acos(clamp(((ax - bx) * (gx - bx) + (ay - by) * (gy - by)) / (b * c), -1, 1)); }
  const GNAME = { cr: 'Crank-rocker', dc: 'Double-crank (drag link)', rc: 'Rocker-crank', dr: 'Grashof double-rocker', non: 'Non-Grashof triple-rocker', change: 'Change point' };
  function grashof(a, b, c, d) {
    const L = [d, a, c, b]; let si = 0, li = 0;
    for (let i = 1; i < 4; i++) { if (L[i] < L[si] - 1e-9) si = i; if (L[i] > L[li] + 1e-9) li = i; }
    const s = L[si], l = L[li], pq = a + b + c + d - s - l, g = s + l - pq;
    let kind;
    if (Math.abs(g) < 1e-6 * (l + 1)) kind = 'change'; else if (g > 0) kind = 'non'; else kind = ['dc', 'cr', 'rc', 'dr'][si];
    return { s, l, pq, g, kind, label: GNAME[kind] };
  }
  // body pose {x, y, p} of a coupler with moving pivots m (local) driven by design des at input angle alDeg
  function poseFwd(des, m, alDeg, sg) {
    const bL = Math.hypot(m[1][0] - m[0][0], m[1][1] - m[0][1]), o = {};
    solve(des.g1[0], des.g1[1], des.g2[0], des.g2[1], des.a, bL, des.c, alDeg * D2R, sg, o);
    const p = wrapPi(Math.atan2(o.by - o.ay, o.bx - o.ax) - Math.atan2(m[1][1] - m[0][1], m[1][0] - m[0][0])), cs = Math.cos(p), sn = Math.sin(p);
    return { x: o.ax - (cs * m[0][0] - sn * m[0][1]), y: o.ay - (sn * m[0][0] + cs * m[0][1]), p };
  }

  /* ---------------- shared 3D helpers ---------------- */
  function setLab(l, text, color) { if (color && l.userData.o && l.userData.o.color !== color) { l.userData.o.color = color; l.userData.text = null; } G3.setLabel(l, text); }
  // pre-allocated polyline (n points); update with setPoly, never recreated
  function polyLine(n, color, dashed) {
    const geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(n * 3), 3));
    const mat = dashed ? new THREE.LineDashedMaterial({ color, dashSize: 0.16, gapSize: 0.11, transparent: true, opacity: 0.9 }) : new THREE.LineBasicMaterial({ color });
    const l = new THREE.Line(geo, mat); l.frustumCulled = false; l.userData.n = n; l.userData.dashed = !!dashed; return l;
  }
  function setPoly(l, pts, count) {
    const arr = l.geometry.attributes.position.array, n = Math.min(count, l.userData.n);
    for (let i = 0; i < n * 3; i++) arr[i] = pts[i];
    for (let i = n * 3; i < arr.length; i++) arr[i] = pts[(n - 1) * 3 + (i % 3)]; // park unused points on the last one
    l.geometry.attributes.position.needsUpdate = true; l.geometry.setDrawRange(0, n);
    if (l.userData.dashed) l.computeLineDistances();
  }
  function frameBox(ctx, x0, x1, y0, y1) {
    const cx = (x0 + x1) / 2, cy = (y0 + y1) / 2, w = Math.max(2, x1 - x0), hh = Math.max(2, y1 - y0);
    const dist = Math.max(1.374 * hh, 0.95 * w) * 1.18 + 1.5;
    ctx.frame([cx + dist * 0.2, cy + dist * 0.16, dist], [cx, cy, 0]);
  }

  /* =====================================================================
     1 · The four-bar linkage
     ===================================================================== */
  SCENES.fourbar = function (ctx) {
    const Wd = new THREE.Group(); ctx.root.add(Wd); Wd.add(G3.floor(0, 40));
    const Mg = new THREE.Group(); Wd.add(Mg); // mechanism, lifted so every configuration clears the floor
    const PRE = {
      cr: { d: 4, a: 1.5, b: 3.5, c: 3, pu: 1.75, pv: 1.5 },
      dc: { d: 1.4, a: 3.6, b: 3, c: 3, pu: 1.5, pv: 1 },
      dr: { d: 4, a: 3, b: 2.5, c: 3, pu: 1.25, pv: 1 },
      cheb: { d: 2, a: 1, b: 2.5, c: 2.5, pu: 5, pv: 0 }
    };
    // planes: crank ZL, coupler ZC, rocker ZR, so links that cross never share a plane
    const st = Object.assign({ run: true }, PRE.cr), N = 240, ZL = 0.32, ZC = 0.64, ZR = 0.96, ZP = (ZL + ZC) / 2, ZQ = (ZC + ZR) / 2;
    const ped = [G3.box(0.8, 1, 0.7, COL.anchor), G3.box(0.8, 1, 0.7, COL.anchor)], gLink = G3.rod(0.07, COL.anchor);
    const fpin = [G3.cyl(0.17, 0.76, COL.dark, 'z'), G3.cyl(0.17, 1.4, COL.dark, 'z')]; // each ground pin ends just past its own link
    const crank = G3.rod(0.13, COL.rot), rocker = G3.rod(0.13, COL.trans), coup = G3.rod(0.13, COL.body);
    const tri1 = G3.rod(0.07, COL.body2), tri2 = G3.rod(0.07, COL.body2), dotP = G3.sphere(0.17, COL.load);
    const pinA = G3.cyl(0.12, 0.56, COL.steel, 'z'), pinB = G3.cyl(0.12, 0.56, COL.steel, 'z');
    const trace = polyLine(N + 1, COL.load), arc = polyLine(25, COL.good), gap = polyLine(2, COL.hot, true);
    const togs = [polyLine(4, 0x64748b, true), polyLine(4, 0x64748b, true)];
    Mg.add(ped[0], ped[1], gLink, fpin[0], fpin[1], crank, rocker, coup, tri1, tri2, dotP, pinA, pinB, trace, arc, gap, togs[0], togs[1]);
    const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.28 }, o)); Mg.add(l); return l; };
    const lIn = lab({ color: '#6d28d9' }), lOut = lab({ color: '#0f766e' }), lMu = lab({}), lP = lab({ color: '#be123c' }), lTog = lab({ color: '#475569', size: 0.24 });

    const segP = ctx.ui.seg('Preset', [{ id: 'cr', label: 'Crank-rocker' }, { id: 'dc', label: 'Double-crank' }, { id: 'dr', label: 'Double-rocker' }, { id: 'cheb', label: 'Chebyshev straight-line' }], 'cr', (v) => preset(v));
    const secL = ctx.ui.section('Link lengths (1 grid square = 10 mm)'), secC = ctx.ui.section('Coupler point'), sl = {};
    const mk = (key, label, min, max, parent) => { sl[key] = ctx.ui.slider({ label, min, max, step: 0.05, value: st[key], fmt: (v) => mm(v) }, (v) => { st[key] = v; segP.set(''); render(); }, parent); };
    mk('d', 'Ground (fixed pivots apart)', 1, 7, secL); mk('a', 'Crank (input)', 0.5, 5, secL); mk('b', 'Coupler', 0.5, 7, secL); mk('c', 'Rocker (output)', 0.5, 7, secL);
    mk('pu', 'Along the coupler from the crank pin', -3, 8, secC); mk('pv', 'Offset to the side', -4, 4, secC);
    ctx.ui.seg('Motion', [{ id: 'run', label: 'Run' }, { id: 'pause', label: 'Pause' }], 'run', (v) => { st.run = v === 'run'; });
    const out = ctx.ui.out();

    const Ax = new Float64Array(N + 1), Ay = new Float64Array(N + 1), Bx = new Float64Array(N + 1), By = new Float64Array(N + 1);
    const Px = new Float64Array(N + 1), Py = new Float64Array(N + 1), Mu = new Float64Array(N + 1);
    const o = {}, dv = {}, cp = {};
    let R = null, G = null, s = 0, curTh = 0, wasFull = null, ext = null;
    function cpt(ax, ay, bx, by, res) { const ex = (bx - ax) / st.b, ey = (by - ay) / st.b; res.px = ax + st.pu * ex - st.pv * ey; res.py = ay + st.pu * ey + st.pv * ex; return res; }

    function render() {
      const { a, b, c, d } = st, x1 = -d / 2, x2 = d / 2;
      R = inRange(a, b, c, d); G = grashof(a, b, c, d);
      if (R.ok) { if (wasFull !== null && wasFull !== R.full) s = R.full ? modP(curTh, TAU) : 0.5; wasFull = R.full; }
      let x0 = Math.min(x1, x2) - 0.5, xx = Math.max(x1, x2) + 0.5, y0 = 0, y1 = 0, muMin = Math.PI, muMax = 0;
      let pxMin = Infinity, pxMax = -Infinity, pyMin = Infinity, pyMax = -Infinity, oMin = 0, oMax = 0, outFull = false, qr = 0;
      const tg = [];
      if (R.ok) {
        const pos = trace.geometry.attributes.position.array;
        for (let k = 0; k <= N; k++) {
          drive(R, R.full ? k / N * TAU : k / N * 2, 1, dv);
          if (solve(x1, 0, x2, 0, a, b, c, dv.th, dv.sg, o)) {
            cpt(o.ax, o.ay, o.bx, o.by, cp);
            Ax[k] = o.ax; Ay[k] = o.ay; Bx[k] = o.bx; By[k] = o.by; Px[k] = cp.px; Py[k] = cp.py; Mu[k] = muAt(o.ax, o.ay, o.bx, o.by, x2, 0, b, c);
          } else { const j = Math.max(0, k - 1); Ax[k] = Ax[j]; Ay[k] = Ay[j]; Bx[k] = Bx[j]; By[k] = By[j]; Px[k] = Px[j]; Py[k] = Py[j]; Mu[k] = Mu[j]; }
          pos[3 * k] = Px[k]; pos[3 * k + 1] = Py[k]; pos[3 * k + 2] = ZC;
          x0 = Math.min(x0, Ax[k], Bx[k], Px[k]); xx = Math.max(xx, Ax[k], Bx[k], Px[k]);
          y0 = Math.min(y0, Ay[k], By[k], Py[k]); y1 = Math.max(y1, Ay[k], By[k], Py[k]);
          pxMin = Math.min(pxMin, Px[k]); pxMax = Math.max(pxMax, Px[k]); pyMin = Math.min(pyMin, Py[k]); pyMax = Math.max(pyMax, Py[k]);
          muMin = Math.min(muMin, Mu[k]); muMax = Math.max(muMax, Mu[k]);
        }
        trace.geometry.attributes.position.needsUpdate = true; trace.geometry.setDrawRange(0, N + 1);
        // output angle over one cycle: does it turn fully, or swing?
        const ang = (k) => Math.atan2(By[k], Bx[k] - x2);
        let acc = 0;
        for (let k = 1; k <= N; k++) { acc += wrapPi(ang(k) - ang(k - 1)); oMin = Math.min(oMin, acc); oMax = Math.max(oMax, acc); }
        outFull = Math.abs(acc) > Math.PI;
        if (R.full) { // toggles: the rocker reverses where crank and coupler line up (its angle is extreme)
          for (let k = 0; k < N && tg.length < 2; k++) {
            const d1 = wrapPi(ang(k) - ang((k + N - 1) % N)), d2 = wrapPi(ang((k + 1) % N) - ang(k));
            if ((d1 > 0 && d2 <= 0) || (d1 < 0 && d2 >= 0)) tg.push(k);
          }
          if (tg.length === 2 && !outFull) { const f = (tg[1] - tg[0]) / N; qr = Math.max(f, 1 - f) / Math.max(1e-6, Math.min(f, 1 - f)); }
        } else tg.push(0, N / 2); // rocking input: dead points at both ends of its swing
      }
      // visibility
      coup.visible = tri1.visible = tri2.visible = dotP.visible = trace.visible = arc.visible = lP.visible = R.ok;
      gap.visible = !R.ok;
      togs.forEach((l, i) => {
        const k = tg[i]; l.visible = R.ok && k !== undefined;
        if (l.visible) setPoly(l, [x1, 0, ZC + 0.02, Ax[k], Ay[k], ZC + 0.02, Bx[k], By[k], ZC + 0.02, x2, 0, ZC + 0.02], 4);
      });
      lTog.visible = R.ok && tg.length > 0;
      if (lTog.visible) { const k = tg[0]; lTog.position.set(R.full ? Ax[k] : Bx[k], R.full ? Ay[k] : By[k], ZC); setLab(lTog, R.full ? 'toggle: rocker reverses' : 'dead point: input reverses'); }
      if (!R.ok) { // cannot close the loop: crank up, rocker pointing at the crank pin, and the gap shown dashed
        const ax = x1, ay = a, ux = ax - x2, uy = ay, ul = Math.hypot(ux, uy) || 1, bx = x2 + c * ux / ul, by = c * uy / ul;
        G3.placeRod(crank, V(x1, 0, ZL), V(ax, ay, ZL)); G3.placeRod(rocker, V(x2, 0, ZR), V(bx, by, ZR));
        pinA.position.set(ax, ay, ZP); pinB.position.set(bx, by, ZQ);
        setPoly(gap, [ax, ay, ZC, bx, by, ZC], 2);
        lMu.position.set((ax + bx) / 2, (ay + by) / 2, ZC); setLab(lMu, 'gap: the loop won\'t close', '#b91c1c');
        lIn.position.set((x1 + ax) / 2, ay / 2, ZL); lOut.position.set((x2 + bx) / 2, by / 2, ZR);
        x0 = Math.min(x0, bx); xx = Math.max(xx, bx); y1 = Math.max(y1, ay, by); y0 = Math.min(y0, by);
      }
      setLab(lIn, !R.ok ? 'crank' : R.full ? 'crank (turns fully)' : 'input (rocks)');
      setLab(lOut, R.ok && outFull ? 'output (turns fully)' : 'rocker');
      setLab(lP, 'coupler point');
      // lift the mechanism so it clears the floor; pedestals reach down to it
      const lift = Math.max(1.6, 0.8 - y0); Mg.position.y = lift;
      for (let i = 0; i < 2; i++) { const x = i ? x2 : x1; ped[i].scale.y = lift + 0.25; ped[i].position.set(x, (-lift + 0.25) / 2, -0.25); fpin[i].position.set(x, 0, i ? 0.4 : 0.08); }
      G3.placeRod(gLink, V(x1, 0, -0.25), V(x2, 0, -0.25));
      ext = { x0, x1: xx, y1: y1 + lift };

      // panel
      let kind, title, msg;
      const m0 = rd(muMin), m1 = rd(muMax);
      if (!R.ok) { kind = 'bad'; title = 'Can\'t assemble: the loop won\'t close'; msg = 'At no crank angle can the coupler and rocker reach each other. Make the coupler or rocker longer, or the ground shorter.'; }
      else if (!R.full) { kind = 'warn'; title = `The input can't turn fully: it rocks ${rd(R.lo)}° to ${rd(R.hi)}°`; msg = 'At each end the coupler and rocker line up (dashed): a dead point. A motor turning round would jam there, so either drive it back and forth or change the proportions until s + l ≤ p + q with the input as the shortest link.'; }
      else if (m0 < 40 || m1 > 140) { kind = 'warn'; title = `The crank turns fully, but μ reaches ${m0 < 40 ? m0 : m1}°`; msg = 'Near there the coupler pushes almost along the rocker: little of the force turns it, and the pins carry large loads. Keep μ within about 40°–140°.'; }
      else { kind = 'good'; title = `The crank turns fully; μ stays ${m0}°–${m1}°`; msg = G.kind === 'dc' ? 'The frame is the shortest link, so both side links turn fully (a drag link).' : 'The shortest link sits next to the frame and s + l < p + q: a motor can drive it round and round.'; }
      const muTxt = !R.ok ? '–' : R.full ? `${m0}°–${m1}°` : '0° or 180° at the dead points';
      const muCol = !R.ok ? 'var(--ink)' : (R.full && m0 >= 40 && m1 <= 140) ? 'var(--good)' : 'var(--warn)';
      const outTxt = !R.ok ? '–' : outFull ? 'turns fully' : `swings ${rd(oMax - oMin)}°`;
      const inTxt = !R.ok ? '–' : R.full ? 'turns fully' : `rocks ${rd(R.lo)}° to ${rd(R.hi)}°`;
      const rel = G.kind === 'change' ? '=' : G.g < 0 ? '<' : '>';
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
        <div class="stats"><div class="stat"><div class="v">${G.label}</div><div class="k">Grashof class</div></div>
        <div class="stat"><div class="v">${mm(G.s + G.l)} ${rel} ${mm(G.pq)}</div><div class="k">s + l vs p + q</div></div>
        <div class="stat"><div class="v" style="color:${muCol}">${muTxt}</div><div class="k">transmission angle μ</div></div></div>
        <div class="kv"><span>Input (crank)</span><b>${inTxt}</b><span>Output (rocker)</span><b>${outTxt}</b>${qr ? `<span>Time ratio (slow : fast stroke)</span><b>${fmt(qr, 2)} : 1</b>` : ''}<span>Coupler curve size</span><b>${R.ok ? mm(pxMax - pxMin) + ' × ' + mm(pyMax - pyMin) : '–'}</b></div>
        ${G.kind === 'change' ? '<div class="sub" style="margin-top:6px">At a change point all four links can line up flat, and there the linkage can flip into its other branch. Real designs stay clear of it.</div>' : ''}
        <div class="goal ${kind === 'good' ? 'done' : ''}"><span class="g"></span><span>Goal: a crank that turns fully with μ between 40° and 140° all the way round.</span></div>`;
      ctx.banner(G.label + (R.ok ? (R.full ? ' · input turns fully' : ' · input rocks') : ' · cannot assemble'), kind);
    }
    function reframe() { if (ext) frameBox(ctx, ext.x0 - 0.5, ext.x1 + 0.5, 0, ext.y1 + 0.5); }
    function preset(v) { Object.assign(st, PRE[v]); Object.keys(sl).forEach((k) => sl[k].set(st[k])); render(); reframe(); }

    render(); reframe();
    ctx.hint('Drag to orbit · when the input cannot turn fully it is driven back and forth between its dead points');
    const v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), va = new THREE.Vector3(), vb = new THREE.Vector3(), vp = new THREE.Vector3();
    return {
      update(t, dt) {
        if (!R || !R.ok) return;
        const { a, b, c, d } = st, x1 = -d / 2, x2 = d / 2;
        if (st.run) s = R.full ? modP(s + 1.1 * dt, TAU) : modP(s + 1.1 * dt / Math.PI, 2);
        drive(R, s, 1, dv);
        if (!solve(x1, 0, x2, 0, a, b, c, dv.th, dv.sg, o)) return;
        curTh = dv.th; cpt(o.ax, o.ay, o.bx, o.by, cp);
        // every part placed from this one solved state
        v1.set(x1, 0, ZL); v2.set(x2, 0, ZR); va.set(o.ax, o.ay, ZL); vb.set(o.bx, o.by, ZR);
        G3.placeRod(crank, v1, va); G3.placeRod(rocker, v2, vb);
        va.z = ZC; vb.z = ZC; vp.set(cp.px, cp.py, ZC);
        G3.placeRod(coup, va, vb); G3.placeRod(tri1, va, vp); G3.placeRod(tri2, vb, vp);
        pinA.position.set(o.ax, o.ay, ZP); pinB.position.set(o.bx, o.by, ZQ); dotP.position.copy(vp);
        // transmission-angle arc at the rocker pin
        const a1 = Math.atan2(o.ay - o.by, o.ax - o.bx), a2 = Math.atan2(-o.by, x2 - o.bx), dA = wrapPi(a2 - a1), md = Math.round(Math.abs(dA) * R2D);
        const arr = arc.geometry.attributes.position.array, rr = 0.6;
        for (let i = 0; i < 25; i++) { const an = a1 + dA * i / 24; arr[3 * i] = o.bx + rr * Math.cos(an); arr[3 * i + 1] = o.by + rr * Math.sin(an); arr[3 * i + 2] = ZC + 0.16; } // just above the coupler rod (r 0.13)
        arc.geometry.attributes.position.needsUpdate = true;
        const q = md >= 40 && md <= 140 ? 0 : md >= 30 && md <= 150 ? 1 : 2;
        arc.material.color.setHex([COL.good, COL.fight, COL.hot][q]);
        const am = a1 + dA / 2; lMu.position.set(o.bx + rr * Math.cos(am), o.by + rr * Math.sin(am), ZC + 0.16);
        setLab(lMu, `μ ${md}°`, ['#047857', '#b45309', '#b91c1c'][q]);
        lIn.position.set((x1 + o.ax) / 2, o.ay / 2, ZL); lOut.position.set((x2 + o.bx) / 2, o.by / 2, ZR); lP.position.copy(vp);
      }
    };
  };

  /* =====================================================================
     2 · Design a linkage from poses (exact three-pose motion synthesis)
     ===================================================================== */
  const SYN_DES1 = { g1: [-2.4, 3.2], g2: [2.4, 3.2], a: 1.6, c: 4 };  // crank-rocker
  const SYN_DES2 = { g1: [-2.4, 3.2], g2: [2.4, 3.2], a: 3.2, c: 4 };  // non-Grashof
  const SYN_M0 = [[-1.6, -0.5], [1.6, -0.5]];                          // moving pivots on the tray (local)
  SCENES.synth = function (ctx) {
    const Wd = new THREE.Group(); ctx.root.add(Wd); const flr = G3.floor(0, 40); Wd.add(flr);
    const PW = 4.2, PH = 1.4, PT = 0.3, ZB = 0.62, ZK = 0.28, ZD = ZB + 0.24;   // links run clear in front of the pivot blocks
    const PCOL = [0x2563eb, 0xd97706, 0x059669], PCSS = ['#1d4ed8', '#b45309', '#047857'];
    // preset tasks are generated from known linkages, so the "works" case is exact by construction
    const TASKS = {
      tray: { label: 'Lift & tilt a tray', mk: () => [poseFwd(SYN_DES1, SYN_M0, 210, 1), poseFwd(SYN_DES1, SYN_M0, 120, 1), poseFwd(SYN_DES1, SYN_M0, 30, 1)] },
      slide: { label: 'Slide it straight', mk: () => [{ x: -3, y: 4.4, p: 10 * D2R }, { x: -1.2, y: 4.9, p: 10 * D2R }, { x: 0.6, y: 5.4, p: 10 * D2R }] },
      branch: { label: 'Branch trap', mk: () => [poseFwd(SYN_DES1, SYN_M0, 210, 1), poseFwd(SYN_DES1, SYN_M0, 120, 1), poseFwd(SYN_DES1, SYN_M0, 30, -1)] },
      rock: { label: 'Big swing', mk: () => [poseFwd(SYN_DES2, SYN_M0, 100, 1), poseFwd(SYN_DES2, SYN_M0, 70, 1), poseFwd(SYN_DES2, SYN_M0, 40, 1)] }
    };
    let poses = TASKS.tray.mk(), mp = SYN_M0.map((m) => m.slice()), selPose = 1, selPiv = 0, syn = null, clk = 0;

    // the tray (coupler body): plate, two moving-pivot pins, brackets from its centre to each pin
    const body = new THREE.Group(); Wd.add(body);
    const plate = G3.box(PW, PH, PT, COL.body2); plate.position.z = ZB; body.add(plate);
    const mpin = [0, 1].map(() => { const p = G3.cyl(0.13, ZD - ZK + 0.2, COL.steel, 'z'); body.add(p); return p; });
    const brk = [0, 1].map(() => { const r = G3.rod(0.08, COL.body); body.add(r); return r; });
    // ghost outlines of the three target poses
    const ghosts = PCOL.map((col) => {
      const g = new THREE.Group();
      // a hair larger than the tray, so the tray sitting exactly on a pose does not z-fight with its ghost
      const edge = new THREE.LineSegments(new THREE.EdgesGeometry(new THREE.BoxGeometry(PW + 0.04, PH + 0.04, PT + 0.04)), new THREE.LineBasicMaterial({ color: col, transparent: true, opacity: 0.7 }));
      const fill = G3.mesh(new THREE.BoxGeometry(PW + 0.04, PH + 0.04, PT + 0.04), G3.mat(col, { unique: true, transparent: true, opacity: 0.1, depthWrite: false }), false);
      edge.position.z = ZB; fill.position.z = ZB; g.add(edge, fill); Wd.add(g); g.userData.edge = edge; g.userData.fill = fill; return g;
    });
    const dots = [0, 1].map(() => PCOL.map((col) => { const sp = G3.sphere(0.1, col); Wd.add(sp); return sp; }));
    const circ = [polyLine(97, COL.rot, true), polyLine(97, COL.trans, true)]; Wd.add(circ[0], circ[1]);
    const fixed = [0, 1].map(() => { const f = { blk: G3.box(0.62, 0.62, 0.5, COL.anchor), post: G3.box(0.26, 1, 0.26, COL.anchor), pin: G3.cyl(0.15, 0.74, COL.dark, 'z') }; Wd.add(f.blk, f.post, f.pin); return f; }); // each pin ends behind the tray
    const lk = [G3.rod(0.12, COL.rot), G3.rod(0.12, COL.trans)]; Wd.add(lk[0], lk[1]);
    const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.26 }, o)); Wd.add(l); return l; };
    const lPose = PCSS.map((c) => lab({ color: c })), lG = [lab({ color: '#6d28d9' }), lab({ color: '#0f766e' })], lMsg = lab({ color: '#b91c1c' });

    // panel
    const segT = ctx.ui.seg('Task', Object.keys(TASKS).map((id) => ({ id, label: TASKS[id].label })), 'tray', (v) => loadTask(v));
    const secP = ctx.ui.section('Move a target pose');
    ctx.ui.seg(null, [{ id: '1', label: 'Pose 2' }, { id: '2', label: 'Pose 3' }], '1', (v) => { selPose = +v; syncP(); }, secP);
    const sX = ctx.ui.slider({ label: 'x', min: -6, max: 6, step: 0.05, value: poses[1].x, fmt: (v) => mm(v) }, (v) => { poses[selPose].x = v; custom(); }, secP);
    const sY = ctx.ui.slider({ label: 'height', min: 0.4, max: 9, step: 0.05, value: poses[1].y, fmt: (v) => mm(v) }, (v) => { poses[selPose].y = v; custom(); }, secP);
    const sA = ctx.ui.slider({ label: 'tilt', min: -90, max: 180, step: 1, value: Math.round(poses[1].p * R2D), fmt: (v) => v + '°' }, (v) => { poses[selPose].p = v * D2R; custom(); }, secP);
    const secM = ctx.ui.section('Moving pivots on the tray');
    ctx.ui.seg(null, [{ id: '0', label: 'Input pivot' }, { id: '1', label: 'Output pivot' }], '0', (v) => { selPiv = +v; syncM(); }, secM);
    const sU = ctx.ui.slider({ label: 'along the tray', min: -3, max: 3, step: 0.05, value: mp[0][0], fmt: (v) => mm(v) }, (v) => { mp[selPiv][0] = v; custom(); }, secM);
    const sV = ctx.ui.slider({ label: 'up / down', min: -2, max: 2, step: 0.05, value: mp[0][1], fmt: (v) => mm(v) }, (v) => { mp[selPiv][1] = v; custom(); }, secM);
    const out = ctx.ui.out();
    function custom() { segT.set(''); render(); }
    function syncP() { const P = poses[selPose]; sX.set(P.x); sY.set(P.y); sA.set(Math.round(P.p * R2D)); }
    function syncM() { sU.set(mp[selPiv][0]); sV.set(mp[selPiv][1]); }
    function loadTask(v) { poses = TASKS[v].mk(); mp = SYN_M0.map((m) => m.slice()); syncP(); syncM(); clk = 0; render(); reframe(); }

    // synthesis
    const o = {}, dv = {};
    function wpt(P, m) { const cs = Math.cos(P.p), sn = Math.sin(P.p); return { x: P.x + cs * m[0] - sn * m[1], y: P.y + sn * m[0] + cs * m[1] }; }
    function circum(p1, p2, p3) { // centre of the circle through three points (perpendicular bisectors meet)
      const bx = p2.x - p1.x, by = p2.y - p1.y, cx = p3.x - p1.x, cy = p3.y - p1.y;
      if (Math.min(Math.hypot(bx, by), Math.hypot(cx, cy), Math.hypot(p3.x - p2.x, p3.y - p2.y)) < 0.03) return { pole: true };
      const dd = 2 * (bx * cy - by * cx), b2 = bx * bx + by * by, c2 = cx * cx + cy * cy;
      if (Math.abs(dd) < 1e-9) return { inf: true, far: Infinity };
      const ux = (cy * b2 - by * c2) / dd, uy = (bx * c2 - cx * b2) / dd, R = Math.hypot(ux, uy);
      if (R > 30) return { inf: true, far: R };
      return { x: p1.x + ux, y: p1.y + uy, R };
    }
    function synth() {
      const r = { ok: false, M: [0, 1].map((j) => poses.map((P) => wpt(P, mp[j]))) };
      r.C = r.M.map((q) => circum(q[0], q[1], q[2]));
      r.bL = Math.hypot(mp[1][0] - mp[0][0], mp[1][1] - mp[0][1]);
      if (r.bL < 0.05) { r.fail = 'same'; return r; }
      const pole = r.C.findIndex((c) => c.pole); if (pole >= 0) { r.fail = 'pole'; r.bad = pole; return r; }
      r.inf = r.C.map((c) => !!c.inf); if (r.inf[0] || r.inf[1]) { r.fail = 'inf'; return r; }
      const C1 = r.C[0], C2 = r.C[1];
      r.a = C1.R; r.c = C2.R; r.d = Math.hypot(C2.x - C1.x, C2.y - C1.y);
      if (r.d < 0.05) { r.fail = 'ground'; return r; }
      r.gam = Math.atan2(C2.y - C1.y, C2.x - C1.x);
      r.R = inRange(r.a, r.bL, r.c, r.d); r.G = grashof(r.a, r.bL, r.c, r.d);
      if (!r.R.ok) { r.fail = 'assemble'; return r; }
      r.th = []; r.sg = [];
      for (let i = 0; i < 3; i++) { // input angle (from the ground line) and assembly branch at each pose
        const A = r.M[0][i], B = r.M[1][i];
        r.th.push(wrapPi(Math.atan2(A.y - C1.y, A.x - C1.x) - r.gam));
        r.sg.push((C2.x - A.x) * (B.y - A.y) - (C2.y - A.y) * (B.x - A.x) >= 0 ? 1 : -1);
      }
      r.sg0 = r.sg[0];
      const R = r.R;
      r.Rc = R.full ? { full: true } : { full: false, lo: R.lo, hi: R.hi };
      if (!R.full && R.two && r.th[0] < 0) { r.Rc.lo = -R.hi; r.Rc.hi = -R.lo; } // pose 1 is on the mirror circuit
      r.P = R.full ? TAU : 2; r.s = []; r.reach = [];
      for (let i = 0; i < 3; i++) { // where each pose sits on pose 1's circuit
        if (R.full) { r.s.push(modP(r.th[i], TAU)); r.reach.push(r.sg[i] === r.sg0); continue; }
        const th = R.thru === Math.PI ? modP(r.th[i], TAU) : r.th[i], lo = r.Rc.lo, hi = r.Rc.hi;
        r.reach.push(th >= lo - 1e-4 && th <= hi + 1e-4);
        const u = clamp((th - lo) / Math.max(1e-9, hi - lo), 0, 1), s1 = Math.acos(clamp(1 - 2 * u, -1, 1)) / Math.PI;
        r.s.push(r.sg[i] === r.sg0 ? s1 : 2 - s1);
      }
      r.allReach = r.reach.every(Boolean);
      r.muMin = Math.PI; r.muMax = 0; r.cross = false; r.dir = 1; r.len = 0;
      if (r.allReach) {
        const P = r.P, f2 = modP(r.s[1] - r.s[0], P), f3 = modP(r.s[2] - r.s[0], P);
        if (f2 <= f3) { r.dir = 1; r.len = f3; } else { r.dir = -1; r.len = modP(r.s[0] - r.s[2], P); }
        if (!R.full) { // a rocking input has dead points at s = 0, 1, 2 …: does the route 1 → 2 → 3 pass one?
          const e0 = r.s[0], e1 = e0 + r.dir * r.len, lo2 = Math.min(e0, e1) + 1e-6, hi2 = Math.max(e0, e1) - 1e-6;
          r.cross = Math.ceil(lo2) <= hi2;
        }
        for (let q = 0; q <= 48; q++) {
          drive(r.Rc, modP(r.s[0] + r.dir * r.len * q / 48, P), r.sg0, dv);
          if (solve(C1.x, C1.y, C2.x, C2.y, r.a, r.bL, r.c, dv.th + r.gam, dv.sg, o)) { const m = muAt(o.ax, o.ay, o.bx, o.by, C2.x, C2.y, r.bL, r.c); r.muMin = Math.min(r.muMin, m); r.muMax = Math.max(r.muMax, m); }
        }
      }
      r.ok = true; return r;
    }
    const PN = ['input', 'output'];
    function verdict(L) {
      if (L.fail === 'same') return ['bad', 'The two moving pivots are on top of each other', 'A link needs two separate pins on the tray. Move one of them.'];
      if (L.fail === 'pole') return ['bad', `The ${PN[L.bad]} pivot hardly moves between two poses`, 'It sits at (or near) the rotation pole of two poses, so a whole line of fixed pivots would fit. Move it a little, or move a pose.'];
      if (L.fail === 'inf') { const both = L.inf[0] && L.inf[1]; return ['bad', both ? 'Both fixed pivots are at infinity' : `The ${PN[L.inf[0] ? 0 : 1]} fixed pivot is at infinity`, `${both ? 'Each moving pivot visits three points' : 'That moving pivot visits three points'} on (nearly) a straight line, so the circle through them has an infinite radius and no pinned link can guide it. Use a slider there (MotionGen switches to one automatically), or move the moving pivot.`]; }
      if (L.fail === 'ground') return ['bad', 'Both fixed pivots land on the same spot', 'Move one moving pivot so that the two circle centres separate.'];
      if (L.fail === 'assemble') return ['bad', 'This linkage cannot be assembled', 'Move a moving pivot.'];
      if (!L.allReach) { const k = L.reach.findIndex((x) => !x) + 1; return ['bad', `Branch defect: pose ${k} is on the other branch`, `Both fixed pivots are right, but at pose ${k} the linkage is assembled the other way round (its mirror image). It cannot get there without being taken apart. Move a moving pivot, or pose ${k}.`]; }
      if (L.cross) return ['bad', 'Branch defect: the input must reverse between poses', 'On the way the coupler and output link line up (a dead point). The input has to stop and go back there, so a motor cannot drive it through. Move a moving pivot.'];
      const mu = `${rd(L.muMin)}°–${rd(L.muMax)}°`, muOK = rd(L.muMin) >= 40 && rd(L.muMax) <= 140;
      if (!L.R.full) return ['warn', 'Reaches 1 → 2 → 3, but the input only rocks', `This is a ${L.G.label.toLowerCase().replace('grashof', 'Grashof')}: the input swings ${rd(L.Rc.lo)}° to ${rd(L.Rc.hi)}° and cannot turn round. Fine for a lift-and-return task with a rocking drive or a linear actuator; for a motor turning round, move the pivots until the input becomes a crank.`];
      if (!muOK) return ['warn', `Reaches 1 → 2 → 3, but μ drops to ${rd(L.muMin) < 40 ? rd(L.muMin) : rd(L.muMax)}°`, `μ between the poses: ${mu}. Near there the links are almost in line: high pin forces and poor control. Move a moving pivot to open the angle.`];
      return ['good', 'Reaches poses 1 → 2 → 3 in order, crank-driven', `Turn the crank ${L.dir > 0 ? 'anticlockwise' : 'clockwise'} (as seen here). It is a ${L.G.label.toLowerCase().replace('grashof', 'Grashof')}, and μ stays ${mu} between the poses.`];
    }
    function placeBody(P) { body.position.set(P.x, P.y, 0); body.rotation.z = P.p; }

    function render() {
      const L = syn = synth();
      // floor under everything solid: the three poses, the fixed pivots and, when it moves, the tray's whole route
      let low = 0;
      const lowAt = (x, y, p) => { low = Math.min(low, y - (PW / 2) * Math.abs(Math.sin(p)) - (PH / 2) * Math.abs(Math.cos(p))); mp.forEach((m) => { low = Math.min(low, wpt({ x, y, p }, m).y - 0.13); }); };
      poses.forEach((P) => lowAt(P.x, P.y, P.p));
      if (L.ok) {
        L.C.forEach((C) => { low = Math.min(low, C.y - 0.31); });
        for (let q = 0; q <= 96; q++) {
          drive(L.Rc, modP(L.allReach ? L.s[0] + L.dir * L.len * q / 96 : q / 96 * L.P, L.P), L.sg0, dv);
          if (!solve(L.C[0].x, L.C[0].y, L.C[1].x, L.C[1].y, L.a, L.bL, L.c, dv.th + L.gam, dv.sg, o)) continue;
          const p = Math.atan2(o.by - o.ay, o.bx - o.ax) - Math.atan2(mp[1][1] - mp[0][1], mp[1][0] - mp[0][0]), cs = Math.cos(p), sn = Math.sin(p);
          lowAt(o.ax - (cs * mp[0][0] - sn * mp[0][1]), o.ay - (sn * mp[0][0] + cs * mp[0][1]), p);
        }
      }
      const FY = Math.min(0, low - 0.1); flr.position.y = FY;
      poses.forEach((P, i) => { ghosts[i].position.set(P.x, P.y, 0); ghosts[i].rotation.z = P.p; lPose[i].position.set(P.x, P.y, ZB + PT / 2); setLab(lPose[i], 'pose ' + (i + 1)); });
      for (let j = 0; j < 2; j++) {
        mpin[j].position.set(mp[j][0], mp[j][1], (ZK + ZD) / 2);
        G3.placeRod(brk[j], V(0, 0, ZB + PT / 2 + 0.06), V(mp[j][0], mp[j][1], ZB + PT / 2 + 0.06));
        for (let i = 0; i < 3; i++) dots[j][i].position.set(L.M[j][i].x, L.M[j][i].y, ZD);
        const C = L.C[j], cl = circ[j];
        if (C.R) { const pts = []; for (let q = 0; q <= 96; q++) { const an = q / 96 * TAU; pts.push(C.x + C.R * Math.cos(an), C.y + C.R * Math.sin(an), ZD); } setPoly(cl, pts, 97); cl.visible = true; }
        else if (C.inf) { // the three positions are in a line: draw that line instead of a circle
          const p1 = L.M[j][0], p3 = L.M[j][2]; let dx = p3.x - p1.x, dy = p3.y - p1.y; const dl = Math.hypot(dx, dy) || 1; dx /= dl; dy /= dl;
          setPoly(cl, [p1.x - 2 * dx, p1.y - 2 * dy, ZD, p3.x + 2 * dx, p3.y + 2 * dy, ZD], 2); cl.visible = true;
        } else cl.visible = false;
        const F = fixed[j], show = !!(L.ok && C.R);
        F.blk.visible = F.pin.visible = lk[j].visible = lG[j].visible = show;
        if (show) { F.blk.position.set(C.x, C.y, -0.1); F.pin.position.set(C.x, C.y, 0.07); lG[j].position.set(C.x, C.y, 0.3); setLab(lG[j], j ? 'output pivot' : 'input pivot'); }
        F.post.visible = show; // the block always stands on a post down to the floor
        if (show) { F.post.scale.y = C.y - 0.31 - FY; F.post.position.set(C.x, (C.y - 0.31 + FY) / 2, -0.1); }
      }
      lMsg.visible = false;
      if (L.fail === 'inf') { const j = L.inf[0] ? 0 : 1; lMsg.position.set(L.M[j][1].x, L.M[j][1].y, ZD); setLab(lMsg, 'in a line → slider'); lMsg.visible = true; }
      else if (L.ok && !L.allReach) { const i = L.reach.findIndex((x) => !x); lMsg.position.set(L.M[1][i].x, L.M[1][i].y, ZD); setLab(lMsg, 'other branch'); lMsg.visible = true; }
      if (!L.ok) { placeBody(poses[0]); ghosts.forEach((g) => { g.userData.edge.material.opacity = 0.7; g.userData.fill.material.opacity = 0.1; }); }
      const [kind, title, msg] = verdict(L);
      const lens = L.ok ? `<div class="kv"><span>Input link (crank)</span><b>${mm(L.a)}</b><span>Coupler (pin to pin on the tray)</span><b>${mm(L.bL)}</b><span>Output link</span><b>${mm(L.c)}</b><span>Ground (fixed pivots apart)</span><b>${mm(L.d)}</b><span>Grashof class</span><b>${L.G.label}</b><span>Input motion</span><b>${L.R.full ? 'turns fully' : `rocks ${rd(L.Rc.lo)}° to ${rd(L.Rc.hi)}°`}</b>${L.allReach && !L.cross ? `<span>μ between the poses</span><b>${rd(L.muMin)}°–${rd(L.muMax)}°</b>` : ''}</div>` : '';
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>${lens}
        <div class="legend"><span><i style="background:#2563eb"></i>pose 1</span><span><i style="background:#d97706"></i>pose 2</span><span><i style="background:#059669"></i>pose 3</span><span><i style="background:#8b5cf6"></i>input link</span><span><i style="background:#0d9488"></i>output link</span></div>
        <div class="goal ${kind === 'good' ? 'done' : ''}"><span class="g"></span><span>Goal: a crank-driven four-bar that reaches poses 1 → 2 → 3 in order, with μ within 40°–140°.</span></div>`;
      ctx.banner(kind === 'good' ? '✓ ' + title : title, kind);
    }
    function reframe() {
      let x0 = Infinity, x1 = -Infinity, y1 = 0;
      poses.forEach((P) => { x0 = Math.min(x0, P.x - 2.4); x1 = Math.max(x1, P.x + 2.4); y1 = Math.max(y1, P.y + 2); });
      if (syn && syn.ok) syn.C.forEach((C) => { if (C.R && Math.abs(C.x) < 12 && C.y < 12) { x0 = Math.min(x0, C.x - 0.6); x1 = Math.max(x1, C.x + 0.6); y1 = Math.max(y1, C.y + 0.6); } });
      frameBox(ctx, x0, x1, 0, y1);
    }

    render(); reframe();
    ctx.hint('Drag to orbit · dashed outlines are the target poses; dashed circles show where each fixed pivot comes from');
    const vA = new THREE.Vector3(), vB = new THREE.Vector3(), vG = new THREE.Vector3();
    return {
      update(t, dt) {
        clk += dt; const L = syn;
        if (!L || !L.ok) return;
        let s;
        if (L.allReach) { const ph = (clk % 8) / 8; s = L.s[0] + L.dir * L.len * (1 - Math.cos(TAU * ph)) / 2; } // 1 → 2 → 3 and back
        else s = L.s[0] + clk * (L.R.full ? 0.7 : 0.7 / Math.PI);                                                 // defect: run its whole circuit
        s = modP(s, L.P);
        drive(L.Rc, s, L.sg0, dv);
        if (!solve(L.C[0].x, L.C[0].y, L.C[1].x, L.C[1].y, L.a, L.bL, L.c, dv.th + L.gam, dv.sg, o)) return;
        // the tray is placed from its two pins, so it always sits exactly on the link ends
        const p = Math.atan2(o.by - o.ay, o.bx - o.ax) - Math.atan2(mp[1][1] - mp[0][1], mp[1][0] - mp[0][0]), cs = Math.cos(p), sn = Math.sin(p);
        body.rotation.z = p; body.position.set(o.ax - (cs * mp[0][0] - sn * mp[0][1]), o.ay - (sn * mp[0][0] + cs * mp[0][1]), 0);
        vG.set(L.C[0].x, L.C[0].y, ZK); vA.set(o.ax, o.ay, ZK); G3.placeRod(lk[0], vG, vA);
        vG.set(L.C[1].x, L.C[1].y, ZK); vB.set(o.bx, o.by, ZK); G3.placeRod(lk[1], vG, vB);
        const w = L.R.full ? 0.12 : 0.05;
        for (let i = 0; i < 3; i++) {
          const ds = Math.min(modP(s - L.s[i], L.P), modP(L.s[i] - s, L.P)), near = L.reach[i] ? Math.exp(-(ds / w) * (ds / w)) : 0;
          ghosts[i].userData.edge.material.opacity = 0.35 + 0.65 * near; ghosts[i].userData.fill.material.opacity = 0.05 + 0.2 * near;
        }
      }
    };
  };

  /* =====================================================================
     3 · Challenge: a walking leg. Each leg is a four-bar on one shared crank; the foot is a coupler point.
     Leg frame: crank axle at (0,0), crank radius 1 (= 20 mm), rocker pivot at (x4, y4).
     ===================================================================== */
  const WALK_PRE = {
    flat: { b: 2.4, c: 4, x4: 2.35, y4: 3.5, pu: 2.48, h: 4 },  // long hanging rocker + foot hung below the coupler
    hoek: { b: 2.5, c: 2.5, x4: 2, y4: 0, pu: 5, h: 0 },        // Chebyshev λ / Hoekens proportions, hung below
    round: { b: 2.4, c: 1.1, x4: 2.4, y4: 0, pu: 0, h: 4 }      // near-parallelogram: the foot just follows the crank pin
  };
  function walkFoot(P, ax, ay, bx, by, out) { // P = A + pu·ê − h·n̂ (ê along the coupler, n̂ its left normal)
    const ex = (bx - ax) / P.b, ey = (by - ay) / P.b; out.px = ax + P.pu * ex + P.h * ey; out.py = ay + P.pu * ey - P.h * ex; return out;
  }
  SCENES.walker = function (ctx) {
    const Wd = new THREE.Group(); ctx.root.add(Wd);
    const floor = G3.floor(0, 40); Wd.add(floor);
    const robot = new THREE.Group(); Wd.add(robot);
    const st = Object.assign({ legs: 4 }, WALK_PRE.flat), SG = -1, NW = 360, OM = 2.2, TOL = 0.05;
    const LEGZ = { 4: [1.8, 1.2, -1.2, -1.8], 2: [1.5, -1.5] }, LEGPH = { 4: [0, Math.PI, Math.PI / 2, 1.5 * Math.PI], 2: [0, Math.PI] };
    const body = G3.box(1, 1, 1.5, COL.body2), axl = [G3.cyl(0.1, 4.3, COL.steel, 'z'), G3.cyl(0.1, 4.3, COL.steel, 'z')];
    robot.add(body, axl[0], axl[1]);
    const legs = [0, 1, 2, 3].map(() => {
      const L = { crank: G3.rod(0.11, COL.rot), coup: G3.rod(0.11, COL.body), t1: G3.rod(0.07, COL.body), t2: G3.rod(0.07, COL.body), rock: G3.rod(0.11, COL.trans), pA: G3.cyl(0.1, 0.42, COL.steel, 'z'), pB: G3.cyl(0.1, 0.42, COL.steel, 'z'), foot: G3.sphere(0.2, COL.dark) };
      Object.keys(L).forEach((k) => robot.add(L[k])); L.nx = 0; L.x0 = 0; L.ax = 0; L.ay = 0; L.fx = 0; L.fy = 0; return L;
    });
    const parts = ['crank', 'coup', 't1', 't2', 'rock', 'pA', 'pB', 'foot'];
    // foot path of leg 1, coloured stance / swing (pre-allocated)
    const trPos = new Float32Array((NW + 1) * 3), trCol = new Float32Array((NW + 1) * 3), trGeo = new THREE.BufferGeometry();
    trGeo.setAttribute('position', new THREE.BufferAttribute(trPos, 3)); trGeo.setAttribute('color', new THREE.BufferAttribute(trCol, 3));
    const trace = new THREE.Line(trGeo, new THREE.LineBasicMaterial({ vertexColors: true })); trace.frustumCulled = false; robot.add(trace);
    const lab = (o) => { const l = G3.label('', Object.assign({ size: 0.27 }, o)); robot.add(l); return l; };
    const lCrank = lab({ color: '#6d28d9' }), lFoot = lab({}), lSt = lab({ color: '#047857' }), lStep = lab({ color: '#1d4ed8' }), lBob = lab({});

    const segP = ctx.ui.seg('Leg design', [{ id: 'flat', label: 'Flat-stance leg' }, { id: 'hoek', label: 'Straight-line λ, hung below' }, { id: 'round', label: 'Foot under the crank' }], 'flat', (v) => preset(v));
    ctx.ui.seg('Legs on the crank', [{ id: '2', label: '2 legs, 180° apart' }, { id: '4', label: '4 legs, 90° apart' }], '4', (v) => { st.legs = +v; render(); });
    const sec = ctx.ui.section('Leg proportions (crank radius 20 mm)'), sl = {};
    const mk = (key, label, min, max) => { sl[key] = ctx.ui.slider({ label, min, max, step: 0.01, value: st[key], fmt: (v) => mm(v) }, (v) => { st[key] = v; segP.set(''); render(); }, sec); };
    mk('b', 'Coupler (crank pin to rocker pin)', 1, 5); mk('c', 'Rocker', 0.5, 6);
    mk('x4', 'Rocker pivot: forward of the crank', -3, 5); mk('y4', 'Rocker pivot: above the crank', -2, 5);
    mk('pu', 'Foot: along the coupler', -2, 6); mk('h', 'Foot: drop below the coupler', -2, 6);
    const out = ctx.ui.out();

    const fx = new Float64Array(NW), fy = new Float64Array(NW), o = {}, fp = {}, dv = {};
    let An = null, th = 0, rs = 0.5, gOff = 0, fresh = true;
    function analyse() {
      const d = Math.hypot(st.x4, st.y4), r = { d, gam: Math.atan2(st.y4, st.x4), R: inRange(1, st.b, st.c, d), G: grashof(1, st.b, st.c, d) };
      r.ok = r.R.ok && r.R.full;
      r.ex0 = Math.min(-1, st.x4) - 0.8; r.ex1 = Math.max(1, st.x4) + 0.8;
      if (!r.ok) return r;
      let yMin = Infinity, yMax = -Infinity, kMin = 0, kMax = 0;
      for (let k = 0; k < NW; k++) {
        if (solve(0, 0, st.x4, st.y4, 1, st.b, st.c, k / NW * TAU, SG, o)) {
          walkFoot(st, o.ax, o.ay, o.bx, o.by, fp); fx[k] = fp.px; fy[k] = fp.py;
          r.ex0 = Math.min(r.ex0, fp.px, o.bx); r.ex1 = Math.max(r.ex1, fp.px, o.bx);
        } else { fx[k] = k ? fx[k - 1] : 0; fy[k] = k ? fy[k - 1] : 0; }
        if (fy[k] < yMin) { yMin = fy[k]; kMin = k; }
        if (fy[k] > yMax) { yMax = fy[k]; kMax = k; }
      }
      let n = 0, cx0 = Infinity, cx1 = -Infinity;
      for (let k = 0; k < NW; k++) if (fy[k] <= yMin + TOL) { n++; cx0 = Math.min(cx0, fx[k]); cx1 = Math.max(cx1, fx[k]); }
      Object.assign(r, { yMin, yMax, kMin, kMax, step: yMax - yMin, duty: n / NW, stride: cx1 - cx0 });
      // turn the crank so that the foot moves backwards (−x) at mid-stance: the robot then walks +x
      r.dir = fx[(kMin + 1) % NW] - fx[(kMin + NW - 1) % NW] > 0 ? -1 : 1;
      // simulate one turn: the lowest foot carries the body and must not slip on the ground
      const offs = LEGPH[st.legs].map((ph) => Math.round(ph / TAU * NW) % NW);
      let eMin = Infinity, eMax = -Infinity, fwd = 0, back = 0;
      for (let j = 0; j < NW; j++) {
        const k = r.dir > 0 ? j : (NW - j) % NW, kn = r.dir > 0 ? (j + 1) % NW : (2 * NW - j - 1) % NW;
        let li = 0, ly = Infinity;
        for (let i = 0; i < offs.length; i++) { const y = fy[(k + offs[i]) % NW]; if (y < ly) { ly = y; li = i; } }
        eMin = Math.min(eMin, ly); eMax = Math.max(eMax, ly);
        const dx = fx[(kn + offs[li]) % NW] - fx[(k + offs[li]) % NW];
        if (dx < 0) fwd -= dx; else back += dx;
      }
      r.bob = eMax - eMin; r.adv = fwd - back; r.backFrac = fwd > 1e-9 ? back / fwd : 1;
      return r;
    }
    const v0 = new THREE.Vector3(), v1 = new THREE.Vector3(), v2 = new THREE.Vector3(), v3 = new THREE.Vector3();
    function placeLeg(L, z) { // from the solved state in o (pins) and fp (foot)
      const zc = z + 0.22 * Math.sign(z);
      v0.set(0, 0, z); v1.set(o.ax, o.ay, z); G3.placeRod(L.crank, v0, v1);
      v0.set(st.x4, st.y4, z); v2.set(o.bx, o.by, z); G3.placeRod(L.rock, v0, v2);
      v1.z = zc; v2.z = zc; v3.set(fp.px, fp.py, zc);
      G3.placeRod(L.coup, v1, v2); G3.placeRod(L.t1, v1, v3); G3.placeRod(L.t2, v2, v3);
      L.pA.position.set(o.ax, o.ay, (z + zc) / 2); L.pB.position.set(o.bx, o.by, (z + zc) / 2); L.foot.position.copy(v3);
      L.ax = o.ax; L.ay = o.ay; L.fx = fp.px; L.fy = fp.py;
    }
    function render() {
      const A = An = analyse(), nL = st.legs, zT = LEGZ[nL][0] + 0.22;
      // the body: a box around both fixed pivots
      const bx0 = Math.min(0, st.x4) - 0.75, bx1 = Math.max(0, st.x4) + 0.75, by0 = Math.min(0, st.y4) - 0.55, by1 = Math.max(0, st.y4) + 0.55;
      body.scale.set(bx1 - bx0, by1 - by0, 1); body.position.set((bx0 + bx1) / 2, (by0 + by1) / 2, 0);
      axl[1].position.set(st.x4, st.y4, 0);
      axl.forEach((a) => { a.scale.z = 2 * (LEGZ[nL][0] + 0.1) / 4.3; }); // shafts end inside the outer cranks, clear of the outer couplers
      legs.forEach((L, i) => parts.forEach((k) => { L[k].visible = i < nL; }));
      const xc = (A.ex0 + A.ex1) / 2; robot.position.x = -xc;
      trace.visible = lSt.visible = lStep.visible = lBob.visible = lFoot.visible = A.ok;
      if (A.ok) {
        for (let k = 0; k <= NW; k++) {
          const q = k % NW, on = fy[q] <= A.yMin + TOL;
          trPos[3 * k] = fx[q]; trPos[3 * k + 1] = fy[q]; trPos[3 * k + 2] = zT;
          trCol[3 * k] = on ? 0.02 : 0.15; trCol[3 * k + 1] = on ? 0.59 : 0.39; trCol[3 * k + 2] = on ? 0.41 : 0.92;
        }
        trGeo.attributes.position.needsUpdate = true; trGeo.attributes.color.needsUpdate = true;
        lSt.position.set(fx[A.kMin], fy[A.kMin], zT); setLab(lSt, `stance ${mm(A.stride)}`);
        lStep.position.set(fx[A.kMax], fy[A.kMax], zT); setLab(lStep, `step ${mm(A.step)}`);
        lBob.position.set((bx0 + bx1) / 2, by1, 0); setLab(lBob, `body bob ${mm(A.bob, 1)}`);
        setLab(lFoot, 'foot');
      } else {
        robot.position.y = Math.max(2, st.h + 2);
        if (!A.R.ok) legs.forEach((L, i) => { // cannot assemble: show only the cranks
          parts.forEach((k) => { if (k !== 'crank') L[k].visible = false; });
          if (i < nL) G3.placeRod(L.crank, V(0, 0, LEGZ[nL][i]), V(0, 1, LEGZ[nL][i]));
        });
        if (!A.R.ok) lCrank.position.set(0, 0.5, LEGZ[nL][0]);
      }
      setLab(lCrank, 'one motor turns the crank');
      fresh = true;
      // verdict
      const bobMM = A.ok ? A.bob * UMM : 0, stepMM = A.ok ? A.step * UMM : 0;
      let kind, title, msg;
      if (!A.R.ok) { kind = 'bad'; title = 'Can\'t assemble: the leg\'s loop won\'t close'; msg = 'Lengthen the coupler or rocker, or move the rocker pivot closer to the crank.'; }
      else if (!A.R.full) { kind = 'bad'; title = 'The crank can\'t turn all the way round'; msg = `It only rocks ${rd(A.R.lo)}° to ${rd(A.R.hi)}° from the line to the rocker pivot, so a motor would jam. Keep the crank the shortest link with s + l < p + q.`; }
      else if (bobMM > 2) { kind = bobMM > 5 ? 'bad' : 'warn'; title = `The body bobs ${fmt(bobMM, 1)} mm every step`; msg = 'The lowest foot carries the body. A rounded foot path, or too few legs on its flat part, makes the body rise and fall.'; }
      else if (stepMM < 10) { kind = 'warn'; title = `The foot only lifts ${fmt(stepMM, 0)} mm`; msg = 'It will trip on small bumps. Change the foot drop or the rocker to lift it higher during the swing.'; }
      else if (A.backFrac > 0.1) { kind = 'warn'; title = 'It shuffles: the planted foot sometimes runs forwards'; msg = `For ${Math.round(A.backFrac * 100)}% of its travel the lowest foot moves the wrong way, so the body steps back. With 4 legs one foot is always on the good part of the stance.`; }
      else { kind = 'good'; title = `Walks: ${mm(A.stride)} stride, body level to ${fmt(bobMM, 1)} mm`; msg = 'Each foot runs flat and backwards along the ground for much of a turn, then lifts and swings forward. The crank turns one way at constant speed: one motor does it all.'; }
      out.innerHTML = `<div class="status ${kind}">${title}</div><div class="sub">${msg}</div>
        <div class="stats"><div class="stat"><div class="v">${A.ok ? mm(A.stride) : '–'}</div><div class="k">stride (flat stance)</div></div>
        <div class="stat"><div class="v" style="color:${A.ok && stepMM >= 10 ? 'var(--good)' : 'var(--warn)'}">${A.ok ? mm(A.step) : '–'}</div><div class="k">step height</div></div>
        <div class="stat"><div class="v" style="color:${A.ok && bobMM <= 2 ? 'var(--good)' : 'var(--bad)'}">${A.ok ? mm(A.bob, 1) : '–'}</div><div class="k">body bob (${st.legs} legs)</div></div>
        <div class="stat"><div class="v">${A.ok ? Math.round(A.duty * 100) + '%' : '–'}</div><div class="k">duty factor</div></div></div>
        <div class="kv"><span>Advance per crank turn</span><b>${A.ok ? mm(A.adv) : '–'}</b><span>Planted foot running forwards</span><b>${A.ok ? Math.round(A.backFrac * 100) + '% of its travel' : '–'}</b><span>Leg four-bar</span><b>${A.G.label}</b></div>
        <div class="legend"><span><i style="background:#059669"></i>stance: within 1 mm of the ground</span><span><i style="background:#2563eb"></i>swing</span></div>
        <div class="goal ${kind === 'good' ? 'done' : ''}"><span class="g"></span><span>Goal: body bob ≤ 2 mm, step height ≥ 10 mm, and no shuffling (planted foot running forwards under 10% of its travel).</span></div>`;
      ctx.banner(kind === 'good' ? '✓ ' + title : title, kind);
    }
    function reframe() {
      const A = An, xc = (A.ex0 + A.ex1) / 2, yb = A.ok ? 0.2 - A.yMin : Math.max(2, st.h + 2), top = yb + Math.max(0, st.y4) + 0.7;
      frameBox(ctx, A.ex0 - xc - 0.5, A.ex1 - xc + 0.5, 0, top);
    }
    function preset(v) { Object.assign(st, WALK_PRE[v]); Object.keys(sl).forEach((k) => sl[k].set(st[k])); render(); reframe(); }

    render(); reframe();
    ctx.hint('Drag to orbit · the ground slides under the planted foot, so the robot walks on the spot');
    return {
      update(t, dt) {
        const A = An; if (!A || !A.R.ok) return;
        const nL = st.legs, zs = LEGZ[nL], phs = LEGPH[nL];
        let rTh = 0, rSg = SG;
        if (A.ok) th = modP(th + A.dir * OM * dt, TAU);
        else { rs = modP(rs + OM * dt / Math.PI, 2); drive(A.R, rs, SG, dv); rTh = dv.th + A.gam; rSg = dv.sg; } // jammed design: rock it
        let minY = Infinity, li = -1, lowP = Math.min(0, st.y4) - 0.55; // lowP: lowest point of the body, pins and links
        for (let i = 0; i < nL; i++) {
          if (!solve(0, 0, st.x4, st.y4, 1, st.b, st.c, A.ok ? th + phs[i] : rTh, A.ok ? SG : rSg, o)) continue;
          walkFoot(st, o.ax, o.ay, o.bx, o.by, fp); placeLeg(legs[i], zs[i]); lowP = Math.min(lowP, o.ay - 0.11, o.by - 0.11);
          legs[i].nx = fp.px; if (fp.py < minY) { minY = fp.py; li = i; }
        }
        if (li < 0) return;
        robot.position.y = Math.max(0.2 - minY, -lowP); // the lowest foot (sphere r 0.2) rests on the ground; no other part may sink below it
        if (!fresh) gOff += legs[li].nx - legs[li].x0; // the ground moves with the planted foot: no slip
        fresh = false; for (let i = 0; i < nL; i++) legs[i].x0 = legs[i].nx;
        floor.position.x = modP(gOff, 0.5);
        const L0 = legs[0];
        lCrank.position.set(L0.ax / 2, L0.ay / 2, zs[0]); lFoot.position.set(L0.fx, L0.fy, zs[0] + 0.22);
      }
    };
  };

  /* =====================================================================
     Offline animated diagrams (SMIL). Keyframes come from the same solver, so the links stay joined.
     ===================================================================== */
  const SVO = '<svg viewBox="0 0 320 150" xmlns="http://www.w3.org/2000/svg" font-family="ui-sans-serif,-apple-system,Segoe UI,sans-serif" font-size="11">';
  const f1 = (v) => (Math.abs(v) < 0.05 ? 0 : v).toFixed(1);
  function svEl(tag, at, dur, sty) { // attributes given as arrays are animated through those keyframes
    let a = '', kids = '';
    Object.keys(at).forEach((n) => {
      const v = at[n];
      if (Array.isArray(v)) { a += ` ${n}="${f1(v[0])}"`; kids += `<animate attributeName="${n}" values="${v.map(f1).join(';')}" dur="${dur}s" repeatCount="indefinite"/>`; }
      else a += ` ${n}="${typeof v === 'number' ? f1(v) : v}"`;
    });
    return `<${tag}${a} ${sty || ''}>${kids}</${tag}>`;
  }
  // windshield wiper = crank-rocker (crank 1.3, coupler 4, rocker 2, ground 4)
  const SVG_WIPER = (function () {
    const K = 48, k = 22, X = (x) => 150 + k * x, Y = (y) => 118 - k * y, a = 1.3, b = 4, c = 2, arm = 95 / k, o = {};
    const Ax = [], Ay = [], Bx = [], By = [], Tx = [], Ty = [], Sx = [], Sy = [];
    let mn = 9, mx = -9;
    for (let i = 0; i <= K; i++) {
      solve(0, 0, 4, 0, a, b, c, -i / K * TAU, 1, o);
      const ux = (o.bx - 4) / c, uy = o.by / c, an = Math.atan2(uy, ux); mn = Math.min(mn, an); mx = Math.max(mx, an);
      Ax.push(X(o.ax)); Ay.push(Y(o.ay)); Bx.push(X(o.bx)); By.push(Y(o.by));
      Tx.push(X(4 + arm * ux)); Ty.push(Y(arm * uy)); Sx.push(X(4 + 0.45 * arm * ux)); Sy.push(Y(0.45 * arm * uy));
    }
    const d = 3, sw = Math.round((mx - mn) * R2D);
    return SVO + '<path d="M238 118 L295.4 36.1 A100 100 0 0 0 154.1 63.5 Z" fill="#dbeafe" opacity="0.8"/>'
      + '<circle cx="150" cy="118" r="28.6" fill="none" stroke="#c4b5fd" stroke-dasharray="3 3"/>'
      + '<text x="10" y="22" font-weight="700" fill="#0f172a">Windshield wiper</text><text x="10" y="38" fill="#334155">= a crank-rocker</text>'
      + '<text x="10" y="60" fill="#6d28d9">motor crank:</text><text x="10" y="74" fill="#6d28d9">turns round</text>'
      + `<text x="10" y="96" fill="#0f766e">wiper arm:</text><text x="10" y="110" fill="#0f766e">swings ${sw}°</text>`
      + svEl('line', { x1: 238, y1: 118, x2: Tx, y2: Ty }, d, 'stroke="#0d9488" stroke-width="2.5" stroke-linecap="round"')
      + svEl('line', { x1: Sx, y1: Sy, x2: Tx, y2: Ty }, d, 'stroke="#1e293b" stroke-width="5" stroke-linecap="round"')
      + svEl('line', { x1: Ax, y1: Ay, x2: Bx, y2: By }, d, 'stroke="#5b8def" stroke-width="4" stroke-linecap="round"')
      + svEl('line', { x1: 150, y1: 118, x2: Ax, y2: Ay }, d, 'stroke="#8b5cf6" stroke-width="5" stroke-linecap="round"')
      + svEl('line', { x1: 238, y1: 118, x2: Bx, y2: By }, d, 'stroke="#0d9488" stroke-width="5" stroke-linecap="round"')
      + '<path d="M141 132 L150 118 L159 132 Z M229 132 L238 118 L247 132 Z" fill="#94a3b8"/><circle cx="150" cy="118" r="4.5" fill="#334155"/><circle cx="238" cy="118" r="4.5" fill="#334155"/>'
      + svEl('circle', { cx: Ax, cy: Ay, r: 3 }, d, 'fill="#fff" stroke="#1e293b" stroke-width="1.5"')
      + svEl('circle', { cx: Bx, cy: By, r: 3 }, d, 'fill="#fff" stroke="#1e293b" stroke-width="1.5"') + '</svg>';
  })();
  // three poses → four-bar (same design as the "Lift & tilt a tray" task)
  const SVG_POSES = (function () {
    const k = 17, X = (x) => 180 + k * (x + 4.95), Y = (y) => 140 - k * (y - 1.6), K = 48, d = 5, des = SYN_DES1, m = SYN_M0, PC = ['#2563eb', '#d97706', '#059669'];
    const rect = `<rect x="${f1(-2.1 * k)}" y="${f1(-0.7 * k)}" width="${f1(4.2 * k)}" height="${f1(1.4 * k)}" rx="3"`;
    const g1 = [X(des.g1[0]), Y(des.g1[1])], g2 = [X(des.g2[0]), Y(des.g2[1])], bL = Math.hypot(m[1][0] - m[0][0], m[1][1] - m[0][1]);
    let s = SVO + '<text x="10" y="22" font-weight="700" fill="#0f172a">Three poses in,</text><text x="10" y="36" font-weight="700" fill="#0f172a">a four-bar out.</text>'
      + '<text x="10" y="58" fill="#334155">Each fixed pivot is</text><text x="10" y="72" fill="#334155">the centre of the</text><text x="10" y="86" fill="#334155">circle through its</text><text x="10" y="100" fill="#334155">moving pivot\'s</text><text x="10" y="114" fill="#334155">three positions.</text>'
      + `<circle cx="${f1(g1[0])}" cy="${f1(g1[1])}" r="${f1(des.a * k)}" fill="none" stroke="#a78bfa" stroke-dasharray="3 3"/>`
      + `<circle cx="${f1(g2[0])}" cy="${f1(g2[1])}" r="${f1(des.c * k)}" fill="none" stroke="#5eead4" stroke-dasharray="3 3"/>`;
    [210, 120, 30].forEach((al, i) => { const P = poseFwd(des, m, al, 1); s += `<g transform="translate(${f1(X(P.x))} ${f1(Y(P.y))}) rotate(${f1(-P.p * R2D)})">${rect} fill="none" stroke="${PC[i]}" stroke-width="1.5" stroke-dasharray="4 3"/><text y="4" text-anchor="middle" font-weight="700" fill="${PC[i]}">${i + 1}</text></g>`; });
    const tr = [], ro = [], M1x = [], M1y = [], M2x = [], M2y = [], o = {};
    for (let i = 0; i <= K; i++) {
      const al = 210 - 180 * (1 - Math.cos(TAU * i / K)) / 2, P = poseFwd(des, m, al, 1);
      solve(des.g1[0], des.g1[1], des.g2[0], des.g2[1], des.a, bL, des.c, al * D2R, 1, o);
      tr.push(f1(X(P.x)) + ' ' + f1(Y(P.y))); ro.push(f1(-P.p * R2D)); M1x.push(X(o.ax)); M1y.push(Y(o.ay)); M2x.push(X(o.bx)); M2y.push(Y(o.by));
    }
    const pin = (u, v) => `<circle cx="${f1(u * k)}" cy="${f1(-v * k)}" r="3.2" fill="#fff" stroke="#1e293b" stroke-width="1.5"/>`;
    s += svEl('line', { x1: g1[0], y1: g1[1], x2: M1x, y2: M1y }, d, 'stroke="#8b5cf6" stroke-width="4" stroke-linecap="round"')
      + svEl('line', { x1: g2[0], y1: g2[1], x2: M2x, y2: M2y }, d, 'stroke="#0d9488" stroke-width="4" stroke-linecap="round"')
      + `<g><animateTransform attributeName="transform" type="translate" values="${tr.join(';')}" dur="${d}s" repeatCount="indefinite"/><g><animateTransform attributeName="transform" type="rotate" values="${ro.join(';')}" dur="${d}s" repeatCount="indefinite"/>${rect} fill="#93b4f5" fill-opacity="0.8" stroke="#2563eb" stroke-width="1.5"/>${pin(m[0][0], m[0][1])}${pin(m[1][0], m[1][1])}</g></g>`
      + `<path d="M${f1(g1[0] - 8)} ${f1(g1[1] + 12)} L${f1(g1[0])} ${f1(g1[1])} L${f1(g1[0] + 8)} ${f1(g1[1] + 12)} Z M${f1(g2[0] - 8)} ${f1(g2[1] + 12)} L${f1(g2[0])} ${f1(g2[1])} L${f1(g2[0] + 8)} ${f1(g2[1] + 12)} Z" fill="#94a3b8"/>`
      + `<circle cx="${f1(g1[0])}" cy="${f1(g1[1])}" r="4.5" fill="#334155"/><circle cx="${f1(g2[0])}" cy="${f1(g2[1])}" r="4.5" fill="#334155"/></svg>`;
    return s;
  })();
  // the flat-stance leg, two legs half a turn apart
  const SVG_WALK = (function () {
    const P = WALK_PRE.flat, k = 14, X = (x) => 205 + k * (x - 1.7), Y = (y) => 20 + k * (4 - y), o = {}, f = {};
    const ft = (th) => { solve(0, 0, P.x4, P.y4, 1, P.b, P.c, th, -1, o); walkFoot(P, o.ax, o.ay, o.bx, o.by, f); return [f.px, f.py]; };
    const n = 120, fx = [], fy = []; let yMin = Infinity, kMin = 0;
    for (let i = 0; i < n; i++) { const q = ft(i / n * TAU); fx.push(q[0]); fy.push(q[1]); if (q[1] < yMin) { yMin = q[1]; kMin = i; } }
    const dir = fx[(kMin + 1) % n] - fx[(kMin + n - 1) % n] > 0 ? -1 : 1;
    const isSt = (i) => fy[modP(i, n)] <= yMin + 0.05, pt = (i) => f1(X(fx[modP(i, n)])) + ',' + f1(Y(fy[modP(i, n)]));
    let i0 = kMin, i1 = kMin; while (isSt(i0 - 1) && kMin - i0 < n) i0--; while (isSt(i1 + 1) && i1 - kMin < n) i1++;
    const all = [], stp = []; for (let i = 0; i <= n; i++) all.push(pt(i)); for (let i = i0; i <= i1; i++) stp.push(pt(i));
    let adv = 0; // ground speed for the dashes: advance per turn with two legs
    for (let j = 0; j < n; j++) { const kk = dir > 0 ? j : (n - j) % n, kn = dir > 0 ? (j + 1) % n : (2 * n - j - 1) % n, li = fy[kk] <= fy[(kk + n / 2) % n] ? 0 : n / 2; adv -= fx[(kn + li) % n] - fx[(kk + li) % n]; }
    const K = 60, d = 2.4, spd = Math.max(4, adv * k / d), gy = Y(yMin) + 4;
    const legSvg = (ph, op) => {
      const q = { Ax: [], Ay: [], Bx: [], By: [], Fx: [], Fy: [] };
      for (let i = 0; i <= K; i++) { const p = ft(dir * i / K * TAU + ph); q.Ax.push(X(o.ax)); q.Ay.push(Y(o.ay)); q.Bx.push(X(o.bx)); q.By.push(Y(o.by)); q.Fx.push(X(p[0])); q.Fy.push(Y(p[1])); }
      return `<g opacity="${op}">` + svEl('line', { x1: X(0), y1: Y(0), x2: q.Ax, y2: q.Ay }, d, 'stroke="#8b5cf6" stroke-width="4" stroke-linecap="round"')
        + svEl('line', { x1: X(P.x4), y1: Y(P.y4), x2: q.Bx, y2: q.By }, d, 'stroke="#0d9488" stroke-width="4" stroke-linecap="round"')
        + svEl('line', { x1: q.Ax, y1: q.Ay, x2: q.Bx, y2: q.By }, d, 'stroke="#5b8def" stroke-width="4" stroke-linecap="round"')
        + svEl('line', { x1: q.Ax, y1: q.Ay, x2: q.Fx, y2: q.Fy }, d, 'stroke="#5b8def" stroke-width="3" stroke-linecap="round"')
        + svEl('line', { x1: q.Bx, y1: q.By, x2: q.Fx, y2: q.Fy }, d, 'stroke="#5b8def" stroke-width="3" stroke-linecap="round"')
        + svEl('circle', { cx: q.Fx, cy: q.Fy, r: 4 }, d, 'fill="#1e293b"') + '</g>';
    };
    return SVO + '<text x="10" y="22" font-weight="700" fill="#0f172a">One motor,</text><text x="10" y="36" font-weight="700" fill="#0f172a">two legs.</text>'
      + '<text x="10" y="58" fill="#047857">green: flat stance</text><text x="10" y="72" fill="#047857">on the ground</text>'
      + '<text x="10" y="94" fill="#1d4ed8">blue: the foot lifts</text><text x="10" y="108" fill="#1d4ed8">and swings forward</text>'
      + `<line x1="140" y1="${f1(gy)}" x2="316" y2="${f1(gy)}" stroke="#94a3b8" stroke-width="3" stroke-dasharray="8 6"><animate attributeName="stroke-dashoffset" values="0;14" dur="${(14 / spd).toFixed(2)}s" repeatCount="indefinite"/></line>`
      + `<rect x="${f1(X(-0.75))}" y="${f1(Y(4.05))}" width="${f1(k * 3.85)}" height="${f1(k * 4.6)}" rx="4" fill="#93b4f5" fill-opacity="0.5" stroke="#5b8def"/>`
      + `<polyline points="${all.join(' ')}" fill="none" stroke="#2563eb" stroke-width="1.5" stroke-dasharray="3 2"/><polyline points="${stp.join(' ')}" fill="none" stroke="#059669" stroke-width="3"/>`
      + legSvg(Math.PI, 0.45) + legSvg(0, 1)
      + `<circle cx="${f1(X(0))}" cy="${f1(Y(0))}" r="4" fill="#334155"/><circle cx="${f1(X(P.x4))}" cy="${f1(Y(P.y4))}" r="4" fill="#334155"/></svg>`;
  })();

  /* =====================================================================
     Lessons and practice cards
     ===================================================================== */
  LESSONS.push({
    id: 'fourbar', ch: 'links', title: 'The four-bar linkage', blurb: 'Grashof, transmission angle and coupler curves: proportions decide everything.',
    take: 'Link proportions decide whether the crank turns all the way round (Grashof), how well the linkage can push (transmission angle) and the path its coupler draws.',
    scene: 'fourbar',
    idea: 'Four links and four pins: the <b>crank</b> turns, the <b>coupler</b> floats, the <b>rocker</b> swings, and the frame is the fourth link. <b>Grashof</b>: if the shortest plus the longest link is no more than the other two (<span class="eq">s + l ≤ p + q</span>), at least one link turns fully. The <b>transmission angle μ</b> between coupler and rocker shows how well force gets through, and every point on the coupler traces a <b>coupler curve</b>.',
    real: 'Windshield wipers, pumpjacks, sewing machines, excavator and loader buckets, suspensions and folding seats are four-bars. Prof. Anurag Purwar\'s free <b>MotionGen</b> app (Stony Brook University), used by more than 100,000 people, lets you sketch and simulate them in seconds.',
    tries: [
      'Start with the <b>Crank-rocker</b>. The purple crank turns fully and the rocker swings. Watch the μ label at the rocker pin: it stays green, between about 44° and 115°.',
      'Raise <b>Crank (input)</b> past 50 mm. When s + l exceeds p + q the class turns non-Grashof: the crank can no longer go round, so it is driven back and forth between two dead points (dashed).',
      'Pick <b>Double-crank</b>: the frame is now the shortest link, so both side links turn fully (a drag link). Then pick <b>Double-rocker</b>: nothing turns fully.',
      'Pick <b>Chebyshev straight-line</b>: for about half of each turn the coupler point runs along a nearly straight line at nearly constant speed. Nudge <b>Along the coupler from the crank pin</b> and watch the straight part bend.',
      'Back on the crank-rocker, shorten <b>Rocker (output)</b> to 45 mm: near one end of the stroke μ passes 140° and the arc turns amber; at 42 mm it passes 150° and turns red.'
    ],
    deeper: '<b>Grashof</b>: with s and l the shortest and longest links and p, q the others, <span class="eq">s + l ≤ p + q</span> means at least one link turns fully relative to the others. Which one depends on where the shortest link sits: next to the frame gives a crank-rocker, the frame itself a double-crank, opposite the frame a Grashof double-rocker (only the coupler turns fully). <span class="eq">s + l = p + q</span> is a <b>change point</b>: it can fold flat and flip branch. <span class="eq">s + l > p + q</span> is a triple-rocker. <b>Position</b>: the crank angle θ fixes the crank pin A; the rocker pin B is where a circle of radius b about A meets a circle of radius c about the rocker pivot. They meet twice (two <b>branches</b>, open and crossed) or not at all. With <span class="eq">D² = a² + d² − 2ad·cos θ</span>, the <b>transmission angle</b> is <span class="eq">cos μ = (b² + c² − D²) / 2bc</span>, extreme at θ = 0° and 180°. The input stops where D reaches b + c or |b − c|: coupler and rocker in line, a dead point. In a crank-rocker the <b>toggle</b> positions (crank and coupler in line) are where the rocker reverses; the crank angles between them set the time ratio. A coupler curve is in general a curve of degree six, and each one can be drawn by three different four-bars (Roberts–Chebyshev cognates). The Chebyshev λ / Hoekens proportions crank : ground : coupler : rocker = 1 : 2 : 2.5 : 2.5, with the point 5 along the coupler, give a near-straight line over about half a turn. Lengths here are representative (1 unit = 20 mm); links are rigid and pins have no clearance.'
  });
  LESSONS.push({
    id: 'synth', ch: 'links', title: 'Design a linkage from poses', blurb: 'Three target poses in, a four-bar out. Then check it for defects.',
    take: 'Specify the motion you need and let geometry find the linkage: each fixed pivot is the centre of the circle through its moving pivot\'s three positions. Then check the result for branch, order and Grashof defects.',
    scene: 'synth',
    idea: '<b>Motion generation</b>: the tray (the coupler) must pass through three <b>poses</b>, shown as dashed ghosts. Choose where the two <b>moving pivots</b> sit on the tray. Each one visits three points, and the only fixed pivot that keeps a pinned link the same length to all three is the <b>centre of the circle through them</b>. Two such links make a four-bar.',
    real: 'MotionGen (from Prof. Purwar\'s lab) works this way and goes further: give it poses or a path and it returns linkages, and it switches to a slider when a pivot would be at infinity. Loader buckets, bonnet and boot-lid hinges, fold-away seats and patient-transfer aids are designed like this.',
    tries: [
      '<b>Lift & tilt a tray</b>: the crank carries the tray exactly through poses 1 → 2 → 3 (each ghost lights up as the tray passes).',
      'Select <b>Input pivot</b> and drag <b>along the tray</b>. The input fixed pivot moves to the centre of a new circle. Three poses have endless solutions, so you pick the one that fits your machine. Watch the verdict.',
      '<b>Slide it straight</b>: every point of the tray moves along a straight line, so the circle centres are at infinity. A slider (or a parallelogram) is the answer.',
      '<b>Branch trap</b>: the circles exist, but at pose 3 the linkage is assembled the other way round. It would have to be taken apart to get there.',
      '<b>Big swing</b>: the result is non-Grashof, so the input only rocks. Fine for a lift-and-return task, not for a motor turning round.'
    ],
    deeper: 'A moving pivot\'s three positions M¹, M², M³ define one circle. Its centre, where the perpendicular bisectors of M¹M² and M²M³ meet, is the only fixed pivot that keeps a pinned link the same length in all three poses. Any choice of the two moving pivots gives a four-bar, so three poses leave four free parameters. <b>Four poses</b> leave a one-parameter family, traced by the Burmester <b>centre-point and circle-point curves</b> (cubics). <b>Five poses</b> give at most four <b>Burmester points</b> (0, 2 or 4 real), so at most six four-bars; more poses can only be matched approximately. Every result must then be checked for <b>branch</b> defects (all poses in the same assembly), <b>order</b> defects (poses reached in sequence) and <b>Grashof</b> type (can a motor drive it round?). Prof. Purwar and colleagues unified <b>type and dimensional synthesis</b>: each pose becomes a point in a kinematic image space, a general algebraic constraint is fitted to those points by least squares, and the fitted coefficients themselves say whether each dyad is pin–pin (a circle) or pin–slider (a line). That is how MotionGen handles any number of poses. Poses here are representative; the tray is 84 × 28 mm.'
  });
  LESSONS.push({
    id: 'walker', ch: 'links', title: 'Challenge: a walking leg', blurb: 'Shape a coupler curve into a stride: flat stance, lifted swing.',
    take: 'Shape a coupler curve with a flat bottom and a lifted top, and one motor\'s rotation becomes walking.',
    scene: 'walker',
    idea: 'Each leg is a four-bar on one shared crank, and the <b>foot</b> is a coupler point. On the <b>stance</b> part of its path (green) it must run flat and backwards along the ground; then it <b>lifts</b> and swings forward (blue). The lowest foot carries the body, so a flat stance means a level ride.',
    real: 'Walking toys, Chebyshev\'s 1878 plantigrade machine and the linkage-driven walking robots that Prof. Purwar\'s freshman design students build with SnappyXO kits all work this way. His lab has used the same path and motion synthesis for a sit-to-stand assist that guides a person along a natural rising motion.',
    tries: [
      'The default <b>Flat-stance leg</b> on 4 legs: the body stays level to well under 1 mm while each foot lifts about 15 mm.',
      'Choose <b>2 legs, 180° apart</b>: the body still rides within about 2 mm, but at the start of each stance the planted foot runs forwards, so the robot shuffles (see the verdict).',
      'Try <b>Straight-line λ, hung below</b>: its straight edge faces its own pivots, so hung under a body the foot walks on the rounded side and the body bobs.',
      'Try <b>Foot under the crank</b>: the foot traces a near circle, so the body rides up and down every step.',
      'Challenge: from the flat-stance leg, change <b>Foot: along the coupler</b>, <b>Foot: drop below the coupler</b> and the rocker pivot to win a longer stride while keeping the goal green.'
    ],
    deeper: 'The body rides on the lowest foot, so <b>body bob</b> is the spread of the lowest foot height over a turn. <b>Duty factor</b> is the fraction of a turn a foot spends within 1 mm of its lowest point. With N legs evenly phased, one foot is always within ±180°/N of the bottom of its path, so more legs hide a rounded path, and a duty factor of at least 1/N keeps a foot planted. Feet that touch at the same time must also move at the same speed, or they scuff. The flat-stance leg borrows the idea of a <b>slider-crank</b>: a long hanging rocker guides the far coupler pin almost straight, and a foot hung below the coupler then traces a curve with a nearly flat bottom and a lifted top. The Chebyshev λ (Hoekens) curve is flat on the side that faces its own pivots, which is why it needs a different arrangement to walk. Numbers are representative: 20 mm crank, rigid links, no slip or ground compliance. For a sit-to-stand aid the same tools do motion generation: record a person\'s natural poses, then synthesize a linkage that guides the body through them.'
  });
  Object.assign(PRACTICE, {
    fourbar: {
      title: 'Crank-rockers at work: wipers, pumps and MotionGen',
      how: 'A windshield wiper, a pumpjack and a sewing machine all turn a motor\'s rotation into a swing with a <b>crank-rocker</b>. Designers choose the proportions first (Grashof class, rocker swing, transmission angle, time ratio), then check them by simulation, for example in Prof. Anurag Purwar\'s free <b>MotionGen</b> app.',
      steps: [
        'Write down the motion you need: full rotation in; swing angle and time ratio out.',
        'Choose lengths so the input is the shortest link, next to the frame, with s + l < p + q.',
        'Check μ over the whole turn (aim for 40°–140°) and find the toggle positions, where the output reverses and where it would jam if driven from the output.',
        'Simulate it (MotionGen or CAD), then allow for pin clearance and link stiffness before you build.'
      ],
      svg: SVG_WIPER,
      svgCap: 'A wiper is a crank-rocker: the motor crank turns round and round, and the rocker, with the wiper arm on its shaft, swings back and forth.',
      photos: [
        { f: 'Crank-Rocker 4-bar Linkage.gif', cap: 'A crank-rocker: one link turns fully while the opposite link rocks.', by: 'Arglin Kampling' },
        { f: "Chebyshev's Lambda Mechanism animated.gif", cap: 'Chebyshev\'s λ (Hoekens) linkage: for about half a turn the coupler point runs almost straight.', by: 'Van helsing' }
      ]
    },
    synth: {
      title: 'Motion synthesis: MotionGen, loaders and hinges',
      how: 'When a part must be carried through set positions (a loader bucket going dig, carry, dump; a bonnet or boot lid; a fold-away seat; a patient-transfer aid), designers specify the <b>poses</b> and synthesize the linkage. <b>MotionGen</b> takes poses and returns four-bar and six-bar solutions, choosing pins or sliders by fitting the data.',
      steps: [
        'Sketch the moving body and its key poses: 3 for the exact construction, up to 5 with Burmester theory, more with least-squares fitting.',
        'Put the moving pivots where there is room on the body; each fixed pivot is the centre of the circle through its three positions.',
        'Reject solutions with branch, order or Grashof defects, or with fixed pivots that land where nothing can be mounted.',
        'Animate the result over its whole range, check μ and clearances, then size the links and pins for the loads.'
      ],
      svg: SVG_POSES,
      svgCap: 'Three target poses (dashed). The four-bar found by the circle-centre construction carries the tray through all three.',
      photos: [{ f: 'DAEWOO Wheel Loader.jpg', cap: 'A wheel loader: the lift arms and bucket links are laid out so the bucket passes through its dig, carry and dump poses.' }]
    },
    walker: {
      title: 'Walking toys, student robots and sit-to-stand aids',
      how: 'Walking toys and linkage robots use one motor and a coupler curve with a flat bottom. At Stony Brook, Prof. Purwar\'s freshman design students design such legs in MotionGen and build walking robots from <b>SnappyXO</b> kits. His lab has applied the same synthesis tools to a <b>sit-to-stand assist</b> device that guides a person along a natural rising path.',
      steps: [
        'Draw the foot path you want: a flat stance as long as the stride, a lift that clears obstacles, and a return.',
        'Synthesize a four-bar (or six-bar) whose coupler curve fits that path, then check that the crank turns fully.',
        'Phase several legs on one crank so a foot is always on the flat part, and check that planted feet move together.',
        'Build it, then tune the foot position and pivot locations: small changes reshape the curve a lot.'
      ],
      svg: SVG_WALK,
      svgCap: 'One crank drives two legs half a turn apart. Each foot runs flat along the ground (green), then lifts and swings forward (blue).',
      photos: [{ f: 'Tchebyshevs plantigrade machine.gif', cap: 'Chebyshev\'s plantigrade machine (1878), an early linkage walking machine built on his straight-line linkage.', by: 'MichaelFrey' }]
    }
  });
})();
