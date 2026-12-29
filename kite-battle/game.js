'use strict';
(() => {
// ---------- Settings you can tune ----------
const CFG = {
  speed: 560, response: 5.5, dash: 620, dashWait: 1.5,
  cutBase: 2, cutSpeed: 24,        // damage per second while lines cross
  powerEvery: 9, sharpTime: 7,
};
// skill 0..1; who = index into the rival names; gust = wind strength
const LEVELS = [
  { who: [0], skill: .1, gust: 350 },
  { who: [1], skill: .28, gust: 700 },
  { who: [2, 3], skill: .22, gust: 700 },
  { who: [4], skill: .65, gust: 1300 },
  { who: [5], skill: .9, gust: 1100 },
];
const KITES = [ // main colour, second colour, shape
  ['#1c9c74', '#ffd23f', 'diamond'], ['#e0559a', '#fff0b8', 'butterfly'], ['#3569c9', '#ffffff', 'diamond'],
  ['#f08a24', '#2b2f77', 'diamond'], ['#7b45b5', '#ffcf4a', 'butterfly'], ['#20242e', '#f2b01e', 'naga'],
];
const ME = ['#d8352a', '#ffd23f', 'diamond'], P2 = ['#2466c4', '#ffffff', 'diamond'];
// Time of day per level: sky top, sky bottom, sea, grass, sun height, light
const DAY = [
  ['#3f9fd0', '#cdeef2', '#2f93a8', '#6fa84a', .62, '#fff8dc'], ['#4b9ac9', '#f2ecc8', '#3a95a3', '#7aa548', .48, '#fff0b8'],
  ['#5a83b8', '#ffd79a', '#4d8a9b', '#7d9a44', .32, '#ffe19a'], ['#6a5a9c', '#ffa766', '#7a6d8e', '#6e8142', .17, '#ffc873'],
  ['#3a3468', '#ee6f55', '#69496f', '#51613c', .06, '#ff9a5c'],
];

// ---------- Helpers ----------
const $ = id => document.getElementById(id);
const clamp = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v)), lerp = (a, b, t) => a + (b - a) * t, rand = (a, b) => a + Math.random() * (b - a);
const fmt = s => `${Math.floor(s / 60)}:${String(Math.floor(s % 60)).padStart(2, '0')}`;
const store = { get(k) { try { return localStorage.getItem(k); } catch { return null; } }, set(k, v) { try { localStorage.setItem(k, v); } catch { /* private mode */ } } };
const isTouch = matchMedia('(pointer: coarse)').matches;

// ---------- Canvas ----------
const cv = $('c'), g = cv.getContext('2d');
let scale = 1, W = 1100, H = 640, GY = 550, HZ = 470; // world size, ground line, horizon
function resize() {
  const d = Math.min(devicePixelRatio || 1, 2); cv.width = innerWidth * d; cv.height = innerHeight * d;
  const s = Math.min(innerWidth / 760, innerHeight / 640); W = innerWidth / s; H = innerHeight / s; scale = s * d; GY = H - 78; HZ = H - 165;
  placeAnchors();
}

// ---------- State ----------
let mode = 'menu', twoP = false, level = 0, T, kites = [], me = null, time = 0, clock = 0, outT = 0, outcome = null, slow = 0, shake = 0;
let sparks = [], power = null, powerT = 5, ups = { hp: 1, cut: 1, speed: 1 }, runTime = 0, score = [0, 0];
const wind = { base: 40, gust: 0, dir: 1, t: 6, phase: 'calm', power: 500 };

function makeKite(o) {
  return Object.assign({ x: 0, y: 0, vx: 0, vy: 0, hp: 100, max: 100, cut: 1, speed: CFG.speed, dash: 0, sharp: 0, alive: true, spin: 0, ang: 0, tail: [], line: [], wish: { x: 0, y: 0 },
    ai: null, team: 0, name: '', look: ME, ax: 0, frac: .3, crossed: false }, o);
}
const makeAI = skill => ({ skill, state: 'wait', t: rand(1.2, 2.2), gx: 0, gy: 0, side: 1, off: rand(0, 9) });
function placeAnchors() {
  for (const k of kites) k.ax = W * k.frac;
}
function setup(list) {
  kites = list; placeAnchors(); sparks = []; power = null; powerT = 6; outcome = null; outT = 0; slow = 0; time = 0;
  Object.assign(wind, { gust: 0, phase: 'calm', t: rand(6, 9) });
  for (const k of kites) { k.x = k.ax + (k.frac < .5 ? -40 : 40); k.y = H * .42; k.tail = Array.from({ length: 12 }, (_, i) => ({ x: k.x, y: k.y + i * 9 })); buildLine(k); }
}
const rivalStats = s => ({ hp: 85 + s * 60, max: 85 + s * 60, cut: .75 + s * .55, speed: 330 + s * 230 });
function startLevel() {
  const L = LEVELS[level], n = L.who.length;
  me = makeKite({ name: T.you, frac: .27, hp: 100 * ups.hp, max: 100 * ups.hp, cut: ups.cut, speed: CFG.speed * ups.speed });
  const foes = L.who.map((w, i) => makeKite({ who: w, name: T.rivals[w], team: 1, look: KITES[w], ai: makeAI(L.skill), frac: n > 1 ? .62 + i * .22 : .73, ...rivalStats(L.skill) }));
  wind.power = L.gust; twoP = false; setup([me, ...foes]); ptr.x = me.x; ptr.y = me.y; ptr.on = false; play();
  say(T.versus(foes.map(f => f.name).join(T.and)) + (level === 0 ? '\n' + T.hint : ''), level === 0 ? 5 : 2.5);
}
function startDuel() {
  twoP = true; wind.power = 800; level = Math.min(4, score[0] + score[1] + 1);
  setup([makeKite({ name: T.p1, frac: .27 }), makeKite({ name: T.p2, team: 1, look: P2, frac: .73 })]); me = null; play();
  say(`${score[0]} : ${score[1]}`, 1.5);
}
function demo() {
  twoP = false; level = 2; me = null; wind.power = 500;
  setup([makeKite({ look: ME, frac: .15, ai: makeAI(.5), hp: 1e9 }), makeKite({ look: KITES[4], team: 1, frac: .85, ai: makeAI(.5), hp: 1e9 })]);
}
function play() {
  mode = 'play'; sticks.clear(); for (const id of ['menu', 'over']) $(id).hidden = true; $('hud').hidden = false; $('pauseBtn').hidden = false;
  if (document.activeElement) document.activeElement.blur();
  buildBars(); initSound(); drums();
}

