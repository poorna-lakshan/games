'use strict';
// The dome theatre and the sky shown on it.
(() => {
const V3 = THREE.Vector3, M4 = new THREE.Matrix4(), a = PL.astro, R = 20, clamp = THREE.MathUtils.clamp;
const NOISE = 'float h(vec2 p){return fract(sin(dot(p,vec2(12.9898,78.233)))*43758.5453);}';
const texture = (k, colour = true) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new THREE.Texture(i); if (colour) t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.needsUpdate = true; ok(t); }; i.onerror = no; i.src = PL.TEX[k]; });
// Star colour from its colour index (blue-white to orange).
function starColour(bv) { const t = 4600 * (1 / (0.92 * bv + 1.7) + 1 / (0.92 * bv + 0.62)), x = t / 100, c = v => clamp(v / 255, 0, 1); const r = x <= 66 ? 255 : 329.7 * Math.pow(x - 60, -0.1332), g = x <= 66 ? 99.47 * Math.log(x) - 161.1 : 288.1 * Math.pow(x - 60, -0.0755), b = x >= 66 ? 255 : x <= 19 ? 0 : 138.5 * Math.log(x - 10) - 305; return [c(r), c(g), c(b)]; }
const HORIZON = 'uniform float cut;varying float up;'; // cut = 1 hides what is below the horizon

function starPoints(size) {
  const n = PL.STARS.length, p = new Float32Array(n * 3), c = new Float32Array(n * 3), m = new Float32Array(n); PL.STARS.forEach((s, i) => { p.set(a.dir(s[0], s[1]).map(x => x * size), i * 3); c.set(starColour(s[3]), i * 3); m[i] = s[2]; });
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(p, 3)); g.setAttribute('color', new THREE.BufferAttribute(c, 3)); g.setAttribute('mag', new THREE.BufferAttribute(m, 1));
  const mat = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { px: { value: 1 }, t: { value: 0 }, dim: { value: 1 }, cut: { value: 1 } },
    vertexShader: `${HORIZON}uniform float px,t;attribute vec3 color;attribute float mag;varying vec3 c;varying float b;${NOISE}void main(){vec4 w=modelMatrix*vec4(position,1.);up=normalize(w.xyz).y;float e=pow(2.512,-mag*.5);float s=(2.5+15.*e/(1.+.2*e))*px;float tw=1.-.3*(1.-clamp(up,0.,1.))*sin(t*(5.+4.*h(position.xy))+h(position.yz)*60.)*cut;b=clamp(1.25-mag*.13,.36,1.)*tw;c=mix(vec3(1.),color,1.35);gl_PointSize=s;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${HORIZON}uniform float dim;varying vec3 c;varying float b;void main(){float d=length(gl_PointCoord-.5)*2.;float k=smoothstep(.42,.1,d)+.42*pow(max(0.,1.-d),2.6);k*=mix(1.,smoothstep(.0,.14,up),cut);gl_FragColor=vec4(mix(c,vec3(1.),smoothstep(.35,0.,d)*.75),k*b*dim);}` });
  const o = new THREE.Points(g, mat); o.frustumCulled = false; return o;
}
function milkyWay(tex, size) {
  const mat = new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { map: { value: tex }, dim: { value: 1 }, cut: { value: 1 } },
    vertexShader: `${HORIZON}varying vec3 d;void main(){d=position;vec4 w=modelMatrix*vec4(position,1.);up=normalize(w.xyz).y;gl_Position=projectionMatrix*viewMatrix*w;}`,
    fragmentShader: `${HORIZON}uniform sampler2D map;uniform float dim;varying vec3 d;void main(){vec3 n=normalize(d);vec2 uv=vec2(fract(.5-atan(n.y,n.x)/6.2831853),.5+asin(clamp(n.z,-1.,1.))/3.1415927);vec3 c=textureLod(map,uv,0.).rgb;float g=dot(c,vec3(.333));c=max(mix(vec3(g),c,1.35)-.1,0.)*1.05;gl_FragColor=vec4(c*mix(1.,smoothstep(0.,.2,up),cut),dim);}` });
  tex.wrapS = THREE.RepeatWrapping; tex.generateMipmaps = false; tex.minFilter = THREE.LinearFilter; const o = new THREE.Mesh(new THREE.SphereGeometry(size, 64, 40), mat); o.frustumCulled = false; return o;
}
function lineSet(ids, size, colour, opacity) {
  const p = []; for (const id of ids) { const q = a.linePoints(id); for (let i = 0; i < q.length; i += 7) for (let k = 0; k < 6; k++) for (const v of [q[i + k], q[i + k + 1]]) p.push(...v.map(x => x * size)); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3));
  const m = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { c: { value: new THREE.Color(colour) }, o: { value: opacity }, cut: { value: 1 } }, vertexShader: `${HORIZON}void main(){vec4 w=modelMatrix*vec4(position,1.);up=normalize(w.xyz).y;gl_Position=projectionMatrix*viewMatrix*w;}`, fragmentShader: `${HORIZON}uniform vec3 c;uniform float o;void main(){gl_FragColor=vec4(c,o*mix(1.,smoothstep(0.,.1,up),cut));}` });
  const o = new THREE.LineSegments(g, m); o.frustumCulled = false; return o;
}
const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d'), q = g.createRadialGradient(64, 64, 0, 64, 64, 64); q.addColorStop(0, '#fff'); q.addColorStop(0.14, 'rgba(255,255,255,.95)'); q.addColorStop(0.24, 'rgba(255,255,255,.3)'); q.addColorStop(0.5, 'rgba(255,255,255,.07)'); q.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); return new THREE.CanvasTexture(c); })();
const TINT = { Mercury: 0xe8dccb, Venus: 0xfff6dd, Mars: 0xff9a63, Jupiter: 0xffe9c9, Saturn: 0xf6dda0, Sun: 0xfff1c4 };

