'use strict';
// Screens, controls, the show and the "Find it" game.
(() => {
const $ = id => document.getElementById(id), a = PL.astro, get = (k, d) => { try { return JSON.parse(localStorage.getItem('pl_' + k)) ?? d; } catch { return d; } }, put = (k, v) => { try { localStorage.setItem('pl_' + k, JSON.stringify(v)); } catch { /* private mode */ } };
let lang = get('lang', 'en'), T = PL.TEXT[lang], view = 'load', r, sky, solar, sel = null, run = false, tour = null, game = null, sayT = 0, last = 0, setup = { level: 'easy', players: 1 };
const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const k in o) if (k.startsWith('on')) e[k] = o[k]; else if (k === 'text') e.textContent = o[k]; else e.setAttribute(k, o[k]); e.append(...kids.filter(Boolean)); return e; };
const btn = (text, onclick, o = {}) => el('button', { type: 'button', text, onclick: e => { PL.audio.start(); onclick(e); }, ...o });
const cap = s => s[0].toUpperCase() + s.slice(1), con = id => PL.CONS.find(c => c.id === id || c.id.slice(0, 3) === id);
const nameOf = t => t.kind === 'con' ? (T.con[t.id.slice(0, 3)] || con(t.id).la) : t.kind === 'star' ? (T.star[t.id] || t.id) : (T.body[t.id] || t.id);
const both = t => lang === 'si' ? `${nameOf(t)}${nameOf(t) === latin(t) ? '' : ' (' + latin(t) + ')'}` : nameOf(t), latin = t => t.kind === 'con' ? con(t.id).la : t.id;
const when = d => { const l = a.local(d), h = l.getUTCHours(), m = String(l.getUTCMinutes()).padStart(2, '0'); return `${l.getUTCDate()} ${T.months[l.getUTCMonth()]} ${l.getUTCFullYear()}, ${String(h).padStart(2, '0')}:${m}`; };
const where = v => { const p = a.place(sky.M, v); return p.alt < 0 ? T.below : T.where(T.dirs[Math.round(p.az / 45) % 8], Math.round(p.alt)); };
const num = n => n.toLocaleString('en-US');
function say(text, cls = '', secs = 4) { $('say').textContent = text; $('say').className = text ? 'on ' + cls : ''; sayT = secs; }

// ----- What is known about a thing in the sky -----
function facts(t) {
  const o = [where(t.v)];
  if (t.kind === 'con') { const s = PL.NAMED.find(n => n[4] === t.id.slice(0, 3)); if (con(t.id).en !== con(t.id).la && T.means(con(t.id).en)) o.push(T.means(con(t.id).en)); if (s) o.push(T.bright(T.star[s[0]] || s[0])); }
  else if (t.kind === 'star') { const s = PL.NAMED.find(n => n[0] === t.id); o.push(T.inCon(both({ kind: 'con', id: s[4] })), T.mag(s[3])); }
  else { const b = sky.bodies.find(x => x.name === t.id), km = b.au * 149.5978707, m = b.au * 8.316746; if (t.id === 'Moon') o.push(T.lit(Math.round(b.lit * 100)), T.moonFar(num(Math.round(km * 1e4) * 100)), T.bigger); else o.push(T.far(num(Math.round(km)), m < 90 ? T.min(Math.round(m)) : T.hrs((m / 60).toFixed(1)))); }
  return o;
}
const kindOf = t => T.kind[t.id] || T.kind[t.kind];
function info(t) { sel = t; const b = $('info'); b.hidden = !t; if (sky) sky.highlight(t && t.kind === 'con' ? t.id : null); if (!t) return; say(''); b.replaceChildren(...[btn('×', () => info(null), { class: 'x', 'aria-label': T.close }), el('h2', { text: cap(nameOf(t)) }), el('p', { class: 'k', text: kindOf(t) + (nameOf(t).toLowerCase() === latin(t).toLowerCase() || lang === 'en' ? '' : ' · ' + latin(t)) }), ...facts(t).map(x => el('p', { text: x })), t.kind === 'body' && t.id !== 'Sun' && sky.dark > 0.1 && a.place(sky.M, t.v).alt > 0 && btn(T.scope, () => { hd(); sky.telescope(t.id); info(null); say(T.scopeTip, '', 6); }, { class: 'main wide' })].filter(Boolean)); }
// What the player tapped: a planet or bright star close by, or else the constellation there.
function thingAt(v) { const k = sky.cam.fov / 62; let best = null, d = 3.2 * k; for (const b of sky.bodies) { const q = a.angle(b.v, v); if (q < d && (b.name === 'Sun' || b.name === 'Moon' || sky.dark > 0.1)) { d = q; best = { kind: 'body', id: b.name, v: b.v }; } } if (best || sky.dark < 0.1) return best; d = 1.8 * k; for (const s of PL.NAMED) { const w = a.dir(s[1], s[2]), q = a.angle(w, v); if (q < d) { d = q; best = { kind: 'star', id: s[0], v: w }; } } if (best) return best; const id = a.conAt(v); return { kind: 'con', id: id === 'Ser' ? 'Ser1' : id, v: a.centre(id) }; }

