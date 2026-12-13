import assert from "node:assert/strict";
import { gardens } from "./layouts";
import { Board, daily, empty, free } from "./sim";
const symbols = 24;
const maps = new Set<string>();
let mixes = 0,
  moves = 0;
for (const [i, g] of gardens.entries()) {
  maps.add(JSON.stringify(g.slots));
  assert(g.slots.every((c) => c.mirror >= 0));
  for (let seed = 0; seed < 100; seed++) {
    const b = new Board(i, seed, symbols);
    assert.deepEqual(b.state.tiles, new Board(i, seed, symbols).state.tiles);
    assert.equal(b.canUndo, false);
    assert.equal(b.take(-1, -1), false);
    for (const [a, c] of b.state.solution) {
      const before = b.state.tiles.slice();
      assert.equal(b.take(a, c), true);
      assert(!b.take(a, c));
      assert(b.undo());
      assert.deepEqual(b.state.tiles, before);
      assert(b.take(a, c));
      moves++;
    }
    assert.equal(b.remaining, 0);
    assert.equal(b.find(), undefined);
    if (seed >= 15) continue;
    const mixed = new Board(i, seed, symbols);
    for (let j = 0; j < 6; j++) {
      const pair = mixed.find();
      if (!pair) break;
      assert(mixed.take(...pair));
    }
    const before = mixed.state.tiles.slice();
    mixed.mix();
    assert(mixed.undo());
    assert.deepEqual(mixed.state.tiles, before);
    mixed.mix();
    assert.deepEqual(mixed.state.tiles.slice().sort(), before.slice().sort());
    const loaded = new Board(i, seed, symbols);
    assert(!loaded.restore({ ...mixed.state, tiles: [0] }, symbols));
    assert(loaded.restore(structuredClone(mixed.state), symbols));
    for (const p of loaded.state.solution) assert(loaded.take(...p));
    assert.equal(loaded.remaining, 0);
    mixes++;
  }
}
assert.equal(maps.size, 30);
const b = new Board(1, 1, symbols),
  stack = b.garden.slots.findIndex((c) => c.above >= 0);
b.state.tiles.fill(empty);
b.state.tiles[stack] = b.state.tiles[b.garden.slots[stack].above] = 0;
assert(!free(b.garden, b.state.tiles, stack));
assert(!b.find());
b.mix();
assert(b.take(...b.find()!));
assert.equal(b.remaining, 0);
assert.notDeepEqual(daily(86400000), daily(86399999));
console.log({ gardens: maps.size, deals: maps.size * 100, moves, mixes });