// ---------- The Moon and planets as real discs ----------
// Turns the relief map into a surface direction on a round body.
const BUMP = 'vec3 bump(vec3 n,vec3 m){vec3 T=normalize(vec3(n.z,0.,-n.x)+1e-5),B=cross(n,T);m=m*2.-1.;return normalize(T*m.x+B*m.y+n*m.z);}';
const DISC = { Mercury: [2440, 'mercury'], Venus: [6052, 'venus_atmosphere'], Mars: [3396, 'mars'], Jupiter: [71492, 'jupiter', 0.0649], Saturn: [60268, 'saturn', 0.098], Moon: [1737.4, 'moon'] }, AU = 149597870.7;
function discMat(map, relief) { return new THREE.ShaderMaterial({ transparent: true, defines: relief ? { RELIEF: 1 } : {}, uniforms: { map: { value: map }, rel: { value: relief || null }, l: { value: new V3(1, 0, 0) }, e: { value: new V3(1, 0, 0) }, dim: { value: 1 } }, vertexShader: 'varying vec2 u;varying vec3 n;void main(){u=uv;n=normal;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
  fragmentShader: `uniform sampler2D map,rel;uniform vec3 l,e;uniform float dim;varying vec2 u;varying vec3 n;${BUMP}void main(){vec3 N=normalize(n);float m0=dot(N,l),mu=max(dot(N,e),.02);vec3 c=texture2D(map,u).rgb;
#ifdef RELIEF
vec3 b=bump(N,texture2D(rel,u).rgb);float d=max(dot(b,l),0.)*smoothstep(-.03,.04,m0),k=mix(d,2.*d/(d+mu+.02),.6)*1.35;vec3 o=c*k+c*vec3(.011,.014,.02);
#else
float d=max(m0,0.),k=pow(d,.85)*1.25*mix(.72,1.,pow(mu,.5));vec3 o=c*k;
#endif
gl_FragColor=vec4(o,mix(clamp(k*.8,0.,1.),1.,dim));\n#include <colorspace_fragment>\n}` }); }

