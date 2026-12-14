import assert from "node:assert/strict";
import {
  Play,
  level,
  pack,
  replay,
  recordKey,
  modes,
  size,
  cells,
  dx,
  dy,
} from "./rules";

assert.equal(new Set(modes.map((_, i) => recordKey(i))).size, modes.length);
assert.equal(recordKey(0), "best");
for (const mode of [5, 6]) {
  const layouts = new Set<string>();
  for (let seed = 0; seed < 1200; seed++) {
    const g = new Play(seed, mode);
    const { walls, fruit, route } = g.board;
    layouts.add([...walls].join());
    assert.deepEqual(level(mode, seed), g.board);
    assert(walls.size > 0);
    assert(![...g.body, ...fruit].some((p) => walls.has(p)));
    assert.equal(new Set(fruit).size, mode === 5 ? 6 : 9);
    const open = new Set([g.body[0]]);
    for (const p of open) {
      let count = 0;
      for (let d = 0; d < 4; d++) {
        let x = (p % size) + dx[d];
        const y = Math.floor(p / size) + dy[d];
        if (mode === 6) x = (x + size) % size;
        if (x < 0 || x >= size || y < 0 || y >= size || walls.has(y * size + x))
          continue;
        open.add(y * size + x);
        count++;
      }
      assert(count >= 2);
    }
    assert.equal(open.size + walls.size, cells);
    for (const d of route) {
      assert(!g.over);
      assert.notEqual((g.dir + 2) % 4, d);
      g.move(d);
    }
    assert(g.won, `mode ${mode}, seed ${seed}`);
    assert(replay(pack(g), true)?.won);
  }
  assert(layouts.size > 1100);
  console.log(modes[mode].en, layouts.size, "layouts, 1200 complete runs");
}
// Drive the actual simulation at the arcade's fixed rate, including the final Blitz tick.
for (let seed = 0; seed < 200; seed++) {
  const g = new Play(seed, 3);
  g.key("boost");
  for (let tick = 0; tick < 3600; tick++) {
    const head = g.body[0];
    if (
      [
        head % size === size - 1,
        head >= cells - size,
        head % size === 0,
        head < size,
      ][g.dir]
    )
      g.key(["down", "left", "up", "right"][g.dir]);
    g.time += 1 / 60;
    g.step(1 / 60);
    if (tick === 1800) {
      assert.deepEqual(replay(pack(g), false)?.body, g.body);
      assert(!replay(pack(g), true));
    }
  }
  assert.equal(g.cause, "time");
  assert.equal(replay(pack(g), true)?.score, g.score);
  const r = pack(g);
  assert(!replay({ ...r, moves: r.moves + g.dir }, true));
}
console.log("200 Blitz clocks, partial and completed replays OK");
