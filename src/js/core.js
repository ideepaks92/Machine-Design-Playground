/* =====================================================================
   Core: three.js stage, shared 3D helpers, panel UI kit, router, home.
   ===================================================================== */
const COL = {
  body: 0x5b8def, body2: 0x93b4f5, rod: 0x334155, rodOff: 0xcbd5e1, fight: 0xf59e0b, hot: 0xef4444,
  rot: 0x8b5cf6, trans: 0x0d9488, screw: 0xea580c, ground: 0x94a3b8, anchor: 0x64748b,
  steel: 0xa3adb8, alu: 0xd5dde6, dark: 0x1e293b, accent: 0x2563eb, good: 0x059669, load: 0xe11d48, white: 0xffffff
};
const SCENES = {};
const $ = (s, el) => (el || document).querySelector(s);
function h(tag, attrs, ...kids) {
  const el = document.createElement(tag);
  if (attrs) for (const [k, v] of Object.entries(attrs)) {
    if (k === 'class') el.className = v; else if (k === 'html') el.innerHTML = v;
    else if (k.startsWith('on')) el.addEventListener(k.slice(2), v); else if (v !== undefined && v !== null) el.setAttribute(k, v);
  }
  for (const k of kids.flat()) if (k !== null && k !== undefined) el.append(k.nodeType ? k : document.createTextNode(k));
  return el;
}
const fmt = (x, d = 1) => (Number.isFinite(x) ? x.toFixed(d) : '∞');
const fmtN = (N) => (Math.abs(N) >= 1000 ? (N / 1000).toFixed(2) + ' kN' : Math.round(N) + ' N');
const clamp = (x, a, b) => Math.max(a, Math.min(b, x));
const lerp = (a, b, t) => a + (b - a) * t;
const ease = (t) => t * t * (3 - 2 * t);
// Touch screens get lighter GPU settings, and UI instructions that say "tap" and "pinch" instead of "click" and "scroll".
const COARSE = !!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches);
const tapify = (s) => (COARSE && typeof s === 'string' ? s.replace(/\b([Cc])lick(ing)?\b/g, (m, c, g) => (c === 'C' ? 'T' : 't') + 'ap' + (g ? 'ping' : '')).replace(/scroll to zoom/g, 'pinch to zoom') : s);

