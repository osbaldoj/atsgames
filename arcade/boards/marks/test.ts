import assert from "node:assert/strict";
import {
  analysis,
  restore,
  circuit,
  explain,
  lesson,
  levels,
  next,
  phases,
  replay,
  reply,
  threats,
  turningPoint,
  type State,
} from "./strategy";
import { patterns } from "./patterns";
const cache = new Map<string, number>();
// Exhaust the legal positions with the public move rules, independently of
// the opponent's transposition table. Verify all choices, including equal ones.
let count = 0;
function solve(s: State): number {
  const k = s.b.join("/");
  if (cache.has(k)) return cache.get(k)!;
  if (s.end) {
    cache.set(k, s.tie ? 0 : -1);
    return s.tie ? 0 : -1;
  }
  const values = s.b.flatMap((v, i) =>
    v ? [] : [{ i, outcome: -solve(next(s, i)) }],
  );
  const best = Math.max(...values.map((v) => v.outcome));
  const engine = analysis(s);
  assert.deepEqual(
    engine.good,
    values.filter((o) => o.outcome === best).map((o) => o.i),
  );
  assert(engine.good.includes(engine.response));
  for (const { i } of values) assert(explain(s, i, (x) => x).length);
  count++;
  cache.set(k, best);
  return best;
}
assert(solve(replay("")) === 0);
assert.equal(count, 4520);
assert.equal(cache.size, 5478);
const signatures = new Set<string>();
function key(s: State) {
  return Array.from({ length: 8 }, (_, j) =>
    s.b
      .map((_, i) => {
        if (j >= 4) i += 2 - 2 * (i % 3);
        for (let a = j % 4; a > 0; a--) i = (i % 3) * 3 + 2 - Math.floor(i / 3);
        return s.b[i];
      })
      .join(""),
  ).sort()[0];
}
function complete(s: State) {
  const player = s.turn,
    goal = solve(s);
  assert(goal >= 0);
  while (!s.end) {
    const res = reply(s, analysis(s).response);
    s = res.state;
  }
  assert(goal === 0 ? s.tie : !s.tie && s.turn !== player);
}
for (const [j, group] of patterns.entries())
  for (const m of group) {
    const s = replay(m),
      a = analysis(s),
      id = key(s);
    assert(!signatures.has(id), "Repeated diagram " + m);
    signatures.add(id);
    assert(a.good.length < a.values.length);
    const own = threats(s.b, s.turn),
      opp = threats(s.b, -s.turn);
    if (j === 0) assert(own.length === 1 && a.good.length === 1);
    if (j === 1) assert(!own.length && opp.length === 1 && a.best === 0);
    if (j === 2)
      for (const i of a.good) assert(threats(next(s, i).b, s.turn).length >= 2);
    if (j === 3) assert(!own.length && !opp.length && a.best === 0);
    if (j === 4) assert.equal(a.best, 10 + 9 - m.length - 5);
    complete(s);
    let path = "",
      step = s;
    while (!step.end) {
      const i = analysis(step).response;
      const { state, cpu } = reply(step, i);
      if (state.end) break;
      path += String(i) + cpu;
      assert.equal(restore(m, path), path);
      assert.equal(restore(m, path + "8"), path);
      assert.equal(restore(m, path + "00"), path);
      step = state;
    }
  }
assert.equal(
  new Set(Array.from({ length: levels }, (_, i) => key(replay(lesson(i)))))
    .size,
  levels,
);
const routes = new Set<string>();
for (let seed = 1; seed <= 1000; seed++) {
  const path = circuit(seed);
  assert.deepEqual(circuit(seed), path);
  assert.equal(path.length, phases.length);
  const normalized = path.map((m) => key(replay(m)));
  assert.equal(new Set(normalized).size, phases.length);
  routes.add(normalized.join(":"));
  for (const m of path) complete(replay(m));
}
assert(routes.size > 980);
assert.equal(turningPoint([0, 3, 1, 4, 2]), "0");
assert.equal(turningPoint([0, 4, 8, 1, 7, 6, 2, 5, 3]), undefined);
console.log({
  legal: cache.size,
  playable: count,
  strategies: signatures.size,
  levels,
  seedCount: 1000,
  distinct: routes.size,
});