// ---------- Input ----------
const keys = {}, ptr = { x: 0, y: 0, on: false }, sticks = new Map();
const toWorld = e => ({ x: e.clientX * W / innerWidth, y: e.clientY * H / innerHeight });
addEventListener('keydown', e => {
  if (mode === 'play' && (/^Arrow/.test(e.code) || e.code === 'Space' || e.code === 'Enter')) e.preventDefault();
  if (e.repeat) return; keys[e.code] = true;
  if (mode === 'play') {
    if (e.code === 'Escape' || e.code === 'KeyP') return pause();
    if (twoP) { if (e.code === 'KeyF') pull(kites[0]); if (e.code === 'Enter' || e.code === 'NumpadEnter') pull(kites[1]); }
    else if (e.code === 'Space' || e.code === 'KeyF') pull(me);
  } else if (mode === 'pause' && (e.code === 'Escape' || e.code === 'KeyP')) resume();
});
addEventListener('keyup', e => { keys[e.code] = false; });
addEventListener('blur', () => { for (const k in keys) keys[k] = false; if (mode === 'play') pause(); });
cv.addEventListener('pointerdown', e => {
  if (mode !== 'play') return; const p = toWorld(e);
  if (twoP) { sticks.set(e.pointerId, { who: p.x < W / 2 ? 0 : 1, bx: p.x, by: p.y, x: p.x, y: p.y, t: performance.now() }); return; }
  aim(e); if (e.pointerType === 'mouse') pull(me); else sticks.set(e.pointerId, { t: performance.now(), sx: p.x, sy: p.y });
});
function aim(e) { const p = toWorld(e); ptr.x = p.x; ptr.y = p.y - (e.pointerType === 'mouse' ? 0 : 60); ptr.on = true; }
addEventListener('pointermove', e => {
  if (mode !== 'play') return;
  if (twoP) { const s = sticks.get(e.pointerId); if (s) Object.assign(s, toWorld(e)); }
  else if (e.pointerType === 'mouse' || sticks.has(e.pointerId)) aim(e);
});
const lift = e => {
  const s = sticks.get(e.pointerId); if (!s) return; sticks.delete(e.pointerId);
  if (mode === 'play' && e.type === 'pointerup' && performance.now() - s.t < 200) { if (twoP) pull(kites[s.who]); else pull(me); }
};
addEventListener('pointerup', lift); addEventListener('pointercancel', lift);
const axis = (l, r, u, d) => { const x = (keys[r] ? 1 : 0) - (keys[l] ? 1 : 0), y = (keys[d] ? 1 : 0) - (keys[u] ? 1 : 0), m = Math.hypot(x, y) || 1; return { x: x / m, y: y / m }; };

function pull(k) {
  if (!k || !k.alive || k.dash > 0 || mode === 'over') return;
  let x = k.wish.x, y = k.wish.y, m = Math.hypot(x, y); if (m < 30) { x = k.vx; y = k.vy; m = Math.hypot(x, y); } if (m < 5) { x = 0; y = -1; m = 1; }
  k.vx += x / m * CFG.dash; k.vy += y / m * CFG.dash; k.dash = CFG.dashWait; if (mode === 'play') hiss(2600, .12, .22);
}