/* ------------------------- 3D helpers ------------------------- */
const G3 = (function () {
  const matCache = {};
  function mat(color, o) {
    o = o || {};
    const key = color + JSON.stringify(o);
    if (!o.unique && matCache[key]) return matCache[key];
    const prm = Object.assign({ color, roughness: 0.55, metalness: 0.08 }, o); delete prm.unique;
    const m = new THREE.MeshStandardMaterial(prm);
    if (!o.unique) matCache[key] = m;
    return m;
  }
  const mesh = (geo, m, shadow = true) => { const x = new THREE.Mesh(geo, m); x.castShadow = shadow; x.receiveShadow = true; return x; };
  const box = (w, hh, d, color, o) => mesh(new THREE.BoxGeometry(w, hh, d), mat(color, o));
  function cyl(r, len, color, axis, o, seg) {
    const g = new THREE.CylinderGeometry(r, r, len, seg || 32);
    if (axis === 'x') g.rotateZ(Math.PI / 2); else if (axis === 'z') g.rotateX(Math.PI / 2);
    return mesh(g, mat(color, o));
  }
  const sphere = (r, color, o) => mesh(new THREE.SphereGeometry(r, 24, 16), mat(color, o));
  const UNIT_CYL = new THREE.CylinderGeometry(1, 1, 1, 14); UNIT_CYL.translate(0, 0.5, 0);
  const Y = new THREE.Vector3(0, 1, 0);
  function rod(r, color, o) { const m = mesh(UNIT_CYL, mat(color, o)); m.userData.r = r; m.scale.set(r, 1, r); return m; }
  function placeRod(m, a, b) {
    const A = a.isVector3 ? a : new THREE.Vector3(...a), B = b.isVector3 ? b : new THREE.Vector3(...b);
    const d = new THREE.Vector3().subVectors(B, A); const L = d.length();
    m.position.copy(A); m.scale.set(m.userData.r, Math.max(L, 1e-4), m.userData.r);
    if (L > 1e-9) m.quaternion.setFromUnitVectors(Y, d.normalize());
  }
  // arrow pointing +Y, base at origin, total length 1 (scaled)
  function arrow(color, o) {
    o = o || {}; const g = new THREE.Group();
    const r = o.r || 0.05, head = o.head || 0.28;
    const shaft = mesh(new THREE.CylinderGeometry(r, r, 1, 12).translate(0, 0.5, 0), mat(color, o.mat));
    const cone = mesh(new THREE.ConeGeometry(r * 2.6, head, 18).translate(0, head / 2, 0), mat(color, o.mat));
    g.add(shaft, cone); g.userData = { shaft, cone, head };
    return g;
  }
  function setArrow(g, from, dir, len) {
    const D = (dir.isVector3 ? dir.clone() : new THREE.Vector3(...dir)).normalize();
    g.position.copy(from.isVector3 ? from : new THREE.Vector3(...from));
    g.quaternion.setFromUnitVectors(Y, D);
    const head = g.userData.head, sl = Math.max(0.001, len - head);
    g.userData.shaft.scale.set(1, sl, 1); g.userData.cone.position.set(0, sl, 0);
  }
  // curled (rotation) arrow lying in XY plane around +Z
  function curl(color, r, tube) {
    const g = new THREE.Group(); tube = tube || 0.035;
    const arc = Math.PI * 1.5;
    const t = mesh(new THREE.TorusGeometry(r, tube, 8, 48, arc), mat(color, { unique: true }), false);
    const c = mesh(new THREE.ConeGeometry(tube * 3, tube * 8, 14), mat(color, { unique: true }), false);
    c.position.set(r * Math.cos(arc), r * Math.sin(arc), 0); c.rotation.z = arc; // cone (+Y) turned to the CCW tangent at the arc end
    g.add(t, c); return g;
  }
  function dashed(a, b, color, dash) {
    const geo = new THREE.BufferGeometry().setFromPoints([a.isVector3 ? a : new THREE.Vector3(...a), b.isVector3 ? b : new THREE.Vector3(...b)]);
    const l = new THREE.Line(geo, new THREE.LineDashedMaterial({ color, dashSize: dash || 0.18, gapSize: (dash || 0.18) * 0.7, transparent: true, opacity: 0.9 }));
    l.computeLineDistances(); return l;
  }
  function line(points, color, o) {
    const geo = new THREE.BufferGeometry().setFromPoints(points.map((p) => (p.isVector3 ? p : new THREE.Vector3(...p))));
    return new THREE.Line(geo, new THREE.LineBasicMaterial(Object.assign({ color }, o || {})));
  }
  // Labels are HTML callouts. The object only carries the 3D anchor (put it ON the feature it names);
  // App's label layer places the text each frame off the geometry and off other labels, with a leader line.
  // opts: size (font size), color (text colour), bg:false|null (no card), free:true (no leader), pin:true (never moved),
  //       coach:true (dark "click here" card with a pulsing target on the anchor; use for one interaction nudge)
  function label(text, o) {
    o = o || {};
    const obj = new THREE.Object3D();
    const el = document.createElement('div'); el.className = 'lab3' + (o.coach ? ' coach' : '');
    let tx = null, ring = null;
    if (o.coach) { tx = document.createElement('span'); ring = document.createElement('span'); ring.className = 'coach-ring'; el.append(tx, ring); }
    obj.userData = { isLabel: true, o, el, tx, ring, text: null, key: null, w: 0, h: 0, dirty: true };
    obj.material = { opacity: 1, transparent: true, dispose() {} };
    setLabel(obj, text); return obj;
  }
  function setLabel(l, text) {
    const u = l.userData, o = u.o; text = text === undefined || text === null ? '' : String(text);
    const key = text + '\u0001' + (o.color || '') + '\u0001' + (o.size || '') + '\u0001' + o.bg;
    if (u.key === key && u.text === text) return;
    u.key = key; u.text = text;
    const el = u.el, noBg = o.bg === false || o.bg === null || o.bg === '';
    (u.tx || el).textContent = o.coach ? tapify(text) : text; el.style.color = o.coach ? '' : o.color || '';
    el.style.fontSize = 'calc(var(--labk, 1) * ' + Math.round(clamp(9 + (o.size || 0.3) * 14, 11, 17)) + 'px)'; // --labk shrinks cards in small views
    el.classList.toggle('nobg', noBg); el.style.background = !noBg && typeof o.bg === 'string' ? o.bg : '';
    u.dirty = true;
  }
  function floor(y, size, o) {
    o = o || {}; const g = new THREE.Group();
    const p = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshStandardMaterial({ color: o.color || 0xf1f5f9, roughness: 1 }));
    p.rotation.x = -Math.PI / 2; p.position.y = y; p.receiveShadow = true; p.userData.noMask = true; g.add(p);
    const grid = new THREE.GridHelper(size, Math.round(size / (o.step || 0.5)), 0xcbd5e1, 0xe2e8f0); grid.position.y = y + 0.002;
    grid.material.transparent = true; grid.material.opacity = 0.7; g.add(grid);
    return g;
  }
  function hatchTexture(color) {
    const cv = document.createElement('canvas'); cv.width = cv.height = 64; const c = cv.getContext('2d');
    c.strokeStyle = color || 'rgba(220,38,38,0.55)'; c.lineWidth = 6;
    for (let i = -64; i < 128; i += 16) { c.beginPath(); c.moveTo(i, 64); c.lineTo(i + 64, 0); c.stroke(); }
    const t = new THREE.CanvasTexture(cv); t.wrapS = t.wrapT = THREE.RepeatWrapping; return t;
  }
  // colormap 0..1 -> THREE.Color (blue-cyan-green-yellow-red)
  const STOPS = [[0, [0.23, 0.33, 0.85]], [0.25, [0.13, 0.67, 0.93]], [0.5, [0.2, 0.8, 0.45]], [0.75, [0.98, 0.8, 0.15]], [1, [0.9, 0.15, 0.15]]];
  function cmap(t, out) {
    t = clamp(t, 0, 1); let i = 0; while (i < STOPS.length - 2 && t > STOPS[i + 1][0]) i++;
    const [t0, c0] = STOPS[i], [t1, c1] = STOPS[i + 1], f = (t - t0) / (t1 - t0);
    out = out || new THREE.Color(); out.setRGB(lerp(c0[0], c1[0], f), lerp(c0[1], c1[1], f), lerp(c0[2], c1[2], f)); return out;
  }
  function disposeTree(o) {
    o.traverse((x) => { if (x.userData && x.userData.isLabel && x.userData.el) x.userData.el.remove(); if (x.geometry && x.geometry !== UNIT_CYL) x.geometry.dispose(); if (x.material) { const ms = Array.isArray(x.material) ? x.material : [x.material]; ms.forEach((m) => { if (m.map) m.map.dispose(); if (!Object.values(matCache).includes(m)) m.dispose(); }); } });
  }
  // zig-zag spring polyline between a and b (vectors), returns THREE.Line; update with setSpring
  function spring(color, coils, radius) {
    const n = coils * 2 + 2; const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array((n + 1) * 3), 3));
    const l = new THREE.Line(geo, new THREE.LineBasicMaterial({ color, linewidth: 2 })); l.userData = { n, radius: radius || 0.15 }; return l;
  }
  function setSpring(l, a, b, side) {
    const { n, radius } = l.userData; const pos = l.geometry.attributes.position.array;
    const A = new THREE.Vector3(...a), B = new THREE.Vector3(...b), d = B.clone().sub(A), perp = side ? new THREE.Vector3(...side) : new THREE.Vector3(1, 0, 0);
    for (let i = 0; i <= n; i++) { const t = i / n; const p = A.clone().addScaledVector(d, t); if (i > 0 && i < n) p.addScaledVector(perp, (i % 2 ? 1 : -1) * radius); pos[3 * i] = p.x; pos[3 * i + 1] = p.y; pos[3 * i + 2] = p.z; }
    l.geometry.attributes.position.needsUpdate = true; l.geometry.computeBoundingSphere();
  }
  return { mat, mesh, box, cyl, sphere, rod, placeRod, arrow, setArrow, curl, dashed, line, label, setLabel, floor, hatchTexture, cmap, disposeTree, spring, setSpring };
})();

