import assert from "node:assert/strict";
import {
  solutions,
  linesOf,
  swap,
  make,
  shortest,
  daily,
  seedFor,
  grade,
  type Pair,
} from "./puzzle";
import { Run } from "./run";
import { enumerate } from "./catalogue";
import compact from "./squares.json";
import { random } from "../table";

assert.deepEqual(enumerate(), compact);
for (const n of [3, 4] as const) {
  const all = solutions(n);
  assert.equal(new Set(all.map((v) => v.join(","))).size, n === 3 ? 8 : 7040);
  for (const b of all) {
    assert.deepEqual(
      b.slice().sort((a, b) => a - b),
      Array.from({ length: n * n }, (_, i) => i + 1),
    );
    const sum = (n * (n * n + 1)) / 2;
    const seq = Array.from({ length: n }, (_, i) => i);
    for (const row of seq)
      for (const list of [
        seq.map((j) => b[row * n + j]),
        seq.map((j) => b[j * n + row]),
        seq.map((j) => b[j * n + j]),
        seq.map((j) => b[j * n + n - 1 - j]),
      ])
        assert.equal(
          list.reduce((a, b) => a + b, 0),
          sum,
        );
  }
}
// Independent oracle: exhaust all permutations of the nine cells by
// breadth first search, starting from every valid completion.
const distance = new Map<number, number>(),
  queue = solutions(3).map((b) => b.slice());
const id = (b: number[]) => b.reduce((a, v) => 10 * a + v, 0);
for (const b of queue) distance.set(id(b), 0);
for (let k = 0; k < queue.length; k++) {
  const b = queue[k],
    d = distance.get(id(b))! + 1;
  for (let i = 0; i < 9; i++)
    for (let j = i + 1; j < 9; j++) {
      swap(b, i, j);
      const key = id(b);
      if (!distance.has(key)) {
        distance.set(key, d);
        queue.push(b.slice());
      }
      swap(b, i, j);
    }
}
assert.equal(distance.size, 362880);
for (let i = 1; i <= 1000; i++) {
  const s = make(0, i);
  assert.equal(s.par, distance.get(id(s.b)));
}
function check(s: ReturnType<typeof make>, start: number[], path: Pair[]) {
  const b = start.slice();
  for (const [i, j] of path) {
    assert(i !== j && s.groups[i] && s.groups[i] === s.groups[j]);
    [b[i], b[j]] = [b[j], b[i]];
  }
  for (const l of linesOf(s.n))
    assert.equal(
      l.reduce((v, i) => v + s.lift(b[i]), 0),
      s.goal,
    );
}
// Unlike the runtime's cycle walk, fix misplaced positions from the
// right for each compatible solution. No preferred orientation.
function minimum(s: ReturnType<typeof make>) {
  let best = 100;
  for (const valid of solutions(s.n)) {
    const work = s.b.slice();
    let cost = 0;
    for (let k = work.length - 1; k >= 0; k--) {
      if (work[k] === valid[k]) continue;
      const i = work.indexOf(valid[k]);
      if (!s.groups[i] || s.groups[i] !== s.groups[k]) {
        cost = 100;
        break;
      }
      [work[i], work[k]] = [work[k], work[i]];
      if (++cost >= best) break;
    }
    best = Math.min(best, cost);
  }
  return best;
}
const layouts = new Set<string>(),
  rand = random(54);
let swaps = 0,
  detours = 0,
  slow = 0;
const curve: number[] = [];
for (let i = 1; i < daily + 1000; i++) {
  const slot = Math.min(i, daily),
    seed = seedFor(slot, 20800 + i);
  const start = performance.now(),
    s = make(slot, seed);
  slow = Math.max(slow, performance.now() - start);
  assert.deepEqual(s.b, make(slot, seed).b);
  assert(s.par > 0);
  assert.equal(minimum(s), s.par);
  const run = new Run(s),
    route = shortest(s.b, s.candidates);
  layouts.add(s.b.map(s.lift).join(":"));
  assert.equal(route.length, s.par);
  check(s, s.b, route);
  for (const [i, j] of route) {
    assert(run.change(i, j));
    if (!run.done) {
      const after = run.b.slice();
      run.undo();
      run.redo();
      assert.deepEqual(after, run.b);
    }
  }
  assert(run.done);
  assert.equal(run.steps, s.par);
  assert.equal(grade(s.par, run.steps, false), 3);
  assert.equal(grade(s.par, run.steps, true), 2);
  assert.equal(grade(s.par, run.steps + 3, false), 1);
  const b = s.b.slice();
  for (let k = 0; k < 13; k++) {
    const i = Math.floor(rand() * b.length),
      j = Math.floor(rand() * b.length);
    if (run.legal(i, j)) swap(b, i, j);
  }
  check(s, b, shortest(b, s.candidates));
  detours++;
  if (slot !== daily) {
    swaps += s.par;
    curve.push(s.par);
  }
}
console.log(curve.join(","));
console.log({
  swaps,
  layouts: layouts.size,
  detours,
  classic: 1000,
  states: distance.size,
  slow,
});
assert.equal(layouts.size, 1048);
