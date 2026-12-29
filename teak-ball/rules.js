'use strict';
// RULES ONLY. No graphics, sound or physics code in this file.
// Teak Ball is a new game, not a traditional one. Change anything here to change how it plays.
(root => {
const DEFAULT_RULES = {
  rounds: 5,
  throwsPerTurn: 2,
  turnSeconds: 30,              // time for each throw; 0 = no limit
  points: { pot: 1, coconut: 2, pin: 3 },
  goldenTimes: 2,               // one target each round is golden and is worth this many times more
  combo: [0, 0, 1, 2, 4],       // extra points for 2, 3, or 4 and more targets with one throw
  clearBonus: 3,                // for knocking down every target in one turn
  tieBreakRounds: 3,            // extra rounds after a tie, then it is a draw
  layouts: ['circle', 'line', 'bench', 'wall', 'stack', 'gate', 'shelf', 'scatter'], // the first is always round 1, the rest are shuffled
  seed: 0,                      // decides the shuffle, so both online players get the same order
  lineHalfWidth: 2.2,           // how far a player may walk along the throwing line (metres)
  speed: { min: 5, max: 15 },   // ball speed at lowest and highest power (metres per second)
  ball: { radius: 0.12, mass: 1.6, bounce: 0.35 },
  knocked: { tilt: 0.7, moved: 0.45 }, // counts as down when it leans past this, or moves this far
  potBreakSpeed: 1.9,
};

// Playing area. x = left/right, y = height of the base, z = distance (negative = away from the thrower).
const p = (type, x, z, y = 0) => ({ type, x, z, y });
const LAYOUTS = {
  circle: { props: [{ kind: 'stump', x: -0.75, z: -9.3 }, { kind: 'stump', x: 0.75, z: -9.3 }],
    targets: [p('pot', -0.6, -8.3), p('pot', 0, -8.1), p('pot', 0.6, -8.3), p('coconut', -0.75, -9.3, 0.45), p('coconut', 0.75, -9.3, 0.45), p('pin', 0, -9.3)] },
  line: { props: [],
    targets: [p('pot', -1.6, -8.4), p('pin', -0.8, -8.8), p('pot', 0, -8.4), p('pin', 0.8, -8.8), p('pot', 1.6, -8.4), p('pot', 0, -9.4)] },
  bench: { props: [{ kind: 'bench', x: 0, z: -9 }],
    targets: [p('pot', -0.9, -9, 0.6), p('coconut', -0.45, -9, 0.6), p('pin', 0, -9, 0.6), p('coconut', 0.45, -9, 0.6), p('pot', 0.9, -9, 0.6), p('pot', -1.7, -8.4), p('pot', 1.7, -8.4)] },
  wall: { props: [{ kind: 'wall', x: 0, z: -7.2 }],
    targets: [p('pot', -0.8, -8.6), p('pot', 0.8, -8.6), p('pin', 0, -8.8), p('pot', -0.4, -9.6), p('pot', 0.4, -9.6), p('pin', 0, -10.2)] },
  stack: { props: [{ kind: 'stump', x: -1.5, z: -9 }, { kind: 'stump', x: 1.5, z: -9 }],
    targets: [p('pot', -0.44, -8.8), p('pot', 0, -8.8), p('pot', 0.44, -8.8), p('pot', -0.22, -8.8, 0.38), p('pot', 0.22, -8.8, 0.38), p('pot', 0, -8.8, 0.76), p('coconut', -1.5, -9, 0.45), p('coconut', 1.5, -9, 0.45)] },
  gate: { props: [{ kind: 'wall', x: -1.6, z: -6.8, w: 2 }, { kind: 'wall', x: 1.6, z: -6.8, w: 2 }], // throw through the gap, or over
    targets: [p('pin', 0, -8.4), p('pot', -0.45, -8.8), p('pot', 0.45, -8.8), p('pin', -0.9, -9.3), p('pin', 0.9, -9.3), p('pot', 0, -9.5)] },
  shelf: { props: [{ kind: 'bench', x: 0, z: -9 }, { kind: 'bench', x: 0, z: -9.2, w: 1.5, y: 1.2 }],
    targets: [p('pot', -0.8, -8.95, 0.6), p('coconut', 0, -8.95, 0.6), p('pot', 0.8, -8.95, 0.6), p('coconut', -0.5, -9.2, 1.24), p('pin', 0, -9.2, 1.24), p('coconut', 0.5, -9.2, 1.24)] },
  scatter: { props: [{ kind: 'stump', x: -1.9, z: -7.4 }, { kind: 'stump', x: 1.2, z: -8.2 }, { kind: 'stump', x: -0.5, z: -9.6 }, { kind: 'stump', x: 1.9, z: -10 }],
    targets: [p('coconut', -1.9, -7.4, 0.45), p('coconut', 1.2, -8.2, 0.45), p('coconut', -0.5, -9.6, 0.45), p('coconut', 1.9, -10, 0.45), p('pin', 0.3, -7.6), p('pin', -1.2, -8.8)] },
};
// Challenge mode. wind pushes the ball sideways: negative is left, positive is right.
// Stars: 1 for half the targets, 2 for three quarters, 3 for all of them.
const STAGES = [
  { layout: 'circle', throws: 5 }, { layout: 'line', throws: 5 }, { layout: 'bench', throws: 5 }, { layout: 'stack', throws: 4 },
  { layout: 'wall', throws: 5 }, { layout: 'scatter', throws: 6 }, { layout: 'gate', throws: 5 }, { layout: 'circle', throws: 4, wind: 1.6 },
  { layout: 'shelf', throws: 6 }, { layout: 'line', throws: 5, wind: -2 }, { layout: 'stack', throws: 3, wind: 1.5 }, { layout: 'scatter', throws: 6, wind: -2.2 },
];
const starsFor = (down, total) => (down >= total ? 3 : down >= total * 0.75 ? 2 : down >= total / 2 ? 1 : 0);
const goldenFor = (name, round) => (round * 5 + 2) % LAYOUTS[name].targets.length;

// Keeps score and turn order for two players.
class Match {
  constructor(names, rules = DEFAULT_RULES) {
    this.rules = rules; this.names = names; this.scores = [0, 0];
    this.round = 1; this.turn = 0; this.throwsLeft = rules.throwsPerTurn; this.order = Match.shuffle(rules.layouts, rules.seed || 0); this.over = false; this.winner = null;
  }
  get layout() { return this.order[(this.round - 1) % this.order.length]; }
  get golden() { return goldenFor(this.layout, this.round); }
  static shuffle(list, seed) {
    const [first, ...rest] = list; let s = seed >>> 0; if (!s) return list;
    for (let i = rest.length - 1; i > 0; i--) { s = (Math.imul(s, 1664525) + 1013904223) >>> 0; const j = Math.floor(s / 4294967296 * (i + 1)); [rest[i], rest[j]] = [rest[j], rest[i]]; }
    return [first, ...rest];
  }
  get extra() { return this.round > this.rules.rounds; }
  // hits: targets knocked down by this throw, as 'pot' or { type: 'pot', golden: true }. standing: how many are still up.
  // Returns what happened, so the display can show it.
  recordThrow(hits, standing) {
    if (this.over) throw new Error('The match is over');
    const C = this.rules.combo, combo = C[Math.min(hits.length, C.length - 1)] || 0;
    let points = combo + hits.reduce((s, h) => s + (this.rules.points[h.type || h] || 0) * (h.golden ? this.rules.goldenTimes : 1), 0);
    const cleared = standing === 0 && hits.length > 0; if (cleared) points += this.rules.clearBonus;
    this.scores[this.turn] += points; this.throwsLeft--;
    const turnOver = this.throwsLeft <= 0 || standing === 0;
    if (turnOver) this.endTurn();
    return { points, combo, cleared, turnOver, over: this.over };
  }
  endTurn() {
    this.throwsLeft = this.rules.throwsPerTurn;
    if (this.turn === 0) { this.turn = 1; return; }
    const [a, b] = this.scores, last = this.round >= this.rules.rounds;
    if (last && (a !== b || this.round >= this.rules.rounds + this.rules.tieBreakRounds)) { this.over = true; this.winner = a === b ? -1 : a > b ? 0 : 1; return; }
    this.turn = 0; this.round++;
  }
}
const api = { DEFAULT_RULES, LAYOUTS, STAGES, Match, starsFor, goldenFor };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TB = Object.assign(root.TB || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);
