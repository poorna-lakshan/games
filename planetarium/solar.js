'use strict';
// The solar system: real directions for the chosen day, squeezed sizes and distances.
(() => {
const V3 = THREE.Vector3, A = window.Astronomy, clamp = THREE.MathUtils.clamp;
// NASA Planetary Fact Sheet: diameter km, distance million km, year in days, turn in hours, mean °C, gravity against Earth
const FACTS = { Sun: { d: 1391400 }, Mercury: { d: 4879, a: 57.9, y: 88, t: 1407.6, c: 167, g: 0.38 }, Venus: { d: 12104, a: 108.2, y: 224.7, t: -5832.5, c: 464, g: 0.91 }, Earth: { d: 12756, a: 149.6, y: 365.2, t: 23.9, c: 15, g: 1 }, Moon: { d: 3475, y: 27.3, t: 655.7, c: -20, g: 0.17 }, Mars: { d: 6792, a: 228, y: 687, t: 24.6, c: -65, g: 0.38 }, Jupiter: { d: 142984, a: 778.5, y: 4331, t: 9.9, c: -110, g: 2.36 }, Saturn: { d: 120536, a: 1432, y: 10747, t: 10.7, c: -140, g: 0.92 }, Uranus: { d: 51118, a: 2867, y: 30589, t: -17.2, c: -195, g: 0.89 }, Neptune: { d: 49528, a: 4515, y: 59800, t: 16.1, c: -200, g: 1.12 } };
const ORDER = ['Sun', 'Mercury', 'Venus', 'Earth', 'Moon', 'Mars', 'Jupiter', 'Saturn', 'Uranus', 'Neptune'], IMG = { Sun: 'sun', Mercury: 'mercury', Venus: 'venus_atmosphere', Earth: 'earth_daymap', Moon: 'moon', Mars: 'mars', Jupiter: 'jupiter', Saturn: 'saturn', Uranus: 'uranus', Neptune: 'neptune' };
const AIR = { Venus: [0.95, 0.8, 0.5, 0.5], Earth: [0.35, 0.62, 1, 1], Mars: [0.9, 0.55, 0.35, 0.3], Jupiter: [0.9, 0.75, 0.6, 0.25], Saturn: [0.9, 0.8, 0.6, 0.25], Uranus: [0.6, 0.9, 1, 0.5], Neptune: [0.35, 0.55, 1, 0.6] };
const size = n => n === 'Sun' ? 4.6 : n === 'Moon' ? 0.36 : 0.9 * Math.sqrt(FACTS[n].d / 12756), far = au => 15 * Math.sqrt(au);
const VERT = 'varying vec2 u;varying vec3 n,w;void main(){u=uv;vec4 p=modelMatrix*vec4(position,1.);w=p.xyz;n=normalize(mat3(modelMatrix)*normal);gl_Position=projectionMatrix*viewMatrix*p;}', END = '\n#include <colorspace_fragment>\n}';

class Solar {
  async build(renderer) {
    this.r = renderer; const s = this.scene = new THREE.Scene(); this.cam = new THREE.PerspectiveCamera(45, 1, 0.05, 900); this.yaw = 0.6; this.pitch = 0.42; this.dist = 62; this.goal = 62; this.focus = null; this.at = new V3(); this.t = 0; this.o = {};
    const T = {}; await Promise.all([...Object.values(IMG), 'earth_nightmap', 'earth_clouds', 'earth_normal', 'moon_n', 'ring', 'mw'].map(async k => { T[k] = await PL.texture(k, !/mw|_n$|normal/.test(k)); })); T.earth_clouds.wrapS = THREE.RepeatWrapping;
    const E = A.Rotation_EQJ_ECL(), v = (x, y, z) => A.RotateVector(E, new A.Vector(x, y, z, A.MakeTime(0))), cols = [v(1, 0, 0), v(0, 1, 0), v(0, 0, 1)]; this.conv = q => { const e = A.RotateVector(E, q); return new V3(e.x, e.z, -e.y); };
    const sky = new THREE.Group(); sky.matrixAutoUpdate = false; sky.matrix.set(...cols.map(c => c.x), 0, ...cols.map(c => c.z), 0, ...cols.map(c => -c.y), 0, 0, 0, 0, 1); const mw = PL.milkyWay(T.mw, 500), st = this.stars = PL.starPoints(480); mw.material.uniforms.cut.value = st.material.uniforms.cut.value = 0; mw.material.uniforms.dim.value = 0.55; st.material.uniforms.dim.value = 0.8; sky.add(mw, st); this.sky = sky; s.add(sky);
    for (const n of ORDER) {
      const g = new THREE.Group(), r = size(n); let mat;
      if (n === 'Sun') mat = new THREE.ShaderMaterial({ uniforms: { map: { value: T.sun }, t: { value: 0 } }, vertexShader: VERT, fragmentShader: `uniform sampler2D map;uniform float t;varying vec2 u;varying vec3 n,w;void main(){vec2 q=u+vec2(sin(u.y*40.+t*.35),cos(u.x*50.+t*.3))*.0016;vec3 c=mix(texture2D(map,q).rgb,texture2D(map,u+vec2(t*.0016,0.)).rgb,.45);c=mix(vec3(1.,.74,.38),c,.42);float e=max(dot(normalize(cameraPosition-w),n),0.);c*=mix(vec3(.95,.5,.2),vec3(1.5,1.42,1.3),pow(e,.55));c+=vec3(1.,.4,.1)*pow(1.-e,4.)*.5;gl_FragColor=vec4(c,1.);${END}` });
      else mat = new THREE.ShaderMaterial({ defines: { [n.toUpperCase()]: 1 }, uniforms: { rel: { value: n === 'Earth' ? T.earth_normal : T.moon_n }, cloud: { value: T.earth_clouds }, turn: { value: 0 }, eq: { value: new THREE.Matrix3() }, map: { value: T[IMG[n]] }, night: { value: T.earth_nightmap }, ring: { value: T.ring }, sun: { value: new V3() }, mid: { value: new V3() }, up: { value: new V3(0, 1, 0) }, r: { value: r }, air: { value: new THREE.Vector4(...(AIR[n] || [0, 0, 0, 0])) } }, vertexShader: VERT, fragmentShader: `uniform sampler2D map,night,ring,rel,cloud;uniform float turn;uniform mat3 eq;uniform vec3 mid,up;uniform float r;uniform vec4 air;varying vec2 u;varying vec3 n,w;void main(){vec3 N=normalize(n),L=normalize(-mid),E=normalize(cameraPosition-w);vec3 c=texture2D(map,u).rgb;float g=dot(N,L);
#if defined(MOON)||defined(EARTH)
vec3 m=texture2D(rel,u).rgb*2.-1.,Y=normalize(up),X=normalize(cross(Y,N)+1e-5),Z=cross(N,X);
#ifdef EARTH
m.xy*=1.6;
#endif
N=normalize(X*m.x+Z*m.y+N*m.z);
#endif
float d=dot(N,L),k=smoothstep(-.05,.1,g)*pow(clamp(d,0.,1.),.8);
#ifdef EARTH
k*=1.-.45*texture2D(cloud,u-vec2(turn,0.)+vec2(.003,.002)).r;
#endif
#ifdef SATURN
float h=dot(L,up);if(abs(h)>.001){float s=-dot(w-mid,up)/h;if(s>0.){float q=(length(w-mid+L*s)/r-1.24)/(2.27-1.24);if(q>0.&&q<1.)k*=1.-.75*texture2D(ring,vec2(q,.5)).a;}}
#endif
vec3 o=c*(k*1.5+.012);
#ifdef EARTH
float sea=smoothstep(.02,.12,c.b-c.r);o+=vec3(1.,.9,.7)*pow(max(dot(reflect(-L,N),E),0.),32.)*.45*sea*k;o+=texture2D(night,u).rgb*vec3(1.2,.95,.65)*(1.-smoothstep(-.16,.04,g))*1.7;o+=c*vec3(1.,.42,.16)*exp(-pow((g-.05)/.07,2.))*.28;
#endif
o+=air.rgb*air.a*pow(1.-max(dot(normalize(n),E),0.),3.)*smoothstep(-.12,.45,g)*.95;gl_FragColor=vec4(o,1.);${END}` });
      const tilt = new THREE.Group(), ball = new THREE.Mesh(new THREE.SphereGeometry(r, 96, 64), mat); tilt.add(ball); g.add(tilt); s.add(g); this.o[n] = { g, tilt, ball, r, mat, s: 1 }; if (n === 'Jupiter') ball.scale.y = 0.935; if (n === 'Saturn') ball.scale.y = 0.902;
      if (n === 'Earth') { const c = new THREE.Mesh(new THREE.SphereGeometry(r * 1.012, 96, 64), new THREE.ShaderMaterial({ transparent: true, depthWrite: false, uniforms: { map: { value: T.earth_clouds }, mid: mat.uniforms.mid }, vertexShader: VERT, fragmentShader: `uniform sampler2D map;uniform vec3 mid;varying vec2 u;varying vec3 n,w;void main(){float d=dot(normalize(n),normalize(-mid));gl_FragColor=vec4(mix(vec3(1.,.55,.32),vec3(1.),smoothstep(.0,.3,d))*(smoothstep(-.06,.45,d)*1.12+.006),texture2D(map,u).r*.9);${END}` })); tilt.add(c); this.clouds = c; }
      if (AIR[n]) { const q = AIR[n], h = new THREE.Mesh(new THREE.SphereGeometry(r * 1.045, 64, 48), new THREE.ShaderMaterial({ side: THREE.BackSide, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, uniforms: { c: { value: new THREE.Vector4(...q) }, mid: mat.uniforms.mid }, vertexShader: VERT, fragmentShader: 'uniform vec4 c;uniform vec3 mid;varying vec2 u;varying vec3 n,w;void main(){vec3 E=normalize(cameraPosition-w);float k=pow(clamp(-dot(normalize(n),E)*3.1,0.,1.),2.2);gl_FragColor=vec4(c.rgb,k*c.a*.75*smoothstep(-.25,.4,dot(normalize(n),normalize(-mid))));}' })); g.add(h); }
      if (n === 'Sun') for (const [k, op] of [[7, 0.85], [15, 0.4]]) { const f = new THREE.Sprite(new THREE.SpriteMaterial({ map: PL.glowTex, color: 0xffa040, transparent: true, opacity: op, blending: THREE.AdditiveBlending, depthWrite: false })); f.scale.setScalar(r * k); g.add(f); }
      if (n === 'Saturn') { const q = new THREE.RingGeometry(r * 1.24, r * 2.27, 160, 1), p = q.attributes.position, uv = q.attributes.uv; for (let i = 0; i < p.count; i++) uv.setXY(i, (Math.hypot(p.getX(i), p.getY(i)) / r - 1.24) / 1.03, 0.5); q.rotateX(-Math.PI / 2); tilt.add(new THREE.Mesh(q, new THREE.ShaderMaterial({ side: THREE.DoubleSide, transparent: true, depthWrite: false, uniforms: { map: { value: T.ring }, mid: mat.uniforms.mid, r: { value: r } }, vertexShader: VERT, fragmentShader: `uniform sampler2D map;uniform vec3 mid;uniform float r;varying vec2 u;varying vec3 n,w;void main(){vec4 c=texture2D(map,vec2(u.x,.5));vec3 L=normalize(-mid),p=w-mid;float a=dot(p,L),k=a<0.&&length(p-L*a)<r?.06:1.;gl_FragColor=vec4(c.rgb*1.25*k,c.a);${END}` }))); }
      if (n !== 'Sun' && n !== 'Moon') { const L = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: 0x5f7f9c, transparent: true, opacity: 0.38 })); this.o[n].path = L; s.add(L); }
    }
    this.setTime(new Date());
  }
  place(n, date) { const p = this.conv(A.HelioVector(n, date)), d = p.length(); return p.multiplyScalar(far(d) / d); }
  setTime(date) {
    this.date = date; const t = A.MakeTime(date);
    for (const n of ORDER) { const o = this.o[n]; if (n === 'Moon') o.g.position.copy(this.conv(A.GeoVector('Moon', t, false))).normalize().multiplyScalar(2.5).add(this.o.Earth.g.position); else if (n !== 'Sun') o.g.position.copy(this.place(n, t));
      const up = this.conv(A.RotationAxis(n, t).north).normalize(); o.tilt.quaternion.setFromUnitVectors(new V3(0, 1, 0), up); if (o.mat.uniforms.mid) { o.mat.uniforms.mid.value.copy(o.g.position); o.mat.uniforms.up.value.copy(up); }
      if (o.path && !o.path.userData.done) { const P = FACTS[n].y, q = []; for (let i = 0; i < 180; i++) q.push(this.place(n, A.MakeTime(new Date(date.getTime() + i / 180 * P * 864e5)))); o.path.geometry.setFromPoints(q); o.path.userData.done = true; } }
  }
  sharpen(k, t) { t.anisotropy = 8; for (const n of ORDER) { const u = this.o[n].mat.uniforms; if (IMG[n] === k) u.map.value = t; if (k === 'earth_clouds' && u.cloud) u.cloud.value = t; if (k === 'moon_n' && n === 'Moon') u.rel.value = t; } if (k === 'earth_clouds') { t.wrapS = THREE.RepeatWrapping; this.clouds.material.uniforms.map.value = t; } }
  // Distance from Earth in million km
  fromEarth(n) { return A.GeoVector(n, A.MakeTime(this.date), true).Length() * 149.5978707; }
  go(n) { this.focus = n; for (const k in this.o) if (this.o[k].path) this.o[k].path.material.opacity = n ? 0.13 : 0.38; this.goal = n ? this.o[n].r * (n === 'Saturn' ? 7.5 : n === 'Sun' ? 5 : 5.2) : 62; if (n && n !== 'Sun') { const p = this.o[n].g.position; this.yawTo = Math.atan2(-p.x, -p.z) + 0.85; this.pitchTo = 0.2; if (n === 'Earth') { const o = this.o.Earth, v = new V3(Math.sin(this.yawTo), 0.2, Math.cos(this.yawTo)).applyQuaternion(o.tilt.quaternion.clone().invert()); o.ball.rotation.y = Math.atan2(-v.z, v.x) - 80 * Math.PI / 180 - 0.35; } /* start with Sri Lanka in view */ } else { this.pitchTo = n ? 0.1 : 0.5; this.yawTo = null; } }
  drag(dx, dy) { this.yawTo = this.pitchTo = null; this.yaw -= dx * 0.006; this.pitch = clamp(this.pitch + dy * 0.005, -1.45, 1.45); }
  zoom(f) { const r = this.focus ? this.o[this.focus].r : 6; this.goal = clamp(this.goal * f, r * 1.9, 170); }
  pick(x, y) { let best = null, bd = 1e9; for (const n of ORDER) { const p = this.project(n); if (!p.on) continue; const d = Math.hypot(p.x - x, p.y - y); if (d < Math.max(24, p.r) && p.z < bd) { bd = p.z; best = n; } } return best; }
  project(n) { const o = this.o[n], p = o.g.position.clone(), z = p.distanceTo(this.cam.position); p.project(this.cam); return { x: (p.x + 1) / 2 * innerWidth, y: (1 - p.y) / 2 * innerHeight, z, r: o.r * o.s / z / Math.tan(this.cam.fov * Math.PI / 360) * innerHeight / 2, on: p.z < 1 && Math.abs(p.x) < 1.1 && Math.abs(p.y) < 1.1 }; }
  update(dt) {
    this.t += dt; const f = 1 - Math.exp(-dt * 2.6), to = this.focus ? this.o[this.focus].g.position : new V3(), wide = innerWidth > 760 && this.focus; this.at.lerp(to, f); this.dist += (this.goal - this.dist) * f; if (this.yawTo != null) this.yaw += Math.atan2(Math.sin(this.yawTo - this.yaw), Math.cos(this.yawTo - this.yaw)) * f; if (this.pitchTo != null) this.pitch += (this.pitchTo - this.pitch) * f;
    const near = this.focus; for (const n of ORDER) { const o = this.o[n], pair = (near === 'Earth' && n === 'Moon') || (near === 'Moon' && n === 'Earth'), s = !near || n === near || pair ? 1 : n === 'Sun' ? 0.3 : 0.07; o.s += (s - o.s) * f; o.g.scale.setScalar(o.s); if (o.mat.uniforms.r) o.mat.uniforms.r.value = o.r * o.s; } // far planets shrink to points when you visit one
    this.o.Earth.mat.uniforms.turn.value = (this.clouds.rotation.y - this.o.Earth.ball.rotation.y) / (Math.PI * 2);
    for (const n of ORDER) { const o = this.o[n]; o.ball.rotation.y += dt * 0.07 * (FACTS[n].t < 0 ? -1 : 1); } this.clouds.rotation.y += dt * 0.082; this.o.Sun.mat.uniforms.t.value = this.t; this.stars.material.uniforms.px.value = this.r.getPixelRatio() * 0.8;
    const c = this.cam, D = this.dist * (c.aspect < 0.8 ? 1.75 : 1); c.position.set(Math.sin(this.yaw) * Math.cos(this.pitch), Math.sin(this.pitch), Math.cos(this.yaw) * Math.cos(this.pitch)).multiplyScalar(D).add(this.at); c.lookAt(this.at); if (wide) c.setViewOffset(innerWidth, innerHeight, 150, 0, innerWidth, innerHeight); else if (this.focus) c.setViewOffset(innerWidth, innerHeight, 0, innerHeight * 0.16, innerWidth, innerHeight); else c.clearViewOffset(); c.updateMatrixWorld(); this.sky.position.copy(c.position); this.sky.matrix.setPosition(c.position); this.sky.matrixWorldNeedsUpdate = true; this.r.render(this.scene, c);
  }
}
Object.assign(PL, { Solar, FACTS, ORDER });
})();
