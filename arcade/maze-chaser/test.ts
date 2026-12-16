import assert from "node:assert/strict";
import { Play, cells, N, stages, shuffle } from "./maze";
import { dirs } from "../quick/model";

const make = (seed: number, level: number) =>
  new Play(seed, (s) => s, "", level);
const layouts = new Set<string>();
// Verify generated solutions without using the movement preview or next-hop table.
for (let seed = 1; seed <= stages + 2000; seed++) {
  const level = seed <= stages ? seed : shuffle;
  const game = make(seed, level);
  const { walls, gates, crystals, rhythms, path } = game.board;
  const signature = [...walls].join();
  if (level !== shuffle) assert(!layouts.has(signature));
  layouts.add(signature);
  const left = new Set(crystals);
  let fox = 0;
  const bats = [cells - 1, N - 1].slice(0, rhythms.length);
  const neighbors = (p: number) =>
    [p + 1, p + N, p - 1, p - N].filter(
      (n) =>
        n >= 0 &&
        n < cells &&
        Math.abs((n % N) - (p % N)) <= 1 &&
        !walls.has(n),
    );
  for (const [index, d] of path.entries()) {
    const entry = fox + [1, N, -1, -N][d];
    assert(neighbors(fox).includes(entry) && !bats.includes(entry));
    fox = gates.includes(entry) ? gates[1 - gates.indexOf(entry)] : entry;
    assert(!bats.includes(fox));
    left.delete(fox);
    const seen = new Set([fox]),
      queue = [fox];
    for (const p of queue) {
      for (const n of neighbors(p)) {
        if (seen.has(n)) continue;
        seen.add(n);
        queue.push(n);
        for (const [i, h] of bats.entries())
          if (h === n && left.size && (index + 1) % rhythms[i]) bats[i] = p;
      }
    }
    assert.equal(seen.size, cells - walls.size);
    assert(!bats.includes(fox));
    game.key(dirs[d]);
    assert.deepEqual(game.pos.hunters, bats);
    assert.equal(game.pos.at, fox);
  }
  assert.equal(left.size, 0);
  assert.equal(game.stars, 3);
}
const round = make(1, 1);
round.key("boost");
round.key("left");
assert.equal(round.pos.turns, 0);
for (const d of round.board.path.slice(0, 3)) round.key(dirs[d]);
assert.equal(round.pos.ice, 0);
assert.deepEqual(round.pos.hunters, [cells - 1]);
assert.equal(round.key("boost"), undefined);
console.log(
  stages,
  "campaign levels, 2000 generated maps,",
  layouts.size,
  "distinct layouts, independent routes and pulse OK",
);
