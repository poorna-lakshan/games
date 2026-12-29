'use strict';
(() => {
// ---------- Settings you can tune ----------
const CFG = {
  walk: 4.6, run: 7.6, junglePenalty: 0.5,
  nightSeconds: 480,          // real seconds from start until sunrise
  clockStart: 150, sunrise: 380, // minutes after midnight: 2:30 and 6:20
  torchBurn: 0.55, coldRate: 0.25,
  rain: [[95, 150], [270, 330]], // seconds when it rains
  peak: 150, baseR: 225, topR: 9,
  altLow: 1200, altHigh: 2243,
  trees: 2600,
};

// ---------- Helpers ----------
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
const lerp = (a, b, t) => a + (b - a) * t;
const smooth = (a, b, v) => { const t = clamp((v - a) / (b - a)); return t * t * (3 - 2 * t); };
let seed = 1600;
const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
const hash = (x, z) => { const s = Math.sin(x * 127.1 + z * 311.7) * 43758.5453; return s - Math.floor(s); };
function noise(x, z) {
  const xi = Math.floor(x), zi = Math.floor(z), u = smooth(0, 1, x - xi), v = smooth(0, 1, z - zi);
  return lerp(lerp(hash(xi, zi), hash(xi + 1, zi), u), lerp(hash(xi, zi + 1), hash(xi + 1, zi + 1), u), v) * 2 - 1;
}
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const store = {
  get(k) { try { return localStorage.getItem(k); } catch { return null; } },
  set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } },
};

// ---------- Path and terrain ----------
const profile = r => CFG.peak * Math.pow(1 - clamp((r - CFG.topR) / (CFG.baseR - CFG.topR)), 1.35);
const PATH = [];
for (let i = 0; i <= 900; i++) {
  const u = i / 900, r0 = 6 + 219 * (1 - u), a = Math.PI * 2 * (1.3 * u + 1.2 * u * u) + 0.6;
  const r = r0 + 4 * Math.sin(u * 60) * clamp((1 - u) * 6) * clamp(u * 10);
  PATH.push({ x: Math.cos(a) * r, z: Math.sin(a) * r, y: profile(r0), d: 0 });
  if (i) PATH[i].d = PATH[i - 1].d + Math.hypot(PATH[i].x - PATH[i - 1].x, PATH[i].z - PATH[i - 1].z);
}
const PATH_LEN = PATH[900].d;
function nearest(x, z) {
  let best = 1e9, bi = 0;
  for (let i = 0; i <= 900; i++) {
    const p = PATH[i], d = (p.x - x) * (p.x - x) + (p.z - z) * (p.z - z);
    if (d < best) { best = d; bi = i; }
  }
  return { i: bi, dist: Math.sqrt(best), p: PATH[bi] };
}
function atDist(d) { let i = 0; while (i < 900 && PATH[i].d < d) i++; return i; }

const SIZE = 640, SEG = 320, CELL = SIZE / SEG, N = SEG + 1;
const heights = new Float32Array(N * N), pathDist = new Float32Array(N * N);
for (let j = 0; j < N; j++) for (let i = 0; i < N; i++) {
  const x = i * CELL - SIZE / 2, z = j * CELL - SIZE / 2, r = Math.hypot(x, z);
  const rough = smooth(10, 40, r);
  let h = profile(r) + rough * (noise(x * .035, z * .035) * 6 + noise(x * .11, z * .11) * 1.8);
  const n = nearest(x, z);
  h = lerp(n.p.y, h, smooth(3.5, 13, n.dist));
  heights[j * N + i] = h; pathDist[j * N + i] = n.dist;
}
function sample(arr, x, z) {
  const gx = clamp((x + SIZE / 2) / CELL, 0, SEG - .001), gz = clamp((z + SIZE / 2) / CELL, 0, SEG - .001);
  const i = Math.floor(gx), j = Math.floor(gz), u = gx - i, v = gz - j, k = j * N + i;
  return lerp(lerp(arr[k], arr[k + 1], u), lerp(arr[k + N], arr[k + N + 1], u), v);
}
const groundY = (x, z) => sample(heights, x, z);

// ---------- Scene ----------
const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setPixelRatio(Math.min(devicePixelRatio, 1.75));
document.body.prepend(renderer.domElement);
const scene = new THREE.Scene();
scene.fog = new THREE.Fog(0x0b1422, 8, 130);
const camera = new THREE.PerspectiveCamera(62, 1, .1, 3000);
function resize() {
  renderer.setSize(innerWidth, innerHeight);
  camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
}
addEventListener('resize', resize); resize();

const hemi = new THREE.HemisphereLight(0x7d9bd0, 0x1c2620, .9);
const key = new THREE.DirectionalLight(0x9db8ee, .8);
scene.add(hemi, key, key.target);

const skyMat = new THREE.ShaderMaterial({
  side: THREE.BackSide, depthWrite: false, fog: false,
  uniforms: { top: { value: new THREE.Color() }, low: { value: new THREE.Color() }, glow: { value: new THREE.Color() },
    sun: { value: new THREE.Vector3(1, 0, 0) }, amt: { value: 0 } },
  vertexShader: 'varying vec3 d; void main(){ d=position; gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.); }',
  fragmentShader: `varying vec3 d; uniform vec3 top,low,glow,sun; uniform float amt;
    void main(){ vec3 n=normalize(d); float h=max(n.y,0.);
      vec3 c=mix(low,top,pow(h,.55)); float s=max(dot(n,sun),0.);
      c+=glow*amt*(pow(s,5.)*.55*(1.-h)+pow(s,60.)*.7);
      c=mix(c,vec3(1.,.93,.75),smoothstep(.9988,.9993,s)*amt);
      gl_FragColor=vec4(c,1.);
      #include <colorspace_fragment>
    }`,
});
const sky = new THREE.Mesh(new THREE.SphereGeometry(2000, 32, 20), skyMat);
sky.renderOrder = -2; scene.add(sky);

const starPos = [];
for (let i = 0; i < 1100; i++) {
  const a = rnd() * 6.283, y = .06 + rnd() * .94, q = Math.sqrt(1 - y * y);
  starPos.push(Math.cos(a) * q * 1800, y * 1800, Math.sin(a) * q * 1800);
}
const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)),
  new THREE.PointsMaterial({ color: 0xdfe8ff, size: 1.7, sizeAttenuation: false, transparent: true, fog: false, depthWrite: false }));
