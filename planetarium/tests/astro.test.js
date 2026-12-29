// Run: node tests/astro.test.js
const path = require('path'), assert = require('assert'); global.window = globalThis;
const load = f => (0, eval)(require('fs').readFileSync(path.join(__dirname, '..', f), 'utf8'));
load('lib/astronomy.min.js'); load('data.js'); load('astro.js');
const { astro: a } = PL, A = Astronomy, test = (n, f) => { f(); console.log('ok ', n); }, star = n => { const s = PL.NAMED.find(x => x[0] === n); return a.dir(s[1], s[2]); }, near = (x, y, d) => assert(Math.abs(x - y) <= d, `${x} is not near ${y}`);
const night = a.fromLocal(2026, 11, 29, 20);
test('Polaris is as high as the latitude, in the north', () => { const p = a.place(a.turn(night), star('Polaris')); near(p.alt, a.PLACE.lat, 0.8); assert(p.az < 2 || p.az > 358); });
test('stars match the library\'s own horizon sums', () => { const M = a.turn(night); for (const n of ['Sirius', 'Canopus', 'Capella', 'Aldebaran']) { const s = PL.NAMED.find(x => x[0] === n); A.DefineStar('Star1', s[1] / 15, s[2], 1000); const e = A.Equator('Star1', night, a.obs, true, false), h = A.Horizon(night, a.obs, e.ra, e.dec), p = a.place(M, star(n)); near(p.alt, h.altitude, 0.05); near(p.az, h.azimuth, 0.05); } });
test('planets and the Moon match the library too', () => { const M = a.turn(night); for (const b of a.bodies(night)) { const e = A.Equator(b.name, night, a.obs, true, true), h = A.Horizon(night, a.obs, e.ra, e.dec), p = a.place(M, b.v); near(p.alt, h.altitude, 0.05); } });
test('Orion is in the east on a December evening', () => { const p = a.place(a.turn(night), a.centre('Ori')); assert(p.alt > 20 && p.az > 60 && p.az < 120, JSON.stringify(p)); });
test('the Southern Cross is south and up on a May evening', () => { const p = a.place(a.turn(a.fromLocal(2026, 4, 15, 21)), a.centre('Cru')); assert(p.alt > 15 && p.az > 160 && p.az < 200, JSON.stringify(p)); });
test('the Sun is up at noon and down at midnight in Colombo', () => { const s = h => { const d = a.fromLocal(2026, 2, 21, h); return a.place(a.turn(d), a.body('Sun', d).v).alt; }; assert(s(12) > 75); assert(s(0) < -75); });
test('sunset is close to 6 pm at the March equinox', () => { const s = A.SearchRiseSet('Sun', a.obs, -1, a.fromLocal(2026, 2, 21, 12), 1).date, l = a.local(s); near(l.getUTCHours() + l.getUTCMinutes() / 60, 18.35, 0.2); });
test('stars belong to the right constellations', () => { for (const s of PL.NAMED) assert.strictEqual(a.conAt(a.dir(s[1], s[2])), s[4], s[0]); });
test('every level always has enough questions, all of them visible', () => { for (let i = 0; i < 25; i++) for (const l of Object.keys(a.LEVELS)) { const d = a.randomNight(), M = a.turn(d), t = a.targets(d, l, 10); assert.strictEqual(t.length, 10, `${l} ${d.toISOString()} ${t.length}`); assert.strictEqual(new Set(t.map(x => x.id)).size, 10); for (const q of t) { assert(a.place(M, q.v).alt > 8, q.id); assert(a.hit(q, q.v), q.id); assert(!a.hit(q, q.v.map(x => -x))); } } });
test('every star name is used once', () => assert.strictEqual(new Set(PL.NAMED.map(s => s[0])).size, PL.NAMED.length));
test('points', () => { assert.strictEqual(a.points(30, 0, false), 20); assert.strictEqual(a.points(0, 0, false), 10); assert.strictEqual(a.points(30, 0, true), 10); assert.strictEqual(a.points(0, 9, false), 2); });