// ---------- Simulation ----------
const hand = k => ({ x: k.ax + 13, y: GY - 34 });
function buildLine(k) {
  const h = hand(k), sag = 26 + 40 * (1 - clamp(Math.hypot(k.vx, k.vy) / 400)), mx = (h.x + k.x) / 2, my = (h.y + k.y) / 2 + sag;
  k.line.length = 0;
  for (let i = 0; i <= 12; i++) { const t = i / 12, u = 1 - t; k.line.push({ x: u * u * h.x + 2 * u * t * mx + t * t * k.x, y: u * u * h.y + 2 * u * t * my + t * t * k.y }); }
}
function crossing(a, b) {
  for (let i = 0; i < 12; i++) for (let j = 0; j < 12; j++) {
    const p = a.line[i], q = a.line[i + 1], r = b.line[j], s = b.line[j + 1];
    const ax = q.x - p.x, ay = q.y - p.y, bx = s.x - r.x, by = s.y - r.y, d = ax * by - ay * bx; if (Math.abs(d) < 1e-9) continue;
    const t = ((r.x - p.x) * by - (r.y - p.y) * bx) / d, u = ((r.x - p.x) * ay - (r.y - p.y) * ax) / d;
    if (t >= 0 && t <= 1 && u >= 0 && u <= 1) return { x: p.x + ax * t, y: p.y + ay * t };
  }
  return null;
}
function think(k, dt) {
  const a = k.ai, foe = kites.filter(o => o.alive && o.team !== k.team).sort((p, q) => Math.abs(p.x - k.x) - Math.abs(q.x - k.x))[0];
  const homeX = k.ax + Math.sin(clock * .9 + a.off) * 70, homeY = H * .3 + Math.cos(clock * 1.2 + a.off) * 45;
  a.t -= dt; let gx = homeX, gy = homeY, gain = 2.4;
  if (!foe) { /* fly home */ }
  else if (a.state === 'wait') {
    if (k.crossed && a.skill > .45) a.t -= dt * 3; // good fliers answer an attack quickly
    if (a.t <= 0) {
      const q = foe.line[8]; a.side = Math.sign(q.x - k.x) || 1; a.state = 'attack'; a.t = 1.7;
      a.gy = clamp(q.y - rand(10, 130), 70, GY - 170); a.gx = q.x + a.side * rand(110, 210);
    }
  } else if (a.state === 'attack') {
    gx = a.gx; gy = a.gy; gain = 5;
    if (Math.abs(foe.line[8].x - k.x) < 190 && Math.random() < a.skill * 3 * dt) pull(k);
    if (a.t <= 0 || Math.hypot(k.x - gx, k.y - gy) < 45) { a.state = 'wait'; a.t = lerp(2.6, .75, a.skill) * rand(.7, 1.3); }
  }
  if (a.state === 'wait' && power && a.skill > .3 && Math.hypot(power.x - k.x, power.y - k.y) < 320) { gx = power.x; gy = power.y; gain = 4; }
  k.wish.x = (gx - k.x) * gain; k.wish.y = (gy - k.y) * gain;
}
function control(k, i) {
  if (k.ai) return;
  const ks = twoP ? (i ? axis('ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown') : axis('KeyA', 'KeyD', 'KeyW', 'KeyS'))
    : (() => { const a = axis('ArrowLeft', 'ArrowRight', 'ArrowUp', 'ArrowDown'), b = axis('KeyA', 'KeyD', 'KeyW', 'KeyS'); return a.x || a.y ? a : b; })();
  let x = ks.x * k.speed, y = ks.y * k.speed;
  if (twoP) { for (const s of sticks.values()) if (s.who === i) { const dx = s.x - s.bx, dy = s.y - s.by, m = Math.hypot(dx, dy); if (m > 8) { const f = Math.min(1, m / 60) / m * k.speed; x = dx * f; y = dy * f; } } }
  else if (x || y) ptr.on = false;
  else if (ptr.on) { x = (ptr.x - k.x) * 7; y = (ptr.y - k.y) * 7; }
  k.wish.x = x; k.wish.y = y;
}
function update(dt) {
  if (slow > 0) { slow -= dt; dt *= .3; }
  clock += dt; time += dt; if (mode === 'play' && !twoP && !outcome) runTime += dt;
  // Wind: calm, a warning, then a gust
  wind.t -= dt;
  if (wind.t <= 0) {
    if (wind.phase === 'calm') { wind.phase = 'warn'; wind.t = 1.1; wind.dir = Math.random() < .5 ? -1 : 1; if (mode === 'play' && !outcome) say(wind.dir > 0 ? T.gustR : T.gustL, 1.6); }
    else if (wind.phase === 'warn') { wind.phase = 'gust'; wind.t = 2.4; } else { wind.phase = 'calm'; wind.t = rand(7, 12); }
  }
  wind.gust = lerp(wind.gust, wind.phase === 'gust' ? wind.dir * wind.power : 0, 1 - Math.exp(-3 * dt));
  const wx = wind.base * Math.sin(clock * .4) + wind.gust;

  kites.forEach((k, i) => {
    k.crossed = false; k.dash = Math.max(0, k.dash - dt); k.sharp = Math.max(0, k.sharp - dt);
    if (!k.alive) { k.vx += (120 * Math.sign(wx || 1) - k.vx) * dt; k.vy += (70 * Math.sin(clock * 2) + 45 - k.vy) * dt; k.spin += dt * 2.6; }
    else {
      if (k.ai) think(k, dt); else control(k, i);
      const m = Math.hypot(k.wish.x, k.wish.y); if (m > k.speed) { k.wish.x *= k.speed / m; k.wish.y *= k.speed / m; }
      const f = 1 - Math.exp(-CFG.response * dt);
      k.vx += (k.wish.x - k.vx) * f + wx * dt; k.vy += (k.wish.y - k.vy) * f;
    }
    k.x += k.vx * dt; k.y += k.vy * dt;
    if (k.alive) {
      if (k.x < 36 || k.x > W - 36) { k.x = clamp(k.x, 36, W - 36); k.vx *= -.2; }
      if (k.y < 60 || k.y > GY - 140) { k.y = clamp(k.y, 60, GY - 140); k.vy *= -.2; }
      buildLine(k);
    }
    k.ang = lerp(k.ang, clamp(k.vx / 700, -.8, .8), 1 - Math.exp(-9 * dt));
    let px = k.x, py = k.y + 30; for (const p of k.tail) { p.x += wx * .06 * dt; p.y += 60 * dt; const dx = p.x - px, dy = p.y - py, d = Math.hypot(dx, dy) || 1, L = 9; if (d > L) { p.x = px + dx / d * L; p.y = py + dy / d * L; } px = p.x; py = p.y; }
  });

  // Line fights
  let zing = 0;
  for (let i = 0; i < kites.length; i++) for (let j = i + 1; j < kites.length; j++) {
    const a = kites[i], b = kites[j]; if (!a.alive || !b.alive || a.team === b.team || outcome) continue;
    const p = crossing(a, b); if (!p) continue; a.crossed = b.crossed = true;
    const bite = k => (CFG.cutBase + CFG.cutSpeed * clamp(Math.hypot(k.vx, k.vy) / 600, 0, 1.6)) * k.cut * (k.sharp > 0 ? 1.7 : 1);
    const da = bite(b), db = bite(a); a.hp -= da * dt; b.hp -= db * dt; zing = Math.max(zing, da, db);
    if (Math.random() < (da + db) * dt * .9) sparks.push({ x: p.x, y: p.y, vx: rand(-150, 150), vy: rand(-190, 60), t: .45, c: da > db ? a.look[0] : b.look[0] });
    if (a.hp <= 0 || b.hp <= 0) cut(a.hp / a.max < b.hp / b.max ? a : b);
  }
  if (snd.zing) snd.zing.gain.value = mode === 'play' ? clamp(zing / 90) * .1 : 0;
  sparks = sparks.filter(s => { s.t -= dt; s.x += s.vx * dt; s.y += s.vy * dt; s.vy += 500 * dt; return s.t > 0; });
  shake = Math.max(0, shake - dt * 2.5);

  // Power-ups drift across the sky
  if (mode === 'play' && !outcome) {
    if (!power && (powerT -= dt) <= 0) { const d = Math.random() < .5 ? 1 : -1; power = { x: d > 0 ? -30 : W + 30, y: rand(110, GY - 230), d, type: Math.random() < .5 ? 'sharp' : 'repair' }; }
    if (power) {
      power.x += power.d * 75 * dt;
      const k = kites.find(o => o.alive && Math.hypot(o.x - power.x, o.y - power.y) < 48);
      if (k) { if (power.type === 'sharp') k.sharp = CFG.sharpTime; else k.hp = Math.min(k.max, k.hp + 30); if (!k.ai) say(T[power.type], 1.3); note(660, .08, .2); note(990, .08, .3, .09); }
      if (k || power.x < -60 || power.x > W + 60) { power = null; powerT = CFG.powerEvery; }
    }
  }
  if (outcome && (outT += dt) > 1.6 && mode === 'play') showResult();
}
function cut(k) {
  k.hp = 0; k.alive = false; k.crossed = false; k.vy = -120; slow = .9; shake = 1; snap();
  for (let i = 0; i < 22; i++) sparks.push({ x: k.x, y: k.y + 20, vx: rand(-260, 260), vy: rand(-280, 120), t: rand(.4, .9), c: k.look[i % 2] });
  say(k === me ? T.youCut : T.cut(k.name), 2.2);
  if (!kites.some(o => o.alive && o.team === k.team)) { outcome = { loser: k, by: kites.find(o => o.alive && o.team !== k.team) }; if (k !== me) cheer(); }
}

