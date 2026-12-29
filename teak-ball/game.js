'use strict';
// Joins the rules, physics, graphics, sound, menus and online play together.
(() => {
const { $, S, T, isTouch } = TB.ui, sound = TB.sound, clamp = (v, a, b) => Math.min(b, Math.max(a, v)), AIM = { yaw: 0.42, lo: -0.02, hi: 1.05 };
let world; try { world = new TB.World($('c')); } catch (e) { console.error(e); TB.ui.fatal(T().err.gl); return; }
let mode = 'menu', state = 'menu', match = null, ph = null, rules = TB.DEFAULT_RULES, net = null, me = 0, level = 'easy', layoutName = 'circle', cfg = null, timer = 0, wait = 0, charge = 0, dir = 1, held = false, fallen = [], inbox = [], result = null, cpu = null, prac = 0, layoutIx = 0, sent = 0, agree = [false, false], over = 0, late = false, slow = 0, golden = -1, quest = null;
const aim = { x: 0, yaw: 0, pitch: 0.2, power: 0 }, keys = {}; let walk = 0;
const turn = () => (match ? match.turn : 0), mine = () => state === 'aim' && (mode === 'practice' || mode === 'quest' || mode === 'duo' || (mode === 'solo' && turn() === 0) || (mode === 'online' && turn() === me));

function newPhysics() {
  ph = new TB.Physics(rules, {
    hit: (t, v, p) => { if (state === 'menu') return; sound.hit(t, v); if (p && t === 'ground' && v > 1) world.dust(p, v); if (v > 5 && t !== 'ground') world.shake = Math.min(1, v / 12); },
    smash: t => { world.smash(t); sound.smash(); world.shake = Math.max(world.shake || 0, 0.6); },
    down: t => { fallen.push(t); if (state === 'fly' && slow === 0 && mode !== 'online' && (ph.standing === 0 || fallen.length === 3)) slow = 0.5; if (state === 'fly' && !(mode === 'online' && turn() !== me)) pop(t); },
  });
}
function pop(t) { const p = world.toScreen(t.body.position), b = document.createElement('b'); const au = t.id === golden; b.textContent = '+' + rules.points[t.type] * (au ? rules.goldenTimes : 1); if (au) b.className = 'au'; b.style.left = clamp(p.x, 30, innerWidth - 30) + 'px'; b.style.top = clamp(p.y, 60, innerHeight) + 'px'; $('pops').append(b); setTimeout(() => b.remove(), 1150); for (const c of world.crowd) if (Math.random() < 0.5) c.mood = 'cheer'; }
function layout(name, gold = -1, wind = 0) { layoutName = name; golden = gold; ph.load(TB.LAYOUTS[name]); ph.wind = wind; world.load(ph, TB.LAYOUTS[name], gold, wind); }
let toastT = 0; function toast(s, secs = 1.3, small) { $('toast').textContent = s; $('toast').className = 'on' + (small ? ' small' : ''); toastT = secs; }

// ---------- Starting and stopping ----------
function begin(c) {
  cfg = c; mode = c.mode; level = c.level || 'easy'; rules = c.rules; quest = mode === 'quest' ? { ix: c.stage, ...TB.STAGES[c.stage], left: TB.STAGES[c.stage].throws, down: 0 } : null; match = mode === 'practice' || quest ? null : new TB.Match(c.names, rules); fallen = []; result = null; agree = [false, false]; prac = 0; layoutIx = 0; world.players.forEach(p => { p.mood = 'idle'; });
  newPhysics(); if (match) layout(match.layout, match.golden); else if (quest) layout(quest.layout, -1, quest.wind || 0); else layout(rules.layouts[0]); TB.ui.hide(); sound.init(); sound.resume(); $('hud').hidden = false; $('touch').hidden = !isTouch;
  const t = T(); $('bPause').textContent = mode === 'online' ? t.leave : t.pause; $('bRestart').textContent = mode === 'practice' ? t.reset : t.restart; $('bRestart').hidden = mode === 'online'; $('bNext').hidden = mode !== 'practice'; $('bNext').textContent = t.next; $('tThrow').textContent = t.throwBtn; for (const i of [0, 1]) $('pl' + i).hidden = !match; ready(true);
}
function ready(newTurn) {
  state = 'aim'; held = false; charge = 0; dir = 1; aim.power = 0; timer = rules.turnSeconds; cpu = null; late = false; world.crowd.forEach(c => { c.mood = 'idle'; }); if (newTurn) { aim.x = 0; aim.yaw = 0; aim.pitch = 0.2; } world.setTurn(turn()); world.players.forEach(p => { p.charge = 0; });
  if (mode === 'solo' && turn() === 1) cpu = { t: 1.3, goal: TB.chooseThrow(ph, level, layoutName) };
  if (match && newTurn) { sound.turn(); toast(mode !== 'duo' && mine() ? T().yourTurn : T().turn(match.names[turn()]), 1.2); } if (mode === 'practice') hint(); hud();
}
const hint = () => toast((isTouch ? T().prT : T().pr)[prac], 99, true);
function hud() {
  if (quest) { $('round').textContent = T().stage(quest.ix + 1); $('timer').textContent = '★'.repeat(TB.starsFor(quest.down, ph.targets.length)) + '☆'.repeat(3 - TB.starsFor(quest.down, ph.targets.length)); $('turnLine').textContent = T().throws(quest.left) + (quest.wind ? ' | ' + (quest.wind > 0 ? T().windR : T().windL) : ''); return; }
  if (!match) { $('round').textContent = T().practice; $('turnLine').textContent = ''; $('timer').textContent = ''; return; }
  for (const i of [0, 1]) { const p = $('pl' + i); p.querySelector('b').textContent = match.names[i]; p.querySelector('span').textContent = match.scores[i]; p.classList.toggle('on', i === turn() && !match.over); }
  $('round').textContent = match.extra ? T().extra : T().round(match.round, rules.rounds); $('turnLine').textContent = T().throws(match.throwsLeft);
}
function toMenu() { if (net) { net.close(); net = null; } mode = state = 'menu'; match = null; quest = null; slow = 0; $('hud').hidden = true; $('power').hidden = true; toastT = 0; $('toast').className = ''; world.players.forEach(p => { p.mood = 'idle'; p.charge = 0; }); world.crowd.forEach(c => { c.mood = 'idle'; }); world.showDots([], 0); world.hand.visible = false; rules = TB.DEFAULT_RULES; if (!ph || layoutName !== 'circle' || ph.standing < ph.targets.length) { newPhysics(); layout('circle'); } sound.resume(); }

// ---------- Throwing ----------
function release(a) {
  Object.assign(aim, a); slow = 0; state = 'windup'; wait = 0.13; held = false; const p = world.players[turn()]; p.charge = 0; p.swing = 0; fallen = []; result = null; $('power').hidden = true; world.showDots([], 0);
  if (mode === 'online' && turn() === me) net.send({ t: 'throw', a: { x: aim.x, yaw: aim.yaw, pitch: aim.pitch, power: aim.power } });
}
function finish() { // the ball has stopped
  if (mode === 'online') { if (turn() === me) net.send({ t: 'result', s: ph.snapshot() }); else ph.restore(result); if (turn() !== me) fallen = ph.targets.filter(t => t.down && !t.gone); }
  if (mode === 'online' && turn() !== me) fallen.forEach(pop);
  score();
}
function score() {
  const types = fallen.map(t => ({ type: t.type, golden: t.id === golden })), standing = ph.standing; fallen = [];
  if (mode === 'practice') { if (types.length) sound.cheer(false); prac = types.length ? 2 : Math.max(prac, 1); state = 'between'; wait = 0.9; result = { turnOver: standing === 0 }; return; }
  if (quest) { quest.left--; quest.down += types.length; result = { turnOver: false }; state = 'between'; wait = standing ? 1 : 1.8; hud(); if (!standing) { toast(T().clear); sound.cheer(true); } else if (types.length > 1) { toast(T().combo(types.length)); sound.cheer(true); } else if (types.length) sound.cheer(false); else toast(T().miss, 1); return; }
  const r = match.recordThrow(types, standing); result = r; hud(); if (!match.over) $('pl' + turn()).classList.remove('on');
  if (r.cleared) { toast(T().clear); sound.cheer(true); } else if (late) toast(T().late); else if (!types.length) toast(T().miss, 1); else { if (r.combo) toast(T().combo(types.length) + ' +' + r.combo); sound.cheer(types.length > 1); }
  world.crowd.forEach(c => { c.mood = types.length ? 'cheer' : 'idle'; }); state = 'between'; wait = r.cleared ? 2 : 1.3;
}
function next() {
  const r = result; result = null; ph.clearDown();
  if (mode === 'practice') { if (r.turnOver) layout(layoutName); ready(false); return; }
  if (quest) { if (!ph.standing || quest.left <= 0) questOver(); else ready(false); return; }
  if (match.over) { gameOver(); return; } if (r.turnOver) layout(match.layout, match.golden); ready(r.turnOver);
}
function questOver() {
  const stars = TB.starsFor(quest.down, ph.targets.length); state = 'end'; over = 0; $('hud').hidden = true; world.hand.visible = false; world.players[0].mood = stars ? 'win' : 'sad'; world.players[1].mood = stars ? 'cheer' : 'idle'; world.crowd.forEach(c => { c.mood = stars ? 'cheer' : 'idle'; });
  if (stars) { world.confetti(); sound.win(); } TB.ui.saveStars(quest.ix, stars); setTimeout(() => { if (state === 'end' && quest) TB.ui.stageEnd(quest.ix, stars, quest.down, ph.targets.length); }, 700);
}
function gameOver() {
  state = 'end'; over = 0.9; $('hud').hidden = true; TB.ui.record(match); const w = match.winner; world.hand.visible = false; world.players.forEach((p, i) => { p.mood = w < 0 ? 'cheer' : i === w ? 'win' : 'sad'; }); world.crowd.forEach(c => { c.mood = 'cheer'; }); if (w >= 0) world.confetti(); sound.win();
}
function timeUp() { late = true; if (mode === 'online') net.send({ t: 'late' }); held = false; $('power').hidden = true; world.showDots([], 0); world.players[turn()].charge = 0; fallen = []; score(); }

// ---------- Online ----------
const num = (v, a, b) => (Number.isFinite(v) ? clamp(v, a, b) : null);
function readAim(a) { if (!a) return null; const o = { x: num(a.x, -rules.lineHalfWidth, rules.lineHalfWidth), yaw: num(a.yaw, -AIM.yaw, AIM.yaw), pitch: num(a.pitch, AIM.lo, AIM.hi), power: num(a.power, 0, 1) }; return Object.values(o).includes(null) ? null : o; }
function readRules(r) { const n = (v, list, d) => (list.includes(v) ? v : d), D = TB.DEFAULT_RULES; const seed = r && r.seed; return { ...D, seed: Number.isInteger(seed) && seed > 0 && seed < 4294967296 ? seed : 1, rounds: n(r && r.rounds, [1, 3, 5, 10], D.rounds), throwsPerTurn: n(r && r.throwsPerTurn, [1, 2, 3], D.throwsPerTurn), turnSeconds: n(r && r.turnSeconds, [0, 15, 30, 60], D.turnSeconds) }; }
function connect(host, name, r, code) {
  toMenu(); me = host ? 0 : 1; inbox = [];
  net = new TB.Net({ code: TB.ui.room, connect: () => net.send({ t: 'hello', name, rules: host ? r : undefined }), message, weak: w => { if (w) toast(T().weak, 99, true); else { toastT = 0.01; } },
    error: k => { net = null; const m = T().err[k]; TB.ui.main(); TB.ui.online(m); } });
  net.me = name; net.rules = r; if (host) net.host(); else net.join(code);
}
function message(m) {
  if (m.t === 'hello' && mode !== 'online') { const other = TB.ui.clean(m.name, T()[me ? 'p1' : 'p2']), names = me ? [other, net.me] : [net.me, other]; if (me) net.rules = readRules(m.rules); begin({ mode: 'online', names, rules: net.rules }); return; }
  if (m.t === 'again') { agree[1] = true; rematch(); return; }
  if (m.t === 'aim') { if (state === 'aim' && turn() !== me) { const a = readAim(m.a); if (a) { Object.assign(aim, a); world.players[turn()].charge = a.power; } } return; }
  if (['throw', 'result', 'late'].includes(m.t) && inbox.length < 20) inbox.push(m);
}
function rematch() { if (agree[0] && agree[1] && state === 'end') { inbox = []; begin(reshuffle()); } }
const reshuffle = () => ({ ...cfg, rules: { ...cfg.rules, seed: ((cfg.rules.seed || 1) + 7919) >>> 0 || 1 } }); // a new order of layouts for the next match
function readInbox() {
  const m = inbox[0]; if (!m || turn() === me) return;
  if (state === 'aim' && m.t === 'throw') { inbox.shift(); const a = readAim(m.a); if (a) release(a); else net.fail('left'); }
  else if (state === 'aim' && m.t === 'late') { inbox.shift(); timeUp2(); }
  else if (state === 'fly' && m.t === 'result') { inbox.shift(); const ok = Array.isArray(m.s) && m.s.length === ph.targets.length && m.s.every(s => s === 0 || (Array.isArray(s) && s.length === 7 && s.every(Number.isFinite))); if (ok) result = m.s; else net.fail('left'); }
}
function timeUp2() { late = true; fallen = []; world.players[turn()].charge = 0; score(); }

// ---------- Input ----------
const start = () => { if (mine() && !held && TB.ui.current === '') { held = true; charge = 0; dir = 1; if (mode === 'practice' && prac === 0) { prac = 1; hint(); } } };
const let_go = () => { if (held && mine()) release({ ...aim, power: charge }); held = false; };
addEventListener('keydown', e => {
  if (/^(INPUT|SELECT|BUTTON)$/.test(e.target.tagName) && TB.ui.current) return; if (state !== 'menu' && (/^Arrow/.test(e.code) || e.code === 'Space')) e.preventDefault(); if (e.repeat) return; keys[e.code] = true;
  if (e.code === 'Space') start(); if ((e.code === 'Escape' || e.code === 'KeyP') && state !== 'menu' && state !== 'end') { if (TB.ui.current === 'pause') resume(); else pause(); }
});
addEventListener('keyup', e => { keys[e.code] = false; if (e.code === 'Space') let_go(); });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; walk = 0; held = false; if (mode !== 'online' && !['menu', 'end', 'practice'].includes(mode) && state !== 'end') pause(); });
let drag = null; const cv = $('c');
cv.addEventListener('pointerdown', e => { if (e.pointerType === 'mouse') { if (e.button === 0) start(); } else drag = { id: e.pointerId, x: e.clientX, y: e.clientY }; });
addEventListener('pointermove', e => {
  if (!mine() || TB.ui.current) return;
  if (e.pointerType === 'mouse') { aim.yaw = clamp((e.clientX / innerWidth - 0.5) * 2 * AIM.yaw, -AIM.yaw, AIM.yaw); aim.pitch = clamp((0.72 - e.clientY / innerHeight) * 1.5, AIM.lo, AIM.hi); }
  else if (drag && drag.id === e.pointerId) { aim.yaw = clamp(aim.yaw + (e.clientX - drag.x) * 0.0024, -AIM.yaw, AIM.yaw); aim.pitch = clamp(aim.pitch - (e.clientY - drag.y) * 0.0036, AIM.lo, AIM.hi); drag.x = e.clientX; drag.y = e.clientY; }
});
addEventListener('pointerup', e => { if (drag && drag.id === e.pointerId) drag = null; if (e.pointerType === 'mouse') let_go(); }); addEventListener('contextmenu', e => { if (state !== 'menu') e.preventDefault(); });
$('tThrow').addEventListener('pointerdown', e => { e.preventDefault(); $('tThrow').setPointerCapture(e.pointerId); start(); }); $('tThrow').addEventListener('pointerup', let_go); $('tThrow').addEventListener('pointercancel', () => { held = false; });
for (const [id, d] of [['tL', -1], ['tR', 1]]) { $(id).addEventListener('pointerdown', () => { walk = d; }); for (const n of ['pointerup', 'pointercancel', 'pointerleave']) $(id).addEventListener(n, () => { walk = 0; }); }
function pause() { if (TB.ui.current) return; held = false; TB.ui.paused(mode === 'online'); if (mode !== 'online') sound.suspend(); } function resume() { TB.ui.hide(); sound.resume(); }
$('bPause').onclick = pause; $('bRestart').onclick = () => { $('bRestart').blur(); if (mode === 'practice') { if (state === 'aim') { layout(layoutName); ready(false); } } else begin(cfg); };
$('bNext').onclick = () => { $('bNext').blur(); if (state !== 'aim') return; layoutIx++; layout(rules.layouts[layoutIx % rules.layouts.length]); ready(false); };