scene.add(stars);

// Ground
{
  const g = new THREE.PlaneGeometry(SIZE, SIZE, SEG, SEG).rotateX(-Math.PI / 2);
  const p = g.attributes.position, col = new Float32Array(p.count * 3), c = new THREE.Color();
  const dirt = new THREE.Color(0x8a6b48), moss = new THREE.Color(0x3c5530), dark = new THREE.Color(0x2b4029), rock = new THREE.Color(0x6b6a62);
  for (let k = 0; k < p.count; k++) {
    p.setY(k, heights[k]);
    const x = p.getX(k), z = p.getZ(k), n = noise(x * .09 + 40, z * .09) * .5 + .5;
    c.copy(dark).lerp(moss, n).lerp(rock, smooth(95, 145, heights[k]) * .75);
    c.lerp(dirt, 1 - smooth(1.6, 4.2, pathDist[k] + n));
    c.multiplyScalar(.85 + hash(x, z) * .3);
    col.set([c.r, c.g, c.b], k * 3);
  }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.computeVertexNormals();
  scene.add(new THREE.Mesh(g, new THREE.MeshLambertMaterial({ vertexColors: true })));
}

const lam = (color, extra) => new THREE.MeshLambertMaterial({ color, flatShading: true, ...extra });
const M4 = new THREE.Matrix4(), Q = new THREE.Quaternion(), E = new THREE.Euler(), V = new THREE.Vector3(), S = new THREE.Vector3();
function instanced(geo, mat, items) {
  const m = new THREE.InstancedMesh(geo, mat, items.length), c = new THREE.Color();
  items.forEach((t, i) => {
    M4.compose(V.set(t.x, t.y, t.z), Q.setFromEuler(E.set(t.rx || 0, t.ry || 0, t.rz || 0)), S.set(t.sx, t.sy, t.sz));
    m.setMatrixAt(i, M4); if (t.c) m.setColorAt(i, c.set(t.c).multiplyScalar(t.k || 1));
  });
  m.frustumCulled = false; scene.add(m); return m;
}

// Forest, rocks, stepping stones
const treeSpots = [];
{
  const trunks = [], crowns = [], ferns = [], rocks = [], stones = [];
  const greens = [0x35562f, 0x2f4d33, 0x456035, 0x3a5a3c];
  for (let tries = 0; treeSpots.length < CFG.trees && tries < 20000; tries++) {
    const a = rnd() * 6.283, r = 20 + Math.sqrt(rnd()) * 285, x = Math.cos(a) * r, z = Math.sin(a) * r;
    const pd = sample(pathDist, x, z); if (pd < 5.5) continue;
    const y = groundY(x, z), high = smooth(60, 145, y);
    if (rnd() < high * .55) continue;
    const s = lerp(1, .5, high) * (.75 + rnd() * .7), h = 6.5 * s;
    treeSpots.push({ x, z });
    trunks.push({ x, y: y + h / 2 - .4, z, sx: s, sy: h, sz: s, rz: (rnd() - .5) * .16 });
    const g = greens[Math.floor(rnd() * 4)];
    for (let k = 0; k < 2; k++) crowns.push({ x: x + (rnd() - .5) * 2.4 * s, y: y + h + (k ? .9 : -.4) * s, z: z + (rnd() - .5) * 2.4 * s,
      ry: rnd() * 6, sx: (2.7 - k * .7) * s, sy: (1.7 - k * .3) * s, sz: (2.7 - k * .7) * s, c: g, k: .8 + rnd() * .5 });
  }
  for (let i = 0; i < 4200; i++) {
    const p = PATH[Math.floor(rnd() * 900)], a = rnd() * 6.283, r = 3 + rnd() * 16, x = p.x + Math.cos(a) * r, z = p.z + Math.sin(a) * r;
    if (sample(pathDist, x, z) < 2.9 || Math.hypot(x, z) < 13) continue;
    const s = .35 + rnd() * .7;
    if (rnd() < .82) ferns.push({ x, y: groundY(x, z) + .18 * s, z, ry: rnd() * 6, sx: s, sy: s * .7, sz: s, c: greens[Math.floor(rnd() * 4)], k: 1 + rnd() * .5 });
    else rocks.push({ x, y: groundY(x, z), z, rx: rnd() * 3, ry: rnd() * 6, sx: s, sy: s * .7, sz: s * 1.1 });
  }
  for (let d = 4; d < PATH_LEN - 10; d += 1.7) {
    const p = PATH[atDist(d)], x = p.x + (rnd() - .5) * 1.6, z = p.z + (rnd() - .5) * 1.6;
    stones.push({ x, y: groundY(x, z) + .02, z, ry: rnd() * 6, sx: .8 + rnd() * .7, sy: .16, sz: .5 + rnd() * .5, c: 0x8d8778, k: .75 + rnd() * .4 });
  }
  instanced(new THREE.CylinderGeometry(.16, .32, 1, 6), lam(0x54432f), trunks);
  instanced(new THREE.IcosahedronGeometry(1, 1), lam(0xffffff), crowns);
  const blades = [];
  for (let k = 0; k < 9; k++) {
    const a = k / 9 * 6.283, w = .3, r = k % 2 ? 1 : .7, h = k % 2 ? .75 : 1.25;
    blades.push(Math.cos(a - w) * .25, -.3, Math.sin(a - w) * .25, Math.cos(a + w) * .25, -.3, Math.sin(a + w) * .25, Math.cos(a) * r, h, Math.sin(a) * r);
  }
  const fern = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(blades, 3)); fern.computeVertexNormals();
  instanced(fern, lam(0xffffff, { side: THREE.DoubleSide }), ferns);
  instanced(new THREE.DodecahedronGeometry(1), lam(0x6d6b62), rocks);
  instanced(new THREE.CylinderGeometry(.5, .58, 1, 7), lam(0xffffff), stones);
}