// ---------- Screens ----------
function applyLang() {
  T = STRINGS[lang]; document.documentElement.lang = lang; document.querySelectorAll('[data-t]').forEach(e => { e.textContent = T[e.dataset.t]; });
  $('how').replaceChildren(...(isTouch ? T.howTouch : T.howMouse).map(s => { const l = document.createElement('li'); l.textContent = s; return l; }));
  $('pauseBtn').textContent = T.pause; $('mute').textContent = snd.off ? T.soundOff : T.soundOn;
}
function buildBars() {
  for (const [id, team] of [['sl', 0], ['sr', 1]]) $(id).replaceChildren(...kites.filter(k => k.team === team).map(k => {
    const d = document.createElement('div'), n = document.createElement('div'), b = document.createElement('div'); n.className = 'name'; n.textContent = k.name; b.className = 'bar';
    k.bar = document.createElement('i'); b.append(k.bar); d.append(n, b); return d;
  }));
}
let msgT = 0;
function say(s, t) { if (mode !== 'play') return; $('msg').style.whiteSpace = 'pre-line'; $('msg').textContent = s; $('msg').classList.add('on'); msgT = t; }
function panel(title, text, go, fn) {
  $('oTitle').textContent = title; $('oText').textContent = text; $('picks').replaceChildren(); $('oGo').textContent = go || ''; $('oGo').hidden = !go; $('oGo').onclick = fn; $('oMenu').hidden = !go;
  $('over').hidden = false; $('pauseBtn').hidden = true; if (go) $('oGo').focus();
}
function pause() { mode = 'pause'; if (snd.ctx) snd.ctx.suspend(); panel(T.paused, '', T.resume, resume); }
function resume() { mode = 'play'; $('over').hidden = true; $('pauseBtn').hidden = false; $('oGo').blur(); if (snd.ctx) snd.ctx.resume(); }
function newRun() { level = 0; runTime = 0; ups = { hp: 1, cut: 1, speed: 1 }; startLevel(); }
function newMatch() { score = [0, 0]; startDuel(); }
function showResult() {
  mode = 'over'; $('hud').hidden = true; if (snd.zing) snd.zing.gain.value = 0;
  const { loser, by } = outcome;
  if (twoP) {
    score[by.team]++;
    if (score[by.team] === 2) panel(T.match(by.name), T.matchText(...score), T.again, newMatch); else panel(T.round(by.name, ...score), '', T.nextRound, startDuel);
  } else if (loser === me) panel(T.lose, T.loseText(by.name), T.retry, startLevel);
  else if (level === LEVELS.length - 1) {
    const b = Math.min(+store.get('kb_best') || 1e9, runTime); store.set('kb_best', String(b)); panel(T.champ, T.champText(fmt(runTime), fmt(b)), T.again, newRun);
  } else {
    panel(T.win, T.next(LEVELS[level + 1].who.map(w => T.rivals[w]).join(T.and)));
    $('picks').replaceChildren(...T.up.map(([a, b], i) => {
      const x = document.createElement('button'), s = document.createElement('small'); x.textContent = a; s.textContent = b; x.append(s);
      x.onclick = () => { if (i === 0) ups.hp += .25; if (i === 1) ups.cut += .2; if (i === 2) ups.speed += .1; level++; startLevel(); }; return x;
    })); $('picks').firstChild.focus();
  }
}
$('one').onclick = newRun; $('two').onclick = newMatch; $('pauseBtn').onclick = pause;
$('oMenu').onclick = () => { mode = 'menu'; $('over').hidden = true; $('hud').hidden = true; $('menu').hidden = false; $('pauseBtn').hidden = true; if (snd.ctx) snd.ctx.resume(); demo(); };
$('lang').onclick = () => { lang = lang === 'en' ? 'si' : 'en'; store.set('kb_lang', lang); applyLang(); };
$('mute').onclick = () => { snd.off = !snd.off; store.set('kb_mute', snd.off ? '1' : ''); if (snd.out) snd.out.gain.value = snd.off ? 0 : 1; applyLang(); $('mute').blur(); };

