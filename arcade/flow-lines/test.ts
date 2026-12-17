import assert from "node:assert/strict";
import { Play, restore } from "./run";
import { daily, stageSeed, distance } from "./routes";
const t = (a: string) => a,
  seen = new Set<string>();
for (let j = 1; j <= daily + 1000; j++) {
  const n = Math.min(j, daily),
    seed = n === daily ? j : stageSeed(n);
  const r = new Play(seed, t, "", n);

  const w = r.side;
  const key = Array.from({ length: 8 }, (_, t) => {
    const symmetry = (i: number) => {
      let x = i % w,
        y = Math.floor(i / w);
      if (t & 1) [x, y] = [y, x];
      return (t & 2 ? w - 1 - x : x) + (t & 4 ? w - 1 - y : y) * w;
    };
    return (
      w +
      ":" +
      r.solution
        .map((p) => [symmetry(p[0]), symmetry(p.at(-1)!)].sort().join("-"))
        .sort()
        .join(".")
    );
  }).sort()[0];
  if (n < daily) assert(!seen.has(key));
  seen.add(key);
  assert.deepEqual(r.solution, new Play(seed, t, "", n).solution);
  assert.equal(new Set(r.solution.flat()).size, r.side * r.side);
  for (const path of r.solution) {
    for (const [i, x] of path.entries())
      if (i) assert.equal(distance(x, path[i - 1], r.side), 1);
    for (const i of path.slice().reverse()) {
      r.choose(i);
      if (j < daily && !r.over)
        assert.deepEqual(
          restore(JSON.stringify(r.snapshot()), n, seed, t, false).snapshot(),
          r.snapshot(),
        );
    }
  }
  assert(r.won);
}
const a = new Play(0, t, "");
a.choose(0);
a.choose(1);
assert.equal(a.choose(9, false), "blocked");
a.undo();
assert.deepEqual(a.routes[0], [0]);
assert.equal(restore("{}", 1, stageSeed(1), t, false).active, false);
console.log(
  "60 unique boards and 1001 daily seeds solved in reverse",
  seen.size,
  "layouts. Save, undo and invalid input OK",
);