// ----- Labels over the picture -----
const pool = []; let used = 0, spots = [];
function label(x, y, text, cls) {
  const w = text.length * 4.2 + 6, clash = q => spots.some(s => Math.abs(s[0] - x) < s[2] + w && Math.abs(s[1] - q) < 17); if ((cls === 'con' || cls === 'star') && clash(y)) { if (clash(y += 18)) return; } spots.push([x, y, w]); let e = pool[used]; if (!e) { e = el('span'); $('labels').append(e); pool.push(e); } used++; if (e.textContent !== text) e.textContent = text; if (e.className !== cls) e.className = cls; e.style.display = ''; e.style.transform = `translate(${x.toFixed(1)}px,${y.toFixed(1)}px) translate(-50%,-50%)`; }
const lift = n => n === 'Moon' ? 16 + sky.moonDeg / sky.cam.fov * innerHeight : n === 'Sun' ? 46 : 22; // keeps the name clear of the Moon
let marks = [];
function makeMarks() { marks = [...PL.CONS.filter(c => c.id !== 'Ser2').map(c => ({ kind: 'con', id: c.id, v: a.dir(...c.at), rank: c.rank })), ...PL.NAMED.slice(0, 40).map((s, i) => ({ kind: 'star', id: s[0], v: a.dir(s[1], s[2]), i }))]; }
function labels() {
  used = 0; spots = [];
  if (view === 'solar') { for (const n of PL.ORDER) { if (n === solar.focus || (n === 'Moon' && solar.dist > 14)) continue; const p = solar.project(n); const F = solar.focus && solar.project(solar.focus); if (F && p.z > F.z && Math.hypot(p.x - F.x, p.y - F.y) < F.r + 12) continue; if (p.on) label(p.x, p.y - Math.min(p.r, 200) - 15, cap(nameOf({ kind: 'body', id: n })), 'body'); } }
  else if (sky.scoped && sky.cam.fov < 8) { if (sky.scoped === 'Jupiter' && sky.cam.fov < 3) for (const m of sky.jm) { const p = sky.project(m.v); if (p.on) label(p.x, p.y + 18, T.body[m.name] || m.name, 'star'); } }
  else if (view !== 'menu' && view !== 'load' && sky.home < 0.3) {
    T.card.forEach((c, i) => { const t = i * Math.PI / 2, w = [Math.sin(t), 0.035, -Math.cos(t)], M = sky.M, v = [0, 1, 2].map(k => M[0][k] * w[0] + M[1][k] * w[1] + M[2][k] * w[2]), p = sky.project(v); if (p.on) label(p.x, p.y, c, 'card'); });
    const z = sky.cam.fov, play = view === 'find', key = sel || (tour && tour.now);
    if (!play && sky.show.names) { for (const b of sky.bodies) { const p = sky.project(b.v); if (p.on && p.up > 0.02 && (sky.dark > 0.1 || b.name === 'Sun' || b.name === 'Moon') && !(key && key.id === b.name)) label(p.x, p.y - lift(b.name), cap(nameOf({ kind: 'body', id: b.name })), 'body'); } if (sky.dark > 0.3) for (const m of marks) { if (m.kind === 'con' ? m.rank > (z > 55 ? 2 : 3) || !sky.show.lines : m.i > (z > 55 ? 22 : 40)) continue; if (key && key.id === m.id) continue; const p = sky.project(m.v); if (p.on && p.up > 0.05) label(p.x, p.y + (m.kind === 'star' ? 14 : 0), nameOf(m), m.kind); } }
    const k = play ? game.reveal : key; if (k) { const p = sky.project(k.v); if (p.on && p.up > 0) label(p.x, p.y - lift(k.id) - 6, cap(nameOf(k)), 'hit'); }
  }
  for (let i = used; i < pool.length; i++) pool[i].style.display = 'none';
}

