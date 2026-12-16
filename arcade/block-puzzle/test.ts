import assert from "node:assert/strict";
import { shapes } from "../quick/shapes";
import { daily, make, room, workshops, stageSeed } from "./mosaic";
import { Play, restore } from "./run";
const t = (s: string) => s;
const signatures = new Set<string>();
let moves = 0,
  restored = 0,
  classicRestores = 0;
const unique = new Set<string>();
const measure = workshops.map(() => ({ tiles: 0, crosses: 0, lines: 0 }));
for (let i = 1; i < daily + 1000; i++) {
  const lev = Math.min(i, daily),
    seed = lev === daily ? 20000 + i - daily : stageSeed(i);
  const g = make(lev, seed),
    r = new Play(seed, t, "", lev);
  assert.deepEqual(r.glass, g);
  assert.equal(
    g.path.length,
    workshops[lev === daily ? 3 + (seed % 3) : room(lev)].hands * 3,
  );
  const cells = g.cells.slice(),
    stars = new Set(g.stars);
  const signature =
    cells
      .map(Number)
      .map((x) => +!!x)
      .join("") +
    ":" +
    g.bags.flat().join("");
  signatures.add(signature);
  unique.add(signature.split(":")[0]);
  let total = 0,
    chain = 0;
  if (i < daily) {
    measure[room(i)].tiles += cells.filter(Boolean).length;
    moves += g.path.length;
  }
  for (const [j, m] of g.path.entries()) {
    const id = g.bags[Math.floor(j / 3)][m.id];
    assert.equal(r.rack[m.id], id);
    const p = shapes[id];
    for (const [x, y] of p) {
      const spot = m.at + y * 8 + x;
      assert((m.at % 8) + x < 8 && spot < 64 && !cells[spot]);
      cells[spot] = (id % 7) + 1;
    }
    const erase = new Set<number>();
    let n = 0;
    for (const step of [1, 8])
      for (let k = 0; k < 8; k++) {
        const line = Array.from(
          { length: 8 },
          (_, z) => k * (step === 1 ? 8 : 1) + z * step,
        );
        if (line.every((q) => cells[q])) {
          n++;
          for (const q of line) erase.add(q);
        }
      }
    if (i < daily) {
      measure[room(i)].lines += n;
      if (n > 1) measure[room(i)].crosses++;
    }
    for (const q of erase) {
      cells[q] = 0;
      stars.delete(q);
    }
    chain = n ? chain + 1 : 0;
    total += 5 * p.length + n * n * 80 * chain;
    assert.equal(stars.size === 0, j === g.path.length - 1);
    const hint = r.hint();
    assert.deepEqual(hint, m);
    r.helped = false;
    const action = r.place()!;
    assert.equal(action.clear.length, n);
    assert.equal(r.score, total);
    assert.deepEqual(r.cells, cells);
    assert.deepEqual(r.stars, [...stars]);
    assert.equal(r.over, stars.size === 0);
    if (i < daily || j === 0) {
      const undo = r.undo();
      assert.equal(undo.log.length, j);
      assert(undo.place());
      assert.equal(undo.score, r.score);
      if (!r.over) {
        const b = restore(JSON.stringify(r.snapshot()), lev, seed, t);
        assert.deepEqual(b.snapshot(), r.snapshot());
        restored++;
      }
    }
  }
  assert(r.won);
}
assert.equal(signatures.size, 1060);
assert.equal(unique.size, 1060);
assert(!restore('{"bad":', 0, 1, t).active);
for (let seed = 1; seed <= 1000; seed++) {
  const r = new Play(seed, t, "");
  for (let j = 0; j < 100 && !r.over; j++) {
    const used = r.cells;
    const options = r.rack.map((k) =>
      k < 0
        ? -1
        : used.findIndex((_, i) =>
            shapes[k].every(
              ([x, y]) =>
                (i % 8) + x < 8 &&
                Math.floor(i / 8) + y < 8 &&
                !used[i + y * 8 + x],
            ),
          ),
    );
    assert(options.some((k) => k >= 0));
    const id = options.findIndex((q) => q >= 0);
    r.choose(id);
    r.at = options[id];
    assert(r.place());
    if (j === 5 && !r.over) {
      const retry = restore(JSON.stringify(r.snapshot()), 0, seed + 2, t);
      assert.deepEqual(retry.snapshot(), r.snapshot());
      classicRestores++;
    }
  }
  assert(r.over);
  for (const id of r.rack)
    if (id >= 0)
      for (let i = 0; i < 64; i++)
        assert(
          shapes[id].some(
            ([x, y]) =>
              (i % 8) + x >= 8 || i + 8 * y + x >= 64 || r.cells[i + 8 * y + x],
          ),
        );
}
const cross = new Play(6, t, "");
assert(
  cross.replay(
    [
      [0, 12],
      [1, 59],
      [2, 30],
      [1, 24],
      [2, 46],
      [0, 14],
      [0, 26],
      [1, 36],
      [2, 57],
      [1, 0],
      [0, 10],
    ].map(([id, at]) => ({ id, at })),
  ),
);
assert(!cross.over);
assert.equal(cross.score, 150);
cross.at = 10;
assert(cross.place());
assert.equal(cross.score, 175);
console.log(
  { moves, restored, classicRestores, distinct: unique.size, measure },
  "1000 classic runs and cross OK",
);
