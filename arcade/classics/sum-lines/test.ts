import assert from "node:assert/strict";
import { make, daily, seedFor, grade, type Puzzle } from "./puzzle";
import { Run } from "./run";

// Independent search by columns, bounding the remaining sum on each
// row by the negative and positive numbers that have not been visited.
function oracle(p: Puzzle) {
  const { values, n, targets, counts } = p,
    solutions: boolean[][] = [];
  const active = values.map(() => false);
  const balance = targets.slice(),
    left = counts.slice();
  function visit(step: number) {
    if (step === values.length) {
      solutions.push(active.slice());
      return;
    }
    const r = step % n,
      c = Math.floor(step / n),
      i = r * n + c;
    for (const take of [false, true]) {
      active[i] = take;
      let ok = true;
      for (const k of [r, n + c]) {
        if (take) {
          balance[k] -= values[i];
          left[k]--;
        }
        let low = 0,
          high = 0;
        for (let j = (k < n ? c : r) + 1; j < n; j++) {
          const v = values[k < n ? r * n + j : j * n + c];
          if (v < 0) low += v;
          else high += v;
        }
        if (
          balance[k] < low ||
          balance[k] > high ||
          (counts[k] && (left[k] < 0 || left[k] > n - 1 - (k < n ? c : r)))
        )
          ok = false;
      }
      if (ok) visit(step + 1);
      if (take)
        for (const k of [r, n + c]) {
          balance[k] += values[i];
          left[k]++;
        }
      if (solutions.length > 1) return;
    }
  }
  visit(0);
  return solutions;
}
const layouts = new Set<string>(),
  samples = new Set<string>();
let moves = 0,
  detours = 0,
  slow = 0;
for (let j = 1; j < daily + 2000; j++) {
  const slot = j < daily ? j : j < daily + 1000 ? daily : 0;
  const seed = slot ? seedFor(slot, 20800 + j) : j - daily - 999;
  const start = performance.now(),
    p = make(slot, seed);
  slow = Math.max(slow, performance.now() - start);
  assert.deepEqual(oracle(p), [p.solution]);
  if (slot === daily) make(daily, seed + 1);
  assert.deepEqual(make(slot, seed), p);
  (slot ? layouts : samples).add(
    [p.n, ...p.values, ...p.targets, ...p.counts].join(":"),
  );
  if (slot && slot !== daily) {
    moves += p.par;
    console.log(
      j,
      p.n,
      p.par,
      p.complexity.toFixed(1),
      p.choices.reduce((s, v) => s + v.length, 0),
    );
  }
  const r = new Run(p);
  const wrong = p.solution.indexOf(true);
  assert(r.change(wrong));
  assert.equal(r.hint().reason, "restore");
  assert(r.change(wrong));
  r.undo();
  r.undo();
  r.pin(wrong);
  assert(!r.change(wrong));
  r.pin(wrong);
  const pin = p.solution.indexOf(false);
  r.pin(pin);
  assert.equal(r.hint().reason, "unpin");
  r.pin(pin);
  for (let k = 0; k < p.par; k++) {
    const { i } = r.hint();
    assert(!p.solution[i]);
    assert(r.change(i));
    assert.equal(r.undo(), i);
    assert.equal(r.redo(), i);
  }
  assert(r.done && r.matched.every(Boolean));
  assert.equal(r.steps, p.par);
  assert.equal(grade(p.par, r.steps, false), 3);
  assert.equal(grade(p.par, r.steps, true), 2);
  assert.equal(grade(p.par, r.steps + 3, false), 1);
  detours++;
}
console.log({
  moves,
  layouts: layouts.size,
  classic: samples.size,
  detours,
  slow,
});
assert.equal(layouts.size, 1048);
assert.equal(samples.size, 1000);