// ----- Screens -----
function clear() { info(null); if (sky.scoped) { sky.scoped = null; sky.fov = 62; } sky.fovTo = null; say(''); run = false; tour = null; game = null; $('top').hidden = $('bar').hidden = true; $('bar').className = ''; $('panel').hidden = true; $('panel').className = ''; }
const homeBtn = () => btn('← ' + T.back, menu);
function menu() {
  clear(); view = 'menu'; Object.assign(sky.show, { lines: true, names: true, milky: true }); sky.setTime(a.tonight()); sky.fov = 62; document.documentElement.lang = lang; document.title = T.title; const p = $('panel'); p.hidden = false; p.className = 'home';
  p.replaceChildren(el('h1', { text: T.title }), el('p', { text: T.sub }), el('div', { class: 'menu' }, btn(T.show, show, { class: 'main' }), btn(T.sky, freeSky), btn(T.solar, solarView), btn(T.find, findSetup), el('div', { class: 'two' }, btn(T.about, about), btn(T.other, () => { lang = lang === 'en' ? 'si' : 'en'; put('lang', lang); T = PL.TEXT[lang]; menu(); }))));
}
function about() { const p = $('panel'); p.className = 'box'; p.replaceChildren(el('h2', { text: T.about }), ...T.aboutText.map(x => el('p', { text: x })), btn('← ' + T.back, menu, { class: 'main' })); }
const soundBtn = () => btn(`${T.sound}: ${PL.audio.on ? T.on : T.off}`, e => { PL.audio.toggle(); e.currentTarget.textContent = `${T.sound}: ${PL.audio.on ? T.on : T.off}`; });
const dateBox = () => el('div', { class: 'date', id: 'date', text: when(sky.date) });
function moveTime(d) { sky.setTime(d); $('date').textContent = when(d); if (sel) { const b = sel.kind === 'body' && sky.bodies.find(x => x.name === sel.id); if (b) sel.v = b.v; if (!run) info(sel); } if (!run && sky.sunAlt > -6) say(T.daySky); }
function freeSky() {
  clear(); view = 'sky'; $('top').hidden = $('bar').hidden = false; $('top').replaceChildren(homeBtn(), dateBox(), soundBtn()); const step = (n, u) => { const l = a.local(sky.date); if (u === 'h') l.setUTCHours(l.getUTCHours() + n); else if (u === 'd') l.setUTCDate(l.getUTCDate() + n); else { const day = l.getUTCDate(); l.setUTCDate(1); l.setUTCMonth(l.getUTCMonth() + n); l.setUTCDate(Math.min(day, new Date(Date.UTC(l.getUTCFullYear(), l.getUTCMonth() + 1, 0)).getUTCDate())); } moveTime(new Date(l.getTime() - a.PLACE.zone * 36e5)); };
  const pair = (t, u) => el('div', { class: 'g' }, btn(`− ${t}`, () => step(-1, u)), btn(`+ ${t}`, () => step(1, u))), tog = (t, k) => btn(t, e => { sky.show[k] = !sky.show[k]; e.currentTarget.setAttribute('aria-pressed', sky.show[k]); }, { 'aria-pressed': sky.show[k] });
  $('bar').className = 'many'; $('bar').replaceChildren(pair(T.hour, 'h'), pair(T.day, 'd'), pair(T.month, 'm'), btn(T.run, e => { run = !run; e.currentTarget.textContent = run ? T.stop : T.run; if (!run) moveTime(sky.date); }), btn(T.tonight, () => moveTime(a.tonight())), btn(T.now, () => moveTime(new Date())), tog(T.lines, 'lines'), tog(T.names, 'names'), tog(T.milky, 'milky')); const b = best(); if (b) sky.lookAt(b.v); say(T.skyTip, '', 6);
}
const best = () => { const c = PL.CONS.filter(q => q.rank === 1).map(q => ({ kind: 'con', id: q.id, v: a.centre(q.id) })).map(q => [q, a.place(sky.M, q.v).alt]).filter(q => q[1] > 25 && q[1] < 70); const o = c.find(q => q[0].id === 'Ori' || q[0].id === 'Sco') || c[0]; return o && o[0]; };

