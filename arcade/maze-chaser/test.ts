import assert from "node:assert/strict";
import {
  Play,
  cells,
  N,
  stages,
  shuffle,
  firstEscape,
  lastEscape,
} from "./maze";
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

// Independently check that a shortest no-pulse path exists for each designed
// maze. The search holds a crystal/key mask and remembers destroyed bridges.
function shortest(id: number) {
  const r = make(id, id),
    { mission: m, edges, next } = r.board;
  assert(m);
  const required = m.key < 0 ? m.crystals : [...m.crystals, m.key];
  const bits = new Int16Array(cells);
  required.forEach((p, i) => (bits[p] = 1 << i));
  const full = (1 << required.length) - 1;
  const period = m.rhythms.reduce((a, b) => a * b, 1);
  const queue = [
    {
      at: 0,
      a: m.spawns[0],
      b: m.spawns[1] ?? -1,
      turns: 0,
      picked: 0,
      dead: 0,
    },
  ];
  const seen = new Set<number>();
  for (const q of queue) {
    if (q.turns >= m.par) break;
    for (const e of edges[q.at]) {
      const gate = m.gates.indexOf(e),
        dest = gate < 0 ? e : m.gates[1 - gate];
      if (q.a === e || q.b === e || q.a === dest || q.b === dest) continue;
      if (m.locks.includes(e) && !(q.picked & bits[m.key])) continue;
      if (m.bridges.some((p, i) => p === e && q.dead & (1 << i))) continue;
      const turns = q.turns + 1;
      if (dest === m.exit && q.picked === full) return turns;
      const advance = (p: number, i: number) =>
        p < 0 || turns % m.rhythms[i] === 0 ? p : next[dest][p];
      const a = advance(q.a, 0),
        b = advance(q.b, 1);
      if (a === dest || b === dest) continue;
      const fragile = m.bridges.indexOf(q.at),
        dead = fragile < 0 ? q.dead : q.dead | (1 << fragile);
      const picked = q.picked | bits[dest];
      const code =
        ((((dest * (cells + 1) + a) * (cells + 1) + b + 1) * period +
          (turns % period)) *
          (full + 1) +
          picked) *
          (1 << m.bridges.length) +
        dead;
      if (seen.has(code)) continue;
      seen.add(code);
      queue.push({ at: dest, a, b, turns, picked, dead });
    }
  }
}
for (let id = firstEscape; id <= lastEscape; id++) {
  const game = make(id, id);
  assert.equal(shortest(id), game.par);
  const m = game.board.mission!;
  assert.equal(
    new Set([
      0,
      m.exit,
      ...m.crystals,
      ...m.spawns,
      ...m.gates,
      ...m.bridges,
      ...m.locks,
      m.key,
    ]).size,
    3 +
      m.crystals.length +
      m.spawns.length +
      m.gates.length +
      m.bridges.length +
      m.locks.length,
  );
}
console.log(
  lastEscape - firstEscape + 1,
  "escape targets verified by breadth-first search",
);