// ---------- Sound, made in code ----------
const snd = { ctx: null, off: store.get('kb_mute') === '1' };
function initSound() {
  if (snd.ctx) { snd.ctx.resume(); return; } const AC = window.AudioContext || window.webkitAudioContext; if (!AC) return;
  const c = snd.ctx = new AC(); snd.out = c.createGain(); snd.out.gain.value = snd.off ? 0 : 1; snd.out.connect(c.destination);
  snd.buf = c.createBuffer(1, c.sampleRate * 2, c.sampleRate); const d = snd.buf.getChannelData(0); for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
  const loop = (f, q) => { const s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(); s.buffer = snd.buf; s.loop = true; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = q; v.gain.value = 0; s.connect(b).connect(v).connect(snd.out); s.start(); return v; };
  snd.wind = loop(420, .6); snd.zing = loop(5200, 5);
}
function hiss(f, vol, dur, delay = 0) {
  const c = snd.ctx; if (!c) return; const s = c.createBufferSource(), b = c.createBiquadFilter(), v = c.createGain(), t = c.currentTime + delay; s.buffer = snd.buf; b.type = 'bandpass'; b.frequency.value = f; b.Q.value = .8;
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); s.connect(b).connect(v).connect(snd.out); s.start(t, Math.random()); s.stop(t + dur);
}
function note(f, vol, dur, delay = 0, end = f) {
  const c = snd.ctx; if (!c) return; const o = c.createOscillator(), v = c.createGain(), t = c.currentTime + delay; o.frequency.setValueAtTime(f, t); o.frequency.exponentialRampToValueAtTime(end, t + dur);
  v.gain.setValueAtTime(vol, t); v.gain.exponentialRampToValueAtTime(.001, t + dur); o.connect(v).connect(snd.out); o.start(t); o.stop(t + dur);
}
const drums = () => [[0, 1], [.18, 0], [.27, 0], [.36, 1], [.54, 0], [.72, 1], [.81, 1], [.9, 0]].forEach(([t, low]) => { note(low ? 130 : 290, .3, .16, t, low ? 62 : 190); hiss(low ? 500 : 1700, .12, .07, t); });
const snap = () => { note(1900, .22, .16, 0, 170); hiss(3200, .5, .16); };
const cheer = () => { for (let i = 0; i < 9; i++) hiss(rand(750, 1500), .13, .7, .15 + i * .09); [523, 659, 784].forEach((f, i) => note(f, .12, .4, .15 + i * .13)); };