// Distant hills and the sea of cloud
{
  const hills = [];
  for (let i = 0; i < 46; i++) {
    const a = i / 46 * 6.283 + rnd() * .2, r = 480 + rnd() * 750, h = 55 + rnd() * 75;
    hills.push({ x: Math.cos(a) * r, y: h / 2 - 25, z: Math.sin(a) * r, ry: rnd() * 6, sx: 90 + rnd() * 130, sy: h, sz: 90 + rnd() * 130 });
  }
  instanced(new THREE.ConeGeometry(1, 1, 9), lam(0x33474a), hills);
}
const cloudMat = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0, depthWrite: false, side: THREE.DoubleSide });
const clouds = new THREE.Mesh(new THREE.CircleGeometry(1900, 48).rotateX(-Math.PI / 2), cloudMat);
clouds.position.y = 24; scene.add(clouds);

// Glow sprite shared by flames
const glowTex = (() => {
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,240,190,1)'); g.addColorStop(.18, 'rgba(255,190,90,.8)'); g.addColorStop(.5, 'rgba(255,120,30,.2)'); g.addColorStop(1, 'rgba(255,90,10,0)');
  x.fillStyle = g; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c);
})();
const glowMat = new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending });
const glow = s => { const o = new THREE.Sprite(glowMat); o.scale.setScalar(s); return o; };
const mesh = (geo, mat, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, mat); m.position.set(x, y, z); return m; };
const flameMat = new THREE.MeshBasicMaterial({ color: 0xffc35c });
const flame = s => { const g = new THREE.Group(); g.add(mesh(new THREE.ConeGeometry(.16 * s, .5 * s, 6), flameMat, 0, .2 * s, 0), glow(2.2 * s)); return g; };

// Side-of-path position: offset metres to the side of path index i
function beside(i, off) {
  const a = PATH[Math.max(0, i - 2)], b = PATH[Math.min(900, i + 2)], l = Math.hypot(b.x - a.x, b.z - a.z) || 1;
  const x = PATH[i].x - (b.z - a.z) / l * off, z = PATH[i].z + (b.x - a.x) / l * off;
  return new THREE.Vector3(x, groundY(x, z), z);
}

// Clay lamps that mark the way
for (let d = 12, k = 0; d < PATH_LEN - 12; d += 21, k++) {
  const g = new THREE.Group(); g.position.copy(beside(atDist(d), k % 2 ? 2.7 : -2.7));
  g.add(mesh(new THREE.CylinderGeometry(.24, .3, .5, 7), lam(0x77726a), 0, .2, 0), mesh(new THREE.CylinderGeometry(.17, .09, .12, 8), lam(0xa5532e), 0, .5, 0));
  const f = flame(.42); f.position.y = .56; g.add(f); scene.add(g);
}

// People
function person(cloth, skin = 0x7a4d30, shawl) {
  const g = new THREE.Group(), sk = lam(skin), cl = lam(cloth);
  const leg = x => { const p = new THREE.Group(); p.position.set(x, .8, 0); p.add(mesh(new THREE.CylinderGeometry(.09, .07, .8, 6), sk, 0, -.4, 0), mesh(new THREE.BoxGeometry(.13, .08, .27), sk, 0, -.76, -.05)); g.add(p); return p; };
  const arm = x => { const p = new THREE.Group(); p.position.set(x, 1.38, 0); p.add(mesh(new THREE.CylinderGeometry(.06, .05, .62, 6), sk, 0, -.3, 0)); g.add(p); return p; };
  const o = { g, l: leg(-.13), r: leg(.13), al: arm(-.3), ar: arm(.3) };
  g.add(mesh(new THREE.CylinderGeometry(.22, .31, .68, 9), cl, 0, .72, 0), mesh(new THREE.CylinderGeometry(.25, .2, .5, 9), shawl ? lam(shawl) : sk, 0, 1.23, 0),
    mesh(new THREE.SphereGeometry(.17, 10, 8), sk, 0, 1.66, 0), mesh(new THREE.SphereGeometry(.18, 9, 7), lam(0x17120f), 0, 1.71, .045), mesh(new THREE.SphereGeometry(.09, 7, 6), lam(0x17120f), 0, 1.72, .22));
  return o;
}

const roofs = []; // hidden when the camera is inside or right behind them
// Rest houses (ambalama) with fire and a pilgrim
const shelters = [.2, .45, .68, .88].map((f, n) => {
  const i = atDist(PATH_LEN * f), pos = beside(i, 5.4), p = PATH[i], g = new THREE.Group();
  pos.y = p.y; g.position.copy(pos); g.lookAt(p.x, pos.y, p.z);
  const wood = lam(0x5b4028), thatch = lam(0x8c7345), stone = lam(0x77736a);
  g.add(mesh(new THREE.BoxGeometry(5, 3.4, 3.6), stone, 0, -1.55, -1.6));
  for (const x of [-2.1, 2.1]) for (const z of [-3, -.2]) g.add(mesh(new THREE.CylinderGeometry(.11, .13, 2.5, 6), wood, x, 1.35, z));
  const roof = mesh(new THREE.ConeGeometry(3.9, 1.8, 4).rotateY(Math.PI / 4), thatch, 0, 3.4, -1.6); roof.scale.z = .8; g.add(roof); roofs.push(roof);
  g.add(mesh(new THREE.BoxGeometry(3.6, .35, .6), wood, 0, .35, -2.8));
  const f1 = flame(1.5); f1.position.set(-1.4, .1, 1.2); g.add(f1, mesh(new THREE.CylinderGeometry(.55, .65, .2, 8), stone, -1.4, .05, 1.2));
  const npc = person([0xe9e2d0, 0xd8c7a0, 0xe6ddd2, 0xcdbb98][n], 0x6f452b, [0xb5653a, 0xe9e2d0, 0x9c3f2c, 0xd9cba8][n]); npc.g.position.set(1.2, .1, 1); npc.g.rotation.y = Math.PI;
  g.add(npc.g); scene.add(g); g.updateMatrixWorld(true);
  return { pos, i, n, fire: f1.getWorldPosition(new THREE.Vector3()), npc: npc.g.getWorldPosition(new THREE.Vector3()) };
});
const fireLight = new THREE.PointLight(0xff9a45, 0, 24, 1.6); scene.add(fireLight);

