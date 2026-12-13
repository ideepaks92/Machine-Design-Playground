/* =====================================================================
   Machine Design Playground — math core (no DOM, no three.js)
   - Screw-theory constraint analysis (rank, DOF, redundancy, freedom axes,
     self-stress states, misfit / thermal forces)
   - Block-based plane-stress FEA (incompatible-mode quads + CST wedges)
   - Closed-form section properties
   ===================================================================== */
const MD = (function () {
  'use strict';

  /* ---------------- small vector helpers ---------------- */
  const dot = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
  const cross = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
  const add = (a, b) => [a[0] + b[0], a[1] + b[1], a[2] + b[2]];
  const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
  const scl = (a, s) => [a[0] * s, a[1] * s, a[2] * s];
  const norm = (a) => Math.sqrt(dot(a, a));
  const unit = (a) => { const n = norm(a); return n > 0 ? scl(a, 1 / n) : [0, 0, 0]; };

  /* ---------------- symmetric eigen (cyclic Jacobi) ---------------- */
  function jacobiEig(S) {
    const n = S.length;
    const a = S.map((r) => r.slice());
    const v = [];
    for (let i = 0; i < n; i++) { const r = new Array(n).fill(0); r[i] = 1; v.push(r); }
    let total = 0;
    for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) total += a[i][j] * a[i][j];
    for (let sweep = 0; sweep < 80; sweep++) {
      let off = 0;
      for (let i = 0; i < n; i++) for (let j = i + 1; j < n; j++) off += a[i][j] * a[i][j];
      if (off <= 1e-30 + 1e-26 * total) break;
      for (let p = 0; p < n; p++) for (let q = p + 1; q < n; q++) {
        const apq = a[p][q];
        if (Math.abs(apq) < 1e-300) continue;
        const theta = (a[q][q] - a[p][p]) / (2 * apq);
        const t = (theta >= 0 ? 1 : -1) / (Math.abs(theta) + Math.sqrt(theta * theta + 1));
        const c = 1 / Math.sqrt(t * t + 1), s = t * c;
        for (let k = 0; k < n; k++) { const akp = a[k][p], akq = a[k][q]; a[k][p] = c * akp - s * akq; a[k][q] = s * akp + c * akq; }
        for (let k = 0; k < n; k++) { const apk = a[p][k], aqk = a[q][k]; a[p][k] = c * apk - s * aqk; a[q][k] = s * apk + c * aqk; }
        for (let k = 0; k < n; k++) { const vkp = v[k][p], vkq = v[k][q]; v[k][p] = c * vkp - s * vkq; v[k][q] = s * vkp + c * vkq; }
      }
    }
    const pairs = [];
    for (let i = 0; i < n; i++) pairs.push({ val: a[i][i], vec: v.map((r) => r[i]) });
    pairs.sort((x, y) => x.val - y.val);
    return pairs;
  }

  // Gram matrix helpers
  function gramT(rows, m) { // rows: k vectors of length m  -> m x m  (A^T A)
    const G = []; for (let i = 0; i < m; i++) G.push(new Array(m).fill(0));
    for (const r of rows) for (let i = 0; i < m; i++) { if (r[i] === 0) continue; for (let j = 0; j < m; j++) G[i][j] += r[i] * r[j]; }
    return G;
  }
  function gram(rows) { // A A^T  (k x k)
    const k = rows.length, G = [];
    for (let i = 0; i < k; i++) { G.push(new Array(k).fill(0)); }
    for (let i = 0; i < k; i++) for (let j = i; j < k; j++) { let s = 0; for (let t = 0; t < rows[i].length; t++) s += rows[i][t] * rows[j][t]; G[i][j] = G[j][i] = s; }
    return G;
  }
  // Null space of a k x m matrix given as rows. Returns orthonormal basis vectors (length m).
  function nullSpace(rows, m, relTol) {
    relTol = relTol || 1e-9;
    if (rows.length === 0) { const B = []; for (let i = 0; i < m; i++) { const e = new Array(m).fill(0); e[i] = 1; B.push(e); } return B; }
    const eig = jacobiEig(gramT(rows, m));
    const lmax = Math.max(1, eig[eig.length - 1].val);
    return eig.filter((p) => p.val < relTol * lmax).map((p) => p.vec);
  }

  // Choose a "nice" orthonormal basis of a subspace of R^3 (given orthonormal basis B),
  // preferring world axes X, Y, Z when they lie in the subspace.
  function niceBasis3(B) {
    const k = B.length; if (k === 0) return [];
    if (k === 3) return [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const proj = (e) => { let r = [0, 0, 0]; for (const b of B) r = add(r, scl(b, dot(e, b))); return r; };
    const axes = [[1, 0, 0], [0, 1, 0], [0, 0, 1]];
    const chosen = [];
    const orth = (x) => { let r = x.slice(); for (const c of chosen) r = sub(r, scl(c, dot(r, c))); return r; };
    // pass 1: exact axis membership
    for (const e of axes) { if (chosen.length >= k) break; const p = orth(proj(e)); if (norm(p) > 0.999) chosen.push(unit(p)); }
    // pass 2: best remaining
    while (chosen.length < k) {
      let best = null, bn = -1;
      for (const e of axes) { const p = orth(proj(e)); const n = norm(p); if (n > bn) { bn = n; best = p; } }
      if (bn < 1e-6) { // fallback: any basis vector
        for (const b of B) { const p = orth(b); if (norm(p) > 1e-6) { best = p; break; } }
      }
      chosen.push(unit(best));
    }
    // sign convention: largest component positive
    return chosen.map((c) => { let i = 0; for (let j = 1; j < 3; j++) if (Math.abs(c[j]) > Math.abs(c[i])) i = j; return c[i] < 0 ? scl(c, -1) : c; });
  }

  /* =====================================================================
     CONSTRAINT ANALYSIS (screw theory)
     Each ideal constraint = a line of action: point p, direction u.
     Twist T = [w, v] (v = velocity of the body point at the world origin).
     Constraint forbids motion along u at p:  u.(v + w x p) = 0
        => row = [ p x u , u ]  .  [w ; v] = 0
     ===================================================================== */
  function constraintRows(cons) {
    return cons.map((c) => { const u = unit(c.u); const m = cross(c.p, u); return [m[0], m[1], m[2], u[0], u[1], u[2]]; });
  }

  function analyzeConstraints(cons, center) {
    center = center || [0, 0, 0];
    const A = constraintRows(cons);
    const n = A.length;
    const N = nullSpace(A, 6, 1e-9);           // allowed twists (orthonormal, 6-vectors)
    const dof = N.length, rank = 6 - dof, redundant = n - rank;

    // ---- pure translations: v with A_v v = 0 (w = 0)
    const Av = A.map((r) => [r[3], r[4], r[5]]);
    const Tbasis = niceBasis3(nullSpace(Av, 3, 1e-9));

    // ---- rotational freedoms
    const freedoms = [];
    Tbasis.forEach((t, i) => freedoms.push({ kind: 'T', w: [0, 0, 0], v: t, dir: t, label: 'T' + (i + 1) }));
    const r = dof - Tbasis.length;
    if (r > 0) {
      const Om = N.map((t) => [t[0], t[1], t[2]]);                   // k x 3 (rows = twists)
      // span of w-parts
      const eigW = jacobiEig(gramT(Om, 3));
      const lmax = Math.max(1e-12, eigW[2].val);
      const spanW = eigW.filter((p) => p.val > 1e-9 * Math.max(1, lmax)).map((p) => p.vec);
      const dirs = niceBasis3(spanW).slice(0, r);
      // pseudo-inverse helper for Om^T c = d  (Om^T is 3 x k)
      const G = gram(Om);                                               // k x k = Om Om^T
      const eigG = jacobiEig(G);
      dirs.forEach((d, i) => {
        // c = Om (Om^T Om)^+ d ... solve min |Om^T c - d| via c = Om * y, (Om^T Om) y = d
        // simpler: c = sum_j (vj . (Om d)) / lj vj  over eigenpairs of G = Om Om^T
        const b = Om.map((row) => dot(row, d));                          // Om d  (k)
        const c = new Array(N.length).fill(0);
        for (const p of eigG) {
          if (p.val < 1e-10) continue;
          const coef = p.vec.reduce((s, x, j) => s + x * b[j], 0) / p.val;
          for (let j = 0; j < c.length; j++) c[j] += coef * p.vec[j];
        }
        // twist
        let tw = [0, 0, 0, 0, 0, 0];
        N.forEach((t, j) => { for (let q = 0; q < 6; q++) tw[q] += c[j] * t[q]; });
        let w = [tw[0], tw[1], tw[2]], v = [tw[3], tw[4], tw[5]];
        const wn = norm(w); if (wn < 1e-9) return;
        w = scl(w, 1 / wn); v = scl(v, 1 / wn);
        // velocity at body center; remove components that pure translations can absorb
        let vc = add(v, cross(w, center));
        for (const t of Tbasis) vc = sub(vc, scl(t, dot(vc, t)));
        v = sub(vc, cross(w, center));
        // screw axis
        const pitch = dot(w, v);
        let q = cross(w, v);                                            // point on axis closest to origin
        q = add(q, scl(w, dot(sub(center, q), w)));                     // slide to be nearest the body center
        const clean = (x) => x.map((y) => (Math.abs(y) < 1e-9 ? 0 : y));
        freedoms.push({ kind: Math.abs(pitch) < 1e-6 ? 'R' : 'S', w: clean(w), v: clean(v), dir: clean(w), point: clean(q), pitch: Math.abs(pitch) < 1e-6 ? 0 : pitch });
      });
      let ri = 0; freedoms.forEach((f) => { if (f.kind !== 'T') f.label = (f.kind === 'R' ? 'R' : 'S') + (++ri); });
    }

    // ---- self-stress states (redundancy): s with A^T s = 0
    let selfStress = [], fighting = new Array(n).fill(false);
    if (redundant > 0 && n > 0) {
      const AT = []; for (let q = 0; q < 6; q++) AT.push(A.map((row) => row[q]));  // 6 x n
      selfStress = nullSpace(AT, n, 1e-9);
      for (const s of selfStress) s.forEach((x, i) => { if (Math.abs(x) > 1e-4) fighting[i] = true; });
    }
    return { n, rank, dof, redundant, freedoms, selfStress, fighting, rows: A };
  }

  // Constraint forces caused by a misfit vector e (interference of each constraint, mm),
  // for constraints of equal stiffness k (N/um).  F = k * S S^T e  (S = self-stress basis)
  function misfitForces(analysis, e_mm, k_N_per_um) {
    const n = analysis.n, F = new Array(n).fill(0);
    for (const s of analysis.selfStress) {
      let c = 0; for (let i = 0; i < n; i++) c += s[i] * e_mm[i];
      for (let i = 0; i < n; i++) F[i] += s[i] * c;
    }
    return F.map((x) => x * 1000 * k_N_per_um); // mm -> um, times k  => N
  }
  // Interference created when the body grows by strain eps about point c (units: model units -> mm via unitMM)
  function thermalMisfit(cons, c, eps, unitMM) {
    return cons.map((k) => { const u = unit(k.u); const dp = scl(sub(k.p, c), eps * unitMM); return -dot(u, dp); });
  }
  // Is twist t allowed by the constraint set (|A t| small)?
  function twistAllowed(A, t) { let m = 0; for (const r of A) { let s = 0; for (let i = 0; i < 6; i++) s += r[i] * t[i]; m = Math.max(m, Math.abs(s)); } return m < 1e-6; }
  function rotationTwist(w, q) { w = unit(w); const v = cross(q, w); return [w[0], w[1], w[2], v[0], v[1], v[2]]; }
  function translationTwist(v) { v = unit(v); return [0, 0, 0, v[0], v[1], v[2]]; }

  /* =====================================================================
     BLOCK FEA  — plane stress, square cells of side h, thickness t
     cell types: 0 empty, 1 solid, 2..5 wedge (missing corner 0..3), 6 ground
     corners (CCW): 0=BL 1=BR 2=TR 3=TL
     ===================================================================== */
  const CELL = { EMPTY: 0, SOLID: 1, W0: 2, W1: 3, W2: 4, W3: 5, GROUND: 6, isWedge: (c) => c >= 2 && c <= 5 };

  function Dmat(E, nu) { const f = E / (1 - nu * nu); return [[f, f * nu, 0], [f * nu, f, 0], [0, 0, f * (1 - nu) / 2]]; }

  function matMul(A, B) { const n = A.length, m = B[0].length, k = B.length; const C = []; for (let i = 0; i < n; i++) { C.push(new Array(m).fill(0)); for (let j = 0; j < m; j++) { let s = 0; for (let q = 0; q < k; q++) s += A[i][q] * B[q][j]; C[i][j] = s; } } return C; }
  function transpose(A) { return A[0].map((_, j) => A.map((r) => r[j])); }
  function invSmall(M) { // Gauss-Jordan
    const n = M.length; const a = M.map((r, i) => r.concat(Array.from({ length: n }, (_, j) => (i === j ? 1 : 0))));
    for (let c = 0; c < n; c++) {
      let p = c; for (let r = c + 1; r < n; r++) if (Math.abs(a[r][c]) > Math.abs(a[p][c])) p = r;
      [a[c], a[p]] = [a[p], a[c]];
      const d = a[c][c]; for (let j = 0; j < 2 * n; j++) a[c][j] /= d;
      for (let r = 0; r < n; r++) if (r !== c) { const f = a[r][c]; if (f) for (let j = 0; j < 2 * n; j++) a[r][j] -= f * a[c][j]; }
    }
    return a.map((r) => r.slice(n));
  }

  // Incompatible-mode (QM6) square element stiffness, unit thickness, side-independent.
  function quadK(D) {
    const xi = [-1, 1, 1, -1], eta = [-1, -1, 1, 1];
    const g = 1 / Math.sqrt(3), gp = [-g, g];
    // physical side h cancels for squares; use h = 2 so that d/dx = d/dxi, detJ = 1
    const Kuu = Array.from({ length: 8 }, () => new Array(8).fill(0));
    const Kua = Array.from({ length: 8 }, () => new Array(4).fill(0));
    const Kaa = Array.from({ length: 4 }, () => new Array(4).fill(0));
    for (const s of gp) for (const e of gp) {
      const B = [new Array(8).fill(0), new Array(8).fill(0), new Array(8).fill(0)];
      for (let i = 0; i < 4; i++) {
        const dx = 0.25 * xi[i] * (1 + e * eta[i]);
        const dy = 0.25 * eta[i] * (1 + s * xi[i]);
        B[0][2 * i] = dx; B[1][2 * i + 1] = dy; B[2][2 * i] = dy; B[2][2 * i + 1] = dx;
      }
      // incompatible modes: P1 = 1 - xi^2, P2 = 1 - eta^2 for ux, uy
      const d1 = -2 * s, d2 = -2 * e;
      const Ba = [[d1, 0, 0, 0], [0, 0, 0, d2], [0, d2, d1, 0]];
      // columns: a0 = ux*P1, a1 = ux*P2, a2 = uy*P1, a3 = uy*P2
      // ux*P1 -> eps_x = d1 ; ux*P2 -> gamma = d2 ; uy*P1 -> gamma = d1 ; uy*P2 -> eps_y = d2
      const DB = matMul(D, B), DBa = matMul(D, Ba);
      const Bt = transpose(B), Bat = transpose(Ba);
      const k1 = matMul(Bt, DB), k2 = matMul(Bt, DBa), k3 = matMul(Bat, DBa);
      for (let i = 0; i < 8; i++) { for (let j = 0; j < 8; j++) Kuu[i][j] += k1[i][j]; for (let j = 0; j < 4; j++) Kua[i][j] += k2[i][j]; }
      for (let i = 0; i < 4; i++) for (let j = 0; j < 4; j++) Kaa[i][j] += k3[i][j];
    }
    const KaaInv = invSmall(Kaa);
    const Kc = matMul(matMul(Kua, KaaInv), transpose(Kua));
    const R = matMul(KaaInv, transpose(Kua)).map((r) => r.map((x) => -x));   // internal dofs a = R u
    return { K: Kuu.map((r, i) => r.map((x, j) => x - Kc[i][j])), R };
  }
  // strain-displacement at (s, e) for a square of side h, including incompatible modes via R
  function quadBat(s, e, h, R) {
    const xi = [-1, 1, 1, -1], eta = [-1, -1, 1, 1], f = 2 / h;
    const B = [new Array(8).fill(0), new Array(8).fill(0), new Array(8).fill(0)];
    for (let i = 0; i < 4; i++) {
      const dx = 0.25 * xi[i] * (1 + e * eta[i]) * f, dy = 0.25 * eta[i] * (1 + s * xi[i]) * f;
      B[0][2 * i] = dx; B[1][2 * i + 1] = dy; B[2][2 * i] = dy; B[2][2 * i + 1] = dx;
    }
    const d1 = -2 * s * f, d2 = -2 * e * f;
    const Ba = [[d1, 0, 0, 0], [0, 0, 0, d2], [0, d2, d1, 0]];
    const BaR = matMul(Ba, R);
    return B.map((r, i) => r.map((x, j) => x + BaR[i][j]));
  }
  // Center-point B matrix of the square (for stress recovery); physical side h
  function quadBcenter(h) {
    const xi = [-1, 1, 1, -1], eta = [-1, -1, 1, 1];
    const B = [new Array(8).fill(0), new Array(8).fill(0), new Array(8).fill(0)];
    for (let i = 0; i < 4; i++) { const dx = 0.25 * xi[i] * 2 / h, dy = 0.25 * eta[i] * 2 / h; B[0][2 * i] = dx; B[1][2 * i + 1] = dy; B[2][2 * i] = dy; B[2][2 * i + 1] = dx; }
    return B;
  }
  function cstB(P) { // P: 3 points [[x,y],...]
    const [x1, y1] = P[0], [x2, y2] = P[1], [x3, y3] = P[2];
    const A2 = (x2 - x1) * (y3 - y1) - (x3 - x1) * (y2 - y1);
    const b = [y2 - y3, y3 - y1, y1 - y2], c = [x3 - x2, x1 - x3, x2 - x1];
    const B = [new Array(6).fill(0), new Array(6).fill(0), new Array(6).fill(0)];
    for (let i = 0; i < 3; i++) { B[0][2 * i] = b[i] / A2; B[1][2 * i + 1] = c[i] / A2; B[2][2 * i] = c[i] / A2; B[2][2 * i + 1] = b[i] / A2; }
    return { B, A: A2 / 2 };
  }

  const CORNER = [[0, 0], [1, 0], [1, 1], [0, 1]];

  /**
   * model = { nx, ny, cells (Int8Array nx*ny, index j*nx+i), h (mm), t (mm), E (MPa), nu,
   *           loads: [{i, j, fx, fy}] (node coords, N) }
   */
  function solveBlocks(model) {
    const { nx, ny, cells, h, t, E, nu } = model;
    const NX = nx + 1;
    const nodeId = (i, j) => j * NX + i;
    const nNodes = NX * (ny + 1);
    const D = Dmat(E, nu);
    const QK = quadK(D);                       // unit thickness
    const KQ = QK.K;
    const BQc = quadBcenter(h);
    const BQcorner = [[-1, -1], [1, -1], [1, 1], [-1, 1]].map(([s, e]) => quadBat(s, e, h, QK.R));

    // ---- collect elements
    const elems = [];
    const used = new Uint8Array(nNodes), fixed = new Uint8Array(nNodes);
    for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
      const c = cells[j * nx + i];
      if (c === CELL.EMPTY) continue;
      const cn = CORNER.map(([di, dj]) => nodeId(i + di, j + dj));
      if (c === CELL.GROUND) { cn.forEach((n) => { fixed[n] = 1; used[n] = 1; }); continue; }
      if (c === CELL.SOLID) { elems.push({ type: 'Q', i, j, nodes: cn, area: h * h }); }
      else { // wedge: keep the three corners after the missing one, CCW order
        const miss = c - 2;
        const order = [(miss + 1) % 4, (miss + 2) % 4, (miss + 3) % 4];
        elems.push({ type: 'T', i, j, nodes: order.map((k) => cn[k]), corners: order, area: h * h / 2 }); }
    }
    for (const e of elems) for (const n of e.nodes) used[n] = 1;

    // ---- connectivity: union-find, ground super-node
    const parent = new Int32Array(nNodes + 1).map((_, i) => i);
    const find = (x) => { while (parent[x] !== x) { parent[x] = parent[parent[x]]; x = parent[x]; } return x; };
    const unite = (a, b) => { a = find(a); b = find(b); if (a !== b) parent[a] = b; };
    const G = nNodes;
    for (let n = 0; n < nNodes; n++) if (fixed[n]) unite(n, G);
    for (const e of elems) for (let k = 1; k < e.nodes.length; k++) unite(e.nodes[0], e.nodes[k]);
    const gRoot = find(G);
    const floating = [];
    const live = elems.filter((e) => { const ok = find(e.nodes[0]) === gRoot; if (!ok) floating.push(e); return ok; });
    const active = new Uint8Array(nNodes);
    for (const e of live) for (const n of e.nodes) active[n] = 1;

    // ---- DOF numbering (row-major => banded)
    const dofOf = new Int32Array(nNodes).fill(-1);
    let ndof = 0;
    for (let n = 0; n < nNodes; n++) if (active[n] && !fixed[n]) { dofOf[n] = ndof; ndof += 2; }
    const result = { ok: true, msg: '', floating: floating.length, nElems: live.length, elems: live, floatingElems: floating,
      ux: new Float64Array(nNodes), uy: new Float64Array(nNodes), active, fixed, nodeVM: new Float64Array(nNodes) };
    if (live.length === 0) { result.ok = false; result.msg = 'No blocks are connected to a ground support.'; return result; }

    // element dof maps & bandwidth
    let hb = 0;
    for (const e of live) {
      e.dofs = []; for (const n of e.nodes) { const d = dofOf[n]; e.dofs.push(d < 0 ? -1 : d, d < 0 ? -1 : d + 1); }
      const ds = e.dofs.filter((d) => d >= 0); if (ds.length) hb = Math.max(hb, Math.max(...ds) - Math.min(...ds));
      if (e.type === 'T') { const P = e.corners.map((k) => [CORNER[k][0] * h, CORNER[k][1] * h]); const { B, A } = cstB(P); e.B = B; e.K = matMul(transpose(B), matMul(D, B)).map((r) => r.map((x) => x * A * t)); }
      else e.K = KQ.map((r) => r.map((x) => x * t));
    }
    const W = hb + 1;
    const K = new Float64Array(Math.max(1, ndof * W));
    const at = (i, j) => i * W + (j - i);
    for (const e of live) {
      const m = e.dofs.length;
      for (let a = 0; a < m; a++) { const I = e.dofs[a]; if (I < 0) continue;
        for (let b = 0; b < m; b++) { const J = e.dofs[b]; if (J < I) continue; K[at(I, J)] += e.K[a][b]; } }
    }
    // ---- loads
    const f = new Float64Array(ndof);
    let loadsApplied = 0;
    for (const L of model.loads || []) { const n = nodeId(L.i, L.j); const d = dofOf[n]; if (d >= 0) { f[d] += L.fx; f[d + 1] += L.fy; loadsApplied++; } }
    result.loadsApplied = loadsApplied;
    if (ndof === 0) { result.msg = 'Everything is grounded.'; return result; }

    // ---- banded Cholesky (U^T U)
    const diag0 = new Float64Array(ndof); for (let i = 0; i < ndof; i++) diag0[i] = K[at(i, i)];
    for (let i = 0; i < ndof; i++) {
      const k0 = Math.max(0, i - hb);
      let s = K[at(i, i)];
      for (let k = k0; k < i; k++) { const u = K[at(k, i)]; s -= u * u; }
      if (!(s > 1e-7 * diag0[i])) {
        result.ok = false; result.mechanism = true;
        const node = (() => { for (let n = 0; n < nNodes; n++) if (dofOf[n] === (i & ~1)) return n; return -1; })();
        result.mechNode = node >= 0 ? { i: node % NX, j: Math.floor(node / NX) } : null;
        result.msg = 'Mechanism: part of the structure can move without deforming (e.g. blocks joined only at a corner act as a hinge).';
        return result;
      }
      const uii = Math.sqrt(s); K[at(i, i)] = uii;
      const jmax = Math.min(ndof - 1, i + hb);
      for (let j = i + 1; j <= jmax; j++) {
        let v = K[at(i, j)];
        const kk0 = Math.max(0, j - hb);
        for (let k = Math.max(k0, kk0); k < i; k++) v -= K[at(k, i)] * K[at(k, j)];
        K[at(i, j)] = v / uii;
      }
    }
    const y = new Float64Array(ndof);
    for (let i = 0; i < ndof; i++) { let s = f[i]; for (let k = Math.max(0, i - hb); k < i; k++) s -= K[at(k, i)] * y[k]; y[i] = s / K[at(i, i)]; }
    const x = new Float64Array(ndof);
    for (let i = ndof - 1; i >= 0; i--) { let s = y[i]; const jmax = Math.min(ndof - 1, i + hb); for (let j = i + 1; j <= jmax; j++) s -= K[at(i, j)] * x[j]; x[i] = s / K[at(i, i)]; }
    for (let n = 0; n < nNodes; n++) { const d = dofOf[n]; if (d >= 0) { result.ux[n] = x[d]; result.uy[n] = x[d + 1]; } }

    // ---- stresses
    let vmMax = 0, maxEl = null, umax = 0;
    const cnt = new Float64Array(nNodes);
    const stressOf = (B, ue) => {
      const eps = [0, 0, 0]; for (let r = 0; r < 3; r++) for (let c = 0; c < ue.length; c++) eps[r] += B[r][c] * ue[c];
      const sx = D[0][0] * eps[0] + D[0][1] * eps[1], sy = D[1][0] * eps[0] + D[1][1] * eps[1], txy = D[2][2] * eps[2];
      return { sx, sy, txy, vm: Math.sqrt(sx * sx - sx * sy + sy * sy + 3 * txy * txy) };
    };
    for (const e of live) {
      const ue = []; for (const n of e.nodes) ue.push(result.ux[n], result.uy[n]);
      const c = stressOf(e.type === 'Q' ? BQc : e.B, ue);
      const { sx, sy, txy } = c;
      const cpart = (sx + sy) / 2, R = Math.sqrt(((sx - sy) / 2) ** 2 + txy * txy);
      e.sx = sx; e.sy = sy; e.txy = txy; e.s1 = cpart + R; e.s2 = cpart - R; e.ang = 0.5 * Math.atan2(2 * txy, sx - sy);
      e.vmc = c.vm;
      // corner (surface) stresses for the heat-map and the "weakest point"
      const vmCorner = e.type === 'Q' ? BQcorner.map((B) => stressOf(B, ue).vm) : [c.vm, c.vm, c.vm];
      e.vm = Math.max(...vmCorner);
      if (e.vm > vmMax) { vmMax = e.vm; maxEl = e; }
      e.nodes.forEach((n, k) => { result.nodeVM[n] += vmCorner[k]; cnt[n]++; });
    }
    for (let n = 0; n < nNodes; n++) { if (cnt[n]) result.nodeVM[n] /= cnt[n]; umax = Math.max(umax, Math.hypot(result.ux[n], result.uy[n])); }
    // loop deflection: work-conjugate displacement per unit load magnitude
    let work = 0, fmag = 0;
    for (const L of model.loads || []) { const n = nodeId(L.i, L.j); if (dofOf[n] < 0) continue; work += L.fx * result.ux[n] + L.fy * result.uy[n]; fmag = Math.max(fmag, Math.hypot(L.fx, L.fy)); }
    result.delta = fmag > 0 ? work / fmag : 0;        // mm
    result.stiffness = result.delta > 0 ? fmag / (result.delta * 1000) : Infinity; // N/um
    result.vmMax = vmMax; result.maxEl = maxEl; result.umax = umax; result.fmag = fmag;
    return result;
  }

  /* =====================================================================
     SECTION PROPERTIES (mm units).  I about horizontal axis (vertical load),
     J = torsion constant.
     ===================================================================== */
  function sectionProps(kind, size, A) {
    // returns {ok, dims, A, I, J, note}
    const PI = Math.PI;
    if (kind === 'round') { const D = Math.sqrt(4 * A / PI); return { ok: true, D, A, I: PI * D ** 4 / 64, J: PI * D ** 4 / 32 }; }
    if (kind === 'square') { const b = Math.sqrt(A); return { ok: true, b, A, I: b ** 4 / 12, J: 0.1406 * b ** 4 }; }
    if (kind === 'tube' || kind === 'slit') {
      const Do = size; const Di2 = Do * Do - 4 * A / PI; if (Di2 <= 0) return { ok: false };
      const Di = Math.sqrt(Di2), tw = (Do - Di) / 2; const I = PI * (Do ** 4 - Di ** 4) / 64;
      if (kind === 'tube') return { ok: true, Do, Di, t: tw, A, I, J: 2 * I };
      const Dm = (Do + Di) / 2; return { ok: true, Do, Di, t: tw, A, I, J: PI * Dm * tw ** 3 / 3 };
    }
    if (kind === 'box') {
      const b = size; const r = b * b - A; if (r <= 0) return { ok: false };
      const bi = Math.sqrt(r), tw = (b - bi) / 2; const I = (b ** 4 - bi ** 4) / 12; const bm = b - tw;
      return { ok: true, b, bi, t: tw, A, I, J: bm ** 3 * tw };
    }
    if (kind === 'ibeam') {
      const hgt = size, bf = 0.6 * size; const disc = (2 * bf + hgt) ** 2 - 8 * A; if (disc < 0) return { ok: false };
      const tw = ((2 * bf + hgt) - Math.sqrt(disc)) / 4; if (tw <= 0 || 2 * tw >= hgt) return { ok: false };
      const I = (bf * hgt ** 3 - (bf - tw) * (hgt - 2 * tw) ** 3) / 12;
      const J = (2 * bf * tw ** 3 + (hgt - 2 * tw) * tw ** 3) / 3;
      return { ok: true, h: hgt, bf, t: tw, A, I, J };
    }
    return { ok: false };
  }

  /* ---------------- drawer / carriage jamming ---------------- */
  // Carriage of bearing length L pushed along travel with lateral offset e, friction mu.
  // Moment P e is reacted by a normal-force couple N L  ->  side friction = 2 mu N = 2 mu P e / L
  // Push force to overcome base friction mu*m*g:  P = mu m g / (1 - 2 mu e / L)
  function drawer(L, e, mu, weightN) {
    const J = 2 * mu * Math.abs(e) / L;
    if (J >= 1) return { jam: true, J, P: Infinity, N: Infinity };
    const P = mu * weightN / (1 - J);
    return { jam: false, J, P, N: P * Math.abs(e) / L };
  }

  return { dot, cross, add, sub, scl, norm, unit, jacobiEig, nullSpace, analyzeConstraints, misfitForces, thermalMisfit,
    twistAllowed, rotationTwist, translationTwist, constraintRows, CELL, solveBlocks, sectionProps, drawer, quadK, Dmat };
})();
if (typeof module !== 'undefined') module.exports = MD;