// ----- The show: a guided look at tonight's sky -----
function show() {
  clear(); view = 'show'; sky.setTime(a.tonight()); sky.show.names = false; const up = v => a.place(sky.M, v).alt, S = [{ text: T.s.intro, at: { alt: 40, az: 100 } }];
  for (const b of sky.bodies) if (b.name !== 'Sun' && b.name !== 'Mercury' && up(b.v) > 12) S.push({ t: { kind: 'body', id: b.name, v: b.v } });
  const C = PL.CONS.filter(c => c.rank === 1 && c.id.length === 3).map(c => ({ kind: 'con', id: c.id, v: a.centre(c.id) })).filter(c => a.linePoints(c.id).every(p => up(p) > 8)), first = ['Ori', 'Sco', 'Tau', 'Leo', 'Gem', 'Sgr', 'CMa', 'Cen']; C.sort((x, y) => (first.indexOf(x.id) + 99) % 99 - (first.indexOf(y.id) + 99) % 99); S.push(...C.slice(0, 4).map(t => ({ t })));
  const pol = PL.NAMED.find(n => n[0] === 'Polaris'); S.push({ text: T.s.polaris, t: { kind: 'star', id: 'Polaris', v: a.dir(pol[1], pol[2]) } }); const mw = [[266, -29], [84, 29], [310, 40], [120, -35], [285, 5]].map(q => a.dir(...q)).sort((x, y) => up(y) - up(x))[0]; S.push({ text: T.s.milky, at: a.place(sky.M, mw) }, { text: T.s.end, end: true });
  tour = { S, i: -1, left: 0, hold: false }; $('top').hidden = $('bar').hidden = false; $('top').replaceChildren(homeBtn(), dateBox(), soundBtn()); $('bar').replaceChildren(btn(T.pause, e => { tour.hold = !tour.hold; e.currentTarget.textContent = tour.hold ? T.play : T.pause; }), btn(T.next, step, { class: 'main' })); step();
}
function step() { const o = tour; if (++o.i >= o.S.length) { freeSky(); return; } const s = o.S[o.i], t = s.t; o.now = t || null; sky.highlight(t && t.kind === 'con' ? t.id : null); if (t) sky.lookAt(t.v); else if (s.at) sky.to = { yaw: s.at.az * Math.PI / 180, pitch: s.at.alt * Math.PI / 180 }; sky.fov = t && t.kind === 'body' ? 48 : 62; const text = s.text || `${cap(both(t))}. ${facts(t).slice(0, 3).join('. ')}.`; say(text, 'big', 1e9); o.left = Math.max(7, 3 + text.length / 13); if (s.end) { $('bar').replaceChildren(btn(T.sky, freeSky, { class: 'main' }), btn(T.find, findSetup)); } }