// Summit: small shrine, lamp and bell
const bellPos = new THREE.Vector3(2.5, CFG.peak, -2.5);
let bellMesh;
{
  const g = new THREE.Group(), stone = lam(0x8b877c), wood = lam(0x5b4028); g.position.set(0, CFG.peak, 0);
  g.add(mesh(new THREE.CylinderGeometry(2, 2.3, .5, 10), stone, -2.2, .1, 0));
  for (const [x, z] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) g.add(mesh(new THREE.CylinderGeometry(.08, .1, 2, 6), wood, -2.2 + x, 1.3, z));
  const top = mesh(new THREE.ConeGeometry(2, 1.1, 4).rotateY(Math.PI / 4), lam(0x9a5a38), -2.2, 2.8, 0); g.add(top); roofs.push(top);
  const f = flame(.8); f.position.set(-2.2, .4, 0); g.add(f);
  g.add(mesh(new THREE.CylinderGeometry(.09, .11, 2.6, 6), wood, 1.7, 1.3, -2.5), mesh(new THREE.CylinderGeometry(.09, .11, 2.6, 6), wood, 3.3, 1.3, -2.5), mesh(new THREE.BoxGeometry(2, .14, .16), wood, 2.5, 2.6, -2.5));
  bellMesh = new THREE.Group(); bellMesh.position.set(2.5, 2.5, -2.5);
  bellMesh.add(mesh(new THREE.CylinderGeometry(.16, .38, .62, 12), new THREE.MeshLambertMaterial({ color: 0xb98a3a }), 0, -.45, 0)); g.add(bellMesh);
  scene.add(g);
}

// Pickups
const pickups = [];
function addPickup(type, f, off) {
  const g = new THREE.Group(); g.position.copy(beside(atDist(PATH_LEN * f), off));
  if (type === 'oil') g.add(mesh(new THREE.SphereGeometry(.24, 8, 7), lam(0xb0592f), 0, .26, 0), mesh(new THREE.CylinderGeometry(.1, .14, .16, 8), lam(0xb0592f), 0, .5, 0));
  else g.add(mesh(new THREE.CylinderGeometry(.42, .42, .05, 9), lam(0x5f8a3d), 0, .1, 0), mesh(new THREE.CylinderGeometry(.24, .24, .1, 9), lam(0x94694a), 0, .17, 0));
  const s = glow(1.5); s.position.y = .4; g.add(s); scene.add(g); pickups.push({ type, g });
}
[.08, .19, .31, .42, .54, .65, .77, .9].forEach((f, k) => addPickup('oil', f, k % 2 ? 1.3 : -1.3));
[.14, .37, .6, .82].forEach((f, k) => addPickup('food', f, k % 2 ? -1.4 : 1.4));

// Player
const hero = person(0xf1ece0); scene.add(hero.g);
hero.ar.rotation.x = 1.75;
const torch = new THREE.Group(); torch.position.set(0, -.6, 0); torch.rotation.x = -1.6;
torch.add(mesh(new THREE.CylinderGeometry(.035, .03, .75, 6), lam(0x4a3420), 0, .25, 0));
const torchFlame = flame(.8); torchFlame.position.y = .62; torch.add(torchFlame); hero.ar.add(torch);
const torchLight = new THREE.PointLight(0xffa552, 0, 34, 1.5); scene.add(torchLight);

// Leopard
const leo = new THREE.Group(); let leoLegs = [];
{
  const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d');
  x.fillStyle = '#c9954a'; x.fillRect(0, 0, 64, 64); x.fillStyle = '#2c1c0e';
  for (let i = 0; i < 46; i++) { x.beginPath(); x.arc(rnd() * 64, rnd() * 64, 1.5 + rnd() * 1.8, 0, 7); x.fill(); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const m = new THREE.MeshLambertMaterial({ map: t });
  const eye = new THREE.MeshBasicMaterial({ color: 0xd8ff8a, fog: false });
  leo.add(mesh(new THREE.CapsuleGeometry(.24, .85, 4, 9).rotateX(Math.PI / 2), m, 0, .68, 0), mesh(new THREE.SphereGeometry(.2, 9, 8), m, 0, .88, -.78));
  const tail = mesh(new THREE.CylinderGeometry(.04, .05, .9, 5), m, 0, .85, .95); tail.rotation.x = 1; leo.add(tail);
  for (const s of [-1, 1]) leo.add(mesh(new THREE.SphereGeometry(.05, 6, 5), eye, s * .08, .93, -.96), mesh(new THREE.ConeGeometry(.06, .1, 5), m, s * .12, 1.07, -.76));
  for (const [a, b] of [[-.15, -.45], [.15, -.45], [-.15, .45], [.15, .45]]) { const l = mesh(new THREE.CylinderGeometry(.06, .05, .6, 5), m, a, .32, b); leo.add(l); leoLegs.push(l); }
  leo.visible = false; scene.add(leo);
}

// Rain
const RN = 900, rainPos = new Float32Array(RN * 6), rainSeed = [];
for (let i = 0; i < RN; i++) rainSeed.push([rnd() * 30 - 15, rnd() * 16, rnd() * 30 - 15]);
const rainGeo = new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(rainPos, 3));
const rainMesh = new THREE.LineSegments(rainGeo, new THREE.LineBasicMaterial({ color: 0x9fb4d4, transparent: true, opacity: 0 }));
rainMesh.frustumCulled = false; scene.add(rainMesh);

