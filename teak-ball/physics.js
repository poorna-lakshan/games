'use strict';
// Ball and target physics (cannon-es). Knows nothing about scores or graphics.
(() => {
const SHAPES = { pot: { r: 0.19, h: 0.37, m: 0.7 }, coconut: { r: 0.12, h: 0.23, m: 0.6 }, pin: { r: 0.09, h: 0.56, m: 0.7 } };
const PROPS = { stump: { r: 0.17, h: 0.45 }, bench: { w: 2.4, h: 0.08, d: 0.5, y: 0.56 }, wall: { w: 3.6, h: 0.5, d: 0.3 } };
const RELEASE = { x: 0.24, y: 1.0, z: -0.35 }; // where the ball leaves the hand
const DAMP = 0.08;

class Physics {
  constructor(rules, on = {}) {
    this.rules = rules; this.on = on; this.targets = []; this.props = []; this.toBreak = []; this.ball = null; this.time = 0; this.wind = 0;
    const w = this.world = new CANNON.World({ gravity: new CANNON.Vec3(0, -9.82, 0) });
    w.allowSleep = true; w.solver.iterations = 14; w.defaultContactMaterial.friction = 0.45; w.defaultContactMaterial.restitution = 0.08;
    this.mBall = new CANNON.Material('ball'); this.mGround = new CANNON.Material('ground'); const other = this.mOther = new CANNON.Material('other');
    w.addContactMaterial(new CANNON.ContactMaterial(this.mBall, this.mGround, { friction: 0.5, restitution: rules.ball.bounce }));
    w.addContactMaterial(new CANNON.ContactMaterial(this.mBall, other, { friction: 0.3, restitution: 0.3 }));
    const g = new CANNON.Body({ mass: 0, material: this.mGround, shape: new CANNON.Plane() }); g.quaternion.setFromEuler(-Math.PI / 2, 0, 0); w.addBody(g);
  }
  load(layout) {
    for (const t of this.targets) if (!t.broken) this.world.removeBody(t.body); for (const b of this.props) this.world.removeBody(b); this.removeBall();
    this.toBreak = [];
    this.props = layout.props.map(q => {
      const s = PROPS[q.kind], b = new CANNON.Body({ mass: 0, material: this.mOther });
      if (q.kind === 'stump') { b.addShape(new CANNON.Cylinder(s.r, s.r, s.h, 12)); b.position.set(q.x, s.h / 2, q.z); }
      else { b.addShape(new CANNON.Box(new CANNON.Vec3((q.w || s.w) / 2, s.h / 2, s.d / 2))); b.position.set(q.x, q.kind === 'bench' ? q.y || s.y : s.h / 2, q.z); }
      this.world.addBody(b); return b;
    });
    this.targets = layout.targets.map((q, id) => {
      const s = SHAPES[q.type], body = new CANNON.Body({ mass: s.m, material: this.mOther, shape: new CANNON.Cylinder(s.r * 0.94, s.r * 0.94, s.h, 12), angularDamping: 0.25, linearDamping: 0.05, sleepSpeedLimit: 0.25, sleepTimeLimit: 0.3 });
      body.position.set(q.x, q.y + s.h / 2 + 0.001, q.z); const t = { id, type: q.type, body, home: body.position.clone(), down: false, gone: false, broken: false };
      body.addEventListener('collide', e => {
        const v = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (v < 0.5) return;
        if (t.type === 'pot' && v > this.rules.potBreakSpeed && !t.broken) this.toBreak.push(t);
        else if (this.on.hit) this.on.hit(t.type, v, t.body.position);
      });
      this.world.addBody(body); body.sleep(); return t;
    });
  }
  // The same formula is used for the throw, the aiming dots and the computer player.
  start(a) {
    const s = this.rules.speed, v = s.min + (s.max - s.min) * a.power, c = Math.cos(a.pitch);
    return { p: { x: a.x + RELEASE.x, y: RELEASE.y, z: RELEASE.z }, v: { x: Math.sin(a.yaw) * c * v, y: Math.sin(a.pitch) * v, z: -Math.cos(a.yaw) * c * v } };
  }
  preview(a, steps = 60) {
    const { p, v } = this.start(a), out = [], dt = 1 / 30, k = Math.pow(1 - DAMP, dt);
    for (let i = 0; i < steps && p.y > 0.05; i++) { v.y -= 9.82 * dt; v.x += this.wind * dt; v.x *= k; v.y *= k; v.z *= k; p.x += v.x * dt; p.y += v.y * dt; p.z += v.z * dt; out.push({ ...p }); }
    return out;
  }
  throwBall(a) {
    this.removeBall(); const { p, v } = this.start(a), r = this.rules.ball;
    const b = this.ball = new CANNON.Body({ mass: r.mass, material: this.mBall, shape: new CANNON.Sphere(r.radius), linearDamping: DAMP, angularDamping: 0.3, allowSleep: false });
    b.position.set(p.x, p.y, p.z); b.velocity.set(v.x, v.y, v.z); b.angularVelocity.set(v.z / r.radius * 0.3, 0, -v.x / r.radius * 0.3);
    b.addEventListener('collide', e => { const s = Math.abs(e.contact.getImpactVelocityAlongNormal()); if (s > 0.8 && e.body.material === this.mGround && this.on.hit) this.on.hit('ground', s, b.position); else if (s > 0.8 && e.body.type === CANNON.Body.STATIC && this.on.hit) this.on.hit('wood', s, b.position); });
    this.world.addBody(b); this.time = 0;
  }
  removeBall() { if (this.ball) { this.world.removeBody(this.ball); this.ball = null; } }
  step(dt) {
    this.time += dt; if (this.wind && this.ball && this.ball.position.y > 0.2 && this.time < 3) this.ball.velocity.x += this.wind * dt;
    this.world.step(1 / 120, dt, 10);
    for (const t of this.toBreak) if (!t.broken && !t.gone) { t.broken = true; this.world.removeBody(t.body); if (this.on.smash) this.on.smash(t); }
    this.toBreak = [];
    const k = this.rules.knocked;
    for (const t of this.targets) if (!t.down && (t.broken || this.moved(t, k))) { t.down = true; if (this.on.down) this.on.down(t); }
    if (this.ball && this.ball.position.z < -0.5) { const b = this.ball; if (b.position.y < 0.2 && b.velocity.length() < 1.6) b.velocity.scale(1 - Math.min(1, dt * 1.6), b.velocity); }
  }
  moved(t, k) {
    const up = t.body.quaternion.vmult(new CANNON.Vec3(0, 1, 0)), d = t.body.position;
    return up.y < k.tilt || Math.hypot(d.x - t.home.x, d.z - t.home.z) > k.moved || t.home.y - d.y > 0.2;
  }
  settled() {
    if (this.time < 1) return false; if (this.time > 6.5) return true; const b = this.ball, bp = b && b.position;
    const ballDone = !b || b.velocity.length() < 0.35 || bp.z < -13 || Math.abs(bp.x) > 7 || (bp.z > -4 && this.time > 3.5);
    return ballDone && this.targets.every(t => t.gone || t.broken || t.body.sleepState === CANNON.Body.SLEEPING || t.body.velocity.length() + t.body.angularVelocity.length() < 0.3);
  }
  // After a throw: clear fallen targets, keep the standing ones exactly where they are.
  clearDown() { for (const t of this.targets) if (t.down && !t.gone) { if (!t.broken) this.world.removeBody(t.body); t.gone = true; } for (const t of this.targets) if (!t.gone) { t.home.copy(t.body.position); t.body.velocity.setZero(); t.body.angularVelocity.setZero(); t.body.sleep(); } this.removeBall(); }
  get standing() { return this.targets.filter(t => !t.down).length; }
  snapshot() { return this.targets.map(t => (t.down ? 0 : [...t.body.position.toArray(), ...t.body.quaternion.toArray()].map(n => +n.toFixed(4)))); }
  restore(list) {
    list.forEach((s, i) => {
      const t = this.targets[i]; if (!t) return;
      if (s === 0) { t.down = true; return; }
      if (t.broken) { t.broken = false; this.world.addBody(t.body); } t.down = false;
      t.body.position.set(s[0], s[1], s[2]); t.body.quaternion.set(s[3], s[4], s[5], s[6]);
    });
  }
}
// Computer player: works out a throw that would hit, then adds human error.
const LEVELS = { easy: 1, medium: 0.5, hard: 0.2 };
function chooseThrow(ph, level, layoutName, rand = Math.random) {
  const up = ph.targets.filter(t => !t.down), t = up[Math.floor(rand() * up.length)], err = LEVELS[level], n = () => rand() + rand() - 1;
  const goal = t.body.position, lob = layoutName === 'wall', x = Math.max(-ph.rules.lineHalfWidth, Math.min(ph.rules.lineHalfWidth, goal.x * 0.6 + n() * 0.6));
  const dx = goal.x - x - RELEASE.x, dz = -(goal.z - RELEASE.z), dist = Math.hypot(dx, dz), pitch = lob ? 0.72 : 0.16 + rand() * 0.06;
  const drop = RELEASE.y - goal.y + dist * Math.tan(pitch), v = Math.sqrt(9.82 * dist * dist / (2 * Math.cos(pitch) ** 2 * drop)) * 1.03, s = ph.rules.speed;
  return { x, yaw: Math.atan2(dx, dz) + n() * err * 0.13, pitch: pitch + n() * err * 0.07, power: Math.max(0, Math.min(1, (v - s.min) / (s.max - s.min) + n() * err * 0.16)) };
}
Object.assign(TB, { Physics, SHAPES, PROPS, RELEASE, chooseThrow });
})();