/* ------------------------- App ------------------------- */
const App = (function () {
  let renderer, scene, camera, controls, root, sun;
  const raycaster = new THREE.Raycaster(), ndc = new THREE.Vector2();
  let current = null, currentIdx = -1, homeView = null;
  const visited = new Set();
  const stage = () => $('#stage');
  let view0 = { pos: [6, 5, 9], target: [0, 1, 0] };
  let SW = 0, SH = 0; // stage size in CSS px

  /* ----------------- label layer -----------------
     Every frame: find visible labels in the scene, project their anchors, and place each text card at the
     least-cluttered spot near its anchor. "Clutter" comes from a low-res silhouette of the scene (meshes
     drawn white on black into a small render target every few frames, summed-area table for O(1) box
     queries), the cards already placed, and the stage's own UI. A thin leader line joins a moved card to
     its anchor. Cards glide to new spots so they never jump. */
  const LBL = { wrap: null, svg: null, pool: [], rt: null, buf: null, sat: null, W: 0, H: 0, mw: 0, mh: 0, age: 99, force: true, frame: 0, ui: [], list: [] };
  const maskMat = new THREE.MeshBasicMaterial({ color: 0xffffff, side: THREE.DoubleSide });
  const BLACK = new THREE.Color(0x000000), _lv = new THREE.Vector3();
  const RADII = [0, 12, 26, 44, 66, 94, 130], ANG = [], ANG0 = [0];
  for (let k = 0; k < 16; k++) ANG.push(-Math.PI / 2 + (k * Math.PI) / 8);
  const SVGNS = 'http://www.w3.org/2000/svg';
  function initLabels() {
    LBL.svg = document.createElementNS(SVGNS, 'svg'); LBL.svg.setAttribute('id', 'leaders');
    LBL.wrap = h('div', { id: 'labels' });
    stage().append(LBL.svg, LBL.wrap);
  }
  const faint = (m) => { if (Array.isArray(m)) m = m[0]; return !m || m.visible === false || m.colorWrite === false || (m.transparent && m.opacity < 0.5); };
  function renderMask() {
    const W = Math.max(8, Math.round(SW / 6)), H = Math.max(8, Math.round(SH / 6));
    if (!LBL.rt || W !== LBL.W || H !== LBL.H) {
      if (LBL.rt) LBL.rt.dispose();
      LBL.rt = new THREE.WebGLRenderTarget(W, H); LBL.W = W; LBL.H = H;
      LBL.buf = new Uint8Array(W * H * 4); LBL.sat = new Uint32Array((W + 1) * (H + 1));
    }
    LBL.mw = SW; LBL.mh = SH;
    const hid = [];
    // userData.mask: a see-through part that labels must still keep off
    scene.traverse((o) => { if (o.visible && (o.isLine || o.isPoints || o.isSprite || (o.userData && o.userData.noMask) || (o.isMesh && faint(o.material) && !o.userData.mask))) { o.visible = false; hid.push(o); } });
    const bg = scene.background, au = renderer.shadowMap.autoUpdate;
    scene.background = BLACK; scene.overrideMaterial = maskMat; renderer.shadowMap.autoUpdate = false;
    renderer.setRenderTarget(LBL.rt); renderer.render(scene, camera);
    renderer.readRenderTargetPixels(LBL.rt, 0, 0, W, H, LBL.buf);
    renderer.setRenderTarget(null);
    scene.background = bg; scene.overrideMaterial = null; renderer.shadowMap.autoUpdate = au;
    for (let i = 0; i < hid.length; i++) hid[i].visible = true;
    const buf = LBL.buf, sat = LBL.sat, W1 = W + 1; // rows top-down (GL rows are bottom-up)
    for (let y = 0; y < H; y++) {
      let row = 0; const src = (H - 1 - y) * W * 4, d = (y + 1) * W1;
      for (let x = 0; x < W; x++) { row += buf[src + x * 4] > 60 ? 1 : 0; sat[d + x + 1] = sat[d - W1 + x + 1] + row; }
    }
  }
  function occ(x0, y0, x1, y1) { // fraction of the box covered by geometry
    const W = LBL.W, H = LBL.H, sx = W / LBL.mw, sy = H / LBL.mh, W1 = W + 1, s = LBL.sat;
    const a = clamp(Math.floor(x0 * sx), 0, W), c = clamp(Math.ceil(x1 * sx), 0, W), b = clamp(Math.floor(y0 * sy), 0, H), d = clamp(Math.ceil(y1 * sy), 0, H);
    const area = (c - a) * (d - b); if (area <= 0 || !s) return 0;
    return (s[d * W1 + c] - s[b * W1 + c] - s[d * W1 + a] + s[b * W1 + a]) / area;
  }
  const ovl = (x0, y0, x1, y1, r) => { const w = Math.min(x1, r[2]) - Math.max(x0, r[0]), hh = Math.min(y1, r[3]) - Math.max(y0, r[1]); return w > 0 && hh > 0 ? w * hh : 0; };
  function cost(x0, y0, w, hh, placed, dist) {
    const x1 = x0 + w, y1 = y0 + hh, A = w * hh; let c = dist * 0.06;
    if (x0 < 6 || y0 < 6 || x1 > SW - 6 || y1 > SH - 6) c += 400;
    // a flat step on ANY overlap keeps text off thin parts (arrows, rods) and off other text whenever a clean spot exists
    const oc = occ(x0 - 3, y0 - 3, x1 + 3, y1 + 3); c += oc * 100 + (oc > 0.004 ? 12 : 0);
    for (let i = 0; i < placed.length; i++) { const f = ovl(x0 - 5, y0 - 5, x1 + 5, y1 + 5, placed[i]) / A; if (f > 0) c += f * 160 + 40; }
    for (let i = 0; i < LBL.ui.length; i++) { const f = ovl(x0, y0, x1, y1, LBL.ui[i]) / A; if (f > 0) c += f * 160 + 40; }
    return c;
  }
  function uiRects() {
    const sr = stage().getBoundingClientRect(); LBL.ui.length = 0;
    ['tools', 'banner', 'hint', 'viewbtn'].forEach((id) => {
      const e = document.getElementById(id); if (!e || !e.offsetWidth) return; const r = e.getBoundingClientRect();
      LBL.ui.push([r.left - sr.left - 6, r.top - sr.top - 6, r.right - sr.left + 6, r.bottom - sr.top + 6]);
    });
  }
  function leader(i) {
    let p = LBL.pool[i];
    if (!p) {
      const g = document.createElementNS(SVGNS, 'g'), ln = document.createElementNS(SVGNS, 'line'), dot = document.createElementNS(SVGNS, 'circle');
      ln.setAttribute('stroke-width', '1.25'); ln.setAttribute('stroke-linecap', 'round'); dot.setAttribute('r', '3'); dot.setAttribute('stroke', '#fff'); dot.setAttribute('stroke-width', '1.5');
      g.append(ln, dot); LBL.svg.append(g); p = LBL.pool[i] = { g, ln, dot };
    }
    p.g.style.display = ''; return p;
  }
  function collect(o, list) {
    if (!o.visible) return;
    const u = o.userData; if (u && u.isLabel && u.text && !(o.material && o.material.opacity <= 0.02)) list.push(o);
    const k = o.children; for (let i = 0; i < k.length; i++) collect(k[i], list);
  }
  function layoutLabels(dt) {
    if (!LBL.wrap || !SW || !SH) return;
    const F = ++LBL.frame, list = LBL.list; list.length = 0; collect(scene, list);
    let place = false;
    if (list.length && (++LBL.age >= (COARSE ? 8 : 5) || LBL.force)) { renderMask(); uiRects(); LBL.age = 0; LBL.force = false; place = true; } // the mask read-back is the costly part on phones
    for (let i = 0; i < list.length; i++) { // DOM reads first (one layout pass)
      const u = list[i].userData;
      if (u.el.parentNode !== LBL.wrap) LBL.wrap.append(u.el);
      if (u.seen !== F - 1) { u.has = false; u.el.style.display = ''; }
      u.seen = F; u.el._seen = F;
      if (u.dirty) { u.el.style.display = ''; u.w = u.el.offsetWidth; u.h = u.el.offsetHeight; u.dirty = false; u.need = true; }
    }
    const placed = [], k = 1 - Math.exp(-(dt || 0.016) * 12); let nl = 0;
    for (let i = 0; i < list.length; i++) if (list[i].userData.o.coach) { // a coach's pulsing ring is an obstacle for every card
      list[i].getWorldPosition(_lv); _lv.project(camera); const cx = ((_lv.x + 1) / 2) * SW, cy = ((1 - _lv.y) / 2) * SH; placed.push([cx - 28, cy - 28, cx + 28, cy + 28]);
    }
    for (let pass = 0; pass < 2; pass++) for (let i = 0; i < list.length; i++) {
      const l = list[i], u = l.userData, o = u.o; if ((pass === 0) !== !!o.pin) continue;
      l.getWorldPosition(_lv); _lv.project(camera);
      if (_lv.z > 1 || _lv.z < -1 || Math.abs(_lv.x) > 1.25 || Math.abs(_lv.y) > 1.25) { u.el.style.display = 'none'; u.has = false; continue; }
      u.el.style.display = '';
      const ax = ((_lv.x + 1) / 2) * SW, ay = ((1 - _lv.y) / 2) * SH, w = u.w, hh = u.h;
      if (o.pin) { u.ox = u.oy = u.dx = u.dy = 0; u.has = true; }
      else if (place || u.need || !u.has) {
        let best = Infinity, bx = 0, by = 0;
        for (let ri = 0; ri < RADII.length; ri++) {
          const r = RADII[ri], angs = r ? ANG : ANG0; if (o.coach && r < 44) continue; // keep the pulsing ring clear of its card
          for (let ai = 0; ai < angs.length; ai++) {
            const ca = Math.cos(angs[ai]), sa = Math.sin(angs[ai]);
            const ox = r ? ca * (r + w / 2) : 0, oy = r ? sa * (r + hh / 2) : 0;
            const c = cost(ax + ox - w / 2, ay + oy - hh / 2, w, hh, placed, r);
            if (c < best) { best = c; bx = ox; by = oy; }
          }
        }
        if (u.has) { const pc = cost(ax + u.ox - w / 2, ay + u.oy - hh / 2, w, hh, placed, Math.hypot(u.ox, u.oy) * 0.5); if (pc <= best + 6) { bx = u.ox; by = u.oy; } }
        u.ox = bx; u.oy = by; u.need = false;
        if (!u.has) { u.dx = bx; u.dy = by; u.has = true; }
      }
      u.dx += (u.ox - u.dx) * k; u.dy += (u.oy - u.dy) * k;
      placed.push([ax + u.ox - w / 2, ay + u.oy - hh / 2, ax + u.ox + w / 2, ay + u.oy + hh / 2]);
      const x0 = ax + u.dx - w / 2, y0 = ay + u.dy - hh / 2, op = l.material ? l.material.opacity : 1;
      const rx = Math.round(x0), ry = Math.round(y0);
      u.el.style.transform = `translate(${rx}px,${ry}px)`;
      u.el.style.opacity = op;
      if (u.ring) u.ring.style.transform = `translate(${Math.round(ax) - rx - 1}px,${Math.round(ay) - ry - 1}px)`;
      if (!o.free && !o.pin) {
        const px = clamp(ax, x0, x0 + w), py = clamp(ay, y0, y0 + hh), d = Math.hypot(px - ax, py - ay);
        if (d > 9) {
          const p = leader(nl++), col = o.coach ? '#2f5bea' : o.color || '#3d4554', ex = ax + ((px - ax) * (d - 2)) / d, ey = ay + ((py - ay) * (d - 2)) / d;
          p.ln.setAttribute('x1', ax.toFixed(1)); p.ln.setAttribute('y1', ay.toFixed(1)); p.ln.setAttribute('x2', ex.toFixed(1)); p.ln.setAttribute('y2', ey.toFixed(1));
          p.ln.setAttribute('stroke', col); p.dot.setAttribute('fill', col); p.dot.setAttribute('cx', ax.toFixed(1)); p.dot.setAttribute('cy', ay.toFixed(1));
          p.dot.setAttribute('r', o.coach ? '0' : '3'); p.ln.setAttribute('stroke-width', o.coach ? '1.75' : '1.25');
          p.g.setAttribute('opacity', ((o.coach ? 1 : 0.75) * op).toFixed(2));
        }
      }
    }
    for (let i = nl; i < LBL.pool.length; i++) LBL.pool[i].g.style.display = 'none';
    const kids = LBL.wrap.children;
    for (let i = kids.length - 1; i >= 0; i--) { const e = kids[i]; if (e._seen !== F) { e.style.display = 'none'; if (F - (e._seen || 0) > 600) e.remove(); } }
  }
  function clearLabels() {
    if (LBL.wrap) LBL.wrap.textContent = '';
    for (let i = 0; i < LBL.pool.length; i++) LBL.pool[i].g.style.display = 'none';
    LBL.force = true;
  }
  function stageBackground() {
    const c = document.createElement('canvas'); c.width = 2; c.height = 512; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#f9fafb'); gr.addColorStop(0.55, '#eef1f5'); gr.addColorStop(1, '#e2e7ed');
    g.fillStyle = gr; g.fillRect(0, 0, 2, 512);
    const t = new THREE.CanvasTexture(c); t.encoding = THREE.sRGBEncoding; return t;
  }

  function initThree() {
    renderer = new THREE.WebGLRenderer({ antialias: true, preserveDrawingBuffer: !COARSE });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, COARSE ? 1.75 : 2)); // phones: fewer pixels, same sharpness to the eye
    renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    renderer.outputEncoding = THREE.sRGBEncoding;
    renderer.setClearColor(0x000000, 0);
    stage().prepend(renderer.domElement);
    scene = new THREE.Scene(); scene.background = stageBackground(); scene.fog = new THREE.Fog(0xe9edf2, 34, 95);
    camera = new THREE.PerspectiveCamera(40, 1, 0.05, 400);
    controls = new THREE.OrbitControls(camera, renderer.domElement);
    controls.enableDamping = true; controls.dampingFactor = 0.12; controls.enablePan = false;
    controls.mouseButtons = { LEFT: THREE.MOUSE.ROTATE, MIDDLE: THREE.MOUSE.DOLLY, RIGHT: THREE.MOUSE.ROTATE };
    const hemi = new THREE.HemisphereLight(0xffffff, 0xd6dde8, 0.75); scene.add(hemi);
    sun = new THREE.DirectionalLight(0xffffff, 0.75); sun.position.set(6, 12, 8); sun.castShadow = true;
    sun.shadow.mapSize.set(COARSE ? 1024 : 2048, COARSE ? 1024 : 2048); const sc = sun.shadow.camera; sc.left = -16; sc.right = 16; sc.top = 16; sc.bottom = -16; sc.near = 0.5; sc.far = 60; sun.shadow.bias = -0.0004;
    scene.add(sun); scene.add(sun.target);
    const fill = new THREE.DirectionalLight(0xffffff, 0.25); fill.position.set(-8, 4, -6); scene.add(fill);
    root = new THREE.Group(); scene.add(root);
    initLabels();
    new ResizeObserver(resize).observe(stage());
    resize();
    let last = performance.now();
    renderer.setAnimationLoop(() => {
      const now = performance.now(); const dt = Math.min(0.05, (now - last) / 1000); last = now;
      if (currentIdx < 0) return; // home page: no 3D view on screen, so draw nothing (saves battery)
      if (current && current.update) { try { current.update(now / 1000, dt); } catch (e) { console.error(e); } }
      controls.update(); renderer.render(scene, camera);
      try { layoutLabels(dt); } catch (e) { console.error(e); }
    });
    // pointer plumbing
    const el = renderer.domElement; let down = null;
    const ray = (e) => { const r = el.getBoundingClientRect(); ndc.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1); raycaster.setFromCamera(ndc, camera); return raycaster; };
    el.addEventListener('pointerdown', (e) => {
      down = { x: e.clientX, y: e.clientY, t: performance.now(), b: e.button };
      if (current && current.onDown && e.button === 0) { if (current.onDown(ray(e), e)) { el.setPointerCapture(e.pointerId); down.paint = true; } }
    });
    el.addEventListener('pointermove', (e) => {
      if (down && down.paint && current && current.onDrag) { current.onDrag(ray(e), e); return; }
      if (!down && current && current.onHover) current.onHover(ray(e), e);
    });
    el.addEventListener('pointerup', (e) => {
      if (!down) return; const moved = Math.hypot(e.clientX - down.x, e.clientY - down.y);
      if (down.paint && current && current.onUp) current.onUp(ray(e), e);
      else if (moved < (e.pointerType === 'touch' ? 10 : 5) && down.b === 0 && current && current.onClick) current.onClick(ray(e), e); // fingers wobble more than mice
      down = null;
    });
    el.addEventListener('pointerleave', () => { if (current && current.onLeave) current.onLeave(); });
    el.addEventListener('contextmenu', (e) => e.preventDefault());
  }
  function resize() {
    const s = stage(); const w = s.clientWidth, hh = s.clientHeight; SW = w; SH = hh; if (!w || !hh) return;
    renderer.setSize(w, hh, false); camera.aspect = w / hh; camera.updateProjectionMatrix(); LBL.force = true;
    for (let i = 0; i < LBL.list.length; i++) LBL.list[i].userData.dirty = true; // card sizes can change with the view size (--labk)
  }
  function frame(pos, target, fov) {
    view0 = { pos, target, fov: fov || 40 };
    camera.fov = view0.fov; camera.updateProjectionMatrix();
    // pull the camera back on narrow stages so the whole model stays in view
    const k = Math.pow(Math.max(1, 1.45 / (camera.aspect || 1.45)), 0.85);
    const T = new THREE.Vector3(...target), P = new THREE.Vector3(...pos).sub(T).multiplyScalar(k).add(T);
    camera.position.copy(P); controls.target.copy(T); controls.update();
  }
  function resetView() { frame(view0.pos, view0.target, view0.fov); }
  function setOrbitLeft(on) { controls.mouseButtons.LEFT = on ? THREE.MOUSE.ROTATE : -1; }

  let toastT = 0;
  function toast(msg) { const t = $('#toast'); t.textContent = tapify(msg); t.classList.add('show'); clearTimeout(toastT); toastT = setTimeout(() => t.classList.remove('show'), 2200); }
  function banner(msg, kind) { const b = $('#banner'); if (!msg) { b.className = ''; b.innerHTML = ''; return; } b.className = 'show ' + (kind || 'good'); b.innerHTML = tapify(msg); }
  function hint(msg) { $('#hint').textContent = tapify(msg || 'Drag to orbit · scroll to zoom'); }

  /* ----------------- panel UI kit ----------------- */
  function makeUI(ctl, out) {
    const ui = {
      section(title) { const d = h('div', { class: 'block' }); if (title) d.append(h('div', { class: 'lbl' }, h('span', null, title))); ctl.append(d); return d; },
      seg(title, options, active, onChange, parent) {
        const d = h('div', { class: 'block' }); if (title) d.append(h('div', { class: 'lbl' }, h('span', null, title)));
        const s = h('div', { class: 'seg' }); const btns = {};
        options.forEach((o) => { const b = h('button', { onclick: () => { set(o.id); onChange(o.id); } }, o.label); btns[o.id] = b; s.append(b); });
        function set(id) { Object.entries(btns).forEach(([k, b]) => b.classList.toggle('on', k === id)); }
        set(active); d.append(s); (parent || ctl).append(d); return { set, el: d };
      },
      slider(o, onInput, parent) {
        const val = h('b'); const inp = h('input', { type: 'range', min: o.min, max: o.max, step: o.step || 'any', value: o.value });
        const show = () => { val.textContent = o.fmt ? o.fmt(+inp.value) : inp.value; };
        inp.addEventListener('input', () => { show(); onInput(+inp.value); });
        const d = h('div', { class: 'block' }, h('div', { class: 'lbl' }, h('span', null, o.label), val), inp); show();
        (parent || ctl).append(d);
        return { el: d, set(v) { inp.value = v; show(); }, get: () => +inp.value, enable(on) { inp.disabled = !on; d.style.opacity = on ? 1 : 0.45; } };
      },
      buttons(list, parent) { const d = h('div', { class: 'block btnrow' }); list.forEach((b) => d.append(h('button', { class: 'btn' + (b.primary ? ' primary' : ''), onclick: b.onClick }, b.label))); (parent || ctl).append(d); return d; },
      out() { const d = h('div', { class: 'out' }); out.append(d); return d; },
      chart(parent) { const c = h('canvas', { class: 'minichart' }); (parent || out).append(c); return c; },
      // "how to interact" line with a pointer icon, for anything you can click or drag in the 3D view
      note(html, parent) { const d = h('div', { class: 'block howto' }, h('span', { class: 'ico', html: '<svg viewBox="0 0 16 16" width="12" height="12" aria-hidden="true"><path d="M3 1.5l9.5 6.2-4.1.9 2.3 4.6-1.8.9-2.3-4.6-3 2.8z" fill="currentColor"/></svg>' }), h('span', { html: tapify(html) })); (parent || ctl).append(d); return d; }
    };
    return ui;
  }
  // tools bar on stage: groups of {id,label,title}
  function tools(groups, active, onChange) {
    const t = $('#tools'); t.innerHTML = ''; const btns = {};
    groups.forEach((g) => { const d = h('div', { class: 'grp' }); g.forEach((o) => { const b = h('button', { class: 'iconbtn', title: o.title || '', onclick: () => { if (!o.action) set(o.id); onChange(o.id); } }, o.label); btns[o.id] = b; d.append(b); }); t.append(d); });
    function set(id) { Object.entries(btns).forEach(([k, b]) => b.classList.toggle('on', k === id)); }
    set(active); return { set, btns };
  }

  /* ----------------- lessons ----------------- */
  function chapterOf(L) { return CHAPTERS.find((c) => c.id === L.ch) || { id: '', title: '', sub: '', color: '#2f5bea' }; }
  function takeOf(L) { return L.take || (typeof TAKEAWAYS !== 'undefined' && TAKEAWAYS[L.id]) || ''; }
  function clearScene() {
    if (current && current.dispose) current.dispose();
    current = null; G3.disposeTree(root); root.clear(); clearLabels();
    $('#tools').innerHTML = ''; banner(null); hint(); setOrbitLeft(true);
  }
  // "In practice" card: the product or method, how to apply it, photos/animations with credits
  function photoFig(ph) {
    const name = ph.f.replace(/ /g, '_'), enc = encodeURIComponent(name);
    const page = 'https://commons.wikimedia.org/wiki/File:' + enc;
    const isVid = /\.(webm|ogv|mp4)$/i.test(name), anim = isVid || /\.gif$/i.test(name);
    const src = 'https://commons.wikimedia.org/wiki/Special:FilePath/' + enc + (anim || /\.svg$/i.test(name) ? '' : '?width=640');
    const fig = h('figure');
    const m = isVid ? h('video', { src, autoplay: '', loop: '', playsinline: '', preload: 'metadata' }) : h('img', { src, alt: ph.cap.replace(/<[^>]+>/g, ''), loading: 'lazy' });
    if (isVid) m.muted = true;
    m.addEventListener('error', () => fig.classList.add('noimg'));
    const lic = ph.lic ? (ph.licUrl ? `<a href="${ph.licUrl}" target="_blank" rel="noopener">${ph.lic}</a>` : ph.lic) : 'licence on file page';
    const credit = `${isVid ? 'Video' : anim ? 'Animation' : 'Image'}: ${ph.by || 'author on file page'} · ${lic} · <a href="${page}" target="_blank" rel="noopener">Wikimedia Commons</a>`;
    fig.append(h('a', { class: 'frame', href: page, target: '_blank', rel: 'noopener', title: 'Open on Wikimedia Commons' }, m), h('figcaption', null, h('span', { html: ph.cap }), h('span', { class: 'cr', html: credit })));
    return fig;
  }
  function practiceCard(P, i, pr) {
    const box = h('div', { class: 'practice' });
    box.append(h('div', { class: 'ph' }, h('span', null, 'In practice'), P.scene && !pr ? h('button', { onclick: () => openLesson(i, true, 'practice') }, 'Try it in 3D →') : null));
    box.append(h('h3', null, P.title));
    if (P.how) box.append(h('p', { html: P.how }));
    if (P.steps && P.steps.length) box.append(h('div', { class: 'stepsh' }, 'How to apply it'), h('ol', null, ...P.steps.map((s) => h('li', { html: s }))));
    const media = h('div', { class: 'media' });
    if (P.svg) media.append(h('figure', null, h('div', { class: 'frame', html: P.svg }), h('figcaption', null, h('span', null, P.svgCap || ''), h('span', { class: 'cr' }, 'Animated diagram drawn for this study'))));
    (P.photos || []).forEach((ph) => media.append(photoFig(ph)));
    if (media.childNodes.length) box.append(media);
    return box;
  }
  let currentMode = 'concept';
  function openLesson(i, push, mode) {
    i = clamp(i, 0, LESSONS.length - 1); const L = LESSONS[i];
    const P = (typeof PRACTICE !== 'undefined' && PRACTICE[L.id]) || null;
    const has3D = !!(P && P.scene && SCENES[P.scene]), pr = mode === 'practice' && has3D;
    currentMode = pr ? 'practice' : 'concept';
    $('#app').classList.remove('home'); $('#home').style.display = 'none'; $('#lesson').style.display = 'flex';
    resize(); clearScene(); currentIdx = i; visited.add(L.id);
    const ch = chapterOf(L);
    const crumb = $('#crumb'); crumb.style.setProperty('--c', ch.color);
    crumb.innerHTML = `<span class="dot"></span><span>${ch.title}</span><i>/</i><b>${titleOf(L)}</b>${pr ? '<i>/</i><span>In practice</span>' : ''}`;
    document.title = titleOf(L) + ' · Machine Design Playground';
    $('#prevBtn').disabled = i === 0; $('#nextBtn').disabled = i === LESSONS.length - 1;
    const panel = $('#panel'); panel.innerHTML = ''; panel.scrollTop = 0; panel.style.setProperty('--c', ch.color);
    const ideaEl = h('p', { class: 'idea', html: tapify(pr ? P.idea : L.idea) });
    panel.append(h('div', { class: 'kicker' }, h('i'), ch.title, isChallenge(L) ? h('span', { class: 'kprob' }, 'Design problem') : null), h('h1', null, titleOf(L)));
    const take = takeOf(L);
    if (take) panel.append(h('div', { class: 'take' }, h('div', { class: 'tk' }, 'Key takeaway'), h('p', { html: take })));
    if (has3D) panel.append(h('div', { class: 'modetabs' },
      h('button', { class: pr ? '' : 'on', onclick: () => { if (pr) openLesson(i, true, 'concept'); } }, 'Concept model'),
      h('button', { class: pr ? 'on' : '', onclick: () => { if (!pr) openLesson(i, true, 'practice'); } }, 'In practice (3D)')));
    panel.append(ideaEl);
    const ctl = h('div'), out = h('div'); panel.append(ctl, out);
    const tryBox = h('div', { class: 'try' }); const realEl = h('p', { class: 'real' });
    const deeperHtml = pr ? (P.deeper || '') : (L.deeper || '');
    const deep = h('details', null, h('summary', null, 'Go deeper'), h('div', { class: 'deep', html: deeperHtml }));
    panel.append(tryBox, realEl); if (P) panel.append(practiceCard(P, i, pr)); if (deeperHtml) panel.append(deep);
    const N = LESSONS[i + 1];
    if (N) panel.append(h('button', { class: 'nextcard', onclick: () => openLesson(i + 1) },
      h('span', { class: 'nx' }, h('span', { class: 'nk' }, N.ch === L.ch ? 'Next' : 'Next area · ' + chapterOf(N).title), h('span', { class: 'nt' }, titleOf(N))),
      h('span', { class: 'ar' }, '→')));
    let tries = (pr ? P.tries : L.tries) || [], ti = 0;
    function renderTry() {
      tryBox.style.display = tries.length ? '' : 'none'; if (!tries.length) return;
      const nxt = h('button', { onclick: () => { ti = (ti + 1) % tries.length; renderTry(); } }, tries.length > 1 ? 'Next tip →' : '');
      tryBox.innerHTML = ''; tryBox.append(h('div', { class: 'h' }, h('span', null, `Try this · ${ti + 1}/${tries.length}`), nxt), h('p', { html: tapify(tries[ti]) }));
    }
    function setInfo(o) {
      if (o.idea !== undefined) ideaEl.innerHTML = tapify(o.idea);
      if (o.real !== undefined) { realEl.innerHTML = o.real ? '<b>In the real world · </b>' + o.real : ''; realEl.style.display = o.real ? '' : 'none'; }
      if (o.tries !== undefined) { tries = o.tries; ti = 0; renderTry(); }
    }
    setInfo({ real: pr ? '' : (L.real || ''), tries });
    const ctx = { root, camera, controls, scene, frame, resetView, toast, banner, hint, tools, setOrbitLeft, setInfo, ui: makeUI(ctl, out), lesson: L, stage: stage() };
    try { current = SCENES[pr ? P.scene : L.scene](ctx, (pr ? P.cfg : L.cfg) || {}) || {}; } catch (e) { console.error(e); toast('Scene error: ' + e.message); current = {}; }
    if (push !== false) history.replaceState(null, '', '#' + L.id + (pr ? '/practice' : ''));
  }
  const BASE_TITLE = document.title;
  function goTo(id) { const el = document.getElementById(id); if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  function showHome() {
    const back = currentIdx >= 0 ? LESSONS[currentIdx] : null;
    clearScene(); currentIdx = -1; document.title = BASE_TITLE;
    $('#app').classList.add('home'); $('#lesson').style.display = 'none'; $('#home').style.display = 'block';
    $('#crumb').innerHTML = ''; $('#prevBtn').disabled = true; $('#nextBtn').disabled = false;
    renderHome(); history.replaceState(null, '', '#');
    const home = $('#home'); home.scrollTop = 0;
    if (back) { const el = document.getElementById('area-' + back.ch); if (el) home.scrollTop = el.getBoundingClientRect().top - home.getBoundingClientRect().top - 12; }
  }
  const isChallenge = (L) => /^Challenge:\s*/i.test(L.title);
  const titleOf = (L) => { const t = L.title.replace(/^Challenge:\s*/i, ''); return t.charAt(0).toUpperCase() + t.slice(1); };
  // "Start with <area>": scroll to that area on the home page and point at its first study not yet opened
  function startHere(chId) {
    const id = chId || CHAPTERS[0].id;
    let i = LESSONS.findIndex((L) => L.ch === id && !visited.has(L.id));
    if (i < 0) i = LESSONS.findIndex((L) => L.ch === id);
    if (i < 0) i = 0;
    const L = LESSONS[i], area = document.getElementById('area-' + L.ch), row = document.querySelector('.lrow[data-id="' + L.id + '"]');
    if (!area || !row) { openLesson(i); return; }
    document.querySelectorAll('.lrow.nudge').forEach((r) => r.classList.remove('nudge', 'pulse'));
    area.scrollIntoView({ behavior: 'smooth', block: 'start' });
    row.classList.add('nudge');
    setTimeout(() => { row.classList.add('pulse'); try { row.focus({ preventScroll: true }); } catch (e) { /* old browsers */ } }, 800);
  }
  // Hero call to action: "Start with <area ▾> →". The area word opens a menu; picking an area takes you there.
  let startCh = null;
  function starter(areas) {
    if (!areas.some((c) => c.id === startCh)) startCh = areas[0].id;
    const word = h('span', { class: 'w' });
    const pick = h('button', { class: 'st-pick', type: 'button', 'aria-haspopup': 'listbox', 'aria-expanded': 'false', 'aria-label': 'Choose an area to start with' },
      h('i'), word, h('span', { class: 'cv', html: '<svg viewBox="0 0 12 12" width="12" height="12" aria-hidden="true"><path d="M2.5 4.5 6 8l3.5-3.5" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"/></svg>' }));
    const opts = areas.map((c, k) => h('button', { class: 'st-opt', type: 'button', role: 'option', 'data-id': c.id, style: `--c:${c.color}`, onclick: () => choose(c.id) },
      h('span', { class: 'n' }, String(k + 1).padStart(2, '0')), h('span', { class: 't' }, c.title), h('span', { class: 's' }, c.sub), h('span', { class: 'ck' }, '✓')));
    const menu = h('div', { class: 'st-menu', role: 'listbox', 'aria-label': 'Areas' }, ...opts); menu.hidden = true;
    const go = () => startHere(startCh);
    const box = h('div', { class: 'starter' },
      h('button', { class: 'st-go', type: 'button', onclick: go }, 'Start with'), pick,
      h('button', { class: 'st-arrow', type: 'button', 'aria-label': 'Start', onclick: go }, h('span', null, '→')), menu);
    const outside = (e) => { if (!box.contains(e.target)) open(false); };
    function open(v) {
      menu.hidden = !v; box.classList.toggle('open', v); pick.setAttribute('aria-expanded', String(v));
      document[v ? 'addEventListener' : 'removeEventListener']('pointerdown', outside, true);
      if (v) (opts.find((b) => b.dataset.id === startCh) || opts[0]).focus({ preventScroll: true });
    }
    function paint() {
      const c = areas.find((a) => a.id === startCh);
      word.textContent = c.start || c.title.toLowerCase(); box.style.setProperty('--c', c.color);
      opts.forEach((b) => b.setAttribute('aria-selected', String(b.dataset.id === startCh)));
    }
    function choose(id) { startCh = id; paint(); open(false); pick.focus({ preventScroll: true }); go(); }
    pick.onclick = () => open(menu.hidden);
    pick.onkeydown = (e) => { if (e.key === 'ArrowDown' || e.key === 'ArrowUp') { e.preventDefault(); open(true); } };
    menu.onkeydown = (e) => {
      const k = opts.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); opts[(k + 1) % opts.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); opts[(k - 1 + opts.length) % opts.length].focus(); }
      else if (e.key === 'Escape') { e.preventDefault(); open(false); pick.focus(); }
      else if (e.key === 'Tab') open(false);
    };
    paint(); return box;
  }
  function renderHome() {
    const home = $('#home'); home.innerHTML = '';
    const areas = CHAPTERS.filter((c) => LESSONS.some((L) => L.ch === c.id));
    const nn = (k) => String(k + 1).padStart(2, '0');
    const hero = h('section', { class: 'hero' },
      h('div', { class: 'hero-in' },
        h('div', null,
          h('h1', { html: 'Welcome to the world of Machine Design. <span>Made interactive with AI.</span>' }),
          h('p', { class: 'lead' }, 'Live 3D models of the principles that precision engineers rely on. Move a control, watch the physics respond, and come away from each study with one clear takeaway.'),
          h('div', { class: 'cta' }, starter(areas),
            h('button', { class: 'btn-hero ghost', onclick: () => goTo('areas') }, 'Explore the key areas')),
          h('p', { class: 'credits', html: 'Built on the work of ' + PEOPLE.map((p) => '<b>' + personLink(p.name) + '</b>').join(', ').replace(/, ([^,]*)$/, ' and $1') + '.' })),
        h('div', { class: 'hero-fig', html: HERO_SVG })),
      h('div', { class: 'index-wrap' }, h('nav', { class: 'index' }, ...areas.map((c, k) =>
        h('button', { style: `--c:${c.color}`, onclick: () => goTo('area-' + c.id) }, h('span', { class: 'n' }, nn(k)), h('span', { class: 't' }, c.title), h('span', { class: 's' }, c.sub))))));
    const sec = h('section', { class: 'areas', id: 'areas' },
      h('div', { class: 'sec-h' },
        h('div', null, h('div', { class: 'eyebrow' }, 'Key areas'), h('h2', null, 'The ideas that decide whether a machine works.')),
        h('p', null, 'Each area opens with its core takeaway. Every study is one idea you can explore in a few minutes, in any order, with a live model, a verdict that updates as you change it, and the real hardware that uses it.')));
    areas.forEach((c, k) => {
      const rows = h('div', { class: 'lrows' });
      LESSONS.forEach((L, i) => {
        if (L.ch !== c.id) return;
        rows.append(h('button', { class: 'lrow' + (visited.has(L.id) ? ' done' : ''), 'data-id': L.id, onclick: () => openLesson(i) },
          h('span', { class: 'lt' }, titleOf(L), isChallenge(L) ? h('span', { class: 'tag' }, 'Design problem') : null, h('span', { class: 'here' }, 'Start here')),
          h('span', { class: 'lk' }, takeOf(L) || L.blurb || ''),
          h('span', { class: 'go' }, visited.has(L.id) ? '✓' : '→')));
      });
      sec.append(h('div', { class: 'area', id: 'area-' + c.id, style: `--c:${c.color}` },
        h('div', { class: 'area-l' }, h('div', { class: 'area-idx' }, nn(k)), h('h3', null, c.title), h('p', { class: 'area-take' }, c.take || c.sub)),
        rows));
    });
    home.append(hero, sec, h('section', { class: 'about', id: 'about', html: ABOUT_HTML }),
      h('footer', { class: 'foot' }, h('div', null, h('span', { html: '<b>Machine Design Playground</b> · principles you can play with' }), h('span', null, 'Animations exaggerate motion so you can see it. The numbers come from the stated models.'))));
  }
  function start() {
    // order lessons by area; within an area keep authoring order and put the challenge last
    const ord = {}; CHAPTERS.forEach((c, k) => { ord[c.id] = k; });
    const key = (L) => (ord[L.ch] !== undefined ? ord[L.ch] : 99) * 2 + (isChallenge(L) ? 1 : 0);
    LESSONS.sort((a, b) => key(a) - key(b));
    initThree();
    $('#homeNav').addEventListener('click', (e) => { const b = e.target.closest('[data-go]'); if (b) goTo(b.dataset.go); });
    $('#homeBtn').onclick = showHome;
    $('#prevBtn').onclick = () => { if (currentIdx > 0) openLesson(currentIdx - 1); };
    $('#nextBtn').onclick = () => openLesson(currentIdx + 1);
    $('#viewbtn').onclick = resetView;
    document.addEventListener('keydown', (e) => {
      if (/input|textarea|select/i.test(document.activeElement.tagName) && document.activeElement.type !== 'range') return;
      if (currentIdx < 0) return;
      if (e.key === 'ArrowRight' && e.altKey === false && document.activeElement.type !== 'range') openLesson(currentIdx + 1);
      if (e.key === 'ArrowLeft' && document.activeElement.type !== 'range') { if (currentIdx > 0) openLesson(currentIdx - 1); }
    });
    const route = () => { const [id, m] = location.hash.replace('#', '').split('/'); const idx = LESSONS.findIndex((l) => l.id === id), mode = m === 'practice' ? 'practice' : 'concept';
      if (idx >= 0) { if (idx !== currentIdx || mode !== currentMode) openLesson(idx, false, mode); } else if (currentIdx !== -1 || !$('#home').innerHTML) showHome(); };
    window.addEventListener('hashchange', route); route();
  }
  return { start, openLesson, showHome };
})();

