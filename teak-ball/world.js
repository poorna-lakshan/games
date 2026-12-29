'use strict';
// The 3D village, the children and everything you see. No rules or scoring here.
(() => {
const V3 = THREE.Vector3, UP = new V3(0, 1, 0), lerp = (a, b, t) => a + (b - a) * t;
let seed = 7; const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }, R = (a, b) => a + rnd() * (b - a);
const mat = (color, o) => new THREE.MeshLambertMaterial({ color, ...o });
function mesh(geo, m, x = 0, y = 0, z = 0, cast = true) { const o = new THREE.Mesh(geo, m); o.position.set(x, y, z); o.castShadow = cast; o.receiveShadow = true; return o; }
function canvasTex(w, h, draw, rep) { const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; if (rep) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(...rep); } return t; }
function tris(list, color) { const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(list, 3)); g.computeVertexNormals(); return g; }
function instanced(geo, m, items, cast = true) {
  const o = new THREE.InstancedMesh(geo, m, items.length), M = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), c = new THREE.Color();
  items.forEach((t, i) => { o.setMatrixAt(i, M.compose(new V3(t.x, t.y || 0, t.z), q.setFromEuler(e.set(t.rx || 0, t.ry || 0, t.rz || 0)), new V3(t.sx || t.s || 1, t.sy || t.s || 1, t.sz || t.s || 1))); if (t.c) o.setColorAt(i, c.set(t.c).multiplyScalar(t.k || 1)); });
  o.castShadow = cast; o.receiveShadow = true; o.frustumCulled = false; return o;
}
// Makes plants and cloth move in the breeze. "how" is the movement, written in GLSL.
const breeze = { value: 0 };
function sway(m, how) { m.onBeforeCompile = sh => { sh.uniforms.uT = breeze; sh.vertexShader = 'uniform float uT;\n' + sh.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nfloat ph=0.;\n#ifdef USE_INSTANCING\nph=instanceMatrix[3].x*.7+instanceMatrix[3].z*.5;\n#endif\n' + how); }; m.customProgramCacheKey = () => how; return m; }
const leafTex = canvasTex(256, 256, (g, w) => { // a cluster of leaves with a see-through background
  for (let i = 0; i < 150; i++) { const a = rnd() * 6.283, r = Math.sqrt(rnd()) * w * 0.4, l = R(15, 27); g.save(); g.translate(w / 2 + Math.cos(a) * r, w / 2 + Math.sin(a) * r); g.rotate(rnd() * 6.283); const v = R(0.55, 1); g.fillStyle = `rgb(${200 * v | 0},${235 * v | 0},${165 * v | 0})`; g.beginPath(); g.moveTo(-l, 0); g.quadraticCurveTo(0, -l * 0.55, l, 0); g.quadraticCurveTo(0, l * 0.55, -l, 0); g.fill(); g.strokeStyle = 'rgba(60,80,30,.45)'; g.lineWidth = 1; g.beginPath(); g.moveTo(-l, 0); g.lineTo(l, 0); g.stroke(); g.restore(); }
});
const wallTex = canvasTex(256, 256, (g, w) => { g.fillStyle = '#fff'; g.fillRect(0, 0, w, w); for (let i = 0; i < 260; i++) { g.fillStyle = `rgba(${rnd() < 0.6 ? '120,84,50' : '255,255,255'},${R(0.02, 0.09)})`; g.beginPath(); g.ellipse(rnd() * w, rnd() * w, R(5, 34), R(4, 16), rnd() * 3, 0, 7); g.fill(); } const d = g.createLinearGradient(0, w, 0, w * 0.55); d.addColorStop(0, 'rgba(120,64,34,.5)'); d.addColorStop(1, 'rgba(120,64,34,0)'); g.fillStyle = d; g.fillRect(0, 0, w, w); });
const stripes = (base, a, b, check) => canvasTex(128, 128, (g, w) => { g.fillStyle = base; g.fillRect(0, 0, w, w); for (let i = 0; i < 4; i++) { g.fillStyle = a; g.fillRect(0, i * 32 + 4, w, 5); g.fillStyle = b; g.fillRect(0, i * 32 + 13, w, 2); if (check) { g.globalAlpha = 0.55; g.fillStyle = a; g.fillRect(i * 32 + 4, 0, 5, w); g.fillStyle = b; g.fillRect(i * 32 + 13, 0, 2, w); g.globalAlpha = 1; } } }, [3, 1]);
const softTex = canvasTex(64, 64, g => { const d = g.createRadialGradient(32, 32, 0, 32, 32, 32); d.addColorStop(0, 'rgba(255,255,255,1)'); d.addColorStop(0.5, 'rgba(255,255,255,.45)'); d.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = d; g.fillRect(0, 0, 64, 64); });
const wood = canvasTex(256, 128, (g, w, h) => { // teak grain
  g.fillStyle = '#b0733a'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 46; i++) { const y = rnd() * h, a = R(1, 5), f = R(0.5, 1.6); g.strokeStyle = `rgba(${rnd() < 0.6 ? '86,45,16' : '222,164,96'},${R(0.2, 0.55)})`; g.lineWidth = R(0.6, 2.4); g.beginPath(); for (let x = 0; x <= w; x += 8) g.lineTo(x, y + Math.sin(x / w * 6.283 * Math.round(f + 0.5)) * a); g.stroke(); }
});
const thatchTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#9a7c4c'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 16) { g.fillStyle = 'rgba(60,40,18,.4)'; g.fillRect(0, y, w, 3); for (let i = 0; i < 34; i++) { g.fillStyle = rnd() < 0.5 ? 'rgba(200,170,110,.5)' : 'rgba(84,60,30,.4)'; g.fillRect(rnd() * w, y + 3, 1.5, 13); } } }, [4, 2]);
const tileTex = canvasTex(128, 128, (g, w, h) => { g.fillStyle = '#b5532f'; g.fillRect(0, 0, w, h); for (let y = 0; y < 8; y++) for (let x = 0; x < 8; x++) { g.fillStyle = `rgba(${rnd() < 0.5 ? '70,20,10' : '235,140,90'},${R(0.05, 0.28)})`; g.fillRect(x * 16, y * 16, 16, 16); g.fillStyle = 'rgba(60,18,8,.5)'; g.fillRect(x * 16, y * 16, 2, 16); g.fillRect(x * 16, y * 16, 16, 3); } }, [5, 3]);

// Joins many small meshes into a few, so the scene draws faster. Plain colours are stored in the
// geometry and share one material. With "whole", everything inside is joined; otherwise each joint stays movable.
const plain = {};
function compact(root, whole) {
  const groups = []; root.updateMatrixWorld(true); if (whole) groups.push(root); else root.traverse(o => { if (o.isGroup) groups.push(o); });
  for (const g of groups) {
    const list = []; if (whole) g.traverse(o => { if (o.isMesh) list.push(o); }); else for (const c of g.children) if (c.isMesh && !c.children.length) list.push(c);
    const inv = g.matrixWorld.clone().invert(), sets = new Map();
    for (const m of list) { const k = (m.material.map ? m.material.uuid : 'c') + m.material.side + m.castShadow; if (!sets.has(k)) sets.set(k, []); sets.get(k).push(m); }
    for (const set of sets.values()) {
      const map = set[0].material.map, pos = [], nor = [], extra = [];
      for (const m of set) { const q = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(inv.clone().multiply(m.matrixWorld)), c = m.material.color, n = q.attributes.position.count; for (const v of q.attributes.position.array) pos.push(v); for (const v of q.attributes.normal.array) nor.push(v); if (map) for (const v of q.attributes.uv ? q.attributes.uv.array : new Float32Array(n * 2)) extra.push(v); else for (let i = 0; i < n; i++) extra.push(c.r, c.g, c.b); q.dispose(); m.removeFromParent(); }
      const q = new THREE.BufferGeometry(), F = (a, n) => new THREE.Float32BufferAttribute(a, n); q.setAttribute('position', F(pos, 3)); q.setAttribute('normal', F(nor, 3)); q.setAttribute(map ? 'uv' : 'color', F(extra, map ? 2 : 3));
      const side = set[0].material.side, M = map ? set[0].material : plain[side] || (plain[side] = new THREE.MeshLambertMaterial({ vertexColors: true, side })); g.add(mesh(q, M, 0, 0, 0, set[0].castShadow));
    }
  }
  return root;
}
// ---------- Plants ----------
function frondGeo(len, wide, leaflets, droop) { // one drooping palm leaf made of leaflets
  const a = [], at = t => new V3(0, Math.sin(t * 1.9) * len * 0.24 - t * t * len * droop, -t * len * (1 - t * 0.12));
  for (let i = 0; i < leaflets; i++) for (const s of [-1, 1]) { const t = (i + 0.4) / leaflets, p = at(t), q = at(Math.min(1, t + 0.75 / leaflets)), w = wide * Math.sin(0.35 + t * 2.6), tip = at(Math.min(1, t + 0.16)); a.push(p.x, p.y, p.z, q.x, q.y, q.z, s * w, tip.y - w * 0.42, tip.z); }
  return a;
}
function crownGeo(n, len, wide, leaflets, droop) {
  const out = [], v = new V3(); for (let k = 0; k < n; k++) { const f = frondGeo(len * (k % 2 ? 1 : 0.88), wide, leaflets, droop + (k % 3) * 0.13), ry = k / n * 6.283, rx = k % 2 ? 0.28 : -0.02; for (let i = 0; i < f.length; i += 3) { v.set(f[i], f[i + 1], f[i + 2]).applyAxisAngle(new V3(1, 0, 0), rx).applyAxisAngle(UP, ry); out.push(v.x, v.y, v.z); } } return tris(out);
}
function palms(scene) {
  const curve = new THREE.QuadraticBezierCurve3(new V3(0, 0, 0), new V3(0.25, 3.6, 0), new V3(1.3, 7.2, 0)), trunk = new THREE.TubeGeometry(curve, 14, 0.15, 7), pos = trunk.attributes.position;
  for (let i = 0; i < pos.count; i++) { const y = pos.getY(i), c = curve.getPoint(Math.min(1, Math.max(0, y / 7.2))), f = 1.45 - 0.6 * Math.min(1, y / 7.2) + (Math.floor(i / 8) % 2 ? 0.07 : 0); pos.setX(i, c.x + (pos.getX(i) - c.x) * f); pos.setZ(i, pos.getZ(i) * f); } trunk.computeVertexNormals();
  const spots = [[-5.6, -7], [6.2, -10.5], [-8, -13.5], [8.5, -5], [-10.5, -4], [4.2, -17.5], [-3.2, -18.5], [12, -13], [-13.5, -10], [0.8, -23], [15, -20], [-17, -19], [9, -25], [-9, -26], [19, -9], [-20, -7], [11, 3], [-9, 4]];
  const it = spots.map(([x, z]) => ({ x, z, s: R(0.85, 1.25), ry: rnd() * 6.283 })), nuts = [], c = new V3();
  for (const t of it) for (let k = 0; k < 6; k++) { const a = k * 1.05; c.set(1.3 + Math.cos(a) * 0.27, 6.98 - (k % 2) * 0.12, Math.sin(a) * 0.27).multiplyScalar(t.s).applyAxisAngle(UP, t.ry); nuts.push({ x: t.x + c.x, y: c.y, z: t.z + c.z, s: 0.17 * t.s, c: k % 3 ? 0x7f9a3c : 0xe08a2a }); }
  const tops = it.map(t => { c.set(1.3, 7.2, 0).multiplyScalar(t.s).applyAxisAngle(UP, t.ry); return { x: t.x + c.x, y: c.y, z: t.z + c.z, s: t.s, ry: t.ry }; });
  scene.add(instanced(trunk, mat(0x9b8467), it), instanced(new THREE.SphereGeometry(1, 9, 7), mat(0xffffff), nuts)); const cr = instanced(crownGeo(13, 3.1, 0.62, 15, 0.42), sway(mat(0x6aa53c, { side: THREE.DoubleSide }), 'float fl=length(position.xz);transformed.y+=sin(uT*1.5+ph+position.x)*fl*.045;transformed.x+=sin(uT*.9+ph)*fl*.05;'), tops); scene.add(cr);
}
let this_leaves, this_grass;
function greenery(scene) {
  const blobs = [], trunks = [], G = [0x4c8434, 0x5b9440, 0x3f7734, 0x6d9d40];
  for (const [x, z, s] of [[-12, -17, 1.3], [13.5, -24, 1.5], [-6, -30, 1.4], [17, -14.5, 1.1], [-18, -13, 1.2], [5, -31, 1.5], [21, -21, 1.4], [-23, -22, 1.5]]) { trunks.push({ x, z, y: 1.3 * s, sx: s, sy: 2.6 * s, sz: s }); for (let k = 0; k < 9; k++) { const a = k * 2.4, r = k ? R(0.8, 1.5) * s : 0; blobs.push({ x: x + Math.cos(a) * r, y: (3.2 + R(-0.4, 1.1)) * s, z: z + Math.sin(a) * r, s: R(0.95, 1.4) * s, sy: R(0.75, 1) * s, c: G[k % 4], k: R(0.85, 1.1) }); } }
  for (let i = 0; i < 90; i++) { const a = R(-2.6, 2.6), r = R(9.5, 26), x = Math.sin(a) * r, z = -8 - Math.cos(a) * r; if (Math.abs(x) < 6 && z > -15) continue; const s = R(0.3, 0.85); blobs.push({ x, y: s * 0.35, z, s, sy: s * 0.75, c: G[i % 4], k: R(0.8, 1.1) }); }
  scene.add(instanced(new THREE.CylinderGeometry(0.2, 0.32, 1, 8), mat(0x6d5138), trunks), instanced(new THREE.IcosahedronGeometry(1, 1), mat(0x8d9c80), blobs.map(b => ({ ...b, sx: (b.sx || b.s) * 0.82, sy: b.sy * 0.82, sz: (b.sz || b.s) * 0.82 }))));
  const cards = [], up = new V3(), look = new THREE.Object3D(); look.rotation.order = 'YXZ';
  for (const b of blobs) { const n = b.s > 0.95 ? 17 : 9; for (let i = 0; i < n; i++) { const y = 1 - (i + 0.5) / n * 1.45, q = Math.sqrt(Math.max(0, 1 - y * y)), a = i * 2.4 + b.x; up.set(Math.cos(a) * q, y, Math.sin(a) * q); const z = b.s * R(1.05, 1.5); cards.push({ x: b.x + up.x * b.s * 0.86, y: b.y + up.y * b.sy * 0.86, z: b.z + up.z * b.s * 0.86, ry: Math.atan2(up.x, up.z) + R(-0.4, 0.4), rx: -Math.asin(up.y) * 0.75, rz: 0, s: z, c: b.c, k: b.k * R(1.9, 2.7) * (0.82 + 0.3 * up.y) }); } }
  this_leaves = instanced(new THREE.PlaneGeometry(1, 1), sway(mat(0xffffff, { map: leafTex, alphaTest: 0.45, side: THREE.DoubleSide }), 'transformed.x+=sin(uT*1.8+ph*3.)*.035*(position.y+.6);transformed.y+=cos(uT*1.3+ph*2.)*.02;'), cards); scene.add(this_leaves);
  const leaf = []; for (let k = 0; k < 7; k++) { const v = new V3(), add = (x, y, z) => { v.set(x, y, z).applyAxisAngle(UP, k * 0.9 + 0.2); leaf.push(v.x, v.y, v.z); }, P = [[0, 1.2, 0.12], [0.26, 1.95, 0.6], [0.24, 2.1, 1.15], [0, 1.8, 1.75]]; for (let i = 0; i < 3; i++) for (const s of [-1, 1]) { const [w, y, z] = P[i], [w2, y2, z2] = P[i + 1]; add(0, y + 0.05, z); add(s * w, y - 0.06, z); add(0, y2 + 0.05, z2); add(s * w, y - 0.06, z); add(s * w2, y2 - 0.06, z2); add(0, y2 + 0.05, z2); } }
  const ban = [[-6.8, -11.2], [-7.6, -10.4], [7.6, -13.4], [8.4, -12.6], [-11.4, -7], [10.4, -8]].map(([x, z]) => ({ x, z, s: R(0.8, 1.1), ry: rnd() * 6 }));
  scene.add(instanced(tris(leaf), sway(mat(0x86c04a, { side: THREE.DoubleSide }), 'transformed.y+=sin(uT*1.4+ph+position.x*2.)*.05*length(position.xz);'), ban), instanced(new THREE.CylinderGeometry(0.09, 0.13, 1.3, 7).translate(0, 0.65, 0), mat(0x9caa5c), ban));
  const tuft = []; for (let k = 0; k < 6; k++) { const a = k * 1.05, o = a + 0.35; tuft.push(Math.cos(a) * 0.03, 0, Math.sin(a) * 0.03, Math.cos(o) * 0.03, 0, Math.sin(o) * 0.03, Math.cos(a) * 0.1, 0.17 + (k % 2) * 0.08, Math.sin(a) * 0.1); }
  const gr = [], fl = []; for (let i = 0; i < 7000; i++) { const x = R(-15, 15), z = R(-21, 4); if (Math.hypot(x / 3.7, (z + 5) / 8.4) < 1.02) continue; gr.push({ x, z, s: R(0.55, 1.35) * (Math.abs(x) > 4 ? 1.25 : 0.9), ry: rnd() * 6, c: [0x6f9f3c, 0x82b048, 0x5d8f35, 0x9dbb55][i % 4], k: R(0.95, 1.3) }); if (i % 40 === 0) fl.push({ x, y: 0.2, z, s: 0.055, c: [0xf5c531, 0xffffff, 0xe2513c][i % 3] }); }
  for (let i = gr.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [gr[i], gr[j]] = [gr[j], gr[i]]; }
  this_grass = instanced(tris(tuft), sway(mat(0xffffff, { side: THREE.DoubleSide }), 'transformed.x+=sin(uT*2.2+ph)*position.y*.35;transformed.z+=cos(uT*1.7+ph)*position.y*.15;'), gr, false); this_grass.userData.full = gr.length;
  const peb = [], dry = []; for (let i = 0; i < 260; i++) { const a = rnd() * 6.283, q = Math.sqrt(rnd()) * 1.1, x = Math.cos(a) * 3.5 * q, z = -5 + Math.sin(a) * 8 * q; if (i % 2) peb.push({ x, y: 0.006, z, s: R(0.012, 0.045), sy: R(0.01, 0.025), ry: a, c: [0xb9a68c, 0x9b8265, 0xd2c0a4][i % 3] }); else if (Math.abs(x) > 1.3) dry.push({ x, y: 0.012, z, s: R(0.07, 0.15), rx: -1.5 + R(-0.15, 0.15), rz: rnd() * 6, c: [0xb8862f, 0x8f5a26, 0xa8a03c][i % 3] }); }
  scene.add(instanced(new THREE.DodecahedronGeometry(1), mat(0xffffff), peb), instanced(new THREE.CircleGeometry(1, 5).scale(1, 0.42, 1), mat(0xffffff, { side: THREE.DoubleSide }), dry, false));
  scene.add(this_grass, instanced(new THREE.IcosahedronGeometry(1, 0), mat(0xffffff), fl, false));
}
// ---------- Buildings and background ----------
function house(w, d, roofTex, wall, x, z, ry) {
  const g = new THREE.Group(), h = 2.3, dark = mat(0x5a3b22), eave = 0.55, vd = 1.5, wl = mat(wall, { map: wallTex }); g.position.set(x, 0, z); g.rotation.y = ry;
  g.add(mesh(new THREE.BoxGeometry(w + 0.5, 0.35, d + vd + 0.5), mat(0xa9744c), 0, 0.17, vd / 2), mesh(new THREE.BoxGeometry(w, h, d), wl, 0, 0.35 + h / 2, 0), mesh(new THREE.BoxGeometry(w + 0.03, 0.42, d + 0.03), mat(0x94492e), 0, 0.56, 0));
  const y0 = 0.35 + h - 0.12, y1 = y0 + 1.75, X = w / 2 + eave, Zb = -d / 2 - eave, Zf = d / 2 + vd + 0.35, yf = y0 - 0.5, rg = new THREE.BufferGeometry();
  const quad = (a, b, c, e) => [a, b, c, a, c, e].flat(), ridge = [[-X * 0.82, y1, 0], [X * 0.82, y1, 0]];
  rg.setAttribute('position', new THREE.Float32BufferAttribute([...quad([-X, yf, Zf], [X, yf, Zf], ridge[1], ridge[0]), ...quad([X, y0 - 0.1, Zb], [-X, y0 - 0.1, Zb], ridge[0], ridge[1])], 3)); rg.setAttribute('uv', new THREE.Float32BufferAttribute([...quad([0, 0], [1, 0], [1, 1], [0, 1]), ...quad([0, 0], [1, 0], [1, 1], [0, 1])], 2)); rg.computeVertexNormals();
  g.add(mesh(rg, new THREE.MeshLambertMaterial({ map: roofTex, side: THREE.DoubleSide })));
  for (const s of [-1, 1]) { const r = ridge[s < 0 ? 0 : 1]; g.add(mesh(tris([s * X, y0 - 0.1, Zb, s * X, yf, Zf, ...r]), new THREE.MeshLambertMaterial({ map: roofTex, color: 0xd8c6b0, side: THREE.DoubleSide }))); }
  const n = Math.max(3, Math.round(w / 1.5)); for (let i = 0; i < n; i++) g.add(mesh(new THREE.CylinderGeometry(0.07, 0.09, yf - 0.1, 8), dark, lerp(-w / 2, w / 2, i / (n - 1)), 0.35 + (yf - 0.1) / 2, d / 2 + vd - 0.05));
  g.add(mesh(new THREE.BoxGeometry(0.95, 1.8, 0.08), dark, -w * 0.12, 1.25, d / 2 + 0.03), mesh(new THREE.BoxGeometry(0.75, 1.6, 0.1), mat(0x7f5732), -w * 0.12, 1.17, d / 2 + 0.05));
  for (const wx of [-w * 0.36, w * 0.25]) { g.add(mesh(new THREE.BoxGeometry(0.95, 0.85, 0.07), dark, wx, 1.6, d / 2 + 0.03), mesh(new THREE.BoxGeometry(0.8, 0.7, 0.08), mat(0x2c2119), wx, 1.6, d / 2 + 0.04)); for (let i = -2; i < 3; i++) g.add(mesh(new THREE.BoxGeometry(0.05, 0.7, 0.05), mat(0x8a6238), wx + i * 0.16, 1.6, d / 2 + 0.09)); }
  g.add(mesh(new THREE.BoxGeometry(1.5, 0.3, 0.42), mat(0x7f5732), w * 0.3, 0.5, d / 2 + 0.75));
  const rid = mesh(new THREE.CylinderGeometry(0.1, 0.1, X * 1.68, 8), mat(roofTex === tileTex ? 0x9c4326 : 0x7a5d33), 0, y1 + 0.02, 0); rid.rotation.z = Math.PI / 2; g.add(rid, mesh(new THREE.BoxGeometry(X * 2, 0.09, 0.07), dark, 0, yf - 0.03, Zf)); // ridge and front edge
  for (let i = 0; i < 3; i++) { const p = mesh(new THREE.SphereGeometry(0.17 - i * 0.02, 14, 10), mat(0xb95f36), -w * 0.42 + i * 0.36, 0.5, d / 2 + 0.4); p.add(mesh(new THREE.CylinderGeometry(0.1, 0.07, 0.09, 12), mat(0xa85430), 0, 0.17, 0)); g.add(p); } return g;
}
function scenery(scene) {
  const ground = canvasTex(2048, 2048, (g, w) => { // 40 m square, centred on (0,-8)
    g.fillStyle = '#7ba448'; g.fillRect(0, 0, w, w); const m = w / 40;
    for (let i = 0; i < 9000; i++) { g.fillStyle = ['rgba(60,105,40,.22)', 'rgba(165,195,95,.22)', 'rgba(150,130,70,.12)'][i % 3]; const r = R(3, 20); g.beginPath(); g.ellipse(rnd() * w, rnd() * w, r, r * R(0.4, 1), rnd() * 3, 0, 7); g.fill(); }
    const soil = (x, z, a, b, n) => { for (let i = 0; i < n; i++) { const t = rnd() * 6.283, q = Math.sqrt(rnd()) * R(0.8, 1.08), px = (x + Math.cos(t) * a * q + 20) * m, pz = (z + Math.sin(t) * b * q + 28) * m, r = i % 3 ? R(3, 15) : R(12, 34); g.fillStyle = `rgba(${['190,128,78', '205,148,96', '170,110,66', '216,164,112', '150,98,58'][i % 5]},.3)`; g.beginPath(); g.ellipse(px, pz, r, r * 0.6, rnd() * 3, 0, 7); g.fill(); } };
    soil(0, -5, 3.3, 7.9, 8200); soil(-5, -13, 1.2, 4, 800); soil(5.5, -14.5, 1.1, 4, 800);
    g.strokeStyle = 'rgba(255,250,235,.92)'; g.lineCap = 'round'; g.lineWidth = 6; g.beginPath(); g.moveTo((20 - 2.7) * m, 27.7 * m); g.lineTo((20 + 2.7) * m, 27.7 * m); g.stroke(); g.lineWidth = 4; g.beginPath(); g.ellipse(20 * m, 19 * m, 2.4 * m, 2 * m, 0, 0, 7); g.stroke();
  });
  const gm = mesh(new THREE.PlaneGeometry(40, 40).rotateX(-Math.PI / 2), new THREE.MeshLambertMaterial({ map: ground }), 0, 0, -8, false), far = mesh(new THREE.PlaneGeometry(400, 400).rotateX(-Math.PI / 2), mat(0x7ba448), 0, -0.03, -60, false); far.receiveShadow = false; scene.add(gm, far);
  scene.add(...[house(6, 3.2, tileTex, 0xf3e5c4, -6.4, -17.5, 0.35), house(4.6, 2.8, thatchTex, 0xd9b184, 6.6, -18, -0.4), house(4.2, 2.6, thatchTex, 0xe9d3a5, 15, -8.5, -1.25)].map(h => compact(h, true)));
  // Paddy field, hills, well and stick fence
  for (let i = 0; i < 5; i++) scene.add(mesh(new THREE.BoxGeometry(70, 0.3 + i * 0.35, 6), mat([0x9fca4d, 0x8dbf45, 0xb0d257, 0x85b843, 0xa5cc55][i]), 0, 0, -36 - i * 6, false));
  const hills = []; for (let i = 0; i < 16; i++) hills.push({ x: -120 + i * 16 + R(-5, 5), y: -6, z: R(-125, -88), sx: R(20, 34), sy: R(17, 36), sz: 20, c: [0x5d8f5a, 0x6b9c70, 0x7ca98a][i % 3] }); scene.add(instanced(new THREE.SphereGeometry(1, 20, 12), mat(0xffffff), hills, false));
  scene.add(mesh(new THREE.CylinderGeometry(0.8, 0.85, 0.75, 18, 1, true), mat(0xa39a8b, { side: THREE.DoubleSide }), 7.4, 0.37, -9.3), mesh(new THREE.CylinderGeometry(0.78, 0.78, 0.05, 18), mat(0x24434a), 7.4, 0.4, -9.3), mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.9, 6), mat(0x6d5138), 6.6, 0.95, -9.3), mesh(new THREE.CylinderGeometry(0.05, 0.06, 1.9, 6), mat(0x6d5138), 8.2, 0.95, -9.3)); const bar = mesh(new THREE.CylinderGeometry(0.045, 0.045, 1.8, 6), mat(0x6d5138), 7.4, 1.85, -9.3); bar.rotation.z = Math.PI / 2; scene.add(bar);
  const st = []; for (let i = 0; i < 74; i++) st.push({ x: -13 + i * 0.36, y: 0.42, z: -13.6 + Math.sin(i * 0.12) * 0.5, sx: 1, sy: R(0.75, 1.05), sz: 1, rz: R(-0.08, 0.08), c: 0x8d6b45, k: R(0.8, 1.15) }); scene.add(instanced(new THREE.CylinderGeometry(0.035, 0.045, 1, 5), mat(0xffffff), st.filter(s => Math.abs(s.x + 5) > 1.1 && Math.abs(s.x - 5.6) > 1.1)));
  for (const x of [-10.6, -6.9]) scene.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 1.8, 6), mat(0x6d5138), x, 0.9, -9.6)); const rope = mesh(new THREE.CylinderGeometry(0.012, 0.012, 3.7, 4), mat(0xd9c9a4), -8.75, 1.72, -9.6); rope.rotation.z = Math.PI / 2; scene.add(rope);
  [[stripes('#b5342a', '#f2c84b', '#2a1a14', true), 0.95], [null, 0.6, 0xf7f2e6], [stripes('#1f6f8f', '#f6efe0', '#123c4d'), 0.95], [null, 0.6, 0xe8a530]].forEach(([map, h, color], i) => { const c = mesh(new THREE.PlaneGeometry(0.78, h, 8, 6).translate(0, -h / 2, 0), sway(new THREE.MeshLambertMaterial({ map, color: color || 0xffffff, side: THREE.DoubleSide }), 'transformed.z+=sin(uT*2.4+position.x*4.+position.y*2.)*.09*-position.y;'), -10.1 + i * 0.9, 1.72, -9.6); scene.add(c); });
  const sky = new THREE.Mesh(new THREE.SphereGeometry(300, 24, 14), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'varying vec3 d;void main(){float h=max(normalize(d).y,0.);vec3 n=normalize(d);vec3 c=mix(vec3(.86,.88,.78),vec3(.07,.31,.66),pow(h,.55));float u=max(dot(n,normalize(vec3(-.75,.42,-.6))),0.);c+=vec3(1.,.78,.45)*(pow(u,6.)*.28+pow(u,90.)*.5);gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}' })); scene.add(sky);
  const cl = []; for (let i = 0; i < 9; i++) { const x = -150 + i * 38, y = R(42, 80), z = R(-190, -150); for (let k = 0; k < 5; k++) cl.push({ x: x + (k - 2) * 8, y: y + (k % 2) * 3.5, z, sx: R(8, 12), sy: R(3.5, 5.5), sz: 6 }); } const clouds = instanced(new THREE.SphereGeometry(1, 14, 10), new THREE.MeshBasicMaterial({ color: 0xffffff, fog: false, transparent: true, opacity: 0.88 }), cl, false); scene.add(clouds); return clouds;
}
// ---------- Children ----------
const SKIN = [0x8a5535, 0x7a4a2e, 0x96603c, 0x6e4128];
function skirt(r1, r2, len, folds) { // cloth with folds that get deeper towards the hem
  const g = new THREE.CylinderGeometry(r1, r2, len, 40, 5, true), p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), d = 0.5 - p.getY(i) / len, k = 1 + Math.sin(Math.atan2(z, x) * folds) * 0.055 * d; p.setX(i, x * k); p.setZ(i, z * k * 0.86); } g.computeVertexNormals(); return g;
}
const lathe = (pts, n = 20) => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), n);
const TORSO = lathe([[0, -0.24], [0.13, -0.235], [0.135, -0.12], [0.14, 0], [0.165, 0.12], [0.17, 0.19], [0.135, 0.245], [0.06, 0.275], [0, 0.28]]).scale(1, 1, 0.76), HEAD = new THREE.SphereGeometry(0.145, 24, 18).scale(0.96, 1.08, 1);
class Child {
  constructor(o) {
    const sk = mat(SKIN[o.skin || 0]), bare = o.top === SKIN[o.skin || 0], top = bare ? sk : mat(o.map ? 0xffffff : o.top, o.map ? { map: o.map } : {}), low = new THREE.MeshLambertMaterial({ color: o.cloth ? 0xffffff : o.low, map: o.cloth || null, side: THREE.DoubleSide }), hair = mat(0x1b120d), g = this.g = new THREE.Group(), body = this.body = new THREE.Group(); this.o = o; this.t = rnd() * 9; this.mood = 'idle'; this.charge = 0; this.swing = -1; this.walk = 0; g.add(body);
    const joint = (x, y) => { const p = new THREE.Group(); p.position.set(x, y, 0); body.add(p); return p; };
    const leg = x => { const p = joint(x, 0.6); p.add(mesh(lathe([[0.03, -0.55], [0.036, -0.5], [0.05, -0.36], [0.042, -0.27], [0.058, -0.1], [0.066, 0.02]], 12), sk)); const f = mesh(new THREE.SphereGeometry(0.06, 12, 8), sk, 0, -0.555, -0.045); f.scale.set(0.78, 0.55, 1.6); p.add(f); return p; };
    const arm = x => { const p = joint(x, 1.06); p.add(mesh(lathe([[0.027, -0.46], [0.034, -0.36], [0.033, -0.24], [0.043, -0.1], [0.05, 0.02], [0.03, 0.055], [0, 0.06]], 12), sk)); const h = mesh(new THREE.SphereGeometry(0.042, 10, 8), sk, 0, -0.5, 0); h.scale.set(0.75, 1.15, 1); const th = mesh(new THREE.CapsuleGeometry(0.013, 0.035, 3, 6), sk, 0, -0.49, -0.042); th.rotation.x = 0.7; p.add(h, th); if (!bare) p.add(mesh(lathe([[0.075, -0.16], [0.066, -0.06], [0.06, 0.02], [0.035, 0.066], [0, 0.07]], 14), new THREE.MeshLambertMaterial({ color: o.map ? 0xffffff : o.top, map: o.map || null, side: THREE.DoubleSide }))); return p; };
    this.ll = leg(-0.075); this.rl = leg(0.075); this.la = arm(-0.185); this.ra = arm(0.185);
    const girl = o.kind === 'lama' || o.kind === 'dress', long = o.kind === 'sarong' || o.kind === 'lama';
    if (o.kind === 'shorts') { for (const l of [this.ll, this.rl]) l.add(mesh(new THREE.CylinderGeometry(0.078, 0.1, 0.24, 16, 1, true), low, 0, -0.09, 0)); body.add(mesh(skirt(0.137, 0.15, 0.14, 0), low, 0, 0.64, 0)); }
    else body.add(mesh(o.kind === 'dress' ? skirt(0.138, 0.29, 0.38, 9) : skirt(0.142, long && girl ? 0.23 : 0.195, 0.52, girl ? 10 : 6), low, 0, o.kind === 'dress' ? 0.55 : 0.47, 0));
    if (o.kind === 'sarong') body.add(mesh(new THREE.TorusGeometry(0.138, 0.018, 8, 24).rotateX(Math.PI / 2).scale(1, 1, 0.84), low, 0, 0.73, 0)); // rolled waist
    body.add(mesh(TORSO, top, 0, 0.88, 0), mesh(new THREE.CylinderGeometry(0.043, 0.052, 0.12, 12), sk, 0, 1.17, 0));
    if (girl) { const fr = new THREE.MeshLambertMaterial({ color: o.top, side: THREE.DoubleSide }); if (o.kind === 'lama') body.add(mesh(skirt(0.09, 0.225, 0.13, 13), fr, 0, 1.075, 0), mesh(skirt(0.14, 0.2, 0.09, 13), fr, 0, 0.72, 0)); body.add(mesh(new THREE.TorusGeometry(0.055, 0.008, 6, 18).rotateX(Math.PI / 2), mat(o.ribbon || 0xd83a2e), 0, 1.16, 0)); }
    const h = this.head = new THREE.Group(); h.position.y = 1.335; body.add(h); const cap = mesh(new THREE.SphereGeometry(0.153, 26, 16, 0, 6.3, 0, 1.62).scale(0.98, 1.08, 1.02), hair, 0, 0.012, 0.016); cap.rotation.x = 0.5; h.add(mesh(HEAD, sk), cap, mesh(new THREE.SphereGeometry(0.019, 10, 8), sk, 0, -0.018, -0.147));
    for (let i = 0; i < 7; i++) { const c = mesh(new THREE.ConeGeometry(0.026, 0.085, 6), hair, (i - 3) * 0.031, 0.093 - Math.abs(i - 3) * 0.008, -0.103 + Math.abs(i - 3) * 0.008); c.rotation.set(2.6, 0, (i - 3) * -0.16); h.add(c); } // fringe
    const flat = c => new THREE.MeshBasicMaterial({ color: c }); this.eyes = [];
    for (const s of [-1, 1]) { const e = new THREE.Group(); e.position.set(s * 0.05, 0.012, -0.129); const w = mesh(new THREE.SphereGeometry(0.0235, 12, 10).scale(1, 1.05, 0.55), flat(0xf4ede2), 0, 0, 0, false), i = mesh(new THREE.SphereGeometry(0.0155, 12, 10).scale(1, 1.1, 0.5), flat(0x1c100a), 0, -0.001, -0.0085, false), l = mesh(new THREE.SphereGeometry(0.0042, 6, 6), flat(0xffffff), -0.005, 0.006, -0.0165, false); e.add(w, i, l); e.rotation.y = -s * 0.32; this.eyes.push(e); const b = mesh(new THREE.CapsuleGeometry(0.0055, 0.034, 3, 6), hair, s * 0.052, 0.052, -0.131, false); b.rotation.set(0, -s * 0.3, Math.PI / 2 - s * 0.14); h.add(e, b, mesh(new THREE.SphereGeometry(0.03, 10, 8).scale(0.5, 1, 0.8), sk, s * 0.14, -0.005, 0.005)); if (girl) for (let k = 0; k < 4; k++) h.add(mesh(new THREE.SphereGeometry(0.034 - k * 0.003, 10, 8), k === 3 ? mat(o.ribbon || 0xd83a2e) : hair, s * (0.132 + k * 0.004), -0.07 - k * 0.052, 0.05)); }
    const smile = mesh(new THREE.TorusGeometry(0.036, 0.0065, 6, 16, Math.PI * 0.86), flat(0x6d2a22), 0, -0.04, -0.133, false); smile.rotation.set(0.12, 0, Math.PI * 1.07); h.add(smile);
    compact(g); g.scale.setScalar(o.size || 1);
  }
  hold(ball) { if (this.human) this.human.hold(ball); else { ball.position.set(0, -0.6, 0); this.ra.add(ball); } }
  update(dt) {
    if (this.human) { this.human.update(dt); return; }
    this.t += dt; const t = this.t, m = this.mood, s = Math.sin; let y = 0, la = s(t * 1.7) * 0.05, ra = -s(t * 1.7) * 0.05, laz = -0.08, raz = 0.08, lean = 0, leg = 0;
    if (m === 'cheer') { y = Math.abs(s(t * 8)) * 0.17; la = 2.9 + s(t * 14) * 0.2; ra = 2.9 - s(t * 14) * 0.2; laz = -0.3; raz = 0.3; }
    else if (m === 'win') { y = Math.abs(s(t * 7)) * 0.24; la = 2.7; ra = 2.7; laz = -0.45 + s(t * 7) * 0.2; raz = 0.45 + s(t * 7) * 0.2; this.body.rotation.y += dt * 3.4; }
    else if (m === 'sad') { this.head.rotation.x = -0.45; la = ra = 0.05; lean = -0.1; }
    if (this.walk) { leg = s(t * 13) * 0.55; }
    if (this.charge > 0) { ra = -this.charge * 1.35; raz = 0.06; lean = -this.charge * 0.18; la = 0.5 * this.charge; leg = 0.3 * this.charge; }
    if (this.swing >= 0) { this.swing += dt; const q = Math.min(1, this.swing / 0.22), k = this.swing < 0.75 ? 1 : Math.max(0, 1 - (this.swing - 0.75) / 0.3); ra = lerp(-1.3, 2.2, q * (2 - q)) * k; raz = 0.05; lean = -0.24 * k; leg = -0.45 * k; la = -0.5 * k; if (!k) this.swing = -1; }
    if (m !== 'win') this.body.rotation.y *= 0.85; if (m !== 'sad') this.head.rotation.x = s(t * 0.9) * 0.04;
    const shut = t % 3.7 < 0.13 ? 0.12 : 1; for (const e of this.eyes) e.scale.y = shut;
    this.body.position.y = y; this.body.rotation.x = lean; this.la.rotation.set(la, 0, laz); this.ra.rotation.set(ra, 0, raz); this.ll.rotation.x = leg; this.rl.rotation.x = -leg;
  }
}
// ---------- Scene ----------
class World {
  constructor(canvas) {
    this.r = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' }); this.r.shadowMap.enabled = true; this.r.shadowMap.type = THREE.PCFSoftShadowMap; this.r.toneMapping = THREE.ACESFilmicToneMapping; this.r.toneMappingExposure = 0.98; const s = this.scene = new THREE.Scene(); s.fog = new THREE.Fog(0xb9d0cf, 30, 230); this.cam = new THREE.PerspectiveCamera(50, 1, 0.1, 500); this.look = new V3(0, 1, -8); this.goal = new V3(); this.goalLook = new V3(); this.time = 0; this.parts = [];
    s.add(new THREE.HemisphereLight(0xcfe6ff, 0xb39a66, 1.75)); const sun = this.sun = new THREE.DirectionalLight(0xffe2ad, 4.3); sun.position.set(-11, 12, 1); sun.target.position.set(0, 0, -7); sun.castShadow = true; sun.shadow.mapSize.set(2048, 2048); Object.assign(sun.shadow.camera, { left: -13, right: 13, top: 13, bottom: -13, near: 1, far: 45 }); sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; s.add(sun, sun.target);
    { const e = new THREE.Scene(); e.background = new THREE.Color(0x9fb9c4); e.add(new THREE.HemisphereLight(0xe8f4ff, 0x8a6a40, 5), mesh(new THREE.BoxGeometry(40, 0.1, 40), new THREE.MeshBasicMaterial({ color: 0x9a7448 }), 0, -5, 0), mesh(new THREE.SphereGeometry(2.2, 12, 10), new THREE.MeshBasicMaterial({ color: new THREE.Color(30, 25, 16) }), -11, 12, 1)); const pm = new THREE.PMREMGenerator(this.r); this.env = pm.fromScene(e, 0.03).texture; pm.dispose(); } // reflections for the ball and targets
    this.clouds = scenery(s); palms(s); greenery(s); this.life(s);
    this.players = [new Child({ kind: 'sarong', top: 0xf6efe0, low: 0xb5342a, cloth: stripes('#b5342a', '#f2c84b', '#2a1a14', true), skin: 0, size: 1.06 }), new Child({ kind: 'lama', top: 0xfdf8ee, low: 0x1f6f8f, cloth: stripes('#1f6f8f', '#f6efe0', '#123c4d'), skin: 2, ribbon: 0xf2b824, size: 1.02 })];
    this.crowd = [['shorts', 0xf0b429, 0x37506e, -3.5, -4.3, 0.92], ['dress', 0xd85a8a, 0xd85a8a, -3.9, -5.4, 0.86], ['sarong', SKIN[1], 0x2f7d5b, -4.1, -6.9, 1.05, 1], ['lama', 0xfdf8ee, 0xa3392c, 3.7, -5.1, 0.95], ['shorts', 0x3c8f5a, 0x5b4632, 4.1, -6.4, 0.88, 3], ['sarong', 0xe9e3d3, 0x6a4a8c, 3.5, -3.7, 1.02, 1]].map(([kind, top, low, x, z, size, skin]) => { const hex = '#' + low.toString(16).padStart(6, '0'), c = new Child({ kind, top, low, size, skin, cloth: kind === 'sarong' ? stripes(hex, '#efe3c2', '#1c1512', true) : kind === 'lama' ? stripes(hex, '#f4bf26', '#3a1510') : null, map: kind === 'shorts' ? stripes('#' + top.toString(16).padStart(6, '0'), '#fff6e0', '#fff6e0') : null }); c.g.position.set(x, 0, z); c.g.rotation.y = Math.atan2(x, z + 7.5) + (x < 0 ? -0.35 : 0.35); s.add(c.g); return c; }); for (const c of this.players) s.add(c.g);
    const teak = new THREE.MeshStandardMaterial({ map: wood, roughness: 0.38, envMap: this.env, envMapIntensity: 0.75 }); this.ball = mesh(new THREE.SphereGeometry(1, 36, 26), teak); s.add(this.ball);
    this.hand = mesh(new THREE.SphereGeometry(1, 28, 20), teak);
    this.dots = instanced(new THREE.SphereGeometry(0.045, 8, 6), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.9, toneMapped: false }), Array.from({ length: 40 }, () => ({ x: 0, z: 0 })), false); this.dots.receiveShadow = false; s.add(this.dots); this.items = []; this.propMeshes = []; this.geo(); this.view = 'menu';
  }
  geo() {
    const S = TB.SHAPES, L = pts => new THREE.LatheGeometry(pts.map(([x, y]) => new THREE.Vector2(x, y)), 30), pot = S.pot.h / 2, pin = S.pin.h / 2;
    this.G = { pot: L([[0, -pot], [0.09, -pot], [0.165, -0.11], [0.19, -0.02], [0.17, 0.07], [0.09, 0.125], [0.085, 0.145], [0.125, pot], [0.1, pot], [0.065, 0.13], [0, 0.11]]), coconut: new THREE.SphereGeometry(S.coconut.r, 16, 12).scale(1, 1.0, 1), pin: L([[0, -pin], [0.09, -pin], [0.09, -0.2], [0.05, -0.17], [0.075, -0.08], [0.085, 0], [0.05, 0.1], [0.045, 0.13], [0.07, 0.17], [0.065, 0.24], [0, pin]]) };
    const band = canvasTex(8, 128, (g, w, h) => { g.fillStyle = '#c9281e'; g.fillRect(0, 0, w, h); [[8, 6, '#f4bf26'], [20, 4, '#1c1512'], [44, 16, '#f4bf26'], [50, 4, '#1c1512'], [78, 5, '#1c1512'], [92, 9, '#f4bf26'], [112, 6, '#1c1512']].forEach(([y, a, c]) => { g.fillStyle = c; g.fillRect(0, y, w, a); }); });
    const std = o => new THREE.MeshStandardMaterial({ envMap: this.env, envMapIntensity: 0.7, ...o }), clay = canvasTex(256, 128, (g, w, h) => { g.fillStyle = '#c8693b'; g.fillRect(0, 0, w, h); for (let y = 0; y < h; y += 2) { g.fillStyle = `rgba(${rnd() < 0.5 ? '90,36,14' : '240,160,110'},${R(0.03, 0.16)})`; g.fillRect(0, y, w, 2); } g.strokeStyle = '#f7e6c4'; g.lineWidth = 3; g.beginPath(); for (let x = 0; x <= w; x += 4) g.lineTo(x, 62 + (Math.floor(x / 12) % 2 ? 5 : -5)); g.stroke(); g.fillStyle = '#f7e6c4'; g.fillRect(0, 48, w, 2); g.fillRect(0, 74, w, 2); });
    this.M = { pot: std({ map: clay, roughness: 0.78, side: THREE.DoubleSide }), coconut: std({ color: 0xe06a08, roughness: 0.45 }), pin: std({ map: band, roughness: 0.25 }) }; this.gold = std({ color: 0xffc02e, metalness: 0.85, roughness: 0.24, envMapIntensity: 1.6 }); this.shard = new THREE.TetrahedronGeometry(0.075);
  }
  quality(low) { this.r.shadowMap.enabled = this.sun.castShadow = !low; this.r.setPixelRatio(low ? 1 : Math.min(devicePixelRatio || 1, 1.75)); this_grass.count = Math.floor(this_grass.userData.full * (low ? 0.25 : matchMedia('(pointer: coarse)').matches ? 0.6 : 1)); this_leaves.visible = !low; this.scene.traverse(o => { if (o.material) o.material.needsUpdate = true; }); this.resize(); }
  // Called when the device is too slow: lower the detail one step at a time.
  ease() { this.eased = (this.eased || 0) + 1; if (this.eased === 1) this.r.setPixelRatio(1); else if (this.eased === 2) this_grass.count = Math.floor(this_grass.userData.full * 0.25); else if (this.eased === 3) { this.sun.shadow.mapSize.set(1024, 1024); if (this.sun.shadow.map) { this.sun.shadow.map.dispose(); this.sun.shadow.map = null; } } else return; this.resize(); }
  resize() { this.r.setSize(innerWidth, innerHeight, false); this.cam.aspect = innerWidth / innerHeight; this.cam.fov = this.cam.aspect < 0.8 ? 66 : this.cam.aspect < 1.2 ? 58 : 47; this.cam.updateProjectionMatrix(); }
  load(ph, layout, golden = -1, wind = 0) {
    for (const o of [...this.items, ...this.propMeshes]) this.scene.remove(o); this.ph = ph; const P = TB.PROPS, brown = new THREE.MeshLambertMaterial({ map: wood }); this.setWind(wind);
    this.items = ph.targets.map(t => { const au = t.id === golden, m = mesh(this.G[t.type], au ? this.gold : this.M[t.type]); if (au) { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: 0xffd34d, transparent: true, opacity: 0.55, depthWrite: false, blending: THREE.AdditiveBlending })); s.scale.setScalar(0.95); m.add(s); this.goldGlow = s; } if (t.type === 'coconut') m.add(mesh(new THREE.ConeGeometry(0.045, 0.05, 6), mat(0x6b7a2c), 0, 0.12, 0)); this.scene.add(m); return m; });
    this.propMeshes = layout.props.map(q => {
      const g = new THREE.Group(); g.position.set(q.x, 0, q.z);
      if (q.kind === 'stump') g.add(mesh(new THREE.CylinderGeometry(P.stump.r, P.stump.r * 1.12, P.stump.h, 14), mat(0x7a5a3c), 0, P.stump.h / 2, 0), mesh(new THREE.CylinderGeometry(P.stump.r * 0.9, P.stump.r * 0.9, 0.01, 14), mat(0xcfa56d), 0, P.stump.h + 0.002, 0));
      else if (q.kind === 'bench') { const w = q.w || P.bench.w, y = q.y || P.bench.y; g.add(mesh(new THREE.BoxGeometry(w, P.bench.h, P.bench.d), brown, 0, y, 0)); for (const x of [-1, 1]) for (const z of [-0.18, 0.18]) g.add(mesh(new THREE.BoxGeometry(0.08, y - 0.03, 0.08), brown, x * (w / 2 - 0.12), y / 2 - 0.02, z)); }
      else g.add(mesh(new THREE.BoxGeometry(q.w || P.wall.w, P.wall.h, P.wall.d), mat(0xc58a5c, { map: wallTex }), 0, P.wall.h / 2, 0), mesh(new THREE.CapsuleGeometry(0.19, (q.w || P.wall.w) - 0.2, 4, 10).rotateZ(Math.PI / 2).scale(1, 0.45, 1), mat(0xb87b4e), 0, P.wall.h, 0));
      this.scene.add(g); return g;
    });
  }
  setTurn(i) { this.active = i; this.players[i].hold(this.hand); this.hand.visible = true; }
  smash(t) { for (let i = 0; i < 11; i++) { const m = mesh(this.shard, this.M.pot); m.position.copy(t.body.position); m.scale.set(R(0.6, 1.5), R(0.3, 0.7), R(0.6, 1.4)); this.scene.add(m); const v = t.body.velocity; this.parts.push({ m, v: new V3(v.x * 0.4 + R(-1.6, 1.6), R(0.6, 2.8), v.z * 0.4 + R(-1.6, 1.6)), s: new V3(R(-9, 9), R(-9, 9), R(-9, 9)), t: 2.4 }); } }
  life(s) { // birds, hens, kitchen smoke, trail, dust and the wind flag
    const wing = tris([0, 0, -0.12, 0, 0, 0.12, 0.7, 0.05, 0.1]), dark = mat(0x39424a, { side: THREE.DoubleSide }); this.birds = Array.from({ length: 7 }, (_, i) => { const b = new THREE.Group(), l = new THREE.Mesh(wing, dark), r = new THREE.Mesh(wing, dark); r.scale.x = -1; b.add(l, r); b.userData = { l, r, a: i * 0.16, r0: 26 + (i % 3) * 2.5, y: 15 + (i % 4) * 0.8 }; s.add(b); return b; });
    this.hens = [[-5.4, -11.4, 0xb5642e], [-4.6, -12, 0xf0e6d2], [5.6, -12.2, 0x7c3f22], [6.1, -11.6, 0xd99a3c]].map(([x, z, c]) => { const h = new THREE.Group(), m = mat(c), b = mesh(new THREE.SphereGeometry(0.15, 14, 10).scale(0.8, 0.85, 1.15), m, 0, 0.23, 0), t = mesh(new THREE.ConeGeometry(0.09, 0.22, 8), m, 0, 0.34, 0.16), hd = new THREE.Group(); t.rotation.x = 0.7; hd.position.set(0, 0.32, -0.12); const bk = mesh(new THREE.ConeGeometry(0.017, 0.05, 6), mat(0xe8a92c), 0, 0.1, -0.075); bk.rotation.x = -Math.PI / 2; hd.add(mesh(new THREE.CylinderGeometry(0.035, 0.065, 0.14, 8), m, 0, 0.03, 0), mesh(new THREE.SphereGeometry(0.05, 10, 8), m, 0, 0.11, -0.015), bk, mesh(new THREE.SphereGeometry(0.022, 8, 6).scale(0.5, 1, 1.5), mat(0xd02a20), 0, 0.165, -0.01)); h.add(b, t, hd); for (const e of [-0.05, 0.05]) h.add(mesh(new THREE.CylinderGeometry(0.009, 0.009, 0.13, 5), mat(0xe0a030), e, 0.065, 0)); h.position.set(x, 0, z); h.userData = { hd, x, z, a: x, t: R(0, 4), go: false }; compact(h); s.add(h); return h; });
    const puff = (n, c, o) => Array.from({ length: n }, () => { const p = new THREE.Sprite(new THREE.SpriteMaterial({ map: softTex, color: c, transparent: true, opacity: 0, depthWrite: false })); p.userData = { t: 0, o }; s.add(p); return p; }); this.smoke = puff(9, 0xe9ece8, 0.3); this.dusts = puff(26, 0xd6ac7d, 0.55); this.trail = puff(14, 0xffe9b8, 0.4); this.smoke.forEach((p, i) => { p.userData.t = i / 9; });
    const f = this.flag = new THREE.Group(); f.position.set(2.9, 0, -8.2); f.add(mesh(new THREE.CylinderGeometry(0.025, 0.035, 2.1, 8), mat(0x7a5a3c), 0, 1.05, 0)); this.flagCloth = mesh(new THREE.PlaneGeometry(0.75, 0.42, 10, 3).translate(0.38, 0, 0), sway(mat(0xe5a21c, { side: THREE.DoubleSide }), 'transformed.z+=sin(uT*7.+position.x*7.)*.1*position.x;'), 0, 1.85, 0); f.add(this.flagCloth); f.visible = false; s.add(f);
  }
  setWind(w) { this.flag.visible = !!w; this.flagCloth.rotation.y = w < 0 ? Math.PI : 0; }
  dust(p, power) { const n = Math.min(6, 2 + Math.floor(power)); for (let i = 0; i < n; i++) { const d = this.dusts.find(q => q.userData.t <= 0); if (!d) return; d.position.set(p.x + R(-0.1, 0.1), 0.07, p.z + R(-0.1, 0.1)); Object.assign(d.userData, { t: 1, v: new V3(R(-0.5, 0.5), R(0.25, 0.7), R(-0.5, 0.5)), s: Math.min(0.75, 0.2 + power * 0.07) }); } }
  animate(dt) {
    const t = this.time; breeze.value = t;
    for (const b of this.birds) { const u = b.userData, a = t * 0.13 + u.a, f = Math.sin(t * 9 + u.a * 20) * 0.6; b.position.set(Math.cos(a) * u.r0, u.y + Math.sin(t + u.a * 9) * 0.5, -30 + Math.sin(a) * u.r0 * 0.6); b.rotation.y = -a + Math.PI; u.l.rotation.z = f; u.r.rotation.z = -f; }
    for (const h of this.hens) { const u = h.userData; if ((u.t -= dt) < 0) { u.go = !u.go; u.t = R(1, 3); if (u.go) u.a = Math.hypot(h.position.x - u.x, h.position.z - u.z) > 0.9 ? Math.atan2(h.position.x - u.x, h.position.z - u.z) : R(-3.1, 3.1); } if (u.go) { h.position.x -= Math.sin(u.a) * dt * 0.35; h.position.z -= Math.cos(u.a) * dt * 0.35; h.rotation.y += Math.atan2(Math.sin(u.a - h.rotation.y), Math.cos(u.a - h.rotation.y)) * Math.min(1, dt * 6); u.hd.rotation.x = Math.sin(t * 12) * 0.12; } else u.hd.rotation.x = -Math.max(0, Math.sin(t * 5 + u.x)) * 1.5; }
    for (const p of this.smoke) { const u = p.userData; u.t = (u.t + dt * 0.11) % 1; p.position.set(8.6 + u.t * 1.6 + Math.sin(t + u.t * 9) * 0.15, 4 + u.t * 4.2, -18.6); p.scale.setScalar(0.5 + u.t * 2.1); p.material.opacity = u.o * Math.sin(u.t * Math.PI); }
    for (const p of this.dusts) { const u = p.userData; if (u.t <= 0) { p.material.opacity = 0; continue; } u.t -= dt * 1.5; p.position.addScaledVector(u.v, dt); u.v.multiplyScalar(1 - dt * 2); p.scale.setScalar(u.s * (1.9 - u.t)); p.material.opacity = Math.max(0, u.t) * u.o; }
    const b = this.ph && this.ph.ball, v = b ? b.velocity.length() : 0; if (b && v > 3.5) { const p = this.trail[this.trailAt = ((this.trailAt || 0) + 1) % 14]; p.position.copy(b.position); p.userData.t = 1; } for (const p of this.trail) { const u = p.userData; u.t = Math.max(0, u.t - dt * 4); p.material.opacity = u.t * u.o; p.scale.setScalar(0.09 + u.t * 0.2); }
    if (this.goldGlow) this.goldGlow.material.opacity = 0.4 + Math.sin(t * 4) * 0.18;
  }
  confetti() { const C = [0xd83a2e, 0xf4bf26, 0x1f8a70, 0xffffff]; for (let i = 0; i < 90; i++) { const m = mesh(this.shard, mat(C[i % 4]), R(-2.5, 2.5), R(2.5, 4), R(-3, 0.5), false); m.scale.set(0.6, 0.15, 0.6); this.scene.add(m); this.parts.push({ m, v: new V3(R(-1, 1), R(0, 2.5), R(-1, 1)), s: new V3(R(-7, 7), R(-7, 7), 0), t: R(3, 5), light: true }); } }
  showDots(pts, n) { const M = new THREE.Matrix4(); for (let i = 0; i < 40; i++) { const p = i < n && pts[i]; const s = p ? 1 - i / 55 : 0; M.makeScale(s, s, s); if (p) M.setPosition(p.x, p.y, p.z); this.dots.setMatrixAt(i, M); } this.dots.instanceMatrix.needsUpdate = true; }
  toScreen(p) { const v = new V3(p.x, p.y, p.z).project(this.cam); return { x: (v.x + 1) / 2 * innerWidth, y: (1 - v.y) / 2 * innerHeight }; }
  update(dt, st) { // st: { view, aim, ball, turn }
    this.time += dt; const t = this.time, ph = this.ph, a = st.aim, tall = this.cam.aspect < 0.8; this.clouds.position.x = Math.sin(t * 0.01) * 14; this.animate(dt);
    if (ph) { ph.targets.forEach((q, i) => { const m = this.items[i]; m.visible = !q.broken && !q.gone; if (m.visible) { m.position.copy(q.body.position); m.quaternion.copy(q.body.quaternion); } }); const b = ph.ball; this.ball.visible = !!b; if (b) { this.ball.scale.setScalar(ph.rules.ball.radius); this.ball.position.copy(b.position); this.ball.quaternion.copy(b.quaternion); } this.hand.scale.setScalar(ph.rules.ball.radius * 0.95); }
    this.players.forEach((c, i) => {
      const end = st.view === 'end', on = i === st.turn && !end, x = end ? (i ? 0.75 : -0.75) : st.view === 'menu' ? (i ? 2.4 : 1.3) : on ? a.x : i ? 2.95 : -2.95, z = end ? -2.2 : st.view === 'menu' ? -2.2 : on ? 0 : 0.35, p = c.g.position, d = Math.hypot(x - p.x, z - p.z); c.g.visible = !(st.solo && !on) || end;
      c.walk = d > 0.03 && st.view !== 'menu'; p.x += (x - p.x) * Math.min(1, dt * 7); p.z += (z - p.z) * Math.min(1, dt * 7); const ry = end || st.view === 'menu' ? Math.PI + (st.view === 'menu' ? 0.25 : 0) : on ? -a.yaw : i ? 0.5 : -0.5; c.g.rotation.y += (ry - c.g.rotation.y) * Math.min(1, dt * 8); c.update(dt);
    });
    for (const c of this.crowd) c.update(dt);
    this.parts = this.parts.filter(p => { p.t -= dt; p.v.y -= (p.light ? 2 : 9.8) * dt; if (p.light) p.v.multiplyScalar(1 - dt * 1.2); p.m.position.addScaledVector(p.v, dt); if (p.m.position.y < 0.03) { p.m.position.y = 0.03; p.v.set(p.v.x * 0.4, -p.v.y * 0.25, p.v.z * 0.4); p.s.multiplyScalar(0.4); } p.m.rotation.x += p.s.x * dt; p.m.rotation.y += p.s.y * dt; if (p.t < 0.4) p.m.scale.multiplyScalar(0.9); if (p.t <= 0) { this.scene.remove(p.m); if (p.light) p.m.material.dispose(); } return p.t > 0; });
    const g = this.goal, l = this.goalLook; let k = 3.2;
    if (st.view === 'menu') { g.set(-1.2 + Math.sin(t * 0.12) * 0.9, 1.75, 2.9); l.set(tall ? 1.7 : -0.1, tall ? 0.3 : 1.55, -6); k = 2; }
    else if (st.view === 'end') { g.set(Math.sin(t * 0.3) * 0.6, 1.5, tall ? 3.2 : 2); l.set(tall ? 0 : -1.15, tall ? 0.35 : 1.05, -2.2); k = 2; }
    else if (st.view === 'fly' && ph.ball) { const z = ph.ball.position.z; g.set(1.25, 1.75, Math.max(z + 3.7, -5.3)); l.set(0, 0.5, Math.min(-8.2, z)); }
    else if (st.view === 'fly') { g.set(1.25, 1.75, -5.3); l.set(0, 0.5, -8.8); }
    else { g.set(a.x * 0.75 + 0.85, st.high ? 3.3 : 2.15, tall ? 4.1 : 3.5); l.set(a.x * 0.35 + Math.sin(a.yaw) * 2.5, 0.75, -7); }
    const f = 1 - Math.exp(-k * dt); if (this.snap) { this.cam.position.copy(g); this.look.copy(l); this.snap = false; } else { this.cam.position.lerp(g, f); this.look.lerp(l, f); } if (this.shake > 0) { this.shake = Math.max(0, this.shake - dt * 2.2); const q = this.shake * this.shake * 0.09; this.cam.position.x += Math.sin(t * 71) * q; this.cam.position.y += Math.cos(t * 83) * q; } this.cam.lookAt(this.look); this.odd = !this.odd; this.r.shadowMap.autoUpdate = false; if (this.odd) this.r.shadowMap.needsUpdate = true; this.r.render(this.scene, this.cam);
  }
}
TB.World = World;
})();