// ---------- Drawing ----------
const clouds = Array.from({ length: 6 }, (_, i) => ({ x: i / 6, y: .1 + (i * 37 % 40) / 100, s: .7 + (i * 53 % 60) / 100 }));
const crowd = Array.from({ length: 26 }, (_, i) => ({ x: (i * .618) % 1, h: 13 + (i * 7) % 8, c: ['#c8473c', '#f3e6c4', '#2d6f8f', '#e6a336', '#7a4a86', '#3b8a5c'][i % 6] }));
const ellipse = (x, y, a, b) => { g.beginPath(); g.ellipse(x, y, a, b, 0, 0, 7); g.fill(); };
function backdrop() {
  const D = DAY[level], sky = g.createLinearGradient(0, 0, 0, HZ); sky.addColorStop(0, D[0]); sky.addColorStop(1, D[1]); g.fillStyle = sky; g.fillRect(-20, -20, W + 40, HZ + 22);
  const sx = W * .55, sy = HZ - D[4] * HZ, gl = g.createRadialGradient(sx, sy, 8, sx, sy, 230); gl.addColorStop(0, D[5]); gl.addColorStop(1, 'rgba(255,240,200,0)'); g.globalAlpha = .75; g.fillStyle = gl; g.fillRect(sx - 230, Math.max(-20, sy - 230), 460, Math.min(460, HZ - sy + 230)); g.globalAlpha = 1;
  g.fillStyle = D[5]; g.beginPath(); g.arc(sx, sy, 30, 0, 7); g.save(); g.clip(); g.fillRect(sx - 40, sy - 40, 80, Math.min(80, HZ - sy + 40)); g.restore();
  g.fillStyle = 'rgba(255,255,255,.55)';
  for (const c of clouds) { const x = ((c.x * (W + 300) + clock * 9 * c.s) % (W + 300)) - 150, y = c.y * HZ, s = c.s; g.beginPath(); g.ellipse(x, y, 62 * s, 13 * s, 0, 0, 7); g.ellipse(x - 18 * s, y - 11 * s, 27 * s, 17 * s, 0, 0, 7); g.ellipse(x + 17 * s, y - 8 * s, 24 * s, 13 * s, 0, 0, 7); g.fill(); }
  // Far kites
  for (let i = 0; i < 7; i++) { const x = W * ((i * .37 + .08) % 1) + Math.sin(clock * .5 + i) * 18, y = HZ * (.42 + (i * 29 % 38) / 100) + Math.cos(clock * .7 + i * 2) * 10; g.globalAlpha = .5; g.fillStyle = crowd[i].c; g.beginPath(); g.moveTo(x, y - 8); g.lineTo(x + 6, y); g.lineTo(x, y + 9); g.lineTo(x - 6, y); g.fill(); g.strokeStyle = crowd[i].c; g.lineWidth = 1; g.beginPath(); g.moveTo(x, y + 9); g.quadraticCurveTo(x + 7, y + 17, x + Math.sin(clock * 3 + i) * 5, y + 28); g.stroke(); g.globalAlpha = 1; }
  // Sea, ships and promenade
  g.fillStyle = D[2]; g.fillRect(-20, HZ, W + 40, 60);
  g.fillStyle = 'rgba(30,40,60,.6)'; for (const [f, s] of [[.14, 1], [.82, .7]]) { const x = W * f + clock * 1.5 % 60; g.beginPath(); g.moveTo(x - 38 * s, HZ - 7 * s); g.lineTo(x + 40 * s, HZ - 7 * s); g.lineTo(x + 32 * s, HZ + 2); g.lineTo(x - 32 * s, HZ + 2); g.fill(); g.fillRect(x - 28 * s, HZ - 17 * s, 12 * s, 11 * s); g.fillRect(x - 10 * s, HZ - 12 * s, 34 * s, 6 * s); }
  g.strokeStyle = 'rgba(255,255,255,.4)'; g.lineWidth = 2; for (let r = 0; r < 4; r++) for (let x = (r * 37 + clock * (6 + r * 3)) % 90 - 90; x < W; x += 90) { g.beginPath(); g.moveTo(x, HZ + 10 + r * 11); g.lineTo(x + 20 + r * 7, HZ + 10 + r * 11); g.stroke(); }
  g.fillStyle = D[5]; g.globalAlpha = .45; for (let r = 0; r < 6; r++) { const w = 14 + r * 9 + Math.sin(clock * 3 + r) * 6; g.fillRect(sx - w, HZ + 3 + r * 8, w * 2, 3); } g.globalAlpha = 1;
  g.fillStyle = '#d9c7a4'; g.fillRect(-20, HZ + 52, W + 40, 12); g.fillStyle = '#b29d7b'; g.fillRect(-20, HZ + 61, W + 40, 4);
  // Grass
  g.fillStyle = D[3]; g.fillRect(-20, HZ + 65, W + 40, H); g.fillStyle = 'rgba(255,255,220,.1)'; for (let i = 0; i < 4; i++) g.fillRect(-20, HZ + 72 + i * i * 9, W + 40, 4 + i * 3);
  for (const c of crowd) { const x = c.x * W, y = HZ + 66; g.fillStyle = c.c; g.fillRect(x - 3, y - c.h, 6, c.h - 4); g.fillStyle = '#4b2f22'; g.beginPath(); g.arc(x, y - c.h - 3, 3, 0, 7); g.fill(); g.fillRect(x - 3, y - 5, 2, 5); g.fillRect(x + 1, y - 5, 2, 5); }
  // Food carts
  for (const [f, a, b] of [[.08, '#d8352a', '#fff8e8'], [.5, '#0f7f86', '#fff8e8'], [.93, '#e6a336', '#fff8e8']]) {
    const x = W * f, y = HZ + 84; g.fillStyle = '#7b4f2e'; g.fillRect(x - 27, y - 22, 54, 18); g.fillStyle = '#e9d9b0'; g.fillRect(x - 24, y - 42, 3, 22); g.fillRect(x + 21, y - 42, 3, 22);
    for (let i = 0; i < 6; i++) { g.fillStyle = i % 2 ? b : a; g.beginPath(); g.moveTo(x - 33 + i * 11, y - 42); g.lineTo(x - 22 + i * 11, y - 42); g.lineTo(x - 18 + i * 7.3, y - 54); g.lineTo(x - 22 + i * 7.3, y - 54); g.fill(); }
    g.fillStyle = '#2f2620'; for (const o of [-16, 16]) { g.beginPath(); g.arc(x + o, y, 7, 0, 7); g.fill(); }
  }
}
function flier(k) {
  const x = k.ax, y = GY + 26, h = hand(k), a = Math.atan2(k.y - h.y, k.x - h.x), skin = '#7a4a2f';
  g.fillStyle = 'rgba(20,40,20,.28)'; ellipse(x, y, 24, 5);
  g.strokeStyle = skin; g.lineWidth = 6; g.lineCap = 'round'; g.beginPath(); g.moveTo(x - 5, y - 24); g.lineTo(x - 9, y - 2); g.moveTo(x + 5, y - 24); g.lineTo(x + 8, y - 2); g.stroke();
  g.fillStyle = k.look[1] === '#ffffff' ? '#f3e6c4' : k.look[1]; g.fillRect(x - 10, y - 32, 20, 14); g.fillStyle = k.look[0]; g.beginPath(); g.roundRect(x - 11, y - 60, 22, 31, 6); g.fill();
  g.strokeStyle = skin; g.lineWidth = 5; g.beginPath(); g.moveTo(x - 7, y - 54); g.lineTo(h.x - 3, h.y + 6); g.moveTo(x + 8, y - 54); g.lineTo(h.x + Math.cos(a) * 5, h.y + Math.sin(a) * 5); g.stroke();
  g.fillStyle = '#c9974e'; g.fillRect(h.x - 5, h.y - 4, 10, 9); g.fillStyle = skin; g.beginPath(); g.arc(x, y - 70, 9.5, 0, 7); g.fill(); g.fillStyle = '#1b1512'; g.beginPath(); g.arc(x, y - 72, 10, Math.PI * .95, Math.PI * 2.05); g.fill();
}
function drawLine(k) {
  if (!k.alive) return; const f = clamp(k.hp / k.max); g.lineCap = 'round'; g.beginPath(); k.line.forEach((p, i) => (i ? g.lineTo(p.x, p.y) : g.moveTo(p.x, p.y)));
  if (k.sharp > 0) { g.strokeStyle = 'rgba(255,240,120,.55)'; g.lineWidth = 8; g.stroke(); }
  g.strokeStyle = 'rgba(20,40,60,.4)'; g.lineWidth = 4; g.stroke(); g.strokeStyle = f < .3 ? (Math.sin(clock * 16) > 0 ? '#ff4433' : '#ffffff') : '#ffffff'; g.lineWidth = 1 + 1.4 * f; g.stroke();
}
function poly(pts, c) { g.fillStyle = c; g.beginPath(); pts.forEach(([x, y], i) => (i ? g.lineTo(x, y) : g.moveTo(x, y))); g.closePath(); g.fill(); }
function drawKite(k) {
  const [a, b, shape] = k.look, long = shape === 'naga';
  g.lineCap = 'round'; g.lineJoin = 'round'; g.strokeStyle = a; g.lineWidth = long ? 9 : 4; g.beginPath(); g.moveTo(k.x, k.y + 24); for (const p of k.tail) g.lineTo(p.x, p.y); g.stroke();
  g.fillStyle = b; k.tail.forEach((p, i) => { if (i % 3 === 2) ellipse(p.x, p.y, long ? 5 : 7, long ? 5 : 4); });
  g.save(); g.translate(k.x, k.y); g.rotate(k.ang + k.spin); g.scale(1.12, 1.12);
  if (shape === 'butterfly') {
    g.fillStyle = a; g.beginPath(); g.ellipse(-19, -9, 21, 16, .5, 0, 7); g.ellipse(19, -9, 21, 16, -.5, 0, 7); g.fill(); g.beginPath(); g.ellipse(-13, 13, 13, 12, -.4, 0, 7); g.fill(); g.beginPath(); g.ellipse(13, 13, 13, 12, .4, 0, 7); g.fill();
    g.fillStyle = b; for (const s of [-1, 1]) { ellipse(s * 21, -10, 9, 7); ellipse(s * 13, 13, 5, 5); } g.fillStyle = '#2a2030'; ellipse(0, 1, 4, 22);
  } else if (long) {
    g.fillStyle = a; g.beginPath(); g.moveTo(0, -32); g.bezierCurveTo(44, -30, 38, 12, 9, 27); g.lineTo(-9, 27); g.bezierCurveTo(-38, 12, -44, -30, 0, -32); g.fill(); g.strokeStyle = b; g.lineWidth = 4; g.stroke();
    g.fillStyle = b; for (const s of [-1, 1]) ellipse(s * 12, -8, 8, 9); g.fillStyle = '#c4271d'; for (const s of [-1, 1]) ellipse(s * 12, -7, 3.5, 5); g.strokeStyle = '#d8352a'; g.lineWidth = 3; g.beginPath(); g.moveTo(-9, 12); g.quadraticCurveTo(0, 19, 9, 12); g.stroke();
  } else {
    poly([[0, -34], [29, -4], [0, 30], [-29, -4]], a); poly([[0, -34], [29, -4], [0, -4]], b); poly([[0, 30], [-29, -4], [0, -4]], b); g.strokeStyle = 'rgba(40,25,20,.7)'; g.lineWidth = 1.8; g.beginPath(); g.moveTo(0, -34); g.lineTo(0, 30); g.moveTo(-29, -4); g.quadraticCurveTo(0, -17, 29, -4); g.stroke();
  }
  g.restore();
  if (!k.ai && k.alive && mode === 'play') { g.strokeStyle = '#fff'; g.lineWidth = 3; g.globalAlpha = k.dash > 0 ? .85 : .35; g.beginPath(); g.arc(k.x, k.y, 47, -Math.PI / 2, -Math.PI / 2 + 6.283 * (1 - k.dash / CFG.dashWait)); g.stroke(); g.globalAlpha = 1; }
}
function draw() {
  g.setTransform(scale, 0, 0, scale, 0, 0); if (shake > 0) g.translate(rand(-7, 7) * shake, rand(-7, 7) * shake);
  backdrop();
  if (Math.abs(wind.gust) > 60) { g.strokeStyle = 'rgba(255,255,255,.55)'; g.lineWidth = 2; for (let i = 0; i < 14; i++) { const l = 70 + i * 7 % 50, x = ((i * 173 + clock * 900 * wind.dir) % (W + 200) + W + 200) % (W + 200) - 100, y = 50 + (i * 97) % (HZ - 60); g.beginPath(); g.moveTo(x, y); g.quadraticCurveTo(x + l / 2, y - 7, x + l, y); g.stroke(); } }
  kites.forEach(drawLine); kites.forEach(flier); kites.forEach(drawKite);
  if (power) {
    const { x, y, type } = power, r = 23 + Math.sin(clock * 5) * 2; g.fillStyle = '#fff8e8'; g.beginPath(); g.arc(x, y, r, 0, 7); g.fill(); g.strokeStyle = type === 'sharp' ? '#d8352a' : '#0f7f86'; g.lineWidth = 4; g.stroke();
    if (type === 'sharp') poly([[4, -15], [-9, 3], [-1, 3], [-4, 15], [9, -4], [1, -4]].map(([a, b]) => [x + a, y + b]), '#d8352a'); else { g.fillStyle = '#0f7f86'; g.fillRect(x - 4, y - 12, 8, 24); g.fillRect(x - 12, y - 4, 24, 8); }
  }
  for (const s of sparks) { g.globalAlpha = clamp(s.t * 3); g.fillStyle = s.c; g.fillRect(s.x - 3, s.y - 3, 6, 6); } g.globalAlpha = 1;
  for (const s of sticks.values()) if (twoP) { g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineWidth = 3; g.beginPath(); g.arc(s.bx, s.by, 50, 0, 7); g.stroke(); g.fillStyle = 'rgba(255,255,255,.5)'; ellipse(s.x, s.y, 20, 20); }
  if (mode === 'play') for (const k of kites) { const f = clamp(k.hp / k.max); k.bar.style.width = f * 100 + '%'; k.bar.style.background = f < .3 ? '#ff4433' : k.look[0] === '#20242e' ? '#f2b01e' : k.look[0]; }
}
let last = performance.now();
function frame(now) {
  requestAnimationFrame(frame); const dt = Math.min(.04, Math.max(0, (now - last) / 1000)); last = now; if (mode === 'pause') return;
  update(dt); draw(); if (msgT > 0 && (msgT -= dt) <= 0) $('msg').classList.remove('on');
  if (snd.wind) snd.wind.gain.value = .035 + Math.abs(wind.gust) * .00012;
}
let lang = store.get('kb_lang') === 'si' ? 'si' : 'en';
applyLang(); addEventListener('resize', resize); resize(); demo(); requestAnimationFrame(frame);

// For testing from the browser console
window.game = { CFG, update, startLevel, makeAI, ptr, get mode() { return mode; }, get kites() { return kites; }, get outcome() { return outcome; }, get me() { return me; }, get score() { return score; },
  rivals: LEVELS, set level(n) { level = n; }, set ups(u) { ups = u; }, set power(p) { power = p; } };
})();