// Home hero: a parallelogram flexure drawn as a technical figure. Blades and stage share one timeline.
const HERO_SVG = (function () {
  const T = 'dur="6s" repeatCount="indefinite" keyTimes="0;.25;.5;.75;1" calcMode="spline" keySplines=".42 0 .58 1;.42 0 .58 1;.42 0 .58 1;.42 0 .58 1"';
  const blade = (x) => `<path d="M${x} 282C${x} 223 ${x} 223 ${x} 164" fill="none" stroke="#e8edf7" stroke-width="3" stroke-linecap="round"><animate attributeName="d" ${T} values="M${x} 282C${x} 223 ${x} 223 ${x} 164;M${x} 282C${x} 223 ${x + 24} 223 ${x + 24} 167;M${x} 282C${x} 223 ${x} 223 ${x} 164;M${x} 282C${x} 223 ${x - 24} 223 ${x - 24} 167;M${x} 282C${x} 223 ${x} 223 ${x} 164"/></path>`;
  const mv = (a) => `<animate attributeName="${a}" ${T} values="260;284;260;236;260"/>`;
  return `<svg viewBox="0 0 520 360" width="100%" height="100%" xmlns="http://www.w3.org/2000/svg" font-family="ui-monospace,SF Mono,Menlo,monospace">
 <defs>
  <pattern id="hzh" width="7" height="7" patternUnits="userSpaceOnUse" patternTransform="rotate(45)"><line x1="0" y1="0" x2="0" y2="7" stroke="#fff" stroke-opacity=".2" stroke-width="1.2"/></pattern>
  <linearGradient id="hzs" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#4d7cff"/><stop offset="1" stop-color="#7c5cff"/></linearGradient>
 </defs>
 <path d="M24 44V24h20M476 24h20v20M496 316v20h-20M44 336H24v-20" fill="none" stroke="#fff" stroke-opacity=".22"/>
 <text x="44" y="52" font-size="10" fill="#8ea2c8" letter-spacing="1.6">FIG. 01 · PARALLELOGRAM FLEXURE</text>
 <line x1="260" y1="84" x2="260" y2="306" stroke="#fff" stroke-opacity=".13" stroke-dasharray="6 6"/>
 <rect x="116" y="137" width="240" height="30" rx="3" fill="none" stroke="#fff" stroke-opacity=".14" stroke-dasharray="4 4"/>
 <rect x="164" y="137" width="240" height="30" rx="3" fill="none" stroke="#fff" stroke-opacity=".14" stroke-dasharray="4 4"/>
 <rect x="120" y="282" width="280" height="30" fill="url(#hzh)"/>
 <line x1="104" y1="282" x2="416" y2="282" stroke="#fff" stroke-opacity=".55" stroke-width="1.5"/>
 ${blade(168)}${blade(352)}
 <rect x="161" y="276" width="14" height="6" fill="#cfd8ea"/><rect x="345" y="276" width="14" height="6" fill="#cfd8ea"/>
 <g><animateTransform attributeName="transform" type="translate" ${T} values="0 0;24 3;0 0;-24 3;0 0"/>
  <rect x="140" y="134" width="240" height="30" rx="3" fill="url(#hzs)"/>
  <rect x="161" y="164" width="14" height="6" fill="#cfd8ea"/><rect x="345" y="164" width="14" height="6" fill="#cfd8ea"/>
  <text x="152" y="153" font-size="9" fill="#fff" fill-opacity=".85" letter-spacing="1.6">STAGE</text>
  <circle cx="260" cy="149" r="3.5" fill="#fff"/>
 </g>
 <g stroke="#ffb547" stroke-width="1.5">
  <line x1="260" y1="104" x2="260" y2="118"/>
  <line x1="260" y1="111" x2="260" y2="111">${mv('x2')}</line>
  <line x1="260" y1="104" x2="260" y2="118">${mv('x1')}${mv('x2')}</line>
 </g>
 <text x="260" y="94" text-anchor="middle" font-size="11" fill="#ffb547" letter-spacing="2">δ · FREE</text>
 <g stroke="#5cd0ff" stroke-width="1.5" fill="none"><line x1="414" y1="126" x2="414" y2="172"/><path d="M410 132l4-7 4 7M410 166l4 7 4-7"/></g>
 <text x="424" y="146" font-size="11" fill="#5cd0ff" letter-spacing="2">STIFF</text>
 <text x="424" y="160" font-size="9.5" fill="#fff" fill-opacity=".5" letter-spacing="1.4">ELSEWHERE</text>
 <line x1="124" y1="224" x2="152" y2="224" stroke="#fff" stroke-opacity=".35"/><circle cx="153" cy="224" r="2" fill="#fff" fill-opacity=".6"/>
 <text x="44" y="221" font-size="10" fill="#fff" fill-opacity=".62" letter-spacing="1.6">BLADES BEND</text>
 <text x="44" y="235" font-size="10" fill="#fff" fill-opacity=".4" letter-spacing="1.6">NOT SLIDE</text>
 <text x="476" y="330" text-anchor="end" font-size="10" fill="#fff" fill-opacity=".5" letter-spacing="1">k = 24EI / L³</text>
</svg>`;
})();