// ----- Solar system -----
function solarView() {
  clear(); hd(); view = 'solar'; solar.setTime(new Date()); solar.go(null); solar.dist = 110; $('top').hidden = $('bar').hidden = false; $('top').replaceChildren(homeBtn(), soundBtn()); $('bar').className = 'many'; $('bar').replaceChildren(btn(T.all, () => planet(null)), ...PL.ORDER.map(n => btn(cap(nameOf({ kind: 'body', id: n })), () => planet(n), { 'data-n': n, 'aria-pressed': false }))); say(T.solarTip + ' ' + T.scale, '', 9);
}
function planet(n) {
  solar.go(n); say(''); for (const b of $('bar').querySelectorAll('[data-n]')) b.setAttribute('aria-pressed', b.dataset.n === n); const box = $('info'); box.hidden = !n; if (!n) return; const f = PL.FACTS[n], D = [[T.diam, T.km(num(f.d))]];
  if (f.a) D.push([T.dist, T.mkm(num(f.a))]); if (n === 'Moon') D.push([T.fromE, T.km(num(Math.round(solar.fromEarth(n) * 1e4) * 100))]); else if (n !== 'Earth') D.push([T.fromE, T.mkm(num(Math.round(solar.fromEarth(n))))]); if (f.y && n !== 'Moon') D.push([T.year, f.y > 1000 ? T.years((f.y / 365.25).toFixed(1)) : T.days(f.y)]); if (f.t) { const h = Math.abs(f.t); D.push([T.turnT, h > 100 ? T.days((h / 24).toFixed(1)) : T.hours(h)]); } if (f.c !== undefined) D.push([T.temp, `${f.c} °C`.replace('-', '−')]); if (f.g) D.push([T.grav, T.gravV(f.g)]);
  box.replaceChildren(btn('×', () => { box.hidden = true; }, { class: 'x', 'aria-label': T.close }), el('h2', { text: cap(nameOf({ kind: 'body', id: n })) }), el('p', { class: 'k', text: (T.kind[n] || T.kind.body) + (lang === 'si' ? ' · ' + n : '') + (f.t < 0 ? ' · ' + T.backward : '') }), el('dl', {}, ...D.flatMap(([k, v]) => [el('dt', { text: k }), el('dd', { text: v })])));
}

// ----- Find it -----
function findSetup() {
  clear(); view = 'menu'; const p = $('panel'); p.hidden = false; p.className = 'box'; const pick = (k, opts) => el('div', { class: 'pick' }, ...opts.map(([v, t]) => btn(t, () => { setup[k] = v; findSetup(); }, { 'aria-pressed': setup[k] === v }))), b = get('best', {})[setup.level];
  p.replaceChildren(el('h2', { text: T.find }), el('p', { text: T.how }), pick('players', [[1, T.one], [2, T.two]]), pick('level', ['easy', 'medium', 'hard'].map(l => [l, T[l]])), el('p', { text: T.levelTip[setup.level] + (b ? ` ${T.best}: ${b}` : '') }), el('div', { class: 'two' }, btn(T.start, findStart, { class: 'main' }), btn('← ' + T.back, menu)));
}
function findStart() {
  clear(); view = 'find'; const L = a.LEVELS[setup.level], n = setup.players === 2 ? a.RULES.perPlayer * 2 : a.RULES.questions; sky.setTime(a.randomNight()); Object.assign(sky.show, { lines: L.lines, names: false, milky: true }); sky.fov = 62; sky.pitch = 0.6;
  game = { q: a.targets(sky.date, setup.level, n), i: -1, scores: Array(setup.players).fill(0), left: 0, wrong: 0, hint: false, state: 'ask', reveal: null, wait: 0 }; $('top').hidden = $('bar').hidden = false; ask();
}
function ask() {
  const g = game; if (++g.i >= g.q.length) { finish(); return; } Object.assign(g, { left: a.RULES.seconds, wrong: 0, hint: false, state: 'ask', reveal: null }); g.who = g.i % g.scores.length; sky.highlight(null); sky.fov = 62; const t = g.q[g.i], tell = a.LEVELS[setup.level].tell;
  $('top').replaceChildren(homeBtn(), el('div', { class: 'ask' }, el('b', { text: T.find1(both(t)) }), el('small', { id: 'st' }), el('i', { id: 'tm' }))); $('bar').replaceChildren(...(tell ? [] : [btn(T.hint, e => { if (game.state !== 'ask') return; game.hint = true; e.currentTarget.disabled = true; say(where(t.v), 'big', 6); })])); stat(); if (tell) say(where(t.v), 'big', 1e9); else say(g.i ? '' : T.skyOf(when(sky.date)), '', 4);
}
function stat() { const g = game; $('st').textContent = `${T.q(g.i + 1, g.q.length)} · ` + (g.scores.length > 1 ? `${T.player(g.who + 1)} · ${g.scores.join(' : ')}` : `${T.score}: ${g.scores[0]}`); }
function reveal(ok, text) { const g = game, t = g.q[g.i]; g.state = 'shown'; g.reveal = t; g.wait = ok ? 2.4 : 3.6; if (t.kind === 'con') sky.highlight(t.id); sky.lookAt(t.v); say(text, 'big ' + (ok ? 'good' : 'bad'), 5); ok ? PL.audio.good() : PL.audio.bad(); stat(); }
function guess(v) { const g = game, t = g.q[g.i]; if (g.state !== 'ask') return; if (a.hit(t, v)) { const p = a.points(g.left, g.wrong, g.hint); g.scores[g.who] += p; reveal(true, T.right(p)); return; } if (++g.wrong >= a.RULES.tries) { reveal(false, T.out(nameOf(t))); return; } const x = thingAt(v); PL.audio.bad(); say(T.wrong(nameOf(x)), 'big bad', a.LEVELS[setup.level].tell ? 2.5 : 3); }
function finish() {
  const s = game.scores, two = s.length > 1, b = get('best', {}), old = b[setup.level] || 0; if (!two && s[0] > old) { b[setup.level] = s[0]; put('best', b); } clear(); view = 'menu'; const p = $('panel'), hi = Math.max(...s); p.hidden = false; p.className = 'box'; PL.audio.good();
  p.replaceChildren(el('h2', { text: two ? s[0] === s[1] ? T.draw : T.win(T.player(s[0] > s[1] ? 1 : 2)) : T.done }), el('div', { class: 'scores' }, ...s.map((x, i) => el('div', { class: x === hi ? 'top' : '' }, el('span', { text: two ? T.player(i + 1) : T.score }), el('b', { text: x }))), !two && el('div', {}, el('span', { text: T.best }), el('b', { text: Math.max(old, s[0]) }))), el('div', { class: 'two' }, btn(T.again, findStart, { class: 'main' }), btn('← ' + T.back, menu)));
}

