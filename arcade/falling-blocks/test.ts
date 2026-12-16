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
