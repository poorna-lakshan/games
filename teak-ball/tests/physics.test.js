// Run with: node tests/physics.test.js
const assert = require('assert'), fs = require('fs'), path = require('path'), vm = require('vm');
globalThis.window = globalThis; globalThis.TB = {};
for (const f of ['lib/cannon-es.min.js', 'physics.js']) vm.runInThisContext(fs.readFileSync(path.join(__dirname, '..', f), 'utf8'));
const { DEFAULT_RULES: R, LAYOUTS } = require('../rules.js');
const run = (ph, a) => { ph.throwBall(a); let n = 0; while (!ph.settled() && n++ < 600) ph.step(1 / 60); };
for (const name of R.layouts) { // targets nobody touches must stay up
  const ph = new TB.Physics(R); ph.load(LAYOUTS[name]); run(ph, { x: 2.2, yaw: 0.42, pitch: 0.1, power: 0 });
  assert.equal(ph.standing, LAYOUTS[name].targets.length, name + ' fell by itself'); console.log('ok  ' + name + ' stands until it is hit');
}
{ const a = new TB.Physics(R), b = new TB.Physics(R); for (const p of [a, b]) p.load(LAYOUTS.circle); run(a, { x: -0.2, yaw: 0, pitch: 0.16, power: 0.8 }); assert.ok(a.standing < 6); b.restore(a.snapshot()); assert.equal(b.standing, a.standing); console.log('ok  a result can be sent to another player'); }
let seed = 1; const rand = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; }; // same throws every run
const avg = {}; for (const level of ['easy', 'medium', 'hard']) { let pts = 0, by = []; for (const name of R.layouts) { let s = 0; for (let i = 0; i < 20; i++) { const ph = new TB.Physics(R); ph.load(LAYOUTS[name]); for (let k = 0; k < R.throwsPerTurn && ph.standing; k++) { const was = ph.targets.filter(t => t.down).length; run(ph, TB.chooseThrow(ph, level, name, rand)); s += ph.targets.filter(t => t.down && !t.gone).reduce((q, t) => q + R.points[t.type], 0); ph.clearDown(); if (!ph.standing) s += R.clearBonus; } } by.push((s / 20).toFixed(1)); pts += s / 20; } avg[level] = pts; console.log(`    computer, ${level}: ${pts.toFixed(1)} points a game (${by.join(', ')})`); }
assert.ok(avg.easy < avg.medium && avg.medium < avg.hard); console.log('ok  harder computer players score more');
