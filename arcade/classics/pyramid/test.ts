import assert from "node:assert/strict";
import { rules } from "./model";
import {
  guide,
  trail,
  daily,
  dayAt,
  seedOf,
  todaySlot,
  starsFor,
} from "./strategy";
const en = (a: string) => a;
const seeds = [...trail.map((x) => x[0]), ...daily];
assert.equal(new Set(seeds).size, seeds.length);
let steps = 0;
for (const [index, seed] of seeds.entries()) {
  const s = rules.init(seed);
  assert.equal(new Set([...s.p, ...s.stock]).size, 52);
  while (!s.end) {
    const tip = guide(s);
    assert.equal(tip.kind, "route", "seed " + seed + " step " + s.steps);
    assert(tip.move.length > 0);
    for (const [i, tap] of tip.move.entries())
      assert.equal(rules.play(s, tap, en), Number(i === tip.move.length - 1));
    s.steps++;
    assert(s.steps <= 52);
    steps++;
  }
  if (index < trail.length) assert.equal(24 - s.stock.length, trail[index][1]);
  assert(s.p.every((v) => !v));
}
const trap = rules.init(21872);
for (const action of [
  26, 21, 25, 28, 27, 29, 28, 22, 29, 19, 15, 28, 29, 28, 28, 28, 28, 20, 29,
  24, 14, 23, 18, 13, 29, 16, 29, 28,
])
  assert(rules.play(trap, action, en) >= 0);
assert.deepEqual(guide(trap).move, [28]);
for (const action of [17, 10]) assert(rules.play(trap, action, en) >= 0);
assert.equal(guide(trap).kind, "dead");
assert.equal(guide(rules.init(1), 1).kind, "local");
assert.equal(starsFor(12, 12, true), 2);
assert.equal(starsFor(12, 12, false), 3);
assert.equal(starsFor(14, 12, true), 1);
const last = dayAt(Date.UTC(2026, 11, 16, 23, 59, 59));
assert.notEqual(seedOf(todaySlot, last, 0), seedOf(todaySlot, last + 1, 0));
assert.equal(
  seedOf(todaySlot, last, 0),
  seedOf(todaySlot, last + daily.length, 0),
);
console.log(
  seeds.length,
  "verified deals",
  steps,
  "committed moves, fork and UTC rollover passed",
);
