import assert from "node:assert/strict";
import { finishPlan } from "./card-assist";
import { patience } from "./rules/patience";
import { rules as golf } from "./rules/card-run";
import { rules as pyramid } from "./rules/pyramid";
import { type Rules, type State, range } from "./table";

function check<S extends State>(rules: Rules<S>, s: S) {
  const before = structuredClone(s);
  const plan = finishPlan(rules, s);
  assert.deepEqual(s, before);
  assert(plan.length);
  for (const seq of plan) {
    for (const [j, tap] of seq.entries()) {
      assert.equal(
        rules.play(s, tap, (a) => a),
        +(j === seq.length - 1),
      );
      if (j === 0 && seq.length === 2) {
        assert.equal(rules.cards?.shortcut?.(s), seq[1]);
        const selected = structuredClone(s);
        const targets = rules.cards!.targets(s);
        assert.deepEqual(s, selected);
        assert(targets.includes(seq[1]));
        for (const i of targets)
          assert.equal(
            rules.play(structuredClone(s), i, (a) => a),
            1,
          );
      }
    }
  }
  assert(s.end && !s.lost);
}
for (const mode of ["solitaire", "cells", "yukon", "forty"] as const) {
  const rules = patience(mode),
    s = rules.init(2026);
  assert.deepEqual(finishPlan(rules, s), []);
  s.draw = [];
  s.piles.forEach((p) => (p.length = 0));
  for (const [j, p] of s.bases.entries()) {
    p.push(...range(10).map((k) => 13 * j + k + 1));
    s.piles[j] = [13 * j + 13, 13 * j + 12, 13 * j + 11];
  }
  if (mode === "solitaire") s.waste.push(s.piles[1].pop()!);
  if (mode === "cells") s.free[2].push(s.piles[1].pop()!);
  const blocked = structuredClone(s);
  blocked.piles[0].reverse();
  assert.deepEqual(finishPlan(rules, blocked), []);
  check(rules, s);
}
const spider = patience("spider"),
  sp = spider.init(8);
sp.draw = [];
sp.complete = 7;
sp.piles = range(10).map(() => []);
sp.piles[0] = [13, 12, 11, 10, 9];
sp.piles[1] = [8, 7, 6, 5];
sp.piles[2] = [4, 3, 2, 1];
check(spider, sp);
const py = pyramid.init(7);
py.p.fill(0);
py.p[0] = 13;
py.p[1] = 1;
py.p[2] = 12;
check(pyramid, py);
const g = golf.init(9);
g.top = 6;
g.stock = [];
g.piles = [[7], [8], [9], [10], [], [], []];
assert.deepEqual(golf.cards!.targets(g), [0]);
check(golf, g);
g.end = undefined;
g.piles = [[4]];
assert.deepEqual(finishPlan(golf, g), []);
console.log(
  "7 verified endings, shortcuts, blocked foundations and no speculative mutation",
);
