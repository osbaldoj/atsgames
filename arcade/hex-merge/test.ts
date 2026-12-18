import assert from "node:assert/strict";
import { Play, restore } from "./run";
import { slots, step, neighbors } from "./forge";
import { daily, mission, stageSeed, verified } from "./missions";
const t = (en: string) => en;
// Independent connectivity and cascade check without using the production resolver.
function oracle(board: number[], i: number, v: number) {
  assert.equal(board[i], 0);
  board[i] = v;
  let score = 2,
    count = 0;
  for (;;) {
    const found = new Set([i]);
    for (const j of found)
      for (const [k, p] of slots.entries()) {
        if (
          board[k] === board[i] &&
          Math.hypot(p.x - slots[j].x, p.y - slots[j].y) < 63
        )
          found.add(k);
      }
    if (found.size < 3) break;
    for (const k of found) if (k !== i) board[k] = 0;
    board[i] *= 2;
    score += board[i] * found.size;
    count++;
  }
  return { score, count };
}
let turns = 0,
  undos = 0,
  chain = 0,
  peak = 0;
const keys = new Set<string>();
for (let k = 1; k <= 1060; k++) {
  const n = Math.min(k, daily),
    seed = n === daily ? 20801 + k : stageSeed(n),
    p = mission(n, seed);
  assert.deepEqual(p, mission(n, seed));
  assert(verified(p));
  const key = JSON.stringify([p.cells, p.queue, p.socket, p.target]);
  assert(!keys.has(key));
  keys.add(key);
  const r = new Play(seed, t, "", n),
    board = p.cells.slice();
  if (n < daily) turns += p.path.length;
  let total = 0;
  for (const [j, i] of p.path.entries()) {
    assert(!r.over);
    assert.equal(r.hint(), i);
    const before = r.snapshot().cells.slice();
    const { score, count } = oracle(board, i, p.queue[j]);
    total += score;
    chain += Number(count > 1);
    peak = Math.max(count, peak);
    r.choose(i);
    assert.equal(r.score, total);
    assert.deepEqual(r.cells, board);
    assert.deepEqual(r.undo(t).cells, before);
    undos++;
    if (!r.over)
      assert.deepEqual(
        restore(JSON.stringify(r.snapshot()), n, seed, t, false).snapshot(),
        r.snapshot(),
      );
  }
  assert(r.won);
  assert.equal(board[p.socket], p.target);
}
for (const [i] of slots.entries())
  for (const d of ["left", "right", "up", "down"]) {
    const j = step(i, d);
    assert(j === i || neighbors[i].includes(j));
  }
const r = new Play(stageSeed(1), t, "", 1);
r.choose(9);
assert.equal(r.hint(), -1);
r.choose(0);
assert(r.over && !r.won);
assert.equal(restore("{}", 0, 8, t, false).turn, 0);
console.log({ layouts: keys.size, turns, undos, chain, peak });