// ---------- Sound (made in code, no files) ----------
const snd = { ctx: null };
function initSound() {
  if (snd.ctx) { snd.ctx.resume(); return; }
  const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const c = snd.ctx = new AC(), len = c.sampleRate * 2, buf = c.createBuffer(1, len, c.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  snd.noise = buf;
  const loop = (type, f, q) => {
    const s = c.createBufferSource(); s.buffer = buf; s.loop = true;
    const fl = c.createBiquadFilter(); fl.type = type; fl.frequency.value = f; fl.Q.value = q;
    const g = c.createGain(); g.gain.value = 0; s.connect(fl).connect(g).connect(c.destination); s.start(); return g;
  };
  snd.wind = loop('bandpass', 320, .7); snd.rain = loop('highpass', 1800, .3);
  const o = c.createOscillator(), trem = c.createOscillator(), tg = c.createGain(), g2 = c.createGain();
  o.frequency.value = 4300; trem.type = 'square'; trem.frequency.value = 13; tg.gain.value = .5; g2.gain.value = .5;
  snd.cricket = c.createGain(); snd.cricket.gain.value = 0;
  trem.connect(tg).connect(g2.gain); o.connect(g2).connect(snd.cricket).connect(c.destination); o.start(); trem.start();
}
function thud(freq, vol, dur) {
  const c = snd.ctx; if (!c) return;
  const s = c.createBufferSource(), f = c.createBiquadFilter(), g = c.createGain(), t = c.currentTime;
  s.buffer = snd.noise; f.type = 'lowpass'; f.frequency.value = freq;
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(.001, t + dur);
  s.connect(f).connect(g).connect(c.destination); s.start(t, Math.random()); s.stop(t + dur);
}
function tone(freq, vol, dur, delay = 0) {
  const c = snd.ctx; if (!c) return;
  const o = c.createOscillator(), g = c.createGain(), t = c.currentTime + delay;
  o.frequency.value = freq; g.gain.setValueAtTime(0, t); g.gain.linearRampToValueAtTime(vol, t + .008); g.gain.exponentialRampToValueAtTime(.0005, t + dur);
  o.connect(g).connect(c.destination); o.start(t); o.stop(t + dur);
}
const ringBell = () => [[392, .22, 6], [784, .1, 4], [1090, .08, 3], [1610, .05, 2], [2150, .03, 1.2]].forEach(a => tone(...a));

// ---------- Text ----------
let lang = store.get('np_lang') === 'si' ? 'si' : 'en', T = STRINGS[lang];
const isTouch = matchMedia('(pointer: coarse)').matches;
function applyLang() {
  T = STRINGS[lang]; document.documentElement.lang = lang;
  document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T[e.dataset.t]; });
  $('lang').textContent = T.otherLang;
  $('keys').replaceChildren(...(isTouch ? T.touchKeys : T.keys).flatMap(([k, v]) => {
    const a = document.createElement('dt'), b = document.createElement('dd'); a.textContent = k; b.textContent = v; return [a, b];
  }));
}
$('lang').onclick = () => { lang = lang === 'en' ? 'si' : 'en'; store.set('np_lang', lang); applyLang(); };
applyLang();
let msgLeft = 0;
function say(text, secs = 4.5) { $('msg').textContent = text; $('msg').classList.add('on'); msgLeft = secs; }

// ---------- Input ----------
const keys = {}, stick = { x: 0, y: 0 };
let dragId = null, dragX = 0, dragY = 0, wasLocked = false, runTouch = false;
addEventListener('keydown', e => {
  if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code) && G.mode === 'play') e.preventDefault();
  if (e.repeat) return; keys[e.code] = true;
  if (G.mode === 'play') { if (e.code === 'KeyE') use(); if (e.code === 'KeyF') toggleTorch(); if (e.code === 'Escape' || e.code === 'KeyP') setPause(true); }
  else if (G.mode === 'pause' && e.code === 'KeyP') setPause(false);
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (G.mode === 'play') setPause(true); });
const cv = renderer.domElement;
function look(dx, dy) { G.yaw -= dx * .0026; G.pitch = clamp(G.pitch + dy * .0022, -.45, 1.15); }
function lock() { if (isTouch || !cv.requestPointerLock) return; try { const p = cv.requestPointerLock(); if (p && p.catch) p.catch(() => {}); } catch { /* drag still works */ } }
cv.addEventListener('pointerdown', e => { if (G.mode !== 'play') return; if (!isTouch && !document.pointerLockElement) lock(); dragId = e.pointerId; dragX = e.clientX; dragY = e.clientY; });
addEventListener('pointermove', e => {
  if (G.mode !== 'play') return;
  if (document.pointerLockElement === cv) look(e.movementX, e.movementY);
  else if (e.pointerId === dragId) { const m = isTouch ? 2 : 1; look((e.clientX - dragX) * m, (e.clientY - dragY) * m); dragX = e.clientX; dragY = e.clientY; }
});
const endDrag = e => { if (e.pointerId === dragId) dragId = null; };
addEventListener('pointerup', endDrag); addEventListener('pointercancel', endDrag);
document.addEventListener('pointerlockchange', () => {
  const now = document.pointerLockElement === cv;
  if (wasLocked && !now && G.mode === 'play') setPause(true);
  wasLocked = now;
});
{
  const st = $('stick'), kn = $('knob');
  const mv = e => { const b = st.getBoundingClientRect(); let x = (e.clientX - b.left - 60) / 45, y = (e.clientY - b.top - 60) / 45; const l = Math.hypot(x, y); if (l > 1) { x /= l; y /= l; } stick.x = x; stick.y = y; kn.style.transform = `translate(${x * 40}px,${y * 40}px)`; };
  const up = () => { stick.x = stick.y = 0; kn.style.transform = ''; };
  st.addEventListener('pointerdown', e => { st.setPointerCapture(e.pointerId); mv(e); });
  st.addEventListener('pointermove', e => { if (st.hasPointerCapture(e.pointerId)) mv(e); });
  st.addEventListener('pointerup', up); st.addEventListener('pointercancel', up);
  $('tUse').onclick = () => use(); $('tTorch').onclick = () => toggleTorch();
  $('tRun').onclick = () => { runTouch = !runTouch; $('tRun').style.outline = runTouch ? '2px solid #f2a541' : ''; };
}

