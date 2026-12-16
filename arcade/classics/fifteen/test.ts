import assert from "node:assert/strict";
import {
  dive,
  seedFor,
  tide,
  chapters,
  stars,
  neighbours,
  swap,
  order,
  walk,
} from "./levels";
import { advice } from "./guide";
import { random } from "../table";
const rand = random(515);
function replay(s: ReturnType<typeof dive>, board: number[], path: number[]) {
  const b = board.slice();
  for (const p of path) {
    const j = b.indexOf(0);
    assert(
      Math.abs((p % s.size) - (j % s.size)) +
        Math.abs(Math.floor(p / s.size) - Math.floor(j / s.size)) ===
        1,
    );
    assert(b[p] > 0);
    b[j] = b[p];
    b[p] = 0;
  }
  assert.deepEqual(b, s.goal);
}
assert.deepEqual(
  order(4, 1),
  [1, 2, 3, 4, 8, 7, 6, 5, 9, 10, 11, 12, 0, 15, 14, 13],
);
assert.deepEqual(
  order(4, 2),
  [1, 2, 3, 4, 12, 13, 14, 5, 11, 0, 15, 6, 10, 9, 8, 7],
);
for (let k = 0; k < 3; k++)
  for (let d = 14; d <= 22; d++) {
    const seed = Array.from({ length: 10000 }, (_, i) => i).find(
      (i) => i % 3 === k && (i >>> 8) % 9 === d - 14,
    )!;
    assert.equal(dive(tide, seed).solution.length, d);
    assert.equal(walk(4, order(4, k), d, 1)?.solution.length, d);
  }
let total = 0,
  detours = 0,
  slow = 0,
  longest = 0;
const layouts = new Set<string>();
for (let i = 1; i <= chapters.length + 1000; i++) {
  const slot = Math.min(i, tide),
    seed = seedFor(slot, 20800 + i);
  const s = dive(slot, seed);
  const lower = s.b.reduce((sum, v, p) => {
    const q = s.goal.indexOf(v);
    return (
      sum +
      (v === 0
        ? 0
        : Math.abs(Math.floor(p / s.size) - Math.floor(q / s.size)) +
          Math.abs((p % s.size) - (q % s.size)))
    );
  }, 0);
  assert.deepEqual(s, dive(slot, seed));
  assert.equal(lower, s.par);
  assert.equal(s.solution.length, s.par);
  assert.equal(stars(s.par, s.par, false), 3);
  assert.equal(stars(s.par, s.par, true), 2);
  assert.equal(stars(s.par, s.par * 2, false), 1);
  replay(s, s.b, s.solution);
  const route = advice(s, s.b);
  assert.equal(route.length, s.par);
  replay(s, s.b, route);
  layouts.add(s.shape + ":" + s.b.join(","));
  if (slot < tide) {
    total += s.par;
    assert.equal(dive(slot, 1).solution.length, s.par);
  }
  for (let k = 0; k < (slot < tide ? 32 : 1); k++) {
    const b = s.b.slice();
    for (let j = 0; j < 20 + k; j++) {
      const z = b.indexOf(0),
        ns = neighbours(z, s.size);
      swap(b, z, ns[Math.floor(rand() * ns.length)]);
    }
    const t = performance.now(),
      path = advice(s, b);
    slow = Math.max(slow, performance.now() - t);
    longest = Math.max(longest, path.length);
    replay(s, b, path);
    detours++;
  }
}
assert.equal(layouts.size, 1036);
for (let seed = 1; seed <= 1000; seed++) {
  const s = dive(0, seed);
  replay(s, s.b, s.solution);
  replay(s, s.b, advice(s, s.b));
}
console.log({
  total,
  unique: layouts.size,
  detours,
  slow,
  longest,
  classic: 1000,
});