// ----- Controls -----
const touch = new Map(); let moved = 0, gap = 0; const scene = () => view === 'solar' ? solar : sky, live = () => ['sky', 'show', 'find', 'solar'].includes(view);
$('c').addEventListener('pointerdown', e => { if (!live()) return; PL.audio.start(); $('c').setPointerCapture(e.pointerId); touch.set(e.pointerId, [e.clientX, e.clientY]); if (touch.size === 1) moved = 0; else { moved = 99; const [p, q] = [...touch.values()]; gap = Math.hypot(p[0] - q[0], p[1] - q[1]); } });
$('c').addEventListener('pointermove', e => { const p = touch.get(e.pointerId); if (!p || !live()) return; const dx = e.clientX - p[0], dy = e.clientY - p[1]; touch.set(e.pointerId, [e.clientX, e.clientY]); moved += Math.abs(dx) + Math.abs(dy); if (touch.size === 1) { if (moved > 6) scene().drag(dx, dy); } else { const [m, q] = [...touch.values()], d = Math.hypot(m[0] - q[0], m[1] - q[1]); if (gap && d) scene().zoom(gap / d); gap = d; } });
$('c').addEventListener('pointerup', e => { const had = touch.delete(e.pointerId); if (had && moved <= 6 && live()) tap(e.clientX, e.clientY); }); $('c').addEventListener('pointercancel', e => touch.delete(e.pointerId));
$('c').addEventListener('wheel', e => { e.preventDefault(); if (live()) scene().zoom(Math.exp(clampN(e.deltaY, -200, 200) * 0.0012)); }, { passive: false });
const clampN = (x, l, h) => Math.min(h, Math.max(l, x)), keys = new Set();
addEventListener('keydown', e => { if (e.key === 'Escape' && view !== 'load') { if (view !== 'menu' || $('panel').className !== 'home') menu(); return; } if (/^Arrow|^[+=-]$/.test(e.key) && live()) { keys.add(e.key); if (document.activeElement === document.body) e.preventDefault(); } if (e.key === 'Enter' && view === 'find' && document.activeElement === document.body) tap(innerWidth / 2, innerHeight / 2); }); addEventListener('keyup', e => keys.delete(e.key)); addEventListener('blur', () => { keys.clear(); touch.clear(); });
function tap(x, y) { if (view === 'solar') { const n = solar.pick(x, y); if (n) planet(n); return; } const v = sky.pick(x, y); if (!v) { if (view === 'sky') info(null); return; } if (view === 'find') guess(v); else if (view === 'sky') info(thingAt(v)); }

