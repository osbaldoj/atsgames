import assert from "node:assert/strict";
import { Play, restore } from "./run";
import { daily, stageSeed } from "./district";
const t = (s: string) => s;
const levels = new Set<string>();
let moves = 0,
  undos = 0;
for (let n = 1; n < daily + 1000; n++) {
  const level = Math.min(n, daily),
    seed = n < daily ? stageSeed(n) : n;
  let r = new Play(seed, t, "", level);
  if (level < daily) {
    levels.add(
      JSON.stringify(
        r.mission!.waves.map((w) => [w.cells.map(Number).map(Boolean), w.path]),
      ),
    );
    moves += r.route.length;
  }
  for (const m of r.route) {
    assert(!r.over);
    assert.equal(r.id, m.id);
    for (let j = 0; j < m.angle; j++) r.key("up");
    for (let j = 0; j < 9 && r.x !== m.x; j++)
      r.key(r.x < m.x ? "right" : "left");
    assert.equal(r.x, m.x);
    assert.equal(r.angle, m.angle);
    r.key("down");
    const clone = restore(JSON.stringify(r.snapshot()), level, seed, t);
    assert.deepEqual(clone.snapshot(), r.snapshot());
    r = clone;
    r.key("boost");
    if (!r.over) {
      const before = r.snapshot();
      r = r.undo();
      assert(r.apply(m));
      undos++;
      assert.deepEqual(r.snapshot(), { ...before, undone: true });
    }
  }
  assert(r.won && r.over, "unfinished " + n);
  assert.equal(r.lines, r.mission!.target);
}
assert.equal(levels.size, daily - 1);
for (let seed = 0; seed < 1000; seed++) {
  const r = new Play(seed, t, "");
  for (let j = 0; !r.over && j < 80; j++) {
    if (j % 2) r.key("up");
    if (j % 3) r.key("left");
    r.key("boost");
    if (!r.over)
      assert.deepEqual(
        restore(JSON.stringify(r.snapshot()), 0, seed + 1, t).snapshot(),
        r.snapshot(),
      );
  }
  assert(r.over);
}
assert.equal(restore("bad", 1, 1, t).score, 0);
console.log({ stages: levels.size, moves, undos, daily: 1000, classic: 1000 });

import {
  families,
  fullMask,
  originalMask,
  fourMask,
  minimumShapes,
  pieceColor,
  validMix,
  pool,
  turns,
  createDraw,
} from "./pieces";
import { random } from "../quick/model";
assert.equal(minimumShapes, 5);
assert.equal(pool(fourMask).length, 7);
assert.equal(new Set(pool(fourMask).map(pieceColor)).size, 7);
assert.equal(pool(originalMask).length, 8);
assert.equal(pool(fullMask).length, 14);
assert(!validMix(fourMask - 8));
assert(!validMix(fullMask + 1));
assert(!validMix(-1));
const key = (p: number[][]) =>
  p
    .map((cell) => cell.join(","))
    .sort()
    .join("/");
const canonical = new Set(turns.map((list) => list.map(key).sort()[0]));
assert.equal(canonical.size, turns.length);
for (const family of families) {
  const base = turns[family.ids[0]][0];
  const axis = Math.max(...base.map(([x]) => x));
  const mirror = key(base.map(([x, y]) => [axis - x, y]));
  assert(
    family.ids.some((i) => turns[i].some((piece) => key(piece) === mirror)),
  );
}
let mixes = 0;
for (let mask = 1; mask <= fullMask; mask++) {
  const ids = pool(mask);
  const count = mask.toString(2).split("1").length - 1;
  assert.equal(validMix(mask), count >= 5);
  if (!validMix(mask) || mask === originalMask) continue;
  ++mixes;
  const rand = random(mask);
  const draw = createDraw(mask, (n) => Math.floor(rand() * n));
  for (let j = 0; j < 3; j++)
    assert.deepEqual(new Set(ids.map(() => draw())), new Set(ids));
  const start = new Play(mask, t, "", 0, mask);
  assert(start.custom && start.record !== "best");
  for (let j = 0; j < 3; j++) {
    assert(ids.includes(start.id) && ids.includes(start.next));
    start.key("up");
    start.key("boost");
  }
  const raw = JSON.stringify(start.snapshot());
  const again = restore(raw, 0, 42, t, false, mask);
  assert.deepEqual(again.snapshot(), start.snapshot());
  for (let j = 0; j < ids.length * 2; j++)
    assert.equal(start.drawNext(), again.drawNext());
  assert.equal(restore(raw, 0, 42, t, true, mask).mix, originalMask);
  assert.equal(new Play(mask, t, "", 1, mask).mix, originalMask);
}
console.log({ mixes, forms: families.length, variants: turns.length });
