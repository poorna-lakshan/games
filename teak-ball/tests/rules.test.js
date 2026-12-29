// Run with: node tests/rules.test.js
const assert = require('assert'), { Match, DEFAULT_RULES: R, LAYOUTS, STAGES, starsFor } = require('../rules.js');
const test = (n, f) => { f(); console.log('ok  ' + n); };
const play = (m, pts) => { while (m.throwsLeft && !m.over) { const t = m.turn, r = m.round; m.recordThrow(pts.splice(0, 1)[0] || [], 3); if (m.turn !== t || m.round !== r) break; } };
test('points are added by target type', () => { const m = new Match(['a', 'b']); assert.equal(m.recordThrow(['pin'], 3).points, 3); assert.deepEqual(m.scores, [3, 0]); });
test('several targets with one throw add combo points', () => { const m = new Match(['a', 'b']), r = m.recordThrow(['pot', 'coconut', 'pin'], 3); assert.equal(r.combo, R.combo[3]); assert.equal(r.points, 6 + R.combo[3]); });
test('a golden target is worth more', () => { const m = new Match(['a', 'b']); assert.equal(m.recordThrow([{ type: 'pin', golden: true }], 3).points, 3 * R.goldenTimes); });
test('the same seed gives the same order, with every layout once', () => { const o = s => new Match(['a', 'b'], { ...R, seed: s }).order; assert.deepEqual(o(9), o(9)); assert.notDeepEqual(o(9), o(10)); assert.deepEqual([...o(9)].sort(), [...R.layouts].sort()); assert.equal(o(9)[0], R.layouts[0]); });
test('challenge stages are valid and stars need more targets each time', () => { STAGES.forEach(s => assert.ok(LAYOUTS[s.layout] && s.throws > 0)); assert.deepEqual([2, 3, 5, 6].map(n => starsFor(n, 6)), [0, 1, 2, 3]); });
test('turn passes after the last throw', () => { const m = new Match(['a', 'b']); m.recordThrow([], 6); assert.equal(m.turn, 0); assert.equal(m.recordThrow([], 6).turnOver, true); assert.equal(m.turn, 1); });
test('clearing every target gives the bonus and ends the turn', () => { const m = new Match(['a', 'b']), r = m.recordThrow(['pot'], 0); assert.equal(r.points, 1 + R.clearBonus); assert.equal(m.turn, 1); });
test('highest score wins after the last round', () => { const m = new Match(['a', 'b'], { ...R, rounds: 1 }); play(m, [['pin']]); play(m, [['pot']]); assert.equal(m.over, true); assert.equal(m.winner, 0); assert.throws(() => m.recordThrow([], 1)); });
test('a tie adds an extra round', () => { const m = new Match(['a', 'b'], { ...R, rounds: 1 }); play(m, []); play(m, []); assert.equal(m.over, false); assert.equal(m.extra, true); });
test('a tie that never breaks ends as a draw', () => { const m = new Match(['a', 'b'], { ...R, rounds: 1 }); let n = 0; while (!m.over && n++ < 99) m.recordThrow([], 3); assert.equal(m.winner, -1); assert.equal(m.round, 1 + R.tieBreakRounds); });
test('every layout named in the rules exists', () => R.layouts.forEach(l => assert.ok(LAYOUTS[l].targets.length)));
