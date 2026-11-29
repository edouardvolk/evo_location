/* =========================================================
   EVO — Rousselet (Sèvres-Babylone) · interactive 3D layout
   The studio builds itself piece by piece when the section
   comes into view, then turns slowly. Click to explore it
   (drag to turn, scroll / pinch to zoom, right-click to move);
   "Bed mode" unfolds the sofa into a bed and back.
   ========================================================= */
import * as THREE from 'three';
import { OrbitControls } from 'three/addons/controls/OrbitControls.js';
import { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';

const stage = document.querySelector('[data-plan3d]');
if (stage) {
  if ('IntersectionObserver' in window) {
    const io = new IntersectionObserver((es) => {
      if (es.some((e) => e.isIntersecting)) { io.disconnect(); safeInit(); }
    }, { rootMargin: '400px 0px' });
    io.observe(stage);
  } else safeInit();
}
function safeInit() {
  try { init(stage); } catch (err) { console.error(err); stage.classList.add('is-error'); }
}

function init(stage) {
  // Plan (metres): x west (kitchen, shower room) → east (sofa wall), z back (entrance) → street windows (D)
  const LX = 4.6, D = 4.25, H = 2.75, FT = 0.45;
  const reduce = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const lang = () => (document.documentElement.getAttribute('lang') === 'fr' ? 'fr' : 'en');

  const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.05;
  stage.prepend(renderer.domElement);

  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(38, 1.6, 0.1, 200);
  const controls = new OrbitControls(camera, renderer.domElement);
  controls.enableDamping = true; controls.dampingFactor = 0.08;
  controls.enabled = false; controls.autoRotate = !reduce; controls.autoRotateSpeed = -0.55;
  controls.minDistance = 4; controls.maxDistance = 30; controls.maxPolarAngle = 1.45;
  renderer.domElement.style.touchAction = 'pan-y';

  // ---------- helpers ----------
  let seed = 23;
  const rnd = () => { seed |= 0; seed = seed + 0x6D2B79F5 | 0; let t = Math.imul(seed ^ seed >>> 15, 1 | seed); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
  const P = (x, y, z) => new THREE.Vector3(x, y, D - z);
  const std = (color, o = {}) => new THREE.MeshStandardMaterial({ color, roughness: 0.85, metalness: 0, ...o });
  function B(x0, y0, z0, x1, y1, z1, mat, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, D - (z0 + z1) / 2); parent.add(m); return m;
  }
  function LB(x0, y0, z0, x1, y1, z1, mat, parent) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, y1 - y0, z1 - z0), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, (z0 + z1) / 2); parent.add(m); return m;
  }
  function cyl(rt, rb, h, x, y, z, mat, parent, seg = 28) {
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rt, rb, h, seg), mat);
    m.position.copy(P(x, y + h / 2, z)); parent.add(m); return m;
  }
  function sph(r, x, y, z, mat, parent, sx = 1, sy = 1, sz = 1) {
    const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), mat);
    m.position.copy(P(x, y, z)); m.scale.set(sx, sy, sz); parent.add(m); return m;
  }
  function canvasTex(w, h, draw) {
    const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.anisotropy = renderer.capabilities.getMaxAnisotropy(); return t;
  }
  function tiled(tex, w, h, size, o = {}) {
    const t = tex.clone(); t.needsUpdate = true; t.repeat.set(Math.max(w, .01) / size, Math.max(h, .01) / size);
    return std('#ffffff', { map: t, roughness: 0.4, ...o });
  }
  // ---------- extra helpers ----------
  function RB(x0, y0, z0, x1, y1, z1, r, mat, parent, seg = 3) {          // rounded box (soft furnishings)
    const w = x1 - x0, h = y1 - y0, d = z1 - z0, rr = Math.min(r, w / 2, h / 2, d / 2) * 0.98;
    const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, seg, rr), mat);
    m.position.set((x0 + x1) / 2, (y0 + y1) / 2, D - (z0 + z1) / 2); parent.add(m); return m;
  }
  function rod(a, b, ra, rb, mat, parent, seg = 10) {                      // cylinder between two plan points [x, y, z]
    const A = P(...a), Bp = P(...b), dir = Bp.clone().sub(A), len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(rb, ra, len, seg), mat);
    m.position.copy(A).add(Bp).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(m); return m;
  }
  function lrod(a, b, r, mat, parent) {                                     // same, in local coordinates
    const A = new THREE.Vector3(...a), Bp = new THREE.Vector3(...b), dir = Bp.clone().sub(A), len = dir.length();
    const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 8), mat);
    m.position.copy(A).add(Bp).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), dir.normalize());
    parent.add(m); return m;
  }
  const toShape = (pts) => new THREE.Shape(pts.map(([u, v]) => new THREE.Vector2(u, v)));
  const toPath = (pts) => new THREE.Path(pts.map(([u, v]) => new THREE.Vector2(u, v)));
  function extrudeXY(pts, z0, depth, mat, parent, holes = []) {            // profile in (x, y), extruded across plan z0 → z0 + depth
    const s = toShape(pts); holes.forEach((h) => s.holes.push(toPath(h)));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 16 }), mat);
    m.position.set(0, 0, D - z0 - depth); parent.add(m); return m;
  }
  function extrudeZY(pts, x0, depth, mat, parent, holes = []) {            // profile in (plan z, y), extruded across x0 → x0 + depth
    const s = toShape(pts); holes.forEach((h) => s.holes.push(toPath(h)));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 16 }), mat);
    m.rotation.y = Math.PI / 2; m.position.set(x0, 0, D); parent.add(m); return m;
  }
  function rrPts(u0, v0, u1, v1, r, top = true, bottom = true, n = 6) {   // rounded rectangle outline
    const pts = [], c = (cu, cv, a0) => { for (let i = 0; i <= n; i++) { const a = a0 + (Math.PI / 2) * i / n; pts.push([cu + r * Math.cos(a), cv + r * Math.sin(a)]); } };
    if (bottom) { c(u0 + r, v0 + r, Math.PI); c(u1 - r, v0 + r, -Math.PI / 2); } else pts.push([u0, v0], [u1, v0]);
    if (top) { c(u1 - r, v1 - r, 0); c(u0 + r, v1 - r, Math.PI / 2); } else pts.push([u1, v1], [u0, v1]);
    return pts;
  }
  const hinged = (parent, x, y, z) => {          // group turning around P(x, y, z); children use plan coordinates
    const h = new THREE.Group(), inner = new THREE.Group(); h.position.copy(P(x, y, z)); inner.position.copy(h.position).negate();
    h.add(inner); parent.add(h); return { h, inner };
  };

  // ---------- textures ----------
  const texParquet = canvasTex(1024, 1024, (g, w, h) => {          // old oak strips, dark stain, laid toward the windows
    const cols = 22, pw = w / cols, pxm = h / 2;
    for (let c = 0; c < cols; c++) {
      const x = c * pw; let y = rnd() * h, covered = 0;
      while (covered < h) {
        let len = Math.round((0.5 + rnd() * 1.1) * pxm); if (covered + len > h) len = h - covered;
        const col = `hsl(${20 + rnd() * 8},${30 + rnd() * 10}%,${17 + rnd() * 9}%)`;
        for (const yy of [y, y - h]) {
          g.fillStyle = col; g.fillRect(x, yy, pw, len);
          g.strokeStyle = `rgba(${150 + rnd() * 60},${95 + rnd() * 40},${55 + rnd() * 30},${0.08 + rnd() * 0.12})`; g.lineWidth = 1.1;
          for (let k = 0; k < 5; k++) { const xx = x + 3 + rnd() * (pw - 6); g.beginPath(); g.moveTo(xx, yy); g.bezierCurveTo(xx + (rnd() - .5) * 6, yy + len * .3, xx + (rnd() - .5) * 6, yy + len * .6, xx + (rnd() - .5) * 4, yy + len); g.stroke(); }
          g.fillStyle = 'rgba(15,8,4,.6)'; g.fillRect(x, yy, pw, 2);
        }
        y = (y + len) % h; covered += len;
      }
      g.fillStyle = 'rgba(15,8,4,.55)'; g.fillRect(x, 0, 2, h);
    }
  });
  texParquet.repeat.set(0.5, 0.5);
  const texWhiteTiles = canvasTex(512, 512, (g, w, h) => {        // 0.6 m: cream 7.5 × 15 cm tiles, vertical stack bond
    g.fillStyle = '#d9d4ca'; g.fillRect(0, 0, w, h);
    const tw = w / 8, th = h / 4;
    for (let r = 0; r < 4; r++) for (let c = 0; c < 8; c++) { const L = 90 + rnd() * 4; g.fillStyle = `hsl(${38 + rnd() * 8},${18 + rnd() * 10}%,${L}%)`; g.fillRect(c * tw + 2, r * th + 2, tw - 4, th - 4); }
  });
  const texMarbleTile = canvasTex(256, 256, (g, w, h) => {        // 1.2 m: two 60 × 120 cm beige marble-look tiles
    g.fillStyle = '#c9bfae'; g.fillRect(0, 0, w, h);
    for (let c = 0; c < 2; c++) {
      const x = c * w / 2; g.fillStyle = `hsl(${37 + rnd() * 5},${26 + rnd() * 6}%,${84 + rnd() * 3}%)`; g.fillRect(x + 1.2, 1.2, w / 2 - 2.4, h - 2.4);
      g.lineWidth = 0.8;
      for (let k = 0; k < 6; k++) {
        g.strokeStyle = `rgba(150,140,125,${0.15 + rnd() * 0.2})`; g.beginPath(); let px = x + rnd() * w / 2, py = rnd() * h; g.moveTo(px, py);
        for (let s = 0; s < 5; s++) { px += (rnd() - .5) * 40; py += (rnd() - .3) * 40; g.lineTo(Math.min(x + w / 2 - 2, Math.max(x + 2, px)), py); }
        g.stroke();
      }
    }
  });
  const texStone = canvasTex(256, 256, (g, w, h) => {             // light stone-look worktop
    g.fillStyle = '#dcd5ca'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 2200; i++) { const v = 170 + rnd() * 70; g.fillStyle = `rgba(${v},${v - 6},${v - 14},.35)`; g.fillRect(rnd() * w, rnd() * h, 1.6, 1.6); }
  });
  const texOakDark = canvasTex(256, 512, (g, w, h) => {           // dark stained oak fronts, vertical grain
    g.fillStyle = '#4a3024'; g.fillRect(0, 0, w, h);
    for (let i = 0; i < 70; i++) {
      g.strokeStyle = `rgba(${rnd() < .5 ? '25,14,9' : '120,82,58'},${0.15 + rnd() * 0.25})`; g.lineWidth = 0.8 + rnd() * 1.6; g.beginPath();
      let x = rnd() * w; g.moveTo(x, 0); for (let y = 0; y <= h; y += 32) { x += (rnd() - .5) * 5; g.lineTo(x, y); } g.stroke();
    }
  });
  const texCord = canvasTex(64, 64, (g, w, h) => {                // navy corduroy velvet ribs
    for (let x = 0; x < w; x += 4) { g.fillStyle = '#2a3c63'; g.fillRect(x, 0, 2.6, h); g.fillStyle = '#1a2643'; g.fillRect(x + 2.6, 0, 1.4, h); }
  });
  texCord.repeat.set(10, 10);
  const texLinen = canvasTex(256, 64, (g, w, h) => {              // curtain folds
    for (let x = 0; x < w; x++) { const l = 72 + 10 * Math.sin(x / w * Math.PI * 10) + rnd() * 2; g.fillStyle = `hsl(38,22%,${l}%)`; g.fillRect(x, 0, 1, h); }
  });
  const texRail = canvasTex(512, 256, (g, w, h) => {              // wrought-iron balconette with scrolls (alpha)
    g.clearRect(0, 0, w, h); g.strokeStyle = '#2b2d30'; g.lineWidth = 7; g.lineCap = 'round';
    g.strokeRect(6, 6, w - 12, h - 12);
    const scroll = (cx, cy, r, dir) => { g.beginPath(); for (let a = 0; a < 4.6 * Math.PI; a += 0.1) { const rr = r * (1 - a / (5 * Math.PI)); g.lineTo(cx + dir * rr * Math.cos(a), cy + rr * Math.sin(a)); } g.stroke(); };
    g.lineWidth = 5;
    for (let i = 0; i < 4; i++) { const cx = w * (i + 0.5) / 4; scroll(cx - 30, h * 0.42, 34, 1); scroll(cx + 30, h * 0.42, 34, -1); g.beginPath(); g.moveTo(cx, 10); g.lineTo(cx, h - 10); g.stroke(); }
    g.beginPath(); g.moveTo(8, h * 0.78); g.lineTo(w - 8, h * 0.78); g.stroke();
  });

  // ---------- materials ----------
  const M = {
    wall: std('#f4f2ee', { roughness: .95 }), base: std('#d9d1c3'), floor: std('#ffffff', { map: texParquet, roughness: .5 }),
    white: std('#f7f6f2', { roughness: .4 }), gloss: std('#fbfbf9', { roughness: .15 }), white2: std('#eceae4', { roughness: .55 }),
    frameWhite: std('#f6f5f1', { roughness: .4 }), skirting: std('#f7f6f2', { roughness: .45 }),
    blue: std('#4d7d99', { roughness: .85 }), beigeNiche: std('#d9cdb9', { roughness: .85 }),
    oak: std('#c79c66', { roughness: .55 }), oakDark: std('#ffffff', { map: texOakDark, roughness: .55 }), taupe: std('#c3baac', { roughness: .45 }),
    worktop: std('#ffffff', { map: texStone, roughness: .45 }), walnut: std('#7a4426', { roughness: .4 }), vanityWood: std('#8a5734', { roughness: .45 }),
    black: std('#232427', { roughness: .5 }), blackGlass: std('#121315', { roughness: .15, metalness: .2 }), granite: std('#1f2022', { roughness: .35 }),
    steel: std('#b9bdc2', { metalness: .35, roughness: .3 }), chrome: std('#d6dadd', { metalness: .3, roughness: .18 }),
    brass: std('#c9a24f', { metalness: .65, roughness: .3, emissive: '#2a1d05', emissiveIntensity: .3 }),
    gold: std('#d9ab45', { metalness: .55, roughness: .3, emissive: '#3b2a06', emissiveIntensity: .35 }), anthracite: std('#3f4145', { roughness: .45, metalness: .2 }),
    glass: new THREE.MeshStandardMaterial({ color: '#cfe3f0', transparent: true, opacity: .2, roughness: .05, depthWrite: false }),
    showerGlass: new THREE.MeshStandardMaterial({ color: '#dfeef2', transparent: true, opacity: .16, roughness: .05, depthWrite: false }),
    mirror: std('#d3dde2', { metalness: .2, roughness: .06, emissive: '#9fb0b8', emissiveIntensity: .25 }),
    velvet: std('#ffffff', { map: texCord, roughness: 1 }), mattress: std('#f3f1ec', { roughness: .9 }), linenWhite: std('#fbfaf7', { roughness: .95 }),
    linen: std('#ffffff', { map: texLinen, roughness: 1 }), rail: new THREE.MeshStandardMaterial({ map: texRail, transparent: true, alphaTest: .4, side: THREE.DoubleSide, roughness: .6 }),
    marbleTile: std('#ffffff', { map: texMarbleTile, roughness: .3 }), towel: std('#76787c', { roughness: 1 }),
    glow: new THREE.MeshStandardMaterial({ color: '#fff4dc', emissive: '#ffd89a', emissiveIntensity: 1.1, transparent: true, opacity: .92, roughness: .3 }),
    led: new THREE.MeshStandardMaterial({ color: '#ffffff', emissive: '#fffaf0', emissiveIntensity: 1.2 }),
    placemat: std('#a9b4bd', { roughness: 1 }), plate: std('#c3ccd3', { roughness: .35 }), greenGlass: new THREE.MeshStandardMaterial({ color: '#9fc7b6', transparent: true, opacity: .7, roughness: .1 }),
  };
  const bookCols = ['#efe7d4', '#e9dfc9', '#f2ecdf', '#e4d9c2', '#ede4d0'].map((c) => std(c, { roughness: .9 }));
  const marble = (w, h) => tiled(texMarbleTile, w, h, 1.2, { roughness: .3 });
  const creamTiles = (w, h) => tiled(texWhiteTiles, w, h, 0.6, { roughness: .2 });

  // ---------- build timeline ----------
  const TL = [];
  const reg = (obj, kind, start, dur = 0.8) => { TL.push({ obj, kind, start, dur }); return obj; };
  function pivotize(tmp) {
    tmp.updateMatrixWorld(true);
    const box = new THREE.Box3().setFromObject(tmp), c = box.getCenter(new THREE.Vector3());
    const pv = new THREE.Group(); pv.position.set(c.x, box.min.y, c.z);
    [...tmp.children].forEach((ch) => { ch.position.sub(pv.position); pv.add(ch); });
    pv.userData.base = pv.position.clone(); return pv;
  }
  function item(parent, kind, start, build, dur) { const tmp = new THREE.Group(); build(tmp); const pv = pivotize(tmp); parent.add(pv); return reg(pv, kind, start, dur); }

  // Exterior walls: lowered when they stand between the camera and the interior ("dollhouse")
  const EXT = [];
  function extGroup(kind, coord, pred) {
    const g = new THREE.Group(), att = new THREE.Group(); g.userData.rise = 0; scene.add(g, att);
    const e = { g, att, kind, coord, pred, f: 1 }; EXT.push(e); return e;
  }
  const N = extGroup('N', D), W = extGroup('W', 0), S = extGroup('S', 0), E = extGroup('E', LX);
  const BXX = 1.65, BZZ = 2.15, BN = extGroup('S', BZZ), BE = extGroup('W', BXX);   // shower-room box: lowered when it hides the room
  const gInt = new THREE.Group(); gInt.userData.rise = 0; scene.add(gInt);
  const gItems = new THREE.Group(); scene.add(gItems);

  const solid = (x0, y0, z0, x1, y1, z1, parent, mat = M.wall) => B(x0, y0, z0, x1, y1, z1, mat, parent);
  function wallX(x0, x1, z0, z1, y0, y1, ops, parent) {
    let cur = x0;
    for (const o of [...ops].sort((a, b) => a.a0 - b.a0)) {
      if (o.a0 > cur) solid(cur, y0, z0, o.a0, y1, z1, parent);
      if (o.b0 > y0) solid(o.a0, y0, z0, o.a1, o.b0, z1, parent);
      if (o.b1 < y1) solid(o.a0, o.b1, z0, o.a1, y1, z1, parent);
      cur = o.a1;
    }
    if (cur < x1) solid(cur, y0, z0, x1, y1, z1, parent);
  }
  function wallZ(z0, z1, x0, x1, y0, y1, ops, parent) {
    let cur = z0;
    for (const o of [...ops].sort((a, b) => a.a0 - b.a0)) {
      if (o.a0 > cur) solid(x0, y0, cur, x1, y1, o.a0, parent);
      if (o.b0 > y0) solid(x0, y0, o.a0, x1, o.b0, o.a1, parent);
      if (o.b1 < y1) solid(x0, o.b1, o.a0, x1, y1, o.a1, parent);
      cur = o.a1;
    }
    if (cur < z1) solid(x0, y0, cur, x1, y1, z1, parent);
  }
  function makeWindow({ u0, u1, v0, v1, frame, leaves = 2, rows = 1, bar = 0 }) {
    const g = new THREE.Group(), d = 0.04, fw = 0.055, lw = 0.05, mw = 0.02;
    LB(u0, v0, -d, u0 + fw, v1, d, frame, g); LB(u1 - fw, v0, -d, u1, v1, d, frame, g);
    LB(u0, v1 - fw, -d, u1, v1, d, frame, g); LB(u0, v0, -d, u1, v0 + fw, d, frame, g);
    const iu0 = u0 + fw, iu1 = u1 - fw, iv1 = v1 - fw, gv0 = v0 + fw, lwid = (iu1 - iu0) / leaves;
    for (let i = 0; i < leaves; i++) {
      const a = iu0 + i * lwid, b = a + lwid;
      LB(a, gv0, -.025, a + lw, iv1, .025, frame, g); LB(b - lw, gv0, -.025, b, iv1, .025, frame, g);
      LB(a, iv1 - lw, -.025, b, iv1, .025, frame, g); LB(a, gv0, -.025, b, gv0 + lw * 1.6, .025, frame, g);
      const ga = a + lw, gb = b - lw, gva = gv0 + lw * 1.6, gvb = iv1 - lw;
      LB(ga, gva, -.004, gb, gvb, .004, M.glass, g);
      if (bar) { const v = gva + (gvb - gva) * bar; LB(ga, v - mw / 2, -.012, gb, v + mw / 2, .012, frame, g); }
      for (let r = 1; r < rows; r++) { const v = gva + (gvb - gva) * r / rows; LB(ga, v - mw / 2, -.012, gb, v + mw / 2, .012, frame, g); }
    }
    return g;
  }
  const placeZ = (win, zc, parent) => { win.position.set(0, 0, D - zc); parent.add(win); };
  const arc = (u0, u1, vs, rise, n = 28) => { const p = []; for (let i = 0; i <= n; i++) { const t = i / n; p.push([u0 + (u1 - u0) * t, vs + rise * Math.sin(Math.PI * t)]); } return p; };
  function shapeYZ(points, x0, depth, mat, parent) {
    const s = new THREE.Shape(points.map((p) => new THREE.Vector2(p[0], p[1])));
    const m = new THREE.Mesh(new THREE.ExtrudeGeometry(s, { depth, bevelEnabled: false, curveSegments: 24 }), mat);
    m.rotation.y = Math.PI / 2; m.position.set(x0, 0, D); parent.add(m); return m;
  }

  // timings (s)

  // timings (s)
  const T = { floor: 0, walls: 0.55, win: 2.2, kit: 2.8, bath: 3.4, store: 4.0, furn: 4.6, swing: 6.2, labels: 7.4, end: 7.9 };

  // ---------- floor ----------
  const BX = 1.65, BZ = 2.15;                                   // shower-room box in the back-left corner
  const footprint = [[0, D], [LX, D], [LX, 0], [BX, 0], [BX, BZ], [0, BZ]];
  item(gItems, 'grow', T.floor, (g) => B(-0.5, -0.3, -0.25, LX + 0.4, -0.002, D + FT + 0.05, M.base, g), 0.9);
  item(gItems, 'grow', T.floor + 0.15, (g) => {
    const fs = new THREE.Shape(footprint.map(([x, z]) => new THREE.Vector2(x, z - D)));
    const fl = new THREE.Mesh(new THREE.ShapeGeometry(fs), M.floor); fl.rotation.x = -Math.PI / 2; g.add(fl);
    B(LX, -0.002, 3.15, LX + 0.272, 0.001, 4.05, M.floor, g); B(-0.372, -0.002, 3.806, 0, 0.001, 4.214, M.floor, g);
  }, 0.9);

  // ---------- walls ----------
  const WIN = [{ a0: 0.3, a1: 1.6 }, { a0: 3.0, a1: 4.3 }];
  wallX(-0.45, LX + 0.35, D, D + 0.2, 0, H, WIN.map((w) => ({ ...w, b0: 0.42, b1: 2.6 })), N.g);
  wallX(-0.45, LX + 0.35, D + 0.2, D + FT, 0, H, WIN.map((w) => ({ a0: w.a0 + 0.04, a1: w.a1 - 0.04, b0: 0.45, b1: 2.55 })), N.g);
  wallZ(-0.2, D + FT, -0.38, 0, 0, H, [{ a0: 3.8, a1: 4.22, b0: 0, b1: 2.3 }], W.g);                  // west wall, with the niche
  wallZ(-0.2, D + FT, -0.45, -0.38, 0, H, [], W.g);
  B(-0.38, 0, 3.8, -0.372, 2.3, 4.22, M.beigeNiche, W.g); B(-0.38, 0, 3.8, 0, 2.3, 3.806, M.beigeNiche, W.g);
  B(-0.38, 0, 4.214, 0, 2.3, 4.22, M.beigeNiche, W.g); B(-0.38, 2.294, 3.8, 0, 2.3, 4.22, M.beigeNiche, W.g);
  B(-0.372, 0, 3.806, -0.36, 0.09, 4.214, M.beigeNiche, W.g);
  wallX(-0.45, LX + 0.35, -0.2, 0, 0, H, [{ a0: 3.58, a1: 4.38, b0: 0, b1: 2.1 }], S.g);
  wallZ(-0.2, D + FT, LX, LX + 0.28, 0, H, [{ a0: 3.15, a1: 4.05, b0: 0, b1: 2.42 }], E.g);       // long wall, with the bookcase niche
  wallZ(-0.2, D + FT, LX + 0.28, LX + 0.35, 0, H, [], E.g);
  B(LX + 0.272, 0, 3.15, LX + 0.28, 2.42, 4.05, M.blue, E.g); B(LX, 0, 3.15, LX + 0.28, 2.42, 3.156, M.blue, E.g);
  B(LX, 0, 4.044, LX + 0.28, 2.42, 4.05, M.blue, E.g); B(LX, 2.414, 3.15, LX + 0.28, 2.42, 4.05, M.blue, E.g);
  B(LX + 0.255, 0, 3.156, LX + 0.272, 0.09, 4.044, M.blue, E.g);
  // shower-room box (full height), door on its side facing the entrance
  wallZ(0, BZ, BX - 0.1, BX, 0, H, [{ a0: 0.63, a1: 1.33, b0: 0, b1: 2.05 }], BE.g);
  wallX(0, BX, BZ - 0.1, BZ, 0, H, [], BN.g);
  // cornice and skirting boards
  const cornice = (x0, z0, x1, z1, g) => { B(x0, H - 0.12, z0, x1, H, z1, M.frameWhite, g); };
  cornice(0, D - 0.06, LX, D, N.g); cornice(0, BZ, 0.06, D, W.g); cornice(BX, 0, LX, 0.06, S.g); cornice(LX - 0.06, 0, LX, D, E.g);
  cornice(0, BZ, BX, BZ + 0.06, BN.g); cornice(BX, 0, BX + 0.06, BZ, BE.g);
  const skirt = (x0, z0, x1, z1, g) => B(x0, 0, z0, x1, 0.09, z1, M.skirting, g);
  skirt(0, D - 0.015, 0.3, D, N.g); skirt(1.6, D - 0.015, 3.0, D, N.g); skirt(4.3, D - 0.015, LX, D, N.g);
  skirt(LX - 0.015, 0, LX, 3.15, E.g); skirt(LX - 0.015, 4.05, LX, D, E.g); skirt(4.45, 0, LX, 0.015, S.g); skirt(3.4, 0, 3.51, 0.015, S.g);
  skirt(BX, 1.33, BX + 0.015, BZ, BE.g); skirt(0.64, BZ, BX + 0.015, BZ + 0.015, BN.g); skirt(0, 4.22, 0.015, D, W.g);
  // shower-room tiles: beige marble look, 60 × 120 cm
  B(0, 0, 0, 0.01, H, BZ - 0.1, marble(2.05, H), W.g); B(0, 0, 0, BX - 0.1, H, 0.01, marble(1.55, H), S.g);
  item(BE.att, 'rise', T.win + 0.6, (g) => {                                                         // shower-room door + switch
    B(BX, 0.01, 0.65, BX + 0.035, 2.03, 1.31, M.white, g); sph(0.022, BX + 0.06, 1.0, 1.24, M.white, g); B(BX + 0.035, 0.9, 1.23, BX + 0.04, 0.94, 1.25, std('#c9c9c6'), g);
    [[0.6, 0.63], [1.33, 1.36]].forEach(([a, b]) => B(BX, 0, a, BX + 0.02, 2.08, b, M.frameWhite, g)); B(BX, 2.05, 0.6, BX + 0.02, 2.08, 1.36, M.frameWhite, g);
    B(BX, 1.08, 1.45, BX + 0.015, 1.16, 1.53, M.white, g);
  }, 0.6);
  B(BX - 0.11, 0, 0, BX - 0.1, H, 0.63, marble(.63, H), BE.g); B(BX - 0.11, 0, 1.33, BX - 0.1, H, BZ - 0.1, marble(.72, H), BE.g);
  B(BX - 0.11, 2.05, 0.63, BX - 0.1, H, 1.33, marble(.7, .7), BE.g); B(0, 0, BZ - 0.11, BX - 0.1, H, BZ - 0.1, marble(1.55, H), BN.g);
  [N, W, S, E, BN, BE].forEach((e, i) => reg(e.g, 'rise', T.walls + i * 0.13, 0.95));
  reg(gInt, 'rise', T.walls + 0.7, 1.0);

  // ---------- French windows, curtains, balconettes, front door ----------
  WIN.forEach((w, i) => item(N.att, 'drop', T.win + i * 0.18, (g) => {
    placeZ(makeWindow({ u0: w.a0 + 0.06, u1: w.a1 - 0.06, v0: 0.45, v1: 2.55, frame: M.frameWhite, bar: 0.74 }), D + 0.3, g);
    [w.a0 + 0.06 + (w.a1 - w.a0 - 0.12) / 2].forEach((x) => sph(0.022, x, 1.3, D + 0.24, M.black, g, 1, 1.6, 0.8));   // black knob
    B(w.a0 + 0.06, 0.42, D, w.a1 - 0.06, 0.45, D + 0.3, M.white, g);                                                     // sill
    const rail = new THREE.Mesh(new THREE.PlaneGeometry(w.a1 - w.a0 - 0.1, 0.6), M.rail);                                 // balconette
    rail.position.copy(P((w.a0 + w.a1) / 2, 0.78, D + FT + 0.03)); g.add(rail);
    B(w.a0 - 0.32, 2.62, D - 0.1, w.a1 + 0.32, 2.64, D - 0.08, M.black, g);                                               // curtain rod
    [[w.a0 - 0.3, w.a0 + 0.06], [w.a1 - 0.06, w.a1 + 0.3]].forEach(([a, b]) => B(a, 0.03, D - 0.15, b, 2.62, D - 0.1, M.linen, g));
  }, 0.75));
  item(S.att, 'rise', T.win + 0.5, (g) => {                                                          // front door + intercom
    B(3.6, 0.01, 0.0, 4.36, 2.08, 0.045, M.white, g);
    [[3.51, 3.58], [4.38, 4.45]].forEach(([a, b]) => B(a, 0, 0, b, 2.17, 0.03, M.frameWhite, g)); B(3.51, 2.1, 0, 4.45, 2.17, 0.03, M.frameWhite, g);
    [0.3, 1.05, 1.8].forEach((y) => B(4.30, y, 0.045, 4.34, y + 0.14, 0.06, M.frameWhite, g));     // hinges (east side)
    B(3.64, 0.95, 0.045, 3.68, 1.08, 0.055, M.steel, g); B(3.64, 1.0, 0.055, 3.76, 1.015, 0.08, M.steel, g);   // handle (west side)
    B(3.42, 1.35, 0, 3.49, 1.58, 0.04, M.white, g);
  }, 0.7);

  // ---------- kitchen (west wall, between the shower room and the window) ----------
  item(gItems, 'rise', T.kit, (g) => {
    B(0, 0, BZ, 0.56, 0.1, 3.77, M.black, g); B(0.56, 0.02, 2.2, 0.565, 0.08, 2.7, M.steel, g);   // plinth + fridge grille
    B(0, 0.1, BZ, 0.58, 0.86, 3.77, M.oakDark, g);
    const fr = (z0, z1, y0, y1) => B(0.58, y0, z0, 0.6, y1, z1, M.oakDark, g);
    fr(2.153, 2.747, 0.1, 0.86); fr(3.153, 3.767, 0.1, 0.86);
    [[0.1, 0.34], [0.355, 0.6], [0.615, 0.86]].forEach(([y0, y1]) => { fr(2.753, 3.147, y0, y1); rod([0.62, y1 - 0.06, 2.87], [0.62, y1 - 0.06, 3.03], 0.007, 0.007, M.brass, g); });
    rod([0.62, 0.58, 2.7], [0.62, 0.8, 2.7], 0.007, 0.007, M.brass, g); rod([0.62, 0.58, 3.2], [0.62, 0.8, 3.2], 0.007, 0.007, M.brass, g);
  }, 0.6);
  item(gItems, 'drop', T.kit + 0.25, (g) => {
    B(0, 0.86, BZ, 0.64, 0.9, 3.79, M.worktop, g);
    B(0.06, 0.9, 2.2, 0.56, 0.905, 2.72, M.blackGlass, g);                                              // induction hob
    [2.33, 2.59].forEach((z) => { const r = new THREE.Mesh(new THREE.TorusGeometry(0.085, 0.003, 4, 32), std('#3a3c40')); r.rotation.x = -Math.PI / 2; r.position.copy(P(0.31, 0.906, z)); g.add(r); });
    B(0.08, 0.9, 3.25, 0.54, 0.906, 3.7, M.granite, g); B(0.12, 0.84, 3.3, 0.5, 0.907, 3.65, std('#0c0d0e'), g);   // black granite sink
    cyl(0.022, 0.022, 0.05, 0.06, 0.9, 3.5, M.chrome, g); cyl(0.012, 0.012, 0.31, 0.06, 0.95, 3.5, M.chrome, g);
    const gn = new THREE.Mesh(new THREE.TorusGeometry(0.09, 0.012, 8, 24, Math.PI), M.chrome); gn.position.copy(P(0.15, 1.26, 3.5)); g.add(gn);
    cyl(0.012, 0.012, 0.08, 0.24, 1.18, 3.5, M.chrome, g);
  }, 0.6);
  item(gItems, 'rise', T.kit + 0.35, (g) => {                                                        // cream tile splashback
    B(0, 0.9, BZ, 0.012, 1.45, 3.77, creamTiles(1.62, .55), g); B(0, 0.9, BZ, 0.62, 1.45, BZ + 0.012, creamTiles(.62, .55), g);
    B(0.012, 1.08, 2.85, 0.024, 1.15, 3.0, M.white, g);
  }, 0.5);
  item(gItems, 'drop', T.kit + 0.45, (g) => {                                                        // taupe wall cabinets, brass pulls
    B(0, 1.45, BZ, 0.34, 2.2, 3.77, M.taupe, g);
    [[2.153, 2.747, 2.7], [2.753, 3.147, 2.8], [3.153, 3.767, 3.2]].forEach(([z0, z1, zh]) => { B(0.34, 1.452, z0, 0.355, 2.198, z1, M.taupe, g); rod([0.37, 1.5, zh], [0.37, 1.7, zh], 0.007, 0.007, M.brass, g); });
    B(0.02, 1.41, 2.18, 0.37, 1.45, 2.74, M.steel, g); B(0.05, 1.405, 2.25, 0.3, 1.41, 2.68, M.led, g);   // slim hood + light
  }, 0.6);
  item(W.att, 'rise', T.kit + 0.6, (g) => {                                                          // oak shelves in the niche beside the kitchen
    [0.82, 1.2, 1.6, 2.0].forEach((y, i) => {
      const t = y + 0.03; B(-0.372, y, 3.806, 0, t, 4.214, M.oak, g);
      if (i === 3) { cyl(0.035, 0.035, 0.11, -0.2, t, 3.92, std('#2f4766'), g); cyl(0.03, 0.04, 0.17, -0.2, t, 4.1, std('#9fb9a9'), g); }
      if (i === 2) [0, 1, 2, 3, 4, 5].forEach((k) => B(-0.32, t, 3.87 + k * 0.035, -0.12, t + 0.22, 3.9 + k * 0.035, bookCols[k % 5], g));
      if (i === 1) { B(-0.27, t, 3.98, -0.25, t + 0.22, 4.16, M.gold, g); B(-0.25, t + 0.02, 4.0, -0.245, t + 0.2, 4.14, std('#8fa2b3'), g); cyl(0.035, 0.04, 0.12, -0.17, t, 3.88, std('#a3959c'), g); }
      if (i === 0) cyl(0.03, 0.03, 0.06, -0.15, t, 4.0, std('#8a2232'), g);
    });
  }, 0.6);

  // ---------- shower room ----------
  item(gItems, 'grow', T.bath - 0.1, (g) => {
    const t = texMarbleTile.clone(); t.needsUpdate = true; t.repeat.set(1.55 / 1.2, 2.05 / 1.2);
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(1.55, 2.05), std('#ffffff', { map: t, roughness: .35 }));
    fl.rotation.x = -Math.PI / 2; fl.position.copy(P(0.775, 0.004, 1.025)); g.add(fl);
  }, 0.5);
  item(gItems, 'rise', T.bath, (g) => {                                                              // shower: tray, black-framed sliding glass
    B(0.01, 0, 1.38, 1.54, 0.012, 2.04, marble(1.53, .66), g); B(0.1, 0.012, 1.66, 0.22, 0.014, 1.78, M.steel, g);   // tiled floor, drain by the column
    B(0.02, 0.012, 1.375, 0.82, 1.97, 1.382, M.showerGlass, g); B(0.74, 0.012, 1.392, 1.53, 1.97, 1.4, M.showerGlass, g);
    B(0.01, 1.96, 1.37, 1.54, 1.99, 1.41, M.black, g); [0.01, 1.51].forEach((x) => B(x, 0.012, 1.37, x + 0.03, 1.96, 1.41, M.black, g));
    B(0.76, 0.012, 1.4, 0.78, 1.96, 1.415, M.black, g); B(0.8, 0.8, 1.405, 0.82, 1.3, 1.43, M.black, g);
  }, 0.6);
  item(W.att, 'rise', T.bath + 0.1, (g) => {                                                       // shower column on the back wall
    cyl(0.012, 0.012, 1.0, 0.03, 1.1, 1.72, M.chrome, g); B(0.01, 1.04, 1.52, 0.07, 1.1, 1.92, M.chrome, g);
    B(0.03, 1.55, 1.68, 0.1, 1.75, 1.76, M.chrome, g); sph(0.05, 0.11, 1.78, 1.72, std('#555a5e'), g, 0.5, 1, 1);
  }, 0.5);
  item(gItems, 'rise', T.bath + 0.15, (g) => {                                                       // wall-hung WC on its tiled frame
    RB(0.01, 0.28, 0.68, 0.53, 0.42, 1.02, 0.12, M.white, g); RB(0.01, 0.42, 0.67, 0.55, 0.45, 1.03, 0.12, M.white, g);
    cyl(0.02, 0.02, 0.12, 0.03, 0.64, 0.5, M.black, g).rotation.z = Math.PI / 2; cyl(0.05, 0.05, 0.1, 0.06, 0.6, 0.5, M.white, g).rotation.z = Math.PI / 2;
    cyl(0.04, 0.045, 0.34, 0.12, 0, 0.42, M.black, g);
  }, 0.55);
  item(W.att, 'drop', T.bath + 0.3, (g) => {                                                         // anthracite towel radiator, fan
    [0.62, 1.06].forEach((z) => B(0.01, 1.1, z, 0.05, 1.75, z + 0.03, M.anthracite, g));
    for (let y = 1.14; y < 1.74; y += 0.06) B(0.015, y, 0.62, 0.045, y + 0.035, 1.09, M.anthracite, g);
    B(0.05, 1.25, 0.66, 0.08, 1.7, 0.98, M.towel, g); B(0.05, 1.48, 0.72, 0.085, 1.73, 0.92, M.towel, g);
    B(0.01, 2.2, 0.78, 0.025, 2.4, 0.98, M.white, g); cyl(0.06, 0.06, 0.01, 0.025, 2.3, 0.88, std('#e4e4e2'), g).rotation.z = Math.PI / 2;
  }, 0.6);
  item(gItems, 'drop', T.bath + 0.42, (g) => {                                                       // wood vanity, ceramic top, LED mirror
    B(0.84, 0.35, 0.01, 1.46, 0.84, 0.46, M.vanityWood, g);
    [[0.37, 0.58], [0.6, 0.82]].forEach(([y0, y1]) => { B(0.86, y0, 0.46, 1.44, y1, 0.475, M.vanityWood, g); extrudeXY(rrPts(1.04, y1 - 0.06, 1.26, y1 + 0.02, 0.03), 0.474, 0.003, std('#3b2416'), g); });
    B(0.82, 0.84, 0.0, 1.48, 0.87, 0.48, M.white, g); B(0.9, 0.867, 0.12, 1.4, 0.871, 0.42, std('#e8ebeb', { roughness: .2 }), g);
    cyl(0.016, 0.016, 0.15, 1.15, 0.87, 0.07, M.black, g); rod([1.15, 1.0, 0.07], [1.15, 0.98, 0.16], 0.011, 0.011, M.black, g);
    B(0.85, 0.004, 0.55, 1.4, 0.012, 1.0, M.black, g);                                                     // bath mat
  }, 0.6);
  item(S.att, 'rise', T.bath + 0.5, (g) => {                                                         // LED mirror
    extrudeXY(rrPts(0.88, 1.1, 1.42, 1.88, 0.08), 0.01, 0.015, M.mirror, g); extrudeXY(rrPts(0.86, 1.08, 1.44, 1.9, 0.09), 0.006, 0.008, M.led, g);
  }, 0.5);
  item(S.att, 'rise', T.bath + 0.55, (g) => {                                                         // tall cupboard built into the wall, flush (water heater inside)
    B(0.16, 0, 0.01, 0.84, 2.38, 0.016, M.white, g); B(0.497, 0.05, 0.016, 0.503, 2.33, 0.018, std('#d9d7d1'), g);
    [0.46, 0.54].forEach((x) => sph(0.016, x, 1.12, 0.022, M.black, g));
  }, 0.6);

  // ---------- wardrobe & bookcase ----------
  item(S.att, 'rise', T.store, (g) => {                                                              // built-in wardrobe, three flush doors
    B(BX, 0, 0, 3.4, 2.55, 0.6, M.white, g); B(BX + 0.02, 0, 0.6, 3.38, 0.08, 0.61, M.white2, g);
    [[BX, 2.233, 2.18], [2.237, 2.817, 2.29], [2.821, 3.4, 2.87]].forEach(([a, b, kx]) => { B(a, 0.08, 0.6, b, 2.55, 0.62, M.white, g); sph(0.018, kx, 1.12, 0.63, M.brass, g); });
  }, 0.75);
  item(E.att, 'rise', T.store + 0.25, (g) => {                                                       // oak shelves in the blue niche
    const x0 = LX, x1 = LX + 0.27;
    [0.63, 1.06, 1.5, 1.93].forEach((y, i) => {
      const t = y + 0.035; B(x0 - 0.01, y, 3.156, x1, t, 4.044, M.oak, g);
      const books = (z0, n) => { for (let k = 0; k < n; k++) B(x0 + 0.04, t, z0 + k * 0.032, x0 + 0.22, t + 0.21 + (k % 3) * 0.01, z0 + k * 0.032 + 0.03, bookCols[k % 5], g); };
      if (i === 3) { books(3.62, 10); cyl(0.04, 0.05, 0.22, x0 + 0.13, t, 3.42, std('#9fbab0'), g); cyl(0.035, 0.05, 0.18, x0 + 0.13, t, 3.25, std('#5d5a2c'), g); }
      if (i === 2) { books(3.2, 10); cyl(0.04, 0.04, 0.2, x0 + 0.13, t, 3.95, std('#2c4f8e', { transparent: true, opacity: .85 }), g); cyl(0.04, 0.04, 0.2, x0 + 0.13, t, 3.76, std('#c07a2e', { transparent: true, opacity: .85 }), g); }
      if (i === 1) { books(3.62, 11); cyl(0.06, 0.05, 0.12, x0 + 0.13, t, 3.45, std('#2f6a4f'), g); sph(0.08, x0 + 0.13, t + 0.2, 3.45, std('#3f6e3a'), g, 1, 0.75, 1); cyl(0.045, 0.045, 0.07, x0 + 0.13, t, 3.25, std('#b8b23c', { transparent: true, opacity: .85 }), g); }
      if (i === 0) { books(3.2, 8); cyl(0.03, 0.035, 0.08, x0 + 0.13, t, 3.95, std('#e8b9ae'), g); cyl(0.03, 0.035, 0.14, x0 + 0.13, t, 3.8, std('#e7e1d2'), g); }
    });
  }, 0.8);

  // ---------- furniture ----------
  const F = T.furn;
  const conv = { cushions: [], legs: [], bedding: [] };
  const SZ0 = 1.0, SZ1 = 2.75, SZC = (SZ0 + SZ1) / 2;
  const sofa = item(gItems, 'drop', F, (g) => {                                                     // navy corduroy sofa bed
    RB(3.7, 0.06, SZ0, LX, 0.66, SZ0 + 0.2, 0.08, M.velvet, g); RB(3.7, 0.06, SZ1 - 0.2, LX, 0.66, SZ1, 0.08, M.velvet, g);   // arms
    RB(4.36, 0.3, SZ0 + 0.15, LX, 0.86, SZ1 - 0.15, 0.06, M.velvet, g);                                                   // back
    RB(3.72, 0.06, SZ0 + 0.17, 4.4, 0.36, SZ1 - 0.17, 0.04, M.velvet, g);                                                 // base
    [[SZ0 + 0.2, 3.7], [SZ1 - 0.2, 3.7], [SZ0 + 0.2, 4.55], [SZ1 - 0.2, 4.55]].forEach(([z, x]) => cyl(0.02, 0.02, 0.06, x, 0, z, M.black, g));
    const zs = [[SZ0 + 0.2, SZC - 0.005], [SZC + 0.005, SZ1 - 0.2]];
    zs.forEach(([a, b]) => { const c = RB(3.74, 0.36, a, 4.36, 0.6, b, 0.08, M.velvet, g); conv.cushions.push(c); });              // seat cushions
    zs.forEach(([a, b]) => { const c = RB(4.16, 0.5, a, 4.4, 1.0, b, 0.1, M.velvet, g); c.rotation.z = 0.12; conv.cushions.push(c); }); // back cushions
    // fold-out mattress in three panels (hidden under the seat when closed)
    const zA = SZ0 + 0.21, zB = SZ1 - 0.21;
    conv.A = RB(3.72, 0.34, zA, 4.3, 0.42, zB, 0.03, M.mattress, g);
    const bp = hinged(g, 3.72, 0.42, SZC); conv.B = bp.h; RB(3.14, 0.34, zA, 3.72, 0.42, zB, 0.03, M.mattress, bp.inner);
    const cp = hinged(bp.inner, 3.14, 0.34, SZC); conv.C = cp.h; RB(2.54, 0.34, zA, 3.14, 0.42, zB, 0.03, M.mattress, cp.inner);
    [2.59, 3.1].forEach((x) => {
      const lg = hinged(cp.inner, x, 0.34, SZC); conv.legs.push(lg.h);
      [zA + 0.08, zB - 0.08].forEach((z) => rod([x, 0.01, z], [x, 0.34, z], 0.012, 0.012, M.steel, lg.inner));
      rod([x, 0.012, zA + 0.08], [x, 0.012, zB - 0.08], 0.012, 0.012, M.steel, lg.inner);
    });
    conv.bedding.push(RB(2.5, 0.42, zA - 0.04, 4.08, 0.5, zB + 0.04, 0.03, M.linenWhite, g));                              // duvet
    [[zA + 0.04, SZC - 0.03], [SZC + 0.03, zB - 0.04]].forEach(([a, b]) => { const p = RB(3.92, 0.44, a, 4.32, 0.6, b, 0.07, M.linenWhite, g); p.rotation.z = 0.35; conv.bedding.push(p); });
  }, 0.75);
  item(E.att, 'pop', F + 0.3, (g) => {                                                              // brass sconces, ribbed glass
    [1.55, 2.3].forEach((z) => { cyl(0.065, 0.065, 0.04, LX - 0.02, 1.9, z, M.brass, g).rotation.z = Math.PI / 2; sph(0.075, LX - 0.1, 1.9, z, M.glow, g, 0.9, 1, 1); });
  }, 0.5);
  item(N.att, 'drop', F + 0.4, (g) => {                                                             // Louis-Philippe gilt mirror
    const zc = D - 0.01, x0 = 1.79, x1 = 2.81, y0 = 1.0, y1 = 2.45, fw = 0.075;
    const pts = (a, b, c, d, r) => rrPts(a, c, b, d, r, true, false);
    const mk = (p, z0, dep, m, holes = []) => extrudeXY(p, z0, dep, m, g, holes);
    mk(pts(x0, x1, y0, y1, 0.16), zc - 0.05, 0.05, M.gold, [pts(x0 + fw, x1 - fw, y0 + fw, y1 - fw, 0.11)]);
    mk(pts(x0 + fw, x1 - fw, y0 + fw, y1 - fw, 0.11), zc - 0.02, 0.012, M.gold, [pts(x0 + fw + 0.02, x1 - fw - 0.02, y0 + fw + 0.02, y1 - fw - 0.02, 0.1)]);
    mk(pts(x0 + fw, x1 - fw, y0 + fw, y1 - fw, 0.11), zc - 0.015, 0.008, M.mirror);
  }, 0.7);
  item(gItems, 'drop', F + 0.6, (g) => {                                                            // walnut table on hairpin legs, set for two
    const tx0 = 1.8, tx1 = 2.8, tz0 = 3.55, tz1 = 4.17;
    B(tx0, 0.72, tz0, tx1, 0.75, tz1, M.walnut, g);
    [[tx0 + 0.07, tz0 + 0.07, 1, 1], [tx1 - 0.07, tz0 + 0.07, -1, 1], [tx0 + 0.07, tz1 - 0.07, 1, -1], [tx1 - 0.07, tz1 - 0.07, -1, -1]].forEach(([x, z, sx, sz]) => {
      rod([x, 0, z], [x + sx * 0.07, 0.72, z], 0.006, 0.006, M.black, g); rod([x, 0, z], [x, 0.72, z + sz * 0.07], 0.006, 0.006, M.black, g);
    });
    [1.85, 2.35].forEach((x) => {
      B(x, 0.75, 3.62, x + 0.4, 0.752, 4.02, M.placemat, g);
      cyl(0.13, 0.1, 0.02, x + 0.2, 0.752, 3.8, M.plate, g); cyl(0.1, 0.075, 0.03, x + 0.2, 0.772, 3.8, M.plate, g);
      cyl(0.035, 0.03, 0.1, x + (x < 2.1 ? 0.33 : 0.07), 0.752, 4.02, M.greenGlass, g);
    });
    cyl(0.055, 0.05, 0.11, 2.3, 0.75, 4.02, std('#2a52b0'), g); cyl(0.055, 0.055, 0.09, 2.3, 0.86, 4.02, M.white, g);  // pitcher
  }, 0.6);
  function chair(x, z, ry, start) {                                                                // folding walnut chair
    item(gItems, 'drop', start, (g) => {
      const c = new THREE.Group(), w = M.walnut;
      [-0.12, 0, 0.12].forEach((sz) => LB(-0.19, 0.44, sz - 0.055, 0.19, 0.465, sz + 0.055, w, c));
      LB(-0.2, 0.66, 0.165, 0.2, 0.74, 0.19, w, c); LB(-0.2, 0.8, 0.17, 0.2, 0.88, 0.195, w, c);
      [-0.21, 0.21].forEach((sx) => { lrod([sx, 0, 0.25], [sx, 0.9, 0.17], 0.016, w, c); lrod([sx * 0.9, 0, -0.22], [sx * 0.9, 0.46, 0.14], 0.014, w, c); });
      lrod([-0.19, 0.12, -0.17], [0.19, 0.12, -0.17], 0.01, w, c);
      c.rotation.y = ry; c.position.copy(P(x, 0, z)); g.add(c);
    }, 0.55);
  }
  chair(1.55, 3.86, -Math.PI / 2, F + 0.75); chair(3.05, 3.86, Math.PI / 2, F + 0.85);
  conv.cushions.forEach((c) => { c.userData.base = c.position.clone(); });

  // ---------- lights ----------
  scene.add(new THREE.HemisphereLight(0xfff4e6, 0x9c8f7e, 1.7));
  const sun = new THREE.DirectionalLight(0xfff0da, 2.2);
  sun.position.copy(P(7, 12, -4)); sun.target.position.copy(P(2.3, 0, 2.1));
  sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048);
  Object.assign(sun.shadow.camera, { left: -9, right: 9, top: 9, bottom: -9, near: 1, far: 40 });
  sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.02;
  scene.add(sun, sun.target);
  const fill = new THREE.DirectionalLight(0xdbe7ff, 0.6); fill.position.copy(P(-5, 6, D + 6)); scene.add(fill);
  scene.traverse((o) => { if (o.isMesh && !(o.material.transparent && !o.material.alphaTest)) { o.castShadow = true; o.receiveShadow = true; } });

  // ---------- labels ----------
  const labelsEl = stage.querySelector('.plan3d__labels');
  const labels = [
    ['Living room', 'Séjour', P(2.3, 1.0, 2.6)], ['Sofa bed', 'Canapé-lit', P(LX - 0.75, 1.1, SZC)],
    ['Kitchen', 'Cuisine', P(0.35, 1.45, 3.0)], ['Shower room', "Salle d'eau", P(0.8, 1.35, 1.0)],
    ['Entrance', 'Entrée', P(3.98, 0.7, 0.45), true, S], ['Bookcase', 'Bibliothèque', P(LX + 0.05, 1.3, 3.6), true, E],
    ['Wardrobe', 'Placard', P(2.52, 1.25, 0.45), true, S],
  ].map(([en, fr, pos, minor, ext]) => {
    const el = document.createElement('span'); el.className = 'plan3d__label' + (minor ? ' is-minor' : '');
    el.setAttribute('data-en', en); el.setAttribute('data-fr', fr); el.textContent = lang() === 'fr' ? fr : en;
    labelsEl.appendChild(el); return { el, pos, ext };
  });

  // ---------- caption ----------
  const capEl = stage.querySelector('.plan3d__caption span');
  const STEPS = [
    [T.floor, 'The oak floor', 'Le parquet'], [T.walls, 'The walls', 'Les murs'], [T.win, 'The French windows', 'Les portes-fenêtres'],
    [T.kit, 'The kitchen', 'La cuisine'], [T.bath, 'The shower room', "La salle d'eau"],
    [T.store, 'Wardrobe & bookcase', 'Placard et bibliothèque'], [T.furn, 'Furnishing', "L'ameublement"],
    [T.labels, 'Welcome to rue Rousselet', 'Bienvenue rue Rousselet'],
    [Infinity, 'Bed mode: the sofa unfolds', 'Mode lit : le canapé se déplie'],
    [Infinity, 'Sofa mode: the bed folds away', 'Mode canapé : le lit se replie'],
  ];
  const CAP_BED = STEPS.length - 2, CAP_SOFA = STEPS.length - 1;
  let capIdx = -1, capTimer = null;
  function setCaption(i) {
    if (i === capIdx) return; capIdx = i;
    clearTimeout(capTimer); capEl.classList.add('out');
    capTimer = setTimeout(() => {
      if (i < 0) return;
      const s = STEPS[i]; capEl.textContent = lang() === 'fr' ? s[2] : s[1]; capEl.classList.remove('out');
    }, 260);
  }
  new MutationObserver(() => { if (capIdx >= 0 && !capEl.classList.contains('out')) { const s = STEPS[capIdx]; capEl.textContent = lang() === 'fr' ? s[2] : s[1]; } updateViewBtn(); updateSofaBtn(); })
    .observe(document.documentElement, { attributes: true, attributeFilter: ['lang'] });

  // ---------- timeline playback ----------
  const easeOut = (p) => 1 - Math.pow(1 - p, 3);
  const easeBack = (p) => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(p - 1, 3) + c1 * Math.pow(p - 1, 2); };
  function applyTL(t) {
    for (const e of TL) {
      const p = Math.min(1, Math.max(0, (t - e.start) / e.dur)), o = e.obj;
      if (e.kind === 'rise' && o.userData.base === undefined) { o.userData.rise = easeOut(p); continue; } // wall groups
      o.visible = p > 0;
      if (!o.visible) continue;
      if (e.kind === 'rise') o.scale.set(1, Math.max(easeOut(p), 1e-3), 1);
      else if (e.kind === 'grow') { const s = Math.max(easeOut(p), 1e-3); o.scale.set(s, 1, s); }
      else if (e.kind === 'pop') o.scale.setScalar(Math.max(easeBack(p), 1e-3));
      else if (e.kind === 'drop') { const k = easeOut(p); o.position.y = o.userData.base.y + (1 - k) * 1.1; o.scale.setScalar(0.88 + 0.12 * k); }
    }
    let si = -1; STEPS.forEach((s, i) => { if (t >= s[0]) si = i; });
    if (t > T.labels + 3.2) si = -1;
    setCaption(si);
    stage.classList.toggle('is-built', t >= T.labels);
  }

  // ---------- sofa / bed mode : one parameter u, 0 = sofa … MODE_LEN = bed ----------
  const MODE_LEN = 3.0;
  let modeU = 0, modeTarget = 0, holdUntil = 0;
  const clamp01 = (x) => Math.min(1, Math.max(0, x));
  const inOut = (k) => (k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2);
  function applyMode(u) {
    const lift = easeOut(clamp01(u / 0.7));                                        // 1. the cushions come off
    conv.cushions.forEach((c) => { const s = Math.max(1 - lift, 1e-3); c.visible = s > 0.01; c.scale.setScalar(s); c.position.y = c.userData.base.y + lift * 0.3; });
    conv.A.visible = conv.B.visible = u > 0.3;                                       // (tucked away under the seat when closed)
    conv.B.rotation.z = -Math.PI * (1 - inOut(clamp01((u - 0.45) / 1.4)));         // 2. the mattress unfolds in three
    conv.C.rotation.z = Math.PI * (1 - inOut(clamp01((u - 0.8) / 1.35)));
    const lg = Math.max(easeOut(clamp01((u - 1.95) / 0.4)), 1e-3); conv.legs.forEach((l) => { l.scale.y = lg; });
    const bd = easeOut(clamp01((u - 2.2) / 0.8));                                  // 3. duvet and pillows
    conv.bedding.forEach((b) => { b.visible = bd > 0.01; b.scale.setScalar(Math.max(bd, 1e-3)); });
  }

  // ---------- camera framing ----------
  const center = P(2.3, 0.6, 2.1);
  let view = '3d', active = false, building = false, t0 = 0, tween = null, swing = null, swung = false;
  const sph3 = new THREE.Spherical();
  const SWING_THETA = -0.35, SWING_PHI = 0.74;
  let SOFA_THETA = -1.0, SOFA_PHI = 0.66;
  function framing(kind) {
    const a = camera.aspect, tf = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2));
    if (kind === 'sofa') {                     // facing the sofa bed, from the kitchen side
      const c = P(LX - 1.15, 0.45, SZC), d = a < 1 ? Math.max(2.9 / tf, 2.9 / (tf * a)) : Math.max(2.4 / tf, 3.5 / (tf * a));
      const th = SOFA_THETA, ph = SOFA_PHI;
      return { pos: c.clone().add(new THREE.Vector3(Math.sin(ph) * Math.sin(th), Math.cos(ph), Math.sin(ph) * Math.cos(th)).multiplyScalar(d)), tgt: c };
    }
    if (kind === 'top') {
      const d = a < 1 ? Math.max(3.4 / tf, 3.4 / (tf * a)) : Math.max(2.85 / tf, 4.0 / (tf * a));
      return { pos: center.clone().add(new THREE.Vector3(0, d, 0.01)), tgt: center.clone() };
    }
    const d = a < 1 ? Math.max(4.2 / tf, 4.2 / (tf * a)) : Math.max(3.7 / tf, 5.3 / (tf * a));
    const theta = -0.75, phi = 0.92;
    const off = new THREE.Vector3(Math.sin(phi) * Math.sin(theta), Math.cos(phi), Math.sin(phi) * Math.cos(theta)).multiplyScalar(d);
    return { pos: center.clone().add(off), tgt: center.clone() };
  }
  function goTo(kind, instant) {
    const f = framing(kind);
    if (instant) { camera.position.copy(f.pos); controls.target.copy(f.tgt); controls.update(); return; }
    tween = { s: performance.now(), p0: camera.position.clone(), q0: controls.target.clone(), p1: f.pos, q1: f.tgt };
  }

  // ---------- UI ----------
  if (matchMedia('(pointer: coarse)').matches) {          // touch wording
    const sw = (sel, en, fr) => { const el = stage.querySelector(sel); if (!el) return; el.setAttribute('data-en', en); el.setAttribute('data-fr', fr); el.textContent = lang() === 'fr' ? fr : en; };
    sw('.plan3d__explore', 'Tap to explore', 'Touchez pour explorer');
    sw('.plan3d__hint', 'Drag to turn · Pinch to zoom · Two fingers to move', 'Glisser pour tourner · Pincer pour zoomer · Deux doigts pour déplacer');
  }
  const viewBtn = stage.querySelector('[data-act="view"]');
  function updateViewBtn() {
    if (!viewBtn) return;
    const en = view === 'top' ? '3D view' : 'Top view', fr = view === 'top' ? 'Vue 3D' : 'Vue du dessus';
    viewBtn.setAttribute('data-en', en); viewBtn.setAttribute('data-fr', fr); viewBtn.textContent = lang() === 'fr' ? fr : en;
  }
  const sofaBtn = stage.querySelector('[data-act="sofa"]');
  function updateSofaBtn() {
    if (!sofaBtn) return;
    const s = modeTarget > 0, en = s ? 'Sofa mode' : 'Bed mode', fr = s ? 'Mode canapé' : 'Mode lit';
    sofaBtn.setAttribute('data-en', en); sofaBtn.setAttribute('data-fr', fr); sofaBtn.textContent = lang() === 'fr' ? fr : en;
    sofaBtn.setAttribute('aria-pressed', s ? 'true' : 'false');
  }
  let capHide = null;
  sofaBtn?.addEventListener('click', (e) => {
    e.stopPropagation(); modeTarget = modeTarget > 0 ? 0 : MODE_LEN; updateSofaBtn();
    if (reduce) { modeU = modeTarget; applyMode(modeU); }
    if (view === '3d') { swung = true; swing = null; goTo('sofa'); }
    holdUntil = performance.now() + (reduce ? 0 : 1100 + MODE_LEN * 1000 + 1500);
    if (!building) {
      const ci = modeTarget > 0 ? CAP_BED : CAP_SOFA; setCaption(ci);
      clearTimeout(capHide); capHide = setTimeout(() => { if (!building && capIdx === ci) setCaption(-1); }, 3800);
    }
  });
  function setActive(on) {
    active = on; controls.enabled = on; controls.autoRotate = !on && view === '3d' && !reduce;
    renderer.domElement.style.touchAction = on ? 'none' : 'pan-y';
    stage.classList.toggle('is-active', on);
  }
  stage.querySelector('.plan3d__explore')?.addEventListener('click', (e) => { e.stopPropagation(); setActive(true); });
  renderer.domElement.addEventListener('click', () => { if (!active) setActive(true); });
  document.addEventListener('click', (e) => { if (active && !stage.contains(e.target)) setActive(false); });
  viewBtn?.addEventListener('click', (e) => {
    e.stopPropagation(); view = view === 'top' ? '3d' : 'top';
    controls.autoRotate = !active && view === '3d' && !reduce; updateViewBtn(); goTo(view);
  });
  stage.querySelector('[data-act="replay"]')?.addEventListener('click', (e) => {
    e.stopPropagation(); view = '3d'; updateViewBtn(); controls.autoRotate = !active && !reduce; goTo('3d');
    modeU = modeTarget = 0; holdUntil = 0; applyMode(0); updateSofaBtn(); startBuild();
  });
  updateViewBtn(); updateSofaBtn();

  function startBuild() { building = true; swung = reduce; swing = null; t0 = performance.now(); if (reduce) t0 -= T.end * 1000; applyTL(reduce ? T.end : 0); }
  function startSwing() {
    swung = true; sph3.setFromVector3(camera.position.clone().sub(controls.target));
    let d = SWING_THETA - sph3.theta; d = Math.atan2(Math.sin(d), Math.cos(d)); if (d < 0) d += Math.PI * 2; if (d > 1.9 * Math.PI) d = 0;
    swing = { s: performance.now(), th0: sph3.theta, d, ph0: sph3.phi, ph1: SWING_PHI, r: sph3.radius };
  }

  // ---------- sizing, visibility, loop ----------
  function resize() {
    const w = stage.clientWidth, h = stage.clientHeight; if (!w || !h) return;
    renderer.setSize(w, h, false); camera.aspect = w / h; camera.updateProjectionMatrix();
  }
  new ResizeObserver(resize).observe(stage); resize();
  goTo('3d', true);
  applyTL(-1); applyMode(0);

  let visible = false, raf = 0, last = performance.now(), started = false;
  new IntersectionObserver((es) => {
    const e = es[0]; visible = e.isIntersecting;
    if (visible && !started && e.intersectionRatio >= 0.3) { started = true; startBuild(); }
    if (visible && !raf) { last = performance.now(); raf = requestAnimationFrame(loop); }
  }, { threshold: [0, 0.3, 0.6] }).observe(stage);

  const v = new THREE.Vector3();
  function loop(now) {
    raf = 0; if (!visible) return;
    const dt = Math.min(0.05, (now - last) / 1000); last = now;
    if (building) {
      const t = (now - t0) / 1000; applyTL(t);
      if (!swung && t >= T.swing && !active && view === '3d' && !tween) startSwing();
      if (t > T.labels + 3.4) building = false;
    }
    if (modeU !== modeTarget) { modeU = modeTarget > modeU ? Math.min(modeTarget, modeU + dt) : Math.max(modeTarget, modeU - dt); applyMode(modeU); }
    if (!active && view === '3d' && !reduce) controls.autoRotate = now > holdUntil;
    if (swing && (active || view !== '3d')) swing = null;
    if (swing) {
      const k = Math.min(1, (now - swing.s) / 2600), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      sph3.set(swing.r, swing.ph0 + (swing.ph1 - swing.ph0) * e, swing.th0 + swing.d * e);
      camera.position.setFromSpherical(sph3).add(controls.target); camera.lookAt(controls.target);
      if (k >= 1) { swing = null; controls.update(); }
    } else
    if (tween) {
      const k = Math.min(1, (now - tween.s) / 1100), e = k < .5 ? 4 * k * k * k : 1 - Math.pow(-2 * k + 2, 3) / 2;
      camera.position.lerpVectors(tween.p0, tween.p1, e); controls.target.lerpVectors(tween.q0, tween.q1, e); camera.lookAt(controls.target);
      if (k >= 1) { tween = null; controls.update(); }
    } else controls.update(dt);

    // dollhouse: lower the walls that stand between the camera and the rooms
    const cx = camera.position.x, cz = D - camera.position.z, k = Math.min(1, dt * 6);
    for (const e of EXT) {
      const out = e.pred ? e.pred(cx, cz) : e.kind === 'N' ? cz > e.coord : e.kind === 'S' ? cz < e.coord : e.kind === 'W' ? cx < e.coord : cx > e.coord;
      e.f += ((out ? 0.1 : 1) - e.f) * k;
      const r = e.g.userData.rise; e.g.visible = r > 0.002; e.g.scale.y = Math.max(r * e.f, 1e-3);
      e.att.visible = e.f > 0.55;
    }
    gInt.visible = gInt.userData.rise > 0.002; gInt.scale.y = Math.max(gInt.userData.rise, 1e-3);

    renderer.render(scene, camera);

    if (stage.classList.contains('is-built')) {
      const w = stage.clientWidth, h = stage.clientHeight;
      for (const l of labels) {
        v.copy(l.pos).project(camera);
        if (v.z > 1 || (l.ext && !l.ext.att.visible)) { l.el.style.visibility = 'hidden'; continue; }
        l.el.style.visibility = '';
        l.el.style.transform = `translate(${(v.x * .5 + .5) * w}px,${(-v.y * .5 + .5) * h}px) translate(-50%,-50%)`;
      }
    }
    raf = requestAnimationFrame(loop);
  }
  if (/[?&]debug3d/.test(location.search)) {   // test hook: ?debug3d
    window.__plan3dSeek = (t, sw) => { building = false; applyTL(t); if (sw) { startSwing(); swing.s -= 2600; } };
    window.__plan3dCam = (p, q) => { swing = null; tween = null; controls.autoRotate = false; controls.minDistance = 0.1; holdUntil = Infinity; camera.position.copy(P(...p)); controls.target.copy(P(...q)); camera.lookAt(controls.target); controls.update(); };
    window.__plan3dMode = (u, th, ph) => { if (th !== undefined) { SOFA_THETA = th; SOFA_PHI = ph; } modeU = modeTarget = u; applyMode(u); swing = null; goTo('sofa', true); holdUntil = Infinity; controls.autoRotate = false; };
  }
  window.__plan3dReady = true;
}
