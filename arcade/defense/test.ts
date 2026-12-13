import { strict as assert } from "node:assert";
import { maps, Valley, point, dist, runes, range, upgrade, types } from "./sim";
const test = new Valley(0);
assert(!test.begin());
assert(!test.build(30, 0));
assert(test.build(test.map.pads[0], 0));
assert(!test.build(test.map.pads[0], 1));
assert(test.enhance(test.map.pads[0], 1));
assert(!test.enhance(test.map.pads[0], 2));
assert(test.begin());
test.step(0.1);
assert(test.freeze());
assert(!test.freeze());
test.sell(test.towers[0].cell);
for (let j = 0; j < 6000; j++) {
  if (!test.active)
    test.build(test.map.pads[0], 0) &&
      test.begin() &&
      test.sell(test.map.pads[0]);
  test.step(1 / 60);
}
assert.equal(test.result, -1);
const seen = new Set();
for (let stage = 0; stage < maps.length; stage++) {
  const v = new Valley(stage);
  const map = v.map;
  const place = (kind: number) =>
    map.pads
      .filter((i) => !v.towers.some((t) => t.cell === i))
      .map((i) => ({
        i,
        score: map.paths.reduce(
          (total, path) =>
            total +
            path.reduce(
              (s, c, j) =>
                s +
                (dist(c, point(i)) < runes[kind].range
                  ? 1 + j / path.length
                  : 0),
              0,
            ),
          0,
        ),
      }))
      .sort((a, b) => b.score - a.score)[0];
  for (let j = 0; j < v.goal && !v.result; j++) {
    for (const kind of [3, 4, 3, 5, 4, 2, 1, 0, 5, 4, 3, 5])
      if (v.towers.length <= j + 2) {
        const p = place(kind);
        if (p && v.coins >= runes[kind].cost) v.build(p.i, kind);
      }
    for (const t of v.towers)
      if (upgrade(t) <= v.coins) v.enhance(t.cell, t.kind === 3 ? 2 : 1);
    for (const k of v.plan) seen.add(k);
    const restored = new Valley(stage);
    restored.restore(v.checkpoint());
    assert.deepEqual(restored.checkpoint(), v.checkpoint());
    assert(v.begin());
    for (let frame = 0; frame < 6500 && v.active && !v.result; frame++) {
      v.step(1 / 60);
      if (v.mobs.length > 5) v.freeze();
    }
    assert(!v.active || v.result !== 0);
  }
  assert.equal(v.result, 1);
  console.log(stage, v.lives, v.kills, v.score, v.coins, v.result);
}
assert.equal(seen.size, types.length);
