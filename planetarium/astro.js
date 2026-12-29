'use strict';
// Where everything is in the sky. No drawing here, so it can be tested on its own.
(root => {
const PL = root.PL = root.PL || {}, A = root.Astronomy, D = Math.PI / 180;
const PLACE = { lat: 6.9271, lon: 79.8612, zone: 5.5 }; // Colombo, Sri Lanka time
const obs = new A.Observer(PLACE.lat, PLACE.lon, 7);
const SKY_BODIES = ['Sun', 'Moon', 'Mercury', 'Venus', 'Mars', 'Jupiter', 'Saturn']; // what the eye can see
const dir = (ra, dec) => [Math.cos(dec * D) * Math.cos(ra * D), Math.cos(dec * D) * Math.sin(ra * D), Math.sin(dec * D)];
const raDec = v => [((Math.atan2(v[1], v[0]) / D) + 360) % 360, Math.asin(Math.max(-1, Math.min(1, v[2] / Math.hypot(...v)))) / D];
// Rows of the turn from star coordinates to the dome: x = east, y = up, z = south.
function turn(date) {
  const r = A.Rotation_EQJ_HOR(A.MakeTime(date), obs), c = [[1, 0, 0], [0, 1, 0], [0, 0, 1]].map(([x, y, z]) => A.RotateVector(r, new A.Vector(x, y, z, A.MakeTime(date))));
  return [c.map(v => -v.y), c.map(v => v.z), c.map(v => -v.x)];
}
const apply = (M, v) => M.map(r => r[0] * v[0] + r[1] * v[1] + r[2] * v[2]);
const altAz = w => ({ alt: Math.asin(Math.max(-1, Math.min(1, w[1]))) / D, az: (Math.atan2(w[0], -w[2]) / D + 360) % 360 });
const place = (M, v) => altAz(apply(M, v));
const angle = (a, b) => Math.acos(Math.max(-1, Math.min(1, a[0] * b[0] + a[1] * b[1] + a[2] * b[2]))) / D;
// Direction from Colombo, which matters for the Moon because it is close.
function body(name, date) {
  const t = A.MakeTime(date), e = A.Equator(name, t, obs, false, true), i = A.Illumination(name, t);
  return { name, v: dir(e.ra * 15, e.dec), au: e.dist, mag: i.mag, lit: i.phase_fraction };
}
const bodies = date => SKY_BODIES.map(n => body(n, date));
const conAt = v => { const [ra, dec] = raDec(v); return A.Constellation(ra / 15, dec).symbol; };
// Sri Lanka clock time
const local = date => new Date(date.getTime() + PLACE.zone * 36e5), fromLocal = (y, m, d, h, min = 0) => new Date(Date.UTC(y, m, d, h, min) - PLACE.zone * 36e5);
const tonight = (now = new Date()) => { const l = local(now); return fromLocal(l.getUTCFullYear(), l.getUTCMonth(), l.getUTCDate(), 20); };
const linePoints = id => { const o = []; for (const l of PL.LINES[id.slice(0, 3)]) for (let i = 1; i < l.length; i++) { const a = dir(...l[i - 1]), b = dir(...l[i]); for (let k = 0; k <= 6; k++) { const p = a.map((x, j) => x + (b[j] - x) * k / 6), n = Math.hypot(...p); o.push(p.map(x => x / n)); } } return o; };
const centre = id => { const p = linePoints(id), s = [0, 1, 2].map(i => p.reduce((q, v) => q + v[i], 0)), n = Math.hypot(...s), m = s.map(x => x / n); return p.reduce((q, v) => angle(v, m) < angle(q, m) ? v : q); }; // the point on the lines closest to the middle
// ----- The "Find it" game -----
const RULES = { questions: 8, perPlayer: 5, seconds: 30, tries: 3 };
const LEVELS = { easy: { lines: true, tell: true, rank: 1, stars: 0 }, medium: { lines: true, tell: false, rank: 2, stars: 12 }, hard: { lines: false, tell: false, rank: 2, stars: 40 } };
function randomNight(rnd = Math.random) { for (let i = 0; i < 200; i++) { const d = fromLocal(2026, 0, 1 + Math.floor(rnd() * 730), 19 + Math.floor(rnd() * 10), 0), M = turn(d), sun = body('Sun', d); if (place(M, sun.v).alt < -14) return d; } return tonight(); }
function targets(date, level, count, rnd = Math.random) {
  const L = LEVELS[level], M = turn(date), up = v => place(M, v).alt, B = [], C = [], S = [];
  for (const b of bodies(date)) if (b.name !== 'Sun' && up(b.v) > 18) B.push({ kind: 'body', id: b.name, v: b.v });
  for (const c of PL.CONS) if (c.rank <= L.rank && c.id.length === 3) { const pts = linePoints(c.id); if (pts.every(p => up(p) > 10)) C.push({ kind: 'con', id: c.id, v: centre(c.id) }); }
  for (const s of PL.NAMED.slice(0, L.stars)) { const v = dir(s[1], s[2]); if (up(v) > 18) S.push({ kind: 'star', id: s[0], v }); }
  const mix = a => { for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(rnd() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; } return a; };
  mix(S); mix(C); const stars = S.splice(0, Math.round(count * (level === 'hard' ? 0.5 : 0.3))), out = mix([...B, ...stars]).slice(0, Math.ceil(count * 0.6)); for (const c of [...C, ...S]) if (out.length < count) out.push(c);
  for (const s of PL.NAMED) { const v = dir(s[1], s[2]); if (out.length < count && up(v) > 18 && !out.some(q => q.id === s[0])) out.push({ kind: 'star', id: s[0], v }); } // quiet nights: use the brightest stars
  return mix(out);
}
function hit(t, v) { if (t.kind === 'con') return conAt(v) === t.id || linePoints(t.id).some(p => angle(p, v) < 3); return angle(t.v, v) < (t.kind === 'body' ? 4 : 3); }
const points = (left, wrong, hint) => { const p = Math.max(2, 10 + Math.round(10 * Math.max(0, left) / RULES.seconds) - 3 * wrong); return hint ? Math.ceil(p / 2) : p; };
PL.astro = { PLACE, obs, dir, raDec, turn, apply, place, altAz, angle, body, bodies, conAt, local, fromLocal, tonight, linePoints, centre, randomNight, targets, hit, points, RULES, LEVELS };
})(typeof window === 'undefined' ? globalThis : window);
