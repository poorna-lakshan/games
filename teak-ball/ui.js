'use strict';
// Menus and saved data. The game itself is in game.js.
(() => {
const $ = id => document.getElementById(id);
const store = { get(k, d) { try { const v = JSON.parse(localStorage.getItem('tb_' + k)); return v ?? d; } catch { return d; } }, set(k, v) { try { localStorage.setItem('tb_' + k, JSON.stringify(v)); } catch { /* storage is blocked: play on without saving */ } } };
const el = (tag, o = {}, ...kids) => { const e = document.createElement(tag); for (const [k, v] of Object.entries(o)) if (k in e) e[k] = v; else e.setAttribute(k, v); e.append(...kids); return e; };
const btn = (text, onclick, cls = '') => el('button', { textContent: text, className: cls, onclick: () => { TB.sound.init(); TB.sound.click(); onclick(); } });
const S = Object.assign({ lang: 'en', fx: 0.9, amb: 0.7, low: false, rounds: 5, throwsPerTurn: 2, turnSeconds: 30, n1: '', n2: '', level: 'easy', duo: false }, store.get('settings', {}));
const isTouch = matchMedia('(pointer: coarse)').matches; let H = {}, current = 'main';
const T = () => TB.STRINGS[S.lang] || TB.STRINGS.en, save = () => { store.set('settings', S); TB.sound.volume(S.fx, S.amb); };
const clean = (s, d) => (String(s || '').trim().slice(0, 14) || d);
function show(name, wide, ...kids) { current = name; $('panel').className = 'panel' + (wide ? ' wide' : ''); $('panel').replaceChildren(...kids); $('screen').classList.remove('off'); $('screen').scrollTop = 0; const f = $('panel').querySelector('button.go, button'); if (f && !isTouch) f.focus({ preventScroll: true }); }
const hide = () => { current = ''; $('screen').classList.add('off'); if (document.activeElement) document.activeElement.blur(); };
const field = (label, input) => el('label', {}, el('span', { textContent: label }), input), text = (k, ph, up) => el('input', { type: 'text', value: up ? '' : S[k], placeholder: ph, maxLength: up ? 6 : 14, oninput: e => { if (!up) { S[k] = e.target.value; save(); } } });
const select = (k, opts, num) => { const s = el('select', { onchange: e => { S[k] = num ? +e.target.value : e.target.value; save(); H.settings(); } }, ...opts.map(([v, t]) => el('option', { value: v, textContent: t }))); s.value = S[k]; return s; };
const seg = (opts, val, pick) => el('div', { className: 'seg' }, ...opts.map(([v, t]) => el('button', { textContent: t, 'aria-pressed': String(v === val), onclick: () => { TB.sound.init(); TB.sound.click(); pick(v); } })));
const back = () => btn(T().back, main), rules = () => ({ ...TB.DEFAULT_RULES, rounds: S.rounds, throwsPerTurn: S.throwsPerTurn, turnSeconds: S.turnSeconds, seed: 1 + Math.floor(Math.random() * 4e9) });
const got = () => { const g = store.get('stars', []); return TB.STAGES.map((_, i) => (Array.isArray(g) && [1, 2, 3].includes(g[i]) ? g[i] : 0)); }, starText = n => '★'.repeat(n) + '☆'.repeat(3 - n);
function stages() {
  H.toMenu(); const t = T(), g = got();
  show('stages', true, el('h2', { textContent: t.quest }), el('p', { textContent: t.questHelp(g.reduce((a, b) => a + b, 0), TB.STAGES.length * 3) }), el('div', { className: 'stages' }, ...TB.STAGES.map((s, i) => { const open = i === 0 || g[i - 1] > 0 || g[i] > 0, b = btn(String(i + 1), () => H.stage(i)); b.append(el('small', { textContent: open ? starText(g[i]) : t.locked })); b.disabled = !open; return b; })), el('div', { className: 'row' }, back()));
}
function saveStars(ix, n) { const g = got(); g[ix] = Math.max(g[ix], n); store.set('stars', g); }
function stageEnd(ix, n, down, total) {
  const t = T(), more = ix + 1 < TB.STAGES.length, next = btn(t.nextStage, () => H.stage(ix + 1), 'go'), retry = btn(t.retry, () => H.stage(ix), n && more ? '' : 'go');
  show('stageEnd', false, el('h2', { textContent: t.stage(ix + 1) }), el('div', { className: 'stars', textContent: starText(n) }), el('p', { textContent: (n ? '' : t.noStar + ' ') + t.downOf(down, total) }), el('div', { className: 'row' }, ...(n && more ? [next, retry] : [retry]), btn(t.stagesBtn, stages)));
}
function main() {
  H.toMenu(); const t = T(); document.documentElement.lang = S.lang;
  show('main', false, el('h1', { textContent: t.title }), el('p', { textContent: t.tag }), el('div', { className: 'menu' }, btn(t.start, setup, 'go full'), btn(t.quest, stages, 'au'), btn(t.multi, online), btn(t.practice, () => H.practice()), btn(t.rules, showRules), btn(t.scores, scores), btn(t.settings, settings), btn(t.about, about), btn(t.langBtn, () => { S.lang = S.lang === 'en' ? 'si' : 'en'; save(); main(); })));
}
function setup() {
  const t = T(), go = () => { const a = clean(S.n1, S.duo ? t.p1 : t.you); H.start({ mode: S.duo ? 'duo' : 'solo', level: S.level, names: [a, S.duo ? clean(S.n2, t.p2) : t.cpu], rules: rules() }); };
  show('setup', false, el('h2', { textContent: t.start }), seg([[false, t.solo], [true, t.duo]], S.duo, v => { S.duo = v; save(); setup(); }), field(S.duo ? t.p1 : t.yourName, text('n1', S.duo ? t.p1 : t.you)), ...(S.duo ? [field(t.p2, text('n2', t.p2)), el('p', { textContent: t.duoNote })] : [el('h3', { textContent: t.level }), seg(['easy', 'medium', 'hard'].map(l => [l, t[l]]), S.level, v => { S.level = v; save(); setup(); })]), el('div', { className: 'row' }, btn(t.play, go, 'go'), back()));
}
function online(error) {
  const t = T(), code = text('code', 'ABC234', true), msg = el('p', { className: 'err', textContent: typeof error === 'string' ? error : '' }); code.autocapitalize = 'characters'; code.oninput = () => { code.value = code.value.toUpperCase().replace(/[^A-Z0-9]/g, ''); };
  const name = () => clean(S.n1, ''), join = () => { if (code.value.length !== 6) { msg.textContent = t.err.code; return; } wait(t.connecting); H.join(code.value, name() || t.p2); }; code.onkeydown = e => { if (e.key === 'Enter') join(); };
  show('online', false, el('h2', { textContent: t.multi }), el('p', { textContent: t.online }), field(t.yourName, text('n1', t.you)), el('div', { className: 'row', style: 'margin:0 0 16px' }, btn(t.host, () => { wait(t.connecting); H.host(name() || t.p1, rules()); }, 'go')), field(t.code, code), msg, el('div', { className: 'row' }, btn(t.join, join), back()));
}
const wait = m => show('wait', false, el('h2', { textContent: T().multi }), el('p', { textContent: m }), el('div', { className: 'row' }, back()));
function room(code) { const t = T(), c = btn(t.copy, () => { if (navigator.clipboard) navigator.clipboard.writeText(code).then(() => { c.textContent = t.copied; }, () => {}); }); show('room', false, el('h2', { textContent: t.code }), el('div', { className: 'code', textContent: code }), el('p', { textContent: t.share }), el('div', { className: 'row' }, c, back())); }
function showRules() { const t = T(); show('rules', true, el('h2', { textContent: t.rules }), el('ol', {}, ...t.rulesList(rules()).map(s => el('li', { textContent: s }))), el('h3', { textContent: t.controls }), el('dl', {}, ...(isTouch ? t.keysT : t.keys).flatMap(([a, b]) => [el('dt', { textContent: a }), el('dd', { textContent: b })])), el('div', { className: 'row' }, back())); }
function settings() {
  const t = T(), range = k => el('input', { type: 'range', min: 0, max: 1, step: 0.1, value: S[k], oninput: e => { S[k] = +e.target.value; save(); }, onchange: () => { TB.sound.init(); TB.sound.click(); } }), g = el('select', { onchange: e => { S.low = e.target.value === '1'; save(); H.settings(); } }, el('option', { value: '0', textContent: t.high }), el('option', { value: '1', textContent: t.low })); g.value = S.low ? '1' : '0';
  show('settings', true, el('h2', { textContent: t.settings }), field(t.fx, range('fx')), field(t.amb, range('amb')), field(t.gfx, g), field(t.rounds, select('rounds', [1, 3, 5, 10].map(n => [n, n]), 1)), field(t.perTurn, select('throwsPerTurn', [1, 2, 3].map(n => [n, n]), 1)), field(t.timer, select('turnSeconds', [15, 30, 60].map(n => [n, t.sec(n)]).concat([[0, t.noTimer]]), 1)), el('div', { className: 'row' }, back()));
}
function scores() {
  const t = T(), h = store.get('history', []), list = Array.isArray(h) ? h : [];
  show('scores', true, el('h2', { textContent: t.scores }), list.length ? el('ul', { className: 'hist' }, ...list.map(g => el('li', {}, g.w < 0 ? t.drew(g.s[0], g.s[1]) : t.wonBy(g.n[g.w], g.s[g.w], g.s[1 - g.w]), el('small', { textContent: t.vs(g.n[0], g.n[1]) + ', ' + new Date(g.d).toLocaleString(S.lang === 'si' ? 'si-LK' : 'en-GB', { dateStyle: 'medium', timeStyle: 'short' }) })))) : el('p', { textContent: t.noScores }), el('div', { className: 'row' }, back(), ...(list.length ? [btn(t.clearScores, () => { store.set('history', []); scores(); })] : [])));
}
function about() { const t = T(); show('about', true, el('h2', { textContent: t.about }), ...t.aboutText.map(s => el('p', { textContent: s })), el('div', { className: 'row' }, back())); }
function paused(online) { const t = T(); show('pause', false, el('h2', { textContent: online ? t.leave : t.paused }), el('div', { className: 'row' }, btn(t.resume, () => H.resume(), 'go'), btn(t.menu, main))); }
function end(m, title) { const t = T(), a = btn(t.again, () => { H.again(); if (current === 'end') { a.disabled = true; a.textContent = t.waitAgain; } }, 'go'); show('end', false, el('h1', { textContent: title }), el('div', { className: 'final' }, ...[0, 1].map(i => el('div', { className: m.winner === i ? 'w' : '' }, el('span', { textContent: m.names[i] }), el('span', { textContent: m.scores[i] })))), el('div', { className: 'row' }, a, btn(t.menu, main))); }
const record = m => { const h = store.get('history', []); store.set('history', [{ n: m.names, s: m.scores, w: m.winner, d: Date.now() }, ...(Array.isArray(h) ? h : [])].slice(0, 30)); };
const fatal = m => show('fatal', false, el('h2', { textContent: T().title }), el('p', { textContent: m }));
TB.ui = { $, S, T, isTouch, main, online, room, paused, end, hide, record, saveStars, stageEnd, fatal, clean, handlers(h) { H = h; save(); }, get current() { return current; } };
})();