function resize() { sky.photo = false; r.setSize(innerWidth, innerHeight, false); for (const s of [sky, solar]) { s.cam.aspect = innerWidth / innerHeight; s.cam.updateProjectionMatrix(); } }
let slow = 0;
function frame(now) {
  requestAnimationFrame(frame); const raw = (now - last) / 1000, dt = Math.min(0.05, raw); last = now; if (raw > 0.03 && raw < 0.3) { if (++slow === 150 && r.getPixelRatio() > 1) { r.setPixelRatio(1); resize(); } } else slow = Math.max(0, slow - 0.5); // sharpness goes down on slow devices
  if (sayT > 0 && (sayT -= dt) <= 0) { if (view === 'find' && game.state === 'ask' && a.LEVELS[setup.level].tell) say(where(game.q[game.i].v), 'big', 1e9); else say(''); }
  if (live()) { const k = dt * 520; for (const q of keys) q === 'ArrowLeft' ? scene().drag(k, 0) : q === 'ArrowRight' ? scene().drag(-k, 0) : q === 'ArrowUp' ? scene().drag(0, k) : q === 'ArrowDown' ? scene().drag(0, -k) : scene().zoom(q === '-' ? 1 + dt : 1 - dt); }
  if (run && view === 'sky') moveTime(new Date(sky.date.getTime() + dt * 12e5)); // 20 sky minutes a second
  if (tour && !tour.hold && (tour.left -= dt) <= 0 && !tour.S[tour.i].end) step();
  if (game) { if (game.state === 'ask') { const b = Math.ceil(game.left); if (sky.home < 0.05) game.left -= dt; if (b <= 6 && Math.ceil(game.left) < b && b > 1) PL.audio.tick(); $('tm').style.setProperty('--t', Math.max(0, game.left / a.RULES.seconds * 100) + '%'); if (game.left <= 0) reveal(false, `${T.late} ${T.out(nameOf(game.q[game.i]))}`); } else if ((game.wait -= dt) <= 0) ask(); }
  if (view === 'solar') solar.update(dt); else sky.update(dt, view === 'menu'); labels();
}
// Sharper pictures, fetched the first time they are useful, and only on computers.
let hdDone = null;
function hd() { if (hdDone || matchMedia('(pointer: coarse)').matches || r.capabilities.maxTextureSize < 8192) return; hdDone = new Promise((ok, no) => { const s = el('script', { src: 'textures-hd.js?v=4' }); s.onload = ok; s.onerror = no; document.head.append(s); }).then(async () => { PL.TEX = PL.HD; for (const k in PL.HD) { const t = await PL.texture(k); solar.sharpen(k, t); for (const o of Object.values(sky.discs)) if (o.userData.key === k) { o.material.uniforms.map.value = t; } await new Promise(q => setTimeout(q, 120)); } delete PL.HD; delete PL.TEX; }).catch(e => console.warn('Using the smaller pictures:', e.message || e)); PL.hd = hdDone; }
async function boot() {
  $('load').textContent = T.loading; try { r = new THREE.WebGLRenderer({ canvas: $('c'), antialias: true, powerPreference: 'high-performance' }); } catch (e) { console.error(e); $('load').textContent = T.err; return; }
  r.setPixelRatio(Math.min(devicePixelRatio || 1, 2)); r.toneMapping = THREE.ACESFilmicToneMapping; r.toneMappingExposure = 1.15; sky = new PL.Sky(); solar = new PL.Solar(); await sky.build(r); await solar.build(r); delete PL.TEX; makeMarks(); resize(); addEventListener('resize', resize); menu(); last = performance.now(); requestAnimationFrame(frame); PL.people = PL.seatPeople(sky.room, 'people-data.js?v=4').catch(e => console.warn('Empty seats:', e.message || e));
}
PL.debug = { get sky() { return sky; }, get solar() { return solar; }, get view() { return view; }, get game() { return game; }, get tour() { return tour; }, get sel() { return sel; }, r: () => r }; PL.ready = boot();
})();