class Sky {
  async build(renderer) {
    this.r = renderer; const s = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(60, 1, 0.05, 100); this.yaw = 1.5; this.pitch = 0.5; this.fov = 62; this.t = 0; this.home = 1; this.room = await PL.room(s, renderer); this.show = { lines: true, names: true, milky: true };
    const mat = this.back = new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: { sun: { value: new V3(0, -1, 0) }, seams: { value: 1 } }, vertexShader: 'varying vec3 d;void main(){d=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}',
      fragmentShader: `${NOISE}uniform vec3 sun;uniform float seams;varying vec3 d;void main(){vec3 n=normalize(d);float u=max(n.y,0.);float day=smoothstep(-.1,.22,sun.y),tw=smoothstep(-.31,-.02,sun.y)*(1.-smoothstep(.05,.3,sun.y));vec3 c=mix(vec3(.0045,.006,.013),vec3(.0007,.0011,.0035),pow(u,.45));c=mix(c,mix(vec3(.55,.72,.9),vec3(.1,.27,.62),pow(u,.55)),day);float k=pow(max(dot(normalize(vec3(n.x,.0,n.z)+1e-4),normalize(vec3(sun.x,.0,sun.z)+1e-4))*.5+.5,0.),3.);c+=tw*(vec3(1.,.42,.14)*exp(-u*7.)*(.12+.88*k)+vec3(.12,.16,.34)*exp(-u*2.))*.75;float az=atan(n.x,n.z)*7.6394,el=asin(clamp(n.y,-1.,1.))*7.6394;float g=max(smoothstep(.02,.0,abs(fract(az)-.5)*min(1.,cos(el/7.6394)*1.5)),smoothstep(.02,.0,abs(fract(el)-.5)));c+=g*.012*seams;c+=vec3(.02,.017,.016)*exp(-u*9.)*(1.-day);c+=(h(gl_FragCoord.xy)-.5)/900.;gl_FragColor=vec4(c,1.);\n#include <colorspace_fragment>\n}` });
    const dome = new THREE.Mesh(new THREE.SphereGeometry(R, 96, 40, 0, Math.PI * 2, 0, Math.PI / 2 + 0.01), mat); dome.renderOrder = -5; s.add(dome);
    const g = this.stars = new THREE.Group(); g.matrixAutoUpdate = false; s.add(g); const [mw, moon, relief] = await Promise.all([texture('mw', false), texture('moon'), texture('moon_n', false)]); this.milky = milkyWay(mw, R - 0.1); this.points = starPoints(R - 0.3); this.lines = lineSet(PL.CONS.filter(c => c.id.length === 3 || c.id === 'Ser1').map(c => c.id), R - 0.4, 0x6fa3c9, 0.42); g.add(this.milky, this.points, this.lines); this.mark = null;
    this.sprites = {}; for (const n in TINT) { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: TINT[n], transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); g.add(o); this.sprites[n] = o; }
    this.discs = {}; this.kept = {}; for (const n in DISC) { const D = DISC[n], t = n === 'Moon' ? moon : await texture(D[1]), o = new THREE.Mesh(new THREE.SphereGeometry(1, 128, 96), discMat(t, n === 'Moon' ? relief : null)); o.renderOrder = 3; g.add(o); this.discs[n] = o; } this.moon = this.discs.Moon;
    { const t = await texture('ring'), q = new THREE.RingGeometry(1.24, 2.27, 180, 1), p = q.attributes.position; for (let i = 0; i < p.count; i++) q.attributes.uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) - 1.24) / 1.03, 0.5); this.ring = new THREE.Mesh(q.rotateX(-Math.PI / 2), new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { map: { value: t }, l: { value: new V3() } }, vertexShader: 'varying vec2 u;varying vec3 p;void main(){u=uv;p=position;gl_Position=projectionMatrix*modelViewMatrix*vec4(position,1.);}', fragmentShader: 'uniform sampler2D map;uniform vec3 l;varying vec2 u;varying vec3 p;void main(){vec4 c=texture2D(map,vec2(u.x,.5));float a=dot(p,l),k=a<0.&&length(p-l*a)<.98?.05:1.;gl_FragColor=vec4(c.rgb*1.1*k,c.a);\n#include <colorspace_fragment>\n}' })); this.ring.renderOrder = 4; g.add(this.ring); }
    this.halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xbfd0ea, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })); g.add(this.halo);
    this.jm = ['Io', 'Europa', 'Ganymede', 'Callisto'].map(name => { const o = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xfff3dc, transparent: true, depthWrite: false, toneMapped: false })); g.add(o); return { name, o, v: [0, 0, 1] }; }); this.scoped = null; this.fovTo = null;
    this.setTime(a.tonight());
  }
  setTime(d) {
    this.date = d; const M = this.M = a.turn(d); this.stars.matrix.set(...M[0], 0, ...M[1], 0, ...M[2], 0, 0, 0, 0, 1); this.stars.matrixWorldNeedsUpdate = true; this.bodies = a.bodies(d); const B = Object.fromEntries(this.bodies.map(b => [b.name, b]));
    for (const n in this.sprites) { const o = this.sprites[n], b = B[n]; o.position.set(...b.v).multiplyScalar(R - 0.6); o.userData = { s: n === 'Sun' ? 3.6 : clamp(0.95 - b.mag * 0.13, 0.55, 1.6), up: a.place(M, b.v).alt > -0.5 }; }
    const s = B.Sun, sun = new V3(...s.v).multiplyScalar(s.au), A = window.Astronomy;
    for (const n in this.discs) { // real size, tilt, turn and sunlight of each body
      const b = B[n], v = new V3(...b.v), o = this.discs[n], ax = A.RotationAxis(n, A.MakeTime(new Date(d.getTime() - b.au * 499005))), Y = new V3(ax.north.x, ax.north.y, ax.north.z).normalize(), r = (ax.ra * 15 + 90) * Math.PI / 180, node = new V3(Math.cos(r), Math.sin(r), 0), W = ax.spin * Math.PI / 180, X = node.clone().multiplyScalar(Math.cos(W)).addScaledVector(new V3().crossVectors(Y, node), Math.sin(W)).normalize();
      o.quaternion.setFromRotationMatrix(M4.makeBasis(X, Y, new V3().crossVectors(X, Y))); const inv = o.quaternion.clone().invert(), L = sun.clone().sub(v.clone().multiplyScalar(b.au)).normalize().applyQuaternion(inv); o.material.uniforms.l.value.copy(L); o.material.uniforms.e.value.copy(v).negate().applyQuaternion(inv);
      o.userData = { key: DISC[n][1], rad: Math.asin(DISC[n][0] / (b.au * AU)), v, up: a.place(M, b.v).alt > -1 }; o.position.copy(v).multiplyScalar(R - (n === 'Moon' ? 1 : 0.8)); if (n === 'Saturn') { this.ring.position.copy(o.position); this.ring.quaternion.copy(o.quaternion); this.ring.material.uniforms.l.value.copy(L); }
    }
    { const b = B.Jupiter, j = A.JupiterMoons(A.MakeTime(new Date(d.getTime() - b.au * 499005))); for (const m of this.jm) { const q = j[m.name.toLowerCase()], p = new V3(...b.v).multiplyScalar(b.au).add(new V3(q.x, q.y, q.z)).normalize(); m.v = p.toArray(); m.o.position.copy(p).multiplyScalar(R - 0.8); } }
    if (this.scoped) { const p = a.place(M, B[this.scoped].v); if (p.alt < 0) this.telescope(null); else { this.yaw = p.az * Math.PI / 180; this.pitch = p.alt * Math.PI / 180; this.to = null; } }
    const w = a.apply(M, s.v); this.back.uniforms.sun.value.set(...w); this.sunAlt = a.altAz(w).alt; const k = clamp((-3 - this.sunAlt) / 12, 0, 1); this.dark = k; for (const n in this.discs) this.discs[n].material.uniforms.dim.value = k; this.lit = B.Moon.lit;
  }
  highlight(id) { if (this.mark) { this.stars.remove(this.mark); this.mark.geometry.dispose(); this.mark = null; } if (id) { this.mark = lineSet([id], R - 0.45, 0xffb35c, 1); this.stars.add(this.mark); } }
  lookAt(v) { const p = a.place(this.M, v); this.to = { yaw: p.az * Math.PI / 180, pitch: clamp(p.alt * Math.PI / 180, -0.2, 1.5) }; }
  drag(dx, dy) { this.to = null; const k = this.cam.fov / innerHeight * Math.PI / 180; this.yaw -= dx * k / Math.max(0.35, Math.cos(this.pitch)); this.pitch = clamp(this.pitch + dy * k, -0.45, 1.55); }
  // How wide the view must be to fill it with a body (rings and moons need more room).
  span(n) { return this.discs[n].userData.rad * 360 / Math.PI * (n === 'Saturn' ? 4.4 : n === 'Moon' ? 1.45 : 3); }
  telescope(n) { this.scoped = n; if (n) { this.lookAt(this.bodies.find(b => b.name === n).v); this.fovTo = this.span(n); } else this.fovTo = 55; }
  zoom(f) { const lo = this.scoped ? this.span(this.scoped) * 0.35 : 2.5; this.fovTo = null; this.fov = clamp(this.fov * f, lo, 80); if (this.scoped && this.fov > 8) this.scoped = null; }
  // The star-coordinate direction under a screen point, or null below the horizon.
  pick(x, y) { const v = new V3(x / innerWidth * 2 - 1, 1 - y / innerHeight * 2, 0.5).unproject(this.cam).sub(this.cam.position).normalize(), c = this.cam.position, b = c.dot(v), S = R - 0.5; v.multiplyScalar(-b + Math.sqrt(Math.max(0, b * b - c.lengthSq() + S * S))).add(c).normalize(); if (v.y < 0) return null; // where the line of sight meets the dome
    const M = this.M, w = [v.x, v.y, v.z]; return [0, 1, 2].map(i => M[0][i] * w[0] + M[1][i] * w[1] + M[2][i] * w[2]); }
  project(v) { const w = a.apply(this.M, v), p = new V3(...w).multiplyScalar(R - 0.5); p.project(this.cam); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, on: p.z < 1 && Math.abs(p.x) < 1.05 && Math.abs(p.y) < 1.05, up: w[1] }; }
  // In the opening view only the sky moves, so the room is drawn once, kept as a picture and laid over the live sky.
  still(c) {
    const r = this.r, s = this.scene, size = r.getDrawingBufferSize(new THREE.Vector2());
    if (!this.film) { this.film = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, samples: 4 }); this.sheet = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), new THREE.ShaderMaterial({ transparent: true, depthTest: false, depthWrite: false, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor, uniforms: { map: { value: this.film.texture } }, vertexShader: 'varying vec2 u;void main(){u=uv;gl_Position=vec4(position.xy,0.,1.);}', fragmentShader: 'uniform sampler2D map;varying vec2 u;void main(){vec4 t=texture2D(map,u);gl_FragColor=vec4(t.rgb/max(t.a,.001),1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\ngl_FragColor=vec4(gl_FragColor.rgb*t.a,t.a);}' })); this.sheet.frustumCulled = false; this.sheet.renderOrder = 99; s.add(this.sheet); }
    const others = s.children.filter(o => o !== this.room), was = others.map(o => o.visible);
    if (!this.photo || this.film.width !== size.x || this.film.height !== size.y || this.photo !== this.room.children.length) { this.film.setSize(size.x, size.y); others.forEach(o => { o.visible = false; }); const old = r.getClearAlpha(); r.setClearAlpha(0); r.setRenderTarget(this.film); r.clear(); r.render(s, c); r.setRenderTarget(null); r.setClearAlpha(old); others.forEach((o, i) => { o.visible = was[i]; }); this.photo = this.room.children.length; }
    this.room.visible = false; this.sheet.visible = true; r.render(s, c); this.room.visible = true; this.sheet.visible = false;
  }
  update(dt, menu) {
    this.t += dt; this.home += ((menu ? 1 : 0) - this.home) * (1 - Math.exp(-dt * (menu ? 2 : 1.9))); if (!menu && this.home < 0.002) this.home = 0; if (menu && this.home > 0.997) this.home = 1; const h = this.home, c = this.cam;
    if (this.to) { const f = 1 - Math.exp(-dt * 2.4), d = Math.atan2(Math.sin(this.to.yaw - this.yaw), Math.cos(this.to.yaw - this.yaw)); this.yaw += d * f; this.pitch += (this.to.pitch - this.pitch) * f; if (Math.abs(d) < 1e-7 && Math.abs(this.to.pitch - this.pitch) < 1e-7) this.to = null; }
    if (this.fovTo && !(this.scoped && this.to && Math.abs(Math.sin((this.to.yaw - this.yaw) / 2)) > 0.025)) { this.fov *= Math.pow(this.fovTo / this.fov, 1 - Math.exp(-dt * 2.6)); if (Math.abs(this.fov / this.fovTo - 1) < 0.002) { this.fov = this.fovTo; this.fovTo = null; } }
    const tall = c.aspect < 0.8, my = tall ? 0 : -0.22, y = this.yaw, q = h * h * (3 - 2 * h); if (menu && h > 0.5) this.yaw = 0.0001 + Math.round(this.yaw / (Math.PI * 2)) * Math.PI * 2; c.position.set(0, 1.5 * q, 16.6 * q); c.rotation.set(0, 0, 0); c.rotation.order = 'YXZ'; c.rotation.y = -(y * (1 - q) + my * q); c.rotation.x = this.pitch * (1 - q) + (tall ? 0.3 : 0.1) * q; c.fov = this.fov * (1 - q) + (tall ? 78 : 62) * q; if (tall && c.aspect < 0.8) c.fov = Math.min(88, c.fov * 1.12); c.near = h === 0 && c.fov < 9 ? 12 : 0.05; c.far = c.near > 1 ? 24 : 100; c.updateProjectionMatrix();
    const u = this.room.userData; u.projector.visible = h > 0.12; { const see = h > 0 || this.pitch - c.fov * Math.PI / 360 < 0.02; for (const o of this.room.children) if (o !== u.line && o !== u.projector && !o.isLight) o.visible = see; }
     for (const [l, i] of u.lights) l.intensity = i * (0.1 + 0.9 * q); u.cove.material.color.setRGB(1, 0.42, 0.14).multiplyScalar(0.18 + 1.3 * q); u.wash.material.opacity = 0.12 + 0.88 * q; u.line.material.color.setScalar(clamp((this.sunAlt + 9) / 22, 0, 1) ** 1.5 * 0.98 + 0.012); u.axis.rotation.y = this.t * 0.04; this.back.uniforms.seams.value = q;
    const k = this.dark, px = this.r.getPixelRatio() * clamp(innerHeight / 800, 0.75, 1.3) * Math.pow(62 / c.fov, 0.45); this.points.material.uniforms.t.value = this.t; this.points.material.uniforms.px.value = px; this.points.material.uniforms.dim.value = k; this.milky.visible = this.show.milky && k > 0; this.milky.material.uniforms.dim.value = k * 0.85; this.lines.visible = this.show.lines && k > 0.05; this.lines.material.uniforms.o.value = 0.42 * k * (1 - q * 0.75) * clamp((c.fov - 1.5) / 6, 0, 1); for (const n in this.sprites) { const o = this.sprites[n], z = Math.pow(Math.min(1, c.fov / 62), 0.9), D = this.discs[n], wide = D ? D.userData.rad * 114.6 / c.fov * innerHeight : 0; o.scale.setScalar(o.userData.s * (n === 'Sun' ? Math.max(z, 0.5) : z)); o.visible = o.userData.up && wide < 9; if (D) { D.visible = D.userData.up && wide > 1.5; const r = Math.sin(D.userData.rad) * (R - 0.8); D.scale.set(r, r * (1 - (DISC[n][2] || 0)), r); if (n === 'Saturn') { this.ring.visible = D.visible; this.ring.scale.setScalar(r); } } if (n !== 'Sun') o.material.opacity = (1 - clamp((wide - 3) / 6, 0, 1)) * clamp(k + (this.sunAlt < -2 && (n === 'Venus' || n === 'Jupiter') ? 0.3 : 0), 0, 1); }
    { const D = this.moon, big = 1 + 1.5 * clamp((c.fov - 8) / 40, 0, 1), r = Math.sin(D.userData.rad) * (R - 1) * big; D.visible = D.userData.up; D.scale.setScalar(r); this.moonDeg = D.userData.rad * 57.3 * big; this.halo.visible = D.visible; this.halo.position.copy(D.position).multiplyScalar(1.01); this.halo.scale.setScalar(r * 9); this.halo.material.opacity = 0.5 * this.lit * k * clamp(c.fov / 12, 0.1, 1); } // near its true size once you zoom in
    const js = this.scoped === 'Jupiter' && c.fov < 3; for (const m of this.jm) { m.o.visible = js; m.o.scale.setScalar(c.fov * 0.0085); }
    if (h === 1) this.still(c); else { this.photo = false; this.r.render(this.scene, c); }
  }
}
Object.assign(PL, { Sky, texture, starPoints, milkyWay, glowTex });
})();