// ---------- Game state ----------
const G = { mode: 'menu', yaw: 0, pitch: .25 };
const P = { x: 0, z: 0, y: 0, face: 0, phase: 0, speed: 0 };
let prevRain = false, near = { i: 0, dist: 0 }, action = null, clock = 0;
function reset() {
  const s = atDist(5), a = PATH[s], b = PATH[s + 12];
  P.x = a.x; P.z = a.z; P.y = groundY(a.x, a.z); P.speed = 0; P.phase = 0;
  G.yaw = Math.atan2(-(b.x - a.x), -(b.z - a.z)); P.face = G.yaw; G.pitch = .22;
  Object.assign(G, { t: 0, stamina: 100, warmth: 100, oil: 100, lit: true, tired: false, off: 0, dark: 0, rainAmt: 0, leoState: 'away', leoT: 0, leoCool: 0,
    bell: 0, endT: 0, won: false, atTop: false, hurt: 0, warned: {}, fireSaid: -1 });
  leo.visible = false; prevRain = false; pickups.forEach(p => { p.g.visible = true; });
  near = nearest(P.x, P.z);
}
function begin() {
  initSound(); reset(); G.mode = 'play';
  for (const id of ['menu', 'pause', 'end']) $(id).hidden = true;
  $('hud').hidden = false; $('touch').hidden = !isTouch;
  if (document.activeElement) document.activeElement.blur();
  say(T.begin, 6); lock();
}
function setPause(on) {
  G.mode = on ? 'pause' : 'play'; $('pause').hidden = !on;
  if (on) { if (document.pointerLockElement) document.exitPointerLock(); if (snd.ctx) snd.ctx.suspend(); $('resume').focus(); }
  else { if (snd.ctx) snd.ctx.resume(); $('resume').blur(); lock(); }
}
$('start').onclick = begin; $('resume').onclick = () => setPause(false);
document.querySelectorAll('.again').forEach(b => { b.onclick = begin; });

function toggleTorch() {
  if (G.oil <= 0) { say(T.torchNone); return; }
  G.lit = !G.lit; thud(G.lit ? 1400 : 500, .2, .25);
}
function use() {
  if (!action || G.mode !== 'play') return;
  if (action.kind === 'talk') { say(T.talks[action.n], 6); tone(330, .05, .3); }
  else { G.mode = 'bell'; G.won = G.t <= CFG.nightSeconds; G.endT = 0; G.bell = 1; ringBell(); action = null; $('prompt').hidden = true; $('hud').hidden = true; $('touch').hidden = true; }
}
function finish(kind) {
  G.mode = 'end'; if (document.pointerLockElement) document.exitPointerLock();
  $('hud').hidden = true; $('touch').hidden = true; $('end').hidden = false;
  $('endTitle').textContent = T[kind + 'Title']; $('endText').textContent = T[kind + 'Text'];
  let best = +store.get('np_best') || 0;
  if (kind !== 'lose' && (!best || G.t < best)) { best = G.t; store.set('np_best', String(best)); }
  $('endStats').textContent = T.stats(fmt(G.t), best ? fmt(best) : '');
  document.querySelector('#end .again').focus();
}
const once = (k, text) => { if (!G.warned[k]) { G.warned[k] = true; say(text, 5.5); } };

// ---------- Update ----------
function update(dt) {
  G.t += dt;
  // Movement
  let ix = (keys.KeyD || keys.ArrowRight ? 1 : 0) - (keys.KeyA || keys.ArrowLeft ? 1 : 0) + stick.x;
  let iz = (keys.KeyS || keys.ArrowDown ? 1 : 0) - (keys.KeyW || keys.ArrowUp ? 1 : 0) + stick.y;
  const il = Math.hypot(ix, iz), moving = il > .12; if (il > 1) { ix /= il; iz /= il; }
  const sn = Math.sin(G.yaw), cs = Math.cos(G.yaw), dx = ix * cs + iz * sn, dz = -ix * sn + iz * cs;
  if (G.stamina <= 0) G.tired = true; if (G.stamina > 25) G.tired = false;
  const running = moving && !G.tired && (keys.ShiftLeft || keys.ShiftRight || runTouch);
  const offPath = near.dist > 6 && Math.hypot(P.x, P.z) > 14;
  let sp = moving ? (running ? CFG.run : CFG.walk) * Math.min(1, il) : 0, grade = 0;
  if (moving) { const L = Math.hypot(dx, dz) || 1; grade = (groundY(P.x + dx / L * 1.5, P.z + dz / L * 1.5) - P.y) / 1.5; }
  sp *= 1 - clamp(grade * .55, -.1, .7);
  if (offPath) sp *= CFG.junglePenalty; if (G.tired) sp *= .6;
  P.speed = lerp(P.speed, sp, 1 - Math.exp(-10 * dt));
  if (moving) {
    const L = Math.hypot(dx, dz) || 1; let nx = P.x + dx / L * P.speed * dt, nz = P.z + dz / L * P.speed * dt;
    for (const t of treeSpots) { const ax = nx - t.x, az = nz - t.z, q = ax * ax + az * az; if (q < .42 && q > 1e-6) { const l = Math.sqrt(q); nx = t.x + ax / l * .65; nz = t.z + az / l * .65; } }
    P.x = clamp(nx, -300, 300); P.z = clamp(nz, -300, 300);
    const want = Math.atan2(-dx, -dz); P.face += Math.atan2(Math.sin(want - P.face), Math.cos(want - P.face)) * (1 - Math.exp(-12 * dt));
    const before = Math.floor(P.phase / Math.PI); P.phase += P.speed * dt * 1.9;
    if (Math.floor(P.phase / Math.PI) !== before) thud(offPath ? 900 : 420, .12, .11);
  }
  P.y = lerp(P.y, groundY(P.x, P.z), 1 - Math.exp(-18 * dt));
  near = nearest(P.x, P.z);

  // Stamina
  let ds = running ? -11 : moving ? 3 : 11;
  if (offPath && moving && grade > .3) ds = -10;
  G.stamina = clamp(G.stamina + ds * dt, 0, 100);

  // Rain, torch, warmth
  const raining = CFG.rain.some(([a, b]) => G.t > a && G.t < b);
  if (raining !== prevRain) { say(raining ? T.rain : T.rainEnd, 5); prevRain = raining; }
  G.rainAmt = lerp(G.rainAmt, raining ? 1 : 0, 1 - Math.exp(-.8 * dt));
  if (G.lit) { G.oil = Math.max(0, G.oil - CFG.torchBurn * (raining ? 1.8 : 1) * dt); if (G.oil <= 0) { G.lit = false; say(T.torchOut, 6); } }
  const sh = shelters.reduce((a, b) => (Math.hypot(b.pos.x - P.x, b.pos.z - P.z) < Math.hypot(a.pos.x - P.x, a.pos.z - P.z) ? b : a));
  const shD = Math.hypot(sh.pos.x - P.x, sh.pos.z - P.z);
  if (shD < 7) {
    G.warmth = Math.min(100, G.warmth + 16 * dt);
    if (G.oil < 50) { G.oil = 50; G.lit = true; }
    if (G.fireSaid !== sh.n) { G.fireSaid = sh.n; say(T.fire); }
  } else G.warmth -= CFG.coldRate * (1 + P.y / CFG.peak) * (raining ? 2.2 : 1) * (G.lit ? .6 : 1.5) * dt;
  if (G.warmth < 25) once('cold', T.cold); else if (G.warmth > 60) G.warned.cold = false;
  if (G.warmth <= 0) { G.warmth = 0; finish('lose'); return; }

  // Pickups
  for (const p of pickups) if (p.g.visible && Math.hypot(p.g.position.x - P.x, p.g.position.z - P.z) < 1.7) {
    p.g.visible = false; tone(520, .07, .25); tone(780, .07, .35, .1);
    if (p.type === 'oil') { G.oil = Math.min(100, G.oil + 45); G.lit = true; say(T.oil); } else { G.stamina = 100; G.warmth = Math.min(100, G.warmth + 10); say(T.food); }
  }

  // Danger
  G.off = offPath ? G.off + dt : 0; G.dark = G.lit ? 0 : G.dark + dt; G.leoCool -= dt;
  if (G.off > 2) once('off', T.offPath);
  updateLeopard(dt, offPath, shD < 9 || Math.hypot(P.x, P.z) < 16);

  // Actions
  action = null; G.atTop = Math.hypot(P.x, P.z) < 11 && P.y > CFG.peak - 6;
  if (G.atTop) once('summit', T.summit);
  if (Math.hypot(P.x - bellPos.x, P.z - bellPos.z) < 3.2 && G.atTop) action = { kind: 'bell' };
  else if (Math.hypot(sh.npc.x - P.x, sh.npc.z - P.z) < 3.8) action = { kind: 'talk', n: sh.n };
  if (G.t > CFG.nightSeconds) once('late', T.late);
}

