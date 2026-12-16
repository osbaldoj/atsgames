import assert from "node:assert/strict";
import { make, seedFor, daily, grade } from "./puzzle";
import { Run, persist, read, keyFor } from "./run";
const data = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (k: string) => data.get(k),
    setItem: (k: string, v: string) => data.set(k, v),
    removeItem: (k: string) => data.delete(k),
  },
});
assert.equal(grade(6, 6, false, false), 3);
assert.equal(grade(6, 6, false, true), 2);
assert.equal(grade(6, 6, true, false), 1);
const layouts = new Set<string>();
for (let j = 0; j < daily + 1000; j++) {
  const slot = Math.min(j, daily),
    seed = slot ? seedFor(slot, j) : 1,
    level = make(slot, seed),
    run = new Run(level),
    key = keyFor(slot);
  if (slot < daily)
    layouts.add(
      JSON.stringify([level.cards, level.animals, level.shade, level.wind]),
    );
  const { groups, size } = level;
  assert.equal(run.b.length % level.n, 0);
  const wrong = run.b.findIndex((k) => k % groups !== run.family(0));
  assert(!run.change(-1));
  assert(run.change(0));
  assert(!run.change(0));
  persist(run, key);
  assert.deepEqual(read(key, slot, seed), run);
  assert(run.change(wrong));
  if (size === 3)
    assert(run.change(run.b.findIndex((_, i) => !run.open.includes(i))));
  assert(run.missed);
  for (let g = 0; g < groups; g++) {
    const picks = run.hidden.filter((i) => run.family(i) === g);
    assert.equal(picks.length, size);
    for (const i of picks) assert(run.change(i));
    assert(!run.change(picks[0]));
    const after = run.b.slice();
    run.undo();
    persist(run, key);
    assert.deepEqual(read(key, slot, seed), run);
    run.redo();
    assert.deepEqual(run.b, after);
  }
  assert(run.done);
  assert.equal(run.steps, groups + 1);
  persist(run, key);
  assert(!data.has(key));
}
assert.equal(layouts.size, daily);
data.set(keyFor(0), JSON.stringify({ seed: 1, log: [0, 0] }));
assert(!read(keyFor(0), 0, 1));
console.log(
  "Classic +",
  daily - 1,
  "unique stages + 1000 daily deals, misses, grouped history, partial saves, grades OK",
);
