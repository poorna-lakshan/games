'use strict';
// RULES ONLY. No graphics, sound or physics code in this file.
// Teak Ball is a new game, not a traditional one. Change anything here to change how it plays.
(root => {
const DEFAULT_RULES = {
  rounds: 5,
  throwsPerTurn: 2,
  turnSeconds: 30,              // time for each throw; 0 = no limit
  points: { pot: 1, coconut: 2, pin: 3 },
  clearBonus: 3,                // for knocking down every target in one turn
  tieBreakRounds: 3,            // extra rounds after a tie, then it is a draw
  layouts: ['circle', 'line', 'bench', 'wall', 'stack'], // one per round, then repeats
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
};

// Keeps score and turn order for two players.
class Match {
  constructor(names, rules = DEFAULT_RULES) {
    this.rules = rules; this.names = names; this.scores = [0, 0];
    this.round = 1; this.turn = 0; this.throwsLeft = rules.throwsPerTurn; this.cleared = false; this.over = false; this.winner = null;
  }
  get layout() { return this.rules.layouts[(this.round - 1) % this.rules.layouts.length]; }
  get extra() { return this.round > this.rules.rounds; }
  // types: targets knocked down by this throw. standing: how many are still up.
  // Returns what happened, so the display can show it.
  recordThrow(types, standing) {
    if (this.over) throw new Error('The match is over');
    let points = types.reduce((s, t) => s + (this.rules.points[t] || 0), 0);
    const cleared = standing === 0 && types.length > 0; if (cleared) points += this.rules.clearBonus;
    this.scores[this.turn] += points; this.throwsLeft--;
    const turnOver = this.throwsLeft <= 0 || standing === 0;
    if (turnOver) this.endTurn();
    return { points, cleared, turnOver, over: this.over };
  }
  endTurn() {
    this.throwsLeft = this.rules.throwsPerTurn;
    if (this.turn === 0) { this.turn = 1; return; }
    const [a, b] = this.scores, last = this.round >= this.rules.rounds;
    if (last && (a !== b || this.round >= this.rules.rounds + this.rules.tieBreakRounds)) { this.over = true; this.winner = a === b ? -1 : a > b ? 0 : 1; return; }
    this.turn = 0; this.round++;
  }
}
const api = { DEFAULT_RULES, LAYOUTS, Match };
if (typeof module !== 'undefined' && module.exports) module.exports = api; else root.TB = Object.assign(root.TB || {}, api);
})(typeof window !== 'undefined' ? window : globalThis);