function updateLeopard(dt, offPath, safe) {
  if (G.leoState === 'away') {
    if (!safe && G.leoCool <= 0 && (G.off > 9 || G.dark > 9)) {
      const a = G.yaw + Math.PI + (Math.random() - .5) * 2; leo.position.set(P.x - Math.sin(a) * 32, 0, P.z - Math.cos(a) * 32);
      G.leoState = 'stalk'; G.leoT = 0; leo.visible = true; say(T.leopard, 5.5); thud(160, .7, 1.1);
    }
    return;
  }
  G.leoT += dt;
  const dx = P.x - leo.position.x, dz = P.z - leo.position.z, d = Math.hypot(dx, dz) || 1;
  let vx = 0, vz = 0;
  if (G.leoState === 'stalk') {
    if (safe || (G.lit && !offPath)) { G.leoState = 'flee'; G.leoT = 0; }
    else {
      const hunt = !G.lit || G.leoT > 14, sp = hunt ? 6.4 : d > 13 ? 4.5 : 0; vx = dx / d * sp; vz = dz / d * sp;
      if (d < 1.5) { G.warmth = Math.max(1, G.warmth - 28); G.stamina = Math.max(5, G.stamina - 45); G.hurt = 1; say(T.bite, 5.5); thud(260, .9, .7); G.leoState = 'flee'; G.leoT = 0; }
    }
  } else { vx = -dx / d * 9; vz = -dz / d * 9; if (G.leoT > 4) { G.leoState = 'away'; G.leoCool = 14; leo.visible = false; } }
  leo.position.x += vx * dt; leo.position.z += vz * dt; leo.position.y = groundY(leo.position.x, leo.position.z);
  const fx = vx || dx, fz = vz || dz; leo.rotation.y = Math.atan2(-fx, -fz);
  const sp = Math.hypot(vx, vz); leoLegs.forEach((l, i) => { l.rotation.x = sp ? Math.sin(G.leoT * sp * 2 + (i % 3 ? Math.PI : 0)) * .6 : 0; });
}

// ---------- Look of the sky and light ----------
const C = h => new THREE.Color(h);
const SKY = { nTop: C(0x060c1c), nLow: C(0x16243b), dTop: C(0x35588f), dLow: C(0xe9a070), gl: C(0xff9a4a), day: C(0xf0b98c), moon: C(0x9db8ee), sun: C(0xffc58a), hemiN: C(0x7d9bd0), hemiD: C(0xe2cfc4), cloudN: C(0x3a4a66), cloudD: C(0xf6d6c0) };
function lighting(night) { // night: 0 at start, 1 at sunrise, up to 1.3 after
  const dawn = smooth(.72, 1.06, night), sunUp = smooth(.95, 1.2, night);
  skyMat.uniforms.top.value.copy(SKY.nTop).lerp(SKY.dTop, dawn); skyMat.uniforms.low.value.copy(SKY.nLow).lerp(SKY.dLow, dawn);
  skyMat.uniforms.glow.value.copy(SKY.gl); skyMat.uniforms.amt.value = smooth(.78, 1.05, night);
  const el = lerp(-.12, .16, smooth(.9, 1.25, night)); skyMat.uniforms.sun.value.set(Math.cos(el), Math.sin(el), .12).normalize();
  stars.material.opacity = 1 - smooth(.7, .95, night); stars.visible = stars.material.opacity > .01;
  const wet = G.mode === 'menu' ? 0 : G.rainAmt || 0; stars.material.opacity *= 1 - wet;
  scene.fog.color.copy(skyMat.uniforms.low.value).multiplyScalar(lerp(.75, 1, dawn));
  const high = smooth(20, 140, camera.position.y);
  scene.fog.near = lerp(6, 90, dawn); scene.fog.far = lerp(lerp(105, 170, high), 1500, dawn * dawn) * (1 - wet * .3);
  key.position.set(camera.position.x + lerp(-60, 100, sunUp), camera.position.y + lerp(110, 32, sunUp), camera.position.z + 40);
  key.target.position.copy(camera.position);
  key.color.copy(SKY.moon).lerp(SKY.sun, dawn); key.intensity = lerp(1.15, 2.7, sunUp);
  hemi.color.copy(SKY.hemiN).lerp(SKY.hemiD, dawn); hemi.intensity = lerp(1.15, 1.7, dawn);
  cloudMat.color.copy(SKY.cloudN).lerp(SKY.cloudD, dawn); cloudMat.opacity = smooth(50, 95, camera.position.y) * lerp(.35, .9, dawn);
  sky.position.copy(camera.position); stars.position.copy(camera.position);
}

