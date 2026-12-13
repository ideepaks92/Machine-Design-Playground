/* =====================================================================
   Load-path scene — block building + live plane-stress FEA.
   cfg: { variants:[{id,label}], sandbox:bool, view:'stress'|'flow', tool:'view'|'block' }
   ===================================================================== */
SCENES.fea = function (ctx, cfg) {
  const NX = 24, NY = 14, OX = -12, F = 2000;
  const MAT = { h: 25, t: 25, E: 200000, nu: 0.29, rho: 7850, yield: 250 };
  const DIR = { down: [0, -1], left: [-1, 0], up: [0, 1], right: [1, 0] };
  const C = MD.CELL;
  const variants = cfg.variants || [{ id: cfg.preset, label: '' }];
  const world = new THREE.Group(); ctx.root.add(world);
  let pre, cells, keepout, loads, res, base = null, count0 = 0, undo = [], view = cfg.view || 'stress', tool = cfg.tool || 'block';
  let defScale = 1, stroke = null, compare = null;
  // ---- meshes
  const MAXV = NX * NY * 36;
  const sGeo = new THREE.BufferGeometry();
  sGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(MAXV * 3), 3));
  sGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(MAXV * 3), 3));
  const sMesh = new THREE.Mesh(sGeo, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.55, metalness: 0.05 }));
  sMesh.castShadow = true; sMesh.receiveShadow = true; sMesh.frustumCulled = false;
  const eGeo = new THREE.BufferGeometry(); eGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NX * NY * 8 * 3), 3));
  const eMesh = new THREE.LineSegments(eGeo, new THREE.LineBasicMaterial({ color: 0x0f172a, transparent: true, opacity: 0.22 })); eMesh.frustumCulled = false;
  const fGeo = new THREE.BufferGeometry();
  fGeo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(NX * NY * 12 * 3), 3));
  fGeo.setAttribute('color', new THREE.BufferAttribute(new Float32Array(NX * NY * 12 * 3), 3));
  const fMesh = new THREE.Mesh(fGeo, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.DoubleSide })); fMesh.frustumCulled = false; fMesh.renderOrder = 5;
  const groundG = new THREE.Group(), keepG = new THREE.Group(), loadG = new THREE.Group();
  const hot = G3.mesh(new THREE.TorusGeometry(0.62, 0.07, 10, 40), new THREE.MeshBasicMaterial({ color: 0xdc2626 }), false); hot.renderOrder = 6;
  const hotLab = G3.label('', { color: '#b91c1c', size: 0.42 });
  const mech = G3.sphere(0.3, COL.hot); mech.visible = false;
  world.add(sMesh, eMesh, fMesh, groundG, keepG, loadG, hot, hotLab, mech);
  // build-area grid on the back plane
  (function () { const pts = []; for (let i = 0; i <= NX; i++) pts.push(new THREE.Vector3(i + OX, 0, -0.52), new THREE.Vector3(i + OX, NY, -0.52)); for (let j = 0; j <= NY; j++) pts.push(new THREE.Vector3(OX, j, -0.52), new THREE.Vector3(OX + NX, j, -0.52));
    const g = new THREE.LineSegments(new THREE.BufferGeometry().setFromPoints(pts), new THREE.LineBasicMaterial({ color: 0xcbd5e1, transparent: true, opacity: 0.7 })); world.add(g);
    const back = new THREE.Mesh(new THREE.PlaneGeometry(NX, NY), new THREE.MeshStandardMaterial({ color: 0xffffff, transparent: true, opacity: 0.55 })); back.position.set(OX + NX / 2, NY / 2, -0.53); back.receiveShadow = true; world.add(back); })();
  world.add(G3.floor(-0.02, 40, { step: 1 }));
  // ghost
  const ghost = new THREE.Mesh(new THREE.BoxGeometry(1, 1, 1.06), new THREE.MeshBasicMaterial({ color: 0x22c55e, transparent: true, opacity: 0.35, depthWrite: false })); ghost.visible = false; world.add(ghost);
  const wedgeGeos = {}; [2, 3, 4, 5].forEach((c) => { wedgeGeos[c] = prism(c); });
  function prism(c) { const miss = c - 2; const K = [[0, 0], [1, 0], [1, 1], [0, 1]]; const ord = [1, 2, 3].map((k) => K[(miss + k) % 4]);
    const sh = new THREE.Shape(); sh.moveTo(ord[0][0] - 0.5, ord[0][1] - 0.5); sh.lineTo(ord[1][0] - 0.5, ord[1][1] - 0.5); sh.lineTo(ord[2][0] - 0.5, ord[2][1] - 0.5); sh.closePath();
    const g = new THREE.ExtrudeGeometry(sh, { depth: 1.06, bevelEnabled: false }); g.translate(0, 0, -0.53); return g; }

  /* ---------- UI ---------- */
  if (variants.length > 1) ctx.ui.seg(null, variants, variants[0].id, (id) => load(id));
  ctx.ui.seg('Show', [{ id: 'stress', label: 'Stress map' }, { id: 'flow', label: 'Force flow' }], view, (v) => { view = v; paint(); renderOut(); });
  const outEl = ctx.ui.out();
  const chart = cfg.stvenant ? ctx.ui.chart() : null;
  const toolList = [[{ id: 'view', label: 'View', title: 'View only (drag to orbit)' }],
    [{ id: 'block', label: '■ Block', title: 'Add a solid block (drag to paint)' }, { id: 'w4', label: '◣', title: 'Wedge' }, { id: 'w5', label: '◢', title: 'Wedge' }, { id: 'w3', label: '◤', title: 'Wedge' }, { id: 'w2', label: '◥', title: 'Wedge' }, { id: 'erase', label: '⌫ Erase', title: 'Remove blocks (drag)' }]];
  if (cfg.sandbox) toolList.push([{ id: 'ground', label: '⚓ Support', title: 'Fixed support block' }, { id: 'load', label: '↓ Load', title: 'Click a corner to add / turn / remove a load' }]);
  toolList.push([{ id: 'undo', label: '↶', title: 'Undo', action: true }, { id: 'reset', label: '⟲', title: 'Reset to the starting design', action: true }]);
  const tb = ctx.tools(toolList, tool, (id) => {
    if (id === 'undo') { doUndo(); tb.set(tool); return; }
    if (id === 'reset') { load(pre.id); tb.set(tool); return; }
    tool = id; ctx.setOrbitLeft(tool === 'view'); ghost.visible = false;
    ctx.hint(tool === 'view' ? 'Drag to orbit · scroll to zoom · pick a tool to build' : 'Left-drag to build · right-drag to orbit · scroll to zoom');
  });
  ctx.setOrbitLeft(tool === 'view');
  ctx.hint(tool === 'view' ? 'Drag to orbit · scroll to zoom · pick a tool to build' : 'Left-drag to build · right-drag to orbit · scroll to zoom');

  /* ---------- model ---------- */
  function countBlocks(c) { let n = 0; for (const v of c) { if (v === C.SOLID) n += 1; else if (C.isWedge(v)) n += 0.5; } return n; }
  // is there material along the grid line where a push arrow onto this load's node would lie?
  function pushBlocked(l) { const d = DIR[l.dir], is = d[0] > 0 ? [l.i - 1] : d[0] < 0 ? [l.i] : [l.i - 1, l.i], js = d[1] > 0 ? [l.j - 1] : d[1] < 0 ? [l.j] : [l.j - 1, l.j];
    return is.some((i) => js.some((j) => i >= 0 && j >= 0 && i < NX && j < NY && cells[j * NX + i] !== C.EMPTY)); }
  function solve(c, L) { return MD.solveBlocks({ nx: NX, ny: NY, cells: c, ...MAT, loads: L.map((l) => ({ i: l.i, j: l.j, fx: DIR[l.dir][0] * F, fy: DIR[l.dir][1] * F })) }); }
  function load(id) {
    pre = PRESETS.lp.find((p) => p.id === id);
    const d = PRESETS.decodeMap(pre.map, NX, NY); cells = d.cells; keepout = d.keepout; loads = pre.loads.map((l) => ({ ...l }));
    undo = []; count0 = countBlocks(cells);
    res = solve(cells, loads); base = res;
    compare = null;
    if (pre.compareWith) { const o = PRESETS.lp.find((p) => p.id === pre.compareWith); const od = PRESETS.decodeMap(o.map, NX, NY); const r = solve(od.cells, o.loads); compare = { name: o.name.split(' (')[0], k: r.stiffness, m: countBlocks(od.cells) * massPer() }; }
    buildStatic(); paint(); renderOut();
    ctx.setInfo({ idea: ctx.lesson.idea + (variants.length > 1 ? '<br><span class="sub">' + pre.lesson + '</span>' : ''), real: pre.real, tries: pre.tries || [] });
    ctx.frame([5, 9.5, 29], [0, 7, 0]);
  }
  const massPer = () => (MAT.h * MAT.h * MAT.t * 1e-9) * MAT.rho; // kg per block
  function resolve() { res = solve(cells, loads); paint(); renderOut(); }
  function snapshot() { undo.push({ cells: cells.slice(), loads: loads.map((l) => ({ ...l })) }); if (undo.length > 60) undo.shift(); }
  function doUndo() { const s = undo.pop(); if (!s) { ctx.toast('Nothing to undo'); return; } cells = s.cells; loads = s.loads; buildStatic(); resolve(); }

  function buildStatic() {
    groundG.clear(); keepG.clear();
    const gpos = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (cells[j * NX + i] === C.GROUND) gpos.push([i, j]);
    if (gpos.length) {
      const im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), G3.mat(0x64748b, { roughness: 0.8 }), gpos.length);
      const m = new THREE.Matrix4(); gpos.forEach(([i, j], k) => { m.makeTranslation(i + OX + 0.5, j + 0.5, 0); im.setMatrixAt(k, m); }); im.castShadow = im.receiveShadow = true; groundG.add(im);
      const hat = G3.hatchTexture('rgba(255,255,255,0.35)');
      const gm = new THREE.MeshBasicMaterial({ map: hat, transparent: true, depthWrite: false });
      const pl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), gm, gpos.length); gpos.forEach(([i, j], k) => { m.makeTranslation(i + OX + 0.5, j + 0.5, 0.505); pl.setMatrixAt(k, m); }); groundG.add(pl);
    }
    const kpos = []; for (let j = 0; j < NY; j++) for (let i = 0; i < NX; i++) if (keepout[j * NX + i]) kpos.push([i, j]);
    if (kpos.length) {
      const km = new THREE.MeshBasicMaterial({ map: G3.hatchTexture('rgba(220,38,38,0.35)'), transparent: true, depthWrite: false });
      const pl = new THREE.InstancedMesh(new THREE.PlaneGeometry(1, 1), km, kpos.length); const m = new THREE.Matrix4();
      kpos.forEach(([i, j], k) => { m.makeTranslation(i + OX + 0.5, j + 0.5, 0); pl.setMatrixAt(k, m); }); keepG.add(pl);
      let cx = 0, cy = 0; kpos.forEach(([i, j]) => { cx += i; cy += j; }); const lab = G3.label('work zone: keep clear', { color: '#b91c1c', size: 0.36 }); lab.position.set(cx / kpos.length + OX + 0.5, cy / kpos.length + 0.5, 0.3); keepG.add(lab);
    }
    loadG.clear(); loads.forEach((l, k) => { const a = G3.arrow(COL.load, { r: 0.09, head: 0.55, mat: { unique: true } }); a.userData.load = l; loadG.add(a); if (k === 0) { const lb = G3.label(`F = ${F / 1000} kN`, { color: '#be123c', size: 0.36 }); a.userData.lab = lb; loadG.add(lb); } });
  }

  /* ---------- drawing ---------- */
  const tmpC = new THREE.Color(), colA = new THREE.Color(), colB = new THREE.Color();
  let frameF = 1, nodeColors = [];
  function nodeXY(n, f) { const i = n % (NX + 1), j = Math.floor(n / (NX + 1)); const s = defScale * f; return [i + OX + (res.ux[n] || 0) * s, j + (res.uy[n] || 0) * s]; }
  function paint() {
    if (!res) return;
    const vmMax = res.vmMax || 1;
    defScale = res.ok && res.umax > 0 ? 1.1 / res.umax : 0;
    nodeColors = []; if (res.ok) for (let n = 0; n < res.nodeVM.length; n++) nodeColors.push(G3.cmap(Math.pow((res.nodeVM[n] || 0) / vmMax, 0.75)));
    buildGeometry(frameF);
    // hot spot
    hot.visible = hotLab.visible = !!(res.ok && res.maxEl && view === 'stress');
    mech.visible = !!(res.mechanism && res.mechNode);
    if (mech.visible) mech.position.set(res.mechNode.i + OX, res.mechNode.j, 0.6);
    void vmMax;
  }
  function buildGeometry(f) {
    const pos = sGeo.attributes.position.array, col = sGeo.attributes.color.array, ep = eGeo.attributes.position.array;
    const fp = fGeo.attributes.position.array, fc = fGeo.attributes.color.array;
    let v = 0, e = 0, fv = 0;
    const vmMax = res.vmMax || 1;
    const neutral = new THREE.Color(view === 'flow' ? 0xdfe6f0 : 0xc9d6ea), grey = new THREE.Color(0xb8bec7);
    let smax = 1e-9; if (view === 'flow') for (const el of res.elems) smax = Math.max(smax, Math.abs(el.s1 || 0), Math.abs(el.s2 || 0));
    const emit = (els, deformed, colorFn) => {
      for (const el of els) {
        const P = el.nodes.map((n) => (deformed ? nodeXY(n, f) : [n % (NX + 1) + OX, Math.floor(n / (NX + 1))]));
        const Cs = el.nodes.map((n) => colorFn(n));
        const m = P.length;
        const put = (p, z, c) => { pos[3 * v] = p[0]; pos[3 * v + 1] = p[1]; pos[3 * v + 2] = z; col[3 * v] = c.r; col[3 * v + 1] = c.g; col[3 * v + 2] = c.b; v++; };
        for (let k = 1; k < m - 1; k++) { put(P[0], 0.5, Cs[0]); put(P[k], 0.5, Cs[k]); put(P[k + 1], 0.5, Cs[k + 1]); }
        for (let k = 1; k < m - 1; k++) { put(P[0], -0.5, Cs[0]); put(P[k + 1], -0.5, Cs[k + 1]); put(P[k], -0.5, Cs[k]); }
        for (let k = 0; k < m; k++) { const a = P[k], b = P[(k + 1) % m], ca = Cs[k], cb = Cs[(k + 1) % m];
          put(a, 0.5, ca); put(a, -0.5, ca); put(b, -0.5, cb); put(a, 0.5, ca); put(b, -0.5, cb); put(b, 0.5, cb);
          ep[3 * e] = a[0]; ep[3 * e + 1] = a[1]; ep[3 * e + 2] = 0.505; e++; ep[3 * e] = b[0]; ep[3 * e + 1] = b[1]; ep[3 * e + 2] = 0.505; e++; }
        if (view === 'flow' && deformed && el.s1 !== undefined) {
          let cx = 0, cy = 0; P.forEach((p) => { cx += p[0]; cy += p[1]; }); cx /= m; cy /= m;
          [[el.s1, el.ang], [el.s2, el.ang + Math.PI / 2]].forEach(([s, a]) => {
            const r = Math.abs(s) / smax; if (r < 0.02) return;
            const L = 0.46 * Math.sqrt(r) + 0.06, W = 0.035 + 0.09 * Math.sqrt(r);
            const dx = Math.cos(a), dy = Math.sin(a);
            const q = [[cx - dx * L - dy * W, cy - dy * L + dx * W], [cx + dx * L - dy * W, cy + dy * L + dx * W], [cx + dx * L + dy * W, cy + dy * L - dx * W], [cx - dx * L + dy * W, cy - dy * L - dx * W]];
            colA.setHex(s > 0 ? 0xdc2626 : 0x1d4ed8); tmpC.setHex(0xf1f5f9).lerp(colA, 0.35 + 0.65 * Math.sqrt(r));
            [0, 1, 2, 0, 2, 3].forEach((k) => { fp[3 * fv] = q[k][0]; fp[3 * fv + 1] = q[k][1]; fp[3 * fv + 2] = 0.53; fc[3 * fv] = tmpC.r; fc[3 * fv + 1] = tmpC.g; fc[3 * fv + 2] = tmpC.b; fv++; });
          });
        }
      }
    };
    const okStress = res.ok && view === 'stress';
    const nodeCol = (n) => (okStress && nodeColors[n] ? nodeColors[n] : neutral);
    emit(res.elems, res.ok, nodeCol);
    emit(res.floatingElems || [], false, () => grey);
    sGeo.setDrawRange(0, v); sGeo.attributes.position.needsUpdate = true; sGeo.attributes.color.needsUpdate = true; sGeo.computeVertexNormals();
    eGeo.setDrawRange(0, e); eGeo.attributes.position.needsUpdate = true;
    fGeo.setDrawRange(0, fv); fGeo.attributes.position.needsUpdate = true; fGeo.attributes.color.needsUpdate = true;
    // loads
    loadG.children.forEach((a) => { const l = a.userData.load; if (!l) return; const n = l.j * (NX + 1) + l.i; const p = res.ok ? nodeXY(n, f) : [l.i + OX, l.j]; const d = DIR[l.dir];
      const s = pushBlocked(l) ? -1 : 1; // a push onto the node, or a pull from it where a push would lie along the material
      const tip = new THREE.Vector3(p[0], p[1], 0.55); G3.setArrow(a, s > 0 ? tip.clone().add(new THREE.Vector3(-d[0] * 2.2, -d[1] * 2.2, 0)) : tip, new THREE.Vector3(d[0], d[1], 0), 2.2);
      if (a.userData.lab) a.userData.lab.position.set(p[0] - s * d[0] * 1.1, p[1] - s * d[1] * 1.1, 0.55); }); // on the arrow shaft
    if (res.ok && res.maxEl) { let cx = 0, cy = 0; res.maxEl.nodes.forEach((n) => { const p = nodeXY(n, f); cx += p[0]; cy += p[1]; }); cx /= res.maxEl.nodes.length; cy /= res.maxEl.nodes.length; hot.position.set(cx, cy, 0.56); hotLab.position.set(cx, cy, 0.56); G3.setLabel(hotLab, `peak ${fmt(res.vmMax, 0)} MPa`); }
  }

  /* ---------- readout ---------- */
  function renderOut() {
    const k = res.ok ? res.stiffness : 0, k0 = base.stiffness, mass = countBlocks(cells) * massPer();
    const added = countBlocks(cells) - count0;
    let msg = null, kind = 'warn';
    const attached = res.loadsApplied === loads.length;
    if (!res.ok) { msg = res.mechanism ? '⚠ ' + res.msg : '⚠ ' + res.msg; kind = 'bad'; }
    else if (!attached) { msg = '⚠ A load is not attached to any block. Put material under the red arrow.'; }
    else if (res.floating) { msg = `${res.floating} block(s) are floating (grey). They aren't connected to anything grounded.`; }
    const g = pre.goal; let done = false;
    if (g && res.ok && attached) {
      if (g.type === 'stiff') done = k / k0 >= g.ratio && added <= g.budget;
      if (g.type === 'lighten') done = -added >= g.remove && k / k0 >= g.keep;
      if (g.type === 'stress') done = res.vmMax / base.vmMax <= g.ratio && added <= g.budget;
    }
    if (done) { msg = '✓ Goal reached. Nice load path!'; kind = 'good'; }
    ctx.banner(msg, kind);
    const twoLoads = loads.length > 1;
    let prog = '';
    if (g && res.ok) {
      if (g.type === 'stiff') prog = `stiffness ×${fmt(k / k0, 2)} of ${g.ratio} · blocks +${fmt(added, 1)} of ${g.budget}`;
      if (g.type === 'lighten') prog = `removed ${fmt(-added, 1)} of ${g.remove} · stiffness kept ${fmt(100 * k / k0, 0)}% (need ${g.keep * 100}%)`;
      if (g.type === 'stress') prog = `peak stress ${fmt(100 * res.vmMax / base.vmMax, 0)}% of start (need ≤ ${g.ratio * 100}%) · blocks +${fmt(added, 1)} of ${g.budget}`;
    }
    const legend = view === 'stress'
      ? `<div class="legend"><span><i style="background:linear-gradient(90deg,#3b54d9,#21abee,#33cc73,#fbcc26,#e62626);width:80px"></i> low → high stress (von Mises)</span></div>`
      : `<div class="legend"><span><i style="background:#dc2626"></i>tension</span><span><i style="background:#1d4ed8"></i>compression</span><span>bar length ∝ force carried</span></div>`;
    outEl.innerHTML = `
      <div class="sub">${twoLoads ? 'Structural-loop stiffness (tool ↔ work)' : 'Stiffness at the load'}</div>
      <div class="big">${res.ok && attached ? fmt(k, k < 10 ? 2 : 1) + ' <span style="font-size:14px;font-weight:600">N/µm</span>' : '—'}
        ${res.ok && attached ? `<span style="font-size:13px;font-weight:700;color:${k / k0 >= 1 ? 'var(--good)' : 'var(--bad)'}">  ×${fmt(k / k0, 2)} vs start</span>` : ''}</div>
      <div class="stats" style="margin-top:8px">
        <div class="stat"><div class="v">${res.ok ? fmt(res.delta * 1000, 0) : '—'}</div><div class="k">deflection µm</div></div>
        <div class="stat"><div class="v">${res.ok ? fmt(res.vmMax, 0) : '—'}</div><div class="k">peak MPa</div></div>
        <div class="stat"><div class="v">${fmt(mass, 1)}</div><div class="k">mass kg</div></div>
        <div class="stat"><div class="v">${added >= 0 ? '+' : ''}${fmt(added, 1)}</div><div class="k">blocks</div></div></div>
      ${compare && res.ok ? `<div class="sub" style="margin-top:8px">For comparison, ${compare.name}: <b>${fmt(compare.k, 1)} N/µm</b> at ${fmt(compare.m, 1)} kg. This design is <b>×${fmt(k / compare.k, 1)}</b> stiffer for ×${fmt(mass / compare.m, 2)} the mass.</div>` : ''}
      ${legend}
      ${g ? `<div class="goal${done ? ' done' : ''}"><div class="g"></div><div>${g.text}<br><span class="sub">${prog}</span></div></div>` : ''}`;
    if (chart) drawStVenant();
  }
  function drawStVenant() {
    const c = chart, dpr = window.devicePixelRatio || 1, W = c.clientWidth || 300, H = 120; c.width = W * dpr; c.height = H * dpr; const g = c.getContext('2d'); g.scale(dpr, dpr);
    g.clearRect(0, 0, W, H); g.font = '11px ui-sans-serif, sans-serif'; g.fillStyle = '#475569';
    g.fillText('Stress non-uniformity in each slice (1.0 = perfectly even)', 8, 14);
    if (!res.ok) return;
    const rows = []; for (let j = 12; j >= 1; j--) { const s = res.elems.filter((e) => e.j === j && e.type === 'Q').map((e) => Math.abs(e.sy)); if (!s.length) continue; const mean = s.reduce((a, b) => a + b, 0) / s.length; rows.push({ j, r: Math.max(...s) / Math.max(mean, 1e-9) }); }
    const x0 = 34, x1 = W - 10, y0 = 24, y1 = H - 18, rmax = Math.max(3, ...rows.map((r) => r.r));
    g.strokeStyle = '#e2e8f0'; g.beginPath(); g.moveTo(x0, y1); g.lineTo(x1, y1); g.stroke();
    const bw = (x1 - x0) / rows.length;
    rows.forEach((r, k) => { const hh = (r.r - 1) / (rmax - 1) * (y1 - y0); g.fillStyle = r.r < 1.15 ? '#10b981' : r.r < 1.6 ? '#f59e0b' : '#ef4444'; g.fillRect(x0 + k * bw + 2, y1 - Math.max(2, hh), bw - 4, Math.max(2, hh)); });
    g.fillStyle = '#475569'; g.fillText('×' + rmax.toFixed(1), 4, y0 + 8); g.fillText('×1', 10, y1);
    g.fillText('at the load', x0, H - 4); g.textAlign = 'right'; g.fillText('2 widths down →', x1, H - 4); g.textAlign = 'left';
    const oneW = x0 + bw * 6; g.strokeStyle = '#2563eb'; g.setLineDash([3, 3]); g.beginPath(); g.moveTo(oneW, y0); g.lineTo(oneW, y1); g.stroke(); g.setLineDash([]); g.fillStyle = '#2563eb'; g.fillText('1 width', oneW + 3, y0 + 8);
  }

  /* ---------- editing ---------- */
  function cellAt(ray) {
    const plane = new THREE.Plane(new THREE.Vector3(0, 0, 1), -0.5); const p = new THREE.Vector3();
    if (!ray.ray.intersectPlane(plane, p)) return null;
    const i = Math.floor(p.x - OX), j = Math.floor(p.y);
    return { i, j, x: p.x - OX, y: p.y, inside: i >= 0 && j >= 0 && i < NX && j < NY };
  }
  const toolCell = () => ({ block: C.SOLID, w2: 2, w3: 3, w4: 4, w5: 5, erase: C.EMPTY, ground: C.GROUND }[tool]);
  let warned = false;
  function applyAt(c) {
    if (!c || !c.inside) return false;
    const k = c.j * NX + c.i, cur = cells[k], want = toolCell();
    if (want === undefined) return false;
    if (keepout[k] && want !== C.EMPTY) { if (!warned) ctx.toast('Keep the work zone clear: the tool and part go there.'); warned = true; return false; }
    if (cur === C.GROUND && !cfg.sandbox) { if (!warned) ctx.toast('Supports are fixed in this study.'); warned = true; return false; }
    if (cur === want) return false;
    if (!stroke.snap) { snapshot(); stroke.snap = true; }
    cells[k] = want; if (want === C.GROUND || cur === C.GROUND) buildStatic();
    return true;
  }
  function onDown(ray) {
    if (tool === 'view') return false;
    const c = cellAt(ray); if (!c) return false;
    if (tool === 'load') { loadClick(c); return false; }
    stroke = { snap: false }; warned = false;
    if (applyAt(c)) resolve();
    return true;
  }
  function onDrag(ray) { if (!stroke || /^w/.test(tool)) return; const c = cellAt(ray); if (applyAt(c)) resolve(); moveGhost(c); }
  function onUp() { stroke = null; }
  function loadClick(c) {
    const i = Math.round(c.x), j = Math.round(c.y); if (i < 0 || j < 0 || i > NX || j > NY) return;
    snapshot(); const ex = loads.findIndex((l) => l.i === i && l.j === j); const order = ['down', 'left', 'up', 'right'];
    if (ex < 0) loads.push({ i, j, dir: 'down' }); else { const o = order.indexOf(loads[ex].dir); if (o === 3) loads.splice(ex, 1); else loads[ex].dir = order[o + 1]; }
    if (!loads.length) ctx.toast('Add at least one load to see a load path');
    buildStatic(); resolve();
  }
  function moveGhost(c) {
    if (!c || !c.inside || tool === 'view' || tool === 'load') { ghost.visible = false; return; }
    const want = toolCell(); const k = c.j * NX + c.i; const bad = (keepout[k] && want !== C.EMPTY) || (cells[k] === C.GROUND && !cfg.sandbox);
    ghost.geometry = C.isWedge(want) ? wedgeGeos[want] : ghostBox; ghost.material.color.setHex(bad ? 0xef4444 : want === C.EMPTY ? 0xf97316 : 0x22c55e);
    ghost.position.set(c.i + OX + 0.5, c.j + 0.5, 0); ghost.visible = true;
  }
  const ghostBox = ghost.geometry;
  function onHover(ray) { moveGhost(cellAt(ray)); }
  function onLeave() { ghost.visible = false; }

  function update(t) {
    frameF = 0.5 - 0.5 * Math.cos((2 * Math.PI * t) / 2.6);
    if (res && res.ok) buildGeometry(frameF);
    const s = 1 + 0.12 * Math.sin(t * 6); hot.scale.set(s, s, 1);
    if (mech.visible) mech.scale.setScalar(1 + 0.25 * Math.sin(t * 8));
  }
  load(variants[0].id);
  return { update, onDown, onDrag, onUp, onHover, onLeave, dispose() { ctx.setOrbitLeft(true); } };
};
