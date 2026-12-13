import assert from "node:assert/strict";
import {
  newMatch,
  legal,
  points,
  rules,
  type Position,
} from "../../classics/rules/backgammon";
import { random } from "../../classics/table";
import { decide, winner } from "./index";
const t = (x: string) => x;
const s = newMatch(45);
s.turn = 1;
s.bar = [1, 0];
s.b.fill(0);
s.dice = [1, 3];
s.b[3] = -2;
assert.deepEqual(legal(s), [{ a: 24, b: 2, value: 3 }]);
s.b[2] = -2;
s.b[0] = -2;
assert.deepEqual(decide(s, 4, 14, 100).moves, [26]);
s.b[2] = -1;
assert.equal(rules.play(s, 24, t), 0);
assert.equal(rules.play(s, 2, t), 1);
assert.equal(s.bar[1], 1);
const input: Position = {
  turn: s.turn,
  bar: s.bar,
  off: s.off,
  pick: s.pick,
  dice: s.dice,
  b: s.b,
};
const hidden = new Proxy(input, {
  get(obj, key) {
    assert(!["seed", "roll", "fair"].includes(String(key)));
    return Reflect.get(obj, key);
  },
});
for (let l = 0; l <= 4; l++)
  assert.deepEqual(decide(hidden, l, 420, 1000), decide(s, l, 420, 1000));
const last = newMatch(2);
last.turn = 1;
last.b.fill(0);
last.b[17] = 1;
last.b[22] = 1;
last.dice = [6];
last.off = [13, 0];
assert(!legal(last).some((m) => m.b === 25));
last.b[17] = 0;
last.b[20] = 1;
assert.deepEqual(legal(last), [{ a: 20, b: 25, value: 6 }]);
last.dice = [4, 4, 4, 4];
for (const tap of decide(last, 0, 18, 500).moves)
  assert(rules.play(last, tap, t) >= 0);
assert(last.end && last.off[0] === 15 && winner(last) === 1);
assert.equal(points(last), 2);
last.b[23] = -2;
assert.equal(points(last), 3);
last.off[1] = 1;
assert.equal(points(last), 1);
last.off = [0, 15];
last.b.fill(0);
last.bar = [1, 0];
assert.equal(points(last), 3);
const forced = newMatch(33);
forced.turn = 1;
forced.b.fill(0);
forced.dice = [2, 4];
forced.b[0] = 1;
forced.b[2] = 1;
forced.b[6] = -2;
forced.b[4] = -2;
assert(legal(forced).every((m) => m.value === 2));
const mask = newMatch(21);
const reveal = new Proxy(mask, {
  get(obj, key) {
    assert(!["seed", "roll", "fair"].includes(String(key)));
    return Reflect.get(obj, key);
  },
});
assert.deepEqual(decide(reveal, 4, 7, 5000), decide(mask, 4, 7, 5000));
// The classic save format is only a seed and a tap log. Verify both
// replay paths and a legal fallback when the budget cannot fit one turn.
for (const key of [0, 1, -1, 1337, 0x100001023]) {
  const old = rules.init(key);
  for (let roll = 0; roll < 100; roll++) {
    const draw = random(key + Math.imul(roll, 2654435761));
    const a = 1 + Math.floor(draw() * 6);
    let b = 1 + Math.floor(draw() * 6);
    while (!roll && a === b) b = 1 + Math.floor(draw() * 6);
    assert.deepEqual(old.dice, a === b ? [a, a, a, a] : [a, b]);
    old.dice = [];
    assert.equal(rules.play(old, 26, t), 1);
  }
  for (const start of [newMatch, rules.init]) {
    const base = start(key),
      log: number[] = [];
    for (let i = 0; i < 24 && !base.end; i++) {
      const prior = structuredClone(base);
      const ans = decide(base, 4, 42 + i, 0, 1);
      assert.deepEqual(base, prior);
      for (const action of ans.moves) {
        assert(rules.play(base, action, t) >= 0);
        log.push(action);
      }
      assert(base.end || base.turn === -prior.turn);
    }
    const replay = start(key);
    for (const tap of log) assert(rules.play(replay, tap, t) >= 0);
    assert.deepEqual(replay, base);
  }
}
// A second implementation indexes points by distance from home. Test both
// orders explicitly, comparing the union of legal first moves of maximal lines.
function byDistance(s: Position) {
  const index = (d: number) => (s.turn === 1 ? 24 - d : d - 1);
  const board = Array.from({ length: 26 }, (_, d) =>
    d === 0 ? 0 : d === 25 ? s.bar[+(s.turn < 0)] : s.turn * s.b[index(d)],
  );
  type Entry = { a: number; b: number; value: number };
  const lines: Entry[][] = [];
  function visit(b: number[], dice: number[], prefix: Entry[]) {
    let far = 25;
    while (far > 0 && b[far] <= 0) far--;
    const value = dice[0];
    let extended = false;
    if (value)
      for (let d = far; d > 0; d--) {
        if (b[d] < 1 || (far === 25 && d !== 25)) continue;
        const stop = Math.max(0, d - value);
        if (stop === 0 && (far > 6 || (d < value && d !== far))) continue;
        if (b[stop] < -1) continue;
        const copy = b.slice();
        copy[d]--;
        if (stop) copy[stop] = Math.max(copy[stop], 0) + 1;
        const move = {
          a: d === 25 ? 24 : index(d),
          b: stop ? index(stop) : 25,
          value,
        };
        extended = true;
        visit(copy, dice.slice(1), [...prefix, move]);
      }
    if (!extended) lines.push(prefix);
  }
  visit(board, s.dice, []);
  if (s.dice[0] !== s.dice[1]) visit(board, s.dice.slice().reverse(), []);
  const n = Math.max(...lines.map((x) => x.length));
  const best = lines.filter((x) => x.length === n && n > 0).map((x) => x[0]);
  const high = Math.max(...best.map((m) => m.value));
  return best.filter((m) => n > 1 || m.value === high);
}
const normalize = (list: ReturnType<typeof legal>) =>
  [...new Set(list.map((m) => [m.a, m.b, m.value].join("/")))].sort();
const trial = newMatch(9136);
let checked = 0;
for (let i = 0; i < 150 && !trial.end; i++) {
  for (let a = 1; a <= 6; a++)
    for (let b = 1; b <= 6; b++) {
      const p = { ...trial, dice: a === b ? [a, a, a, a] : [a, b] };
      assert.deepEqual(normalize(legal(p)), normalize(byDistance(p)));
      checked++;
    }
  for (const tap of decide(trial, 1, 14 + i, 1000).moves)
    assert(rules.play(trial, tap, t) >= 0);
}
assert(trial.end);
const pairs = Array(36).fill(0),
  openings = [0, 0];
for (let seed = 1; seed <= 36000; seed++) {
  const a = newMatch(seed);
  assert.notEqual(a.dice[0], a.dice[1]);
  openings[+(a.turn < 0)]++;
  a.dice = [];
  rules.play(a, 26, t);
  const [x, y] = a.dice;
  pairs[(x - 1) * 6 + y - 1]++;
  assert.equal(a.dice.length, x === y ? 4 : 2);
}
assert(pairs.every((n) => Math.abs(n - 1000) < 130));
assert(openings.every((n) => Math.abs(n - 18000) < 500));
console.log("Backgammon tests passed", { checked, pairs, openings });