const camPos = new THREE.Vector3(), camAt = new THREE.Vector3();
function draw(dt) {
  clock += dt;
  const flick = .88 + Math.sin(clock * 11) * .05 + Math.sin(clock * 23.7) * .05;
  // Hero pose
  hero.g.position.set(P.x, P.y, P.z); hero.g.rotation.y = P.face;
  const sw = Math.sin(P.phase) * clamp(P.speed / 5) * .65;
  hero.l.rotation.x = sw; hero.r.rotation.x = -sw; hero.al.rotation.x = -sw * .8;
  if (G.mode === 'play') P.speed *= Math.exp(-1 * dt);
  torchFlame.visible = !!G.lit; torchFlame.scale.setScalar(flick * lerp(.6, 1, clamp((G.oil || 0) / 40)));
  torchLight.position.set(P.x + Math.cos(P.face) * .7 + Math.sin(P.face) * .7, P.y + 2.4, P.z - Math.sin(P.face) * .7 + Math.cos(P.face) * .7);
  torchLight.intensity = G.lit ? 26 * flick * lerp(.55, 1, clamp(G.oil / 40)) : 0;
  let fs = null, fd = 45; for (const s of shelters) { const d = s.fire.distanceTo(hero.g.position); if (d < fd) { fd = d; fs = s; } }
  if (fs) fireLight.position.copy(fs.fire).add(V.set(0, 1, 0)); fireLight.intensity = fs ? 30 * flick : 0;

  // Bell and ending
  let night = (G.t || 0) / CFG.nightSeconds;
  if (G.bell > 0) { bellMesh.rotation.z = Math.sin(clock * 6) * .5 * G.bell; G.bell = Math.max(0, G.bell - dt * .16); }
  if (G.mode === 'bell') {
    G.endT += dt; const from = Math.min(night, 1.25); night = lerp(from, 1.25, smooth(.5, 8, G.endT)); G.endNight = night;
    G.yaw += Math.atan2(Math.sin(-Math.PI / 2 - .3 - G.yaw), Math.cos(-Math.PI / 2 - .3 - G.yaw)) * (1 - Math.exp(-1.2 * dt)); G.pitch = lerp(G.pitch, .1, 1 - Math.exp(-1.2 * dt));
    if (G.endT > 9) finish(G.won ? 'win' : 'late');
  } else if (G.mode === 'end' && G.warmth > 0) night = G.endNight;
  else night = Math.min(night, 1.25);

  // Camera
  if (G.mode === 'menu') { const a = clock * .03 + 1, r = 60; camera.position.set(Math.cos(a) * r, 150, Math.sin(a) * r); camera.lookAt(0, 140, 0); lighting(.86); }
  else {
    const dist = G.mode === 'bell' || G.mode === 'end' ? 7 : 5.2, cp = Math.cos(G.pitch);
    camAt.set(P.x, P.y + 1.75, P.z);
    camAt.x += Math.cos(G.yaw) * .5; camAt.z -= Math.sin(G.yaw) * .5;
    camPos.set(camAt.x + Math.sin(G.yaw) * cp * dist, camAt.y + Math.sin(G.pitch) * dist, camAt.z + Math.cos(G.yaw) * cp * dist);
    camPos.y = Math.max(camPos.y, groundY(camPos.x, camPos.z) + .6);
    camera.position.copy(camPos); camera.lookAt(camAt); lighting(night);
    for (const r of roofs) r.visible = r.getWorldPosition(V).distanceTo(camera.position) > 5.5;
  }

  // Rain streaks
  const ra = G.mode === 'menu' ? 0 : G.rainAmt || 0; rainMesh.visible = ra > .02; rainMesh.material.opacity = ra * .4;
  if (rainMesh.visible) {
    for (let i = 0; i < RN; i++) { const s = rainSeed[i], y = ((s[1] - clock * 19) % 16 + 16) % 16 - 6, k = i * 6; rainPos[k] = rainPos[k + 3] = s[0]; rainPos[k + 1] = y; rainPos[k + 4] = y + .55; rainPos[k + 2] = rainPos[k + 5] = s[2]; }
    rainGeo.attributes.position.needsUpdate = true; rainMesh.position.copy(camera.position);
  }
  if (snd.ctx) { const h = clamp(P.y / CFG.peak); snd.wind.gain.value = .05 + h * .16; snd.rain.gain.value = ra * .09; snd.cricket.gain.value = .007 * (1 - h * .8) * (1 - ra); }

  // HUD
  G.hurt = Math.max(0, (G.hurt || 0) - dt * .6); $('hurt').style.opacity = G.hurt;
  if (G.mode === 'play') {
    for (const [k, v] of [['Stamina', G.stamina], ['Warmth', G.warmth], ['Torch', G.oil]]) { $('b' + k).style.width = v + '%'; $('m' + k).classList.toggle('low', v < 25); }
    const min = lerp(CFG.clockStart, CFG.sunrise, G.t / CFG.nightSeconds);
    $('clock').textContent = fmt(min); $('alt').textContent = `${Math.round(lerp(CFG.altLow, CFG.altHigh, clamp(P.y / CFG.peak)))} ${T.alt}`;
    $('left').textContent = `${Math.max(0, Math.round(PATH_LEN - near.p.d))} ${T.left}`;
    $('prompt').hidden = !action; if (action) $('prompt').textContent = (isTouch ? '' : 'E: ') + T[action.kind];
    if (msgLeft > 0 && (msgLeft -= dt) <= 0) $('msg').classList.remove('on');
  }
  renderer.render(scene, camera);
}

let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame);
  const dt = Math.min(.05, Math.max(0, (now - last) / 1000)); last = now;
  if (G.mode === 'play') update(dt);
  if (G.mode !== 'pause') draw(dt);
}
reset(); G.mode = 'menu';
requestAnimationFrame(frame);

// For testing from the browser console
window.game = { leo, G, P, PATH, CFG, shelters, keys, update, nearest, use, renderer, get action() { return action; } };
})();
