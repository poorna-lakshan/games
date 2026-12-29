'use strict';
// Realistic people. Loads people-data.js (Microsoft Rocketbox models, MIT License) and puts a
// jointed human in place of each simple figure. If loading fails, the simple figures stay.
window.TB = window.TB || {};
(() => {
const V3 = THREE.Vector3, Q = THREE.Quaternion, clamp = THREE.MathUtils.clamp, lerp = THREE.MathUtils.lerp;
const bytes = s => { const b = atob(s), a = new Uint8Array(b.length); for (let i = 0; i < b.length; i++) a[i] = b.charCodeAt(i); return a; };
const HIP = { M: 0.8952, F: 0.9194 }; // hip height of the people whose movements were recorded
const CAST = { // model, clothes, face, height scale, cheering movement
  players: [['boy1', 'boy1_body', 'boy1_head', 1.07, 'cheerM'], ['girl1', 'girl1_body', 'girl1_head', 1.05, 'cheerF']],
  crowd: [['boy2', 'boy2_body', 'boy2_head', 0.98, 'cheerM'], ['girl2', 'girl2_body', 'girl2_head', 1, 'clap'], ['boy1', 'boy1b_body', 'boy1_head', 1.03, 'clap'], ['girl1', 'girl1b_body', 'girl1_head', 0.98, 'cheerF'], ['boy2', 'boy2b_body', 'boy2_head', 1.04, 'clap'], ['girl2', 'girl2b_body', 'girl2b_head', 1.03, 'cheerF']]
};
const a = new V3(), b = new V3(), q1 = new Q(), q2 = new Q(), q3 = new Q(), X = new V3(1, 0, 0);

class Human {
  constructor(child, model, mats, size, clips, cheer) {
    this.c = child; this.size = size; const root = this.root = THREE_EXTRA.clone(model.scene); root.rotation.y = Math.PI; root.scale.setScalar(size);
    this.bone = {}; root.traverse(o => { if (o.isBone || /^Bip02/.test(o.name)) this.bone[o.name.replace(/^Bip02_?/, '') || 'root'] = o; if (o.isMesh) { o.material = /head/.test(o.material.name) ? mats[1] : mats[0]; o.castShadow = o.receiveShadow = true; o.frustumCulled = false; } });
    child.g.scale.setScalar(1); child.g.add(root); child.body.visible = false;
    const B = this.bone; root.updateMatrixWorld(true); this.foot = B.L_Foot.getWorldPosition(a).y - child.g.getWorldPosition(b).y;
    this.rest = {}; for (const n of ['REyeBlinkTop', 'LEyeBlinkTop', 'RMouthCorner', 'LMouthCorner']) if (B[n]) this.rest[n] = B[n].position.clone();
    this.mixer = new THREE.AnimationMixer(root); this.act = {}; for (const k in clips) this.act[k] = this.mixer.clipAction(clips[k]); this.cheer = cheer; this.now = null; this.saved = new Map(); this.w = 0; this.arm = 0; this.smile = 0; this.bow = 0; this.t = Math.random() * 9;
    // Where the ball sits: in the palm, just past the wrist.
    const h = B.R_Hand; a.copy(B.R_Finger1.position); b.copy(B.R_Finger4.position).sub(a); this.along = B.R_Finger2.position.clone(); this.palm = this.along.clone().cross(b).normalize(); this.play('idle', 0); this.now.time = Math.random() * 9; this.now.timeScale = 0.85 + Math.random() * 0.3; this.h = h;
  }
  play(k, fade = 0.25) { const n = this.act[k]; if (n === this.now) return; n.reset().setEffectiveWeight(1).play(); if (k !== 'idle') n.time = Math.random() * (k === 'walk' ? 0.1 : 1); if (this.now) { if (fade) n.crossFadeFrom(this.now, fade, false); else this.now.stop(); } this.now = n; }
  hold(ball) { this.ball = ball; this.h.add(ball); this.place(); }
  place() { const ball = this.ball, r = ball.scale.x; ball.position.copy(this.along).multiplyScalar(0.8).addScaledVector(this.palm, r + 0.012); }
  // Turn a joint by a rotation given in world space.
  turn(bone, rot, w) { if (!this.saved.has(bone)) this.saved.set(bone, bone.quaternion.clone()); bone.parent.getWorldQuaternion(q2); q3.copy(q2).invert().multiply(rot).multiply(q2).multiply(bone.quaternion); bone.quaternion.slerp(q3, w); bone.updateMatrixWorld(true); }
  // Point a limb (bone to end) at angle t: 0 is straight down, plus is forward, minus is behind.
  limb(bone, end, t, side, w) { bone.getWorldPosition(a); end.getWorldPosition(b).sub(a).normalize(); a.set(side, -Math.cos(t), -Math.sin(t)).normalize().applyQuaternion(this.gq); q1.setFromUnitVectors(b, a); this.turn(bone, q1, w); }
  update(dt) {
    const c = this.c, m = c.mood, B = this.bone; this.t += dt; const t = this.t; for (const [o, q] of this.saved) o.quaternion.copy(q); this.saved.clear();
    const busy = c.charge > 0 || c.swing >= 0; this.play(c.walk && !busy ? 'walk' : !busy && (m === 'cheer' || m === 'win') ? this.cheer : 'idle'); this.mixer.update(dt); this.root.position.y = 0;
    let want = c.charge > 0 ? 1 : 0, left = 0.45 * c.charge, lean = -0.16 * c.charge, step = 0.32 * c.charge, bend = 0.05;
    if (c.swing >= 0) { c.swing += dt; const s = c.swing, q = Math.min(1, s / 0.24); this.arm = lerp(-1.25, 1.95, q * (2 - q)); want = s < 0.6 ? 1 : 0; if (s < 0.6) this.w = 1; left = -0.45; lean = -0.24; step = 0.42; bend = 0.12 + q * 0.3; if (s > 1.1) c.swing = -1; }
    else this.arm += (-1.2 * c.charge - this.arm) * Math.min(1, dt * 14);
    this.w += (want - this.w) * Math.min(1, dt * 9); this.step = lerp(this.step || 0, step, Math.min(1, dt * 14)); this.left = lerp(this.left || 0, left, Math.min(1, dt * 12)); this.lean = lerp(this.lean || 0, lean, Math.min(1, dt * 12));
    c.g.updateMatrixWorld(true); this.gq = c.g.getWorldQuaternion(this.gq || new Q());
    this.bow += ((m === 'sad' ? 1 : 0) - this.bow) * Math.min(1, dt * 4); a.copy(X).applyQuaternion(this.gq);
    if (this.bow > 0.01) { const ax = a.clone(); this.turn(B.Spine1, q1.setFromAxisAngle(ax, -0.16), this.bow); this.turn(B.Neck, q1.setFromAxisAngle(ax, -0.4), this.bow); }
    if (this.ball && this.ball.parent === this.h && this.ball.visible) { this.place(); this.turn(B.R_UpperArm, q1.setFromAxisAngle(b.set(0, 0, 1).applyQuaternion(this.gq), 0.2), 1); } // keep the ball clear of the leg
    if (this.w > 0.01) { a.copy(X).applyQuaternion(this.gq); const w = this.w, ax = a.clone(); this.turn(B.Spine1, q1.setFromAxisAngle(ax, this.lean), w); this.turn(B.Neck, q1.setFromAxisAngle(ax, -this.lean * 0.9), w);
      const feet = [B.L_Foot, B.R_Foot].map(f => f.getWorldQuaternion(new Q()));
      this.limb(B.L_Thigh, B.L_Calf, this.step + 0.12, -0.08, w); this.limb(B.L_Calf, B.L_Foot, this.step * 0.35 - 0.06, -0.05, w); this.limb(B.R_Thigh, B.R_Calf, 0.08 - this.step * 0.4, 0.08, w); this.limb(B.R_Calf, B.R_Foot, -this.step * 1.3 - 0.08, 0.05, w);
      [B.L_Foot, B.R_Foot].forEach((f, i) => { f.getWorldQuaternion(q2); this.turn(f, q1.copy(feet[i]).multiply(q2.invert()), i ? w * 0.6 : w); });
      this.limb(B.L_UpperArm, B.L_Forearm, this.left, -0.3, w * 0.85); this.limb(B.L_Forearm, B.L_Hand, this.left + 0.35, -0.15, w * 0.85); this.limb(B.R_UpperArm, B.R_Forearm, this.arm, 0.16, w); this.limb(B.R_Forearm, B.R_Hand, this.arm + bend, 0.06, w);
      const low = Math.min(B.L_Foot.getWorldPosition(a).y, B.R_Foot.getWorldPosition(b).y) - c.g.position.y; this.root.position.y = (this.foot - low) * w; }
    // Face: blinking, and a smile or a sad mouth.
    const p = t % 3.9, shut = p < 0.16 ? Math.sin(p / 0.16 * Math.PI) : 0; this.smile += ((m === 'cheer' || m === 'win' ? 1 : m === 'sad' ? -0.7 : 0.3) - this.smile) * Math.min(1, dt * 5);
    for (const s of ['R', 'L']) { const e = B[s + 'EyeBlinkTop'], o = B[s + 'EyeBlinkBottom'], k = B[s + 'MouthCorner']; if (e && o) e.position.copy(this.rest[s + 'EyeBlinkTop']).lerp(o.position, shut * 0.9); if (k) { k.position.copy(this.rest[s + 'MouthCorner']); k.position.x += this.smile * 0.005; k.position.z += (s === 'R' ? -1 : 1) * Math.max(0, this.smile) * 0.003; } }
  }
}

function clip(name, d, ratio) {
  const T = [], times = Float32Array.from({ length: d.keys }, (_, i) => i / 12);
  for (const n in d.rot) { const v = Float32Array.from(new Int16Array(bytes(d.rot[n]).buffer), x => x / 32767); T.push(new THREE.QuaternionKeyframeTrack(n.replace(/^B/, 'Bip02').replace(/ /g, '_') + '.quaternion', v.length === 4 ? [0] : times, v)); }
  if (d.pos) T.push(new THREE.VectorKeyframeTrack('Bip02.position', times, d.pos.map(x => x * ratio)));
  return new THREE.AnimationClip(name, d.dur, T);
}
const texture = (s, colour, aniso) => new Promise((ok, no) => { const i = new Image(); i.onload = () => { const t = new THREE.Texture(i); t.flipY = false; t.anisotropy = aniso; if (colour) t.colorSpace = THREE.SRGBColorSpace; t.needsUpdate = true; ok(t); }; i.onerror = no; i.src = 'data:image/jpeg;base64,' + s; });

async function build(world) {
  const D = TB.PEOPLE, L = new THREE_EXTRA.GLTFLoader(), tex = {}, models = {}, mats = {}, an = Math.min(8, world.r.capabilities.getMaxAnisotropy());
  await Promise.all([...Object.keys(D.tex).map(async k => { tex[k] = await texture(D.tex[k], !k.endsWith('_n'), an); }), ...Object.keys(D.models).map(async k => { models[k] = await L.parseAsync(bytes(D.models[k]).buffer, ''); })]);
  const mat = (k, m, part) => mats[k] = mats[k] || new THREE.MeshStandardMaterial({ map: tex[k], normalMap: tex[m + '_' + part + '_n'], roughness: part === 'head' ? 0.62 : 0.85, metalness: 0 });
  for (const m in models) { const girl = m.startsWith('girl'), A = D.anim, hip = models[m].scene.getObjectByName('Bip02').position.y, rm = hip / HIP.M, rf = hip / HIP.F; models[m].clips = { idle: girl ? clip('idle', A.idleF, rf) : clip('idle', A.idleM, rm), cheerM: clip('cheerM', A.cheerM, rm), cheerF: clip('cheerF', A.cheerF, rf), clap: clip('clap', A.clap, rm), walk: clip('walk', A.walk, rm) }; }
  for (const group of ['players', 'crowd']) CAST[group].forEach(([m, body, head, size, cheer], i) => { const c = world[group][i]; c.human = new Human(c, models[m], [mat(body, m, 'body'), mat(head, m, 'head')], size, models[m].clips, cheer); });
  if (world.active !== undefined) world.players[world.active].hold(world.hand);
  delete TB.PEOPLE;
}
TB.loadPeople = (world, src) => {
  const all = [...world.players, ...world.crowd], show = v => all.forEach(c => { if (!c.human) c.body.visible = v; }); show(false); const wait = setTimeout(() => show(true), 7000);
  return new Promise((ok, no) => { const s = document.createElement('script'); s.src = src; s.onload = ok; s.onerror = () => no(new Error('people-data.js did not load')); document.head.append(s); })
    .then(() => build(world)).catch(e => { console.warn('Using simple figures:', e.message || e); show(true); }).then(() => clearTimeout(wait));
};
})();