// ---------- Every frame ----------
function update(dt) {
  if (toastT > 0 && (toastT -= dt) <= 0) $('toast').classList.remove('on');
  if (net && mode === 'online') readInbox();
  if (state === 'aim') {
    const p = world.players[turn()];
    if (mine()) {
      const w = (keys.KeyD ? 1 : 0) - (keys.KeyA ? 1 : 0) || walk; aim.x = clamp(aim.x + w * dt * 1.9, -rules.lineHalfWidth, rules.lineHalfWidth); aim.yaw = clamp(aim.yaw + ((keys.ArrowRight ? 1 : 0) - (keys.ArrowLeft ? 1 : 0)) * dt * 0.45, -AIM.yaw, AIM.yaw); aim.pitch = clamp(aim.pitch + ((keys.ArrowUp ? 1 : 0) - (keys.ArrowDown ? 1 : 0)) * dt * 0.6, AIM.lo, AIM.hi);
      if (held) { charge += dir * dt / 1.25; if (charge >= 1) { charge = 1; dir = -1; } if (charge <= 0) { charge = 0; dir = 1; } } p.charge = held ? 0.25 + charge * 0.75 : 0; $('power').hidden = !held; $('power').firstElementChild.style.width = charge * 100 + '%';
      const pts = ph.preview({ ...aim, power: held ? charge : 0.6 }); world.showDots(pts, mode === 'practice' ? 40 : quest ? 17 : 11);
      if (mode === 'online' && (sent -= dt) <= 0) { sent = 0.12; net.send({ t: 'aim', a: { x: aim.x, yaw: aim.yaw, pitch: aim.pitch, power: held ? charge : 0 } }); }
    } else { world.showDots([], 0); $('power').hidden = true; }
    if (cpu) { cpu.t -= dt; const g = cpu.goal, k = Math.min(1, dt * 3.5); aim.x += (g.x - aim.x) * k; aim.yaw += (g.yaw - aim.yaw) * k; aim.pitch += (g.pitch - aim.pitch) * k; if (cpu.t < 0) p.charge = Math.min(1, -cpu.t / 0.7); if (cpu.t < -0.8) { const c = cpu.goal; cpu = null; release(c); } }
    else if (match && rules.turnSeconds) { timer = Math.max(0, timer - dt); $('timer').textContent = Math.ceil(timer); $('timer').classList.toggle('low', timer < 6); if (timer <= 0 && mine()) timeUp(); }
  } else if (state === 'windup') { if ((wait -= dt) <= 0) { ph.throwBall(aim); world.hand.visible = false; sound.throwBall(aim.power); state = 'fly'; } }
  else if (state === 'fly') { if (slow > 0) { slow -= dt; if (slow <= 0) slow = -1; } ph.step(slow > 0 ? dt * 0.28 : dt); const remote = mode === 'online' && turn() !== me; if (remote ? result && (ph.settled() || ph.time > 6.5) : ph.settled()) finish(); }
  else if (state === 'between') { if ((wait -= dt) <= 0) next(); }
  else if (state === 'end' && over > 0 && (over -= dt) <= 0) { const w = match.winner, my = mode === 'solo' ? 0 : mode === 'online' ? me : -1; TB.ui.end(match, w < 0 ? T().draw : w === my ? T().youWin : T().wins(match.names[w])); }
}
let last = performance.now(), broken = false, pace = 1 / 60, calm = 4;
function frame(now) {
  requestAnimationFrame(frame); if (broken) return; const raw = (now - last) / 1000, dt = clamp(raw, 0, 0.05); last = now;
  if (raw < 0.5) { pace += (raw - pace) * 0.03; if ((calm -= raw) < 0 && pace > 1 / 32) { calm = 4; world.ease(); } } else calm = 4;
  try {
    const stop = TB.ui.current === 'pause' && mode !== 'online'; if (!stop) { update(dt); sound.update(dt); }
    world.update(stop ? 0 : dt, { view: state === 'menu' ? 'menu' : state === 'end' ? 'end' : state === 'aim' || state === 'windup' ? 'aim' : 'fly', aim, turn: turn(), solo: mode === 'practice' || !!quest, high: layoutName === 'wall' });
  } catch (e) { broken = true; console.error(e); $('hud').hidden = true; TB.ui.fatal(T().err.oops); }
}
TB.ui.handlers({ start: begin, practice: () => begin({ mode: 'practice', rules: { ...TB.DEFAULT_RULES, turnSeconds: 0 }, names: [] }), toMenu, resume, host: (n, r) => connect(true, n, r), join: (c, n) => connect(false, n, null, c), again: () => { if (mode === 'online') { agree[0] = true; net.send({ t: 'again' }); rematch(); } else begin(quest ? cfg : reshuffle()); }, stage: ix => begin({ mode: 'quest', stage: ix, rules: { ...TB.DEFAULT_RULES, turnSeconds: 0 }, names: [] }), settings: () => world.quality(S.low) });
addEventListener('resize', () => world.resize()); world.quality(S.low); world.snap = true; TB.ui.main(); requestAnimationFrame(frame);
const people = TB.loadPeople(world, 'people-data.js?v=4');
TB.debug = { people, aim, release, update, get state() { return state; }, get match() { return match; }, get ph() { return ph; }, get net() { return net; }, world };
})();
