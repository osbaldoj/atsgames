import assert from "node:assert/strict";
import { rules, centers } from "../../classics/rules/dots";
import {
  lessons,
  lines,
  position,
  mix,
  task,
  continuation,
  label,
  type State,
} from "./tactics";
const lead = (state: State) =>
  centers.reduce((v, k) => v + state.turn * state.b[k], 0);
const play = (s: State, i: number) => {
  const next = { ...s, b: s.b.slice() };
  assert.equal(
    rules.play(next, i, (x) => x),
    1,
  );
  return next;
};
// Independent traversal of the real rule engine, without the bit mask solver.
// Cache the optimal number of future boxes by remaining edge list.
let visited = 0;
function verify(state: State, topic: number) {
  const memo = new Map<string, number>();
  const { result, correct } = task(topic, state);
  assert(result);
  const free = lines.filter((i) => !state.b[i]);
  function search(s: State, open: number[]): number {
    const key = open.join("/");
    if (s.end) return 0;
    if (memo.has(key)) return memo.get(key)!;
    visited++;
    let best = -Infinity;
    for (const i of open) {
      const next = play(s, i);
      const sign = next.turn === s.turn ? 1 : -1;
      const value =
        sign *
          (lead(next) +
            search(
              next,
              open.filter((e) => i !== e),
            )) -
        lead(s);
      if (s === state) assert(result!.get(i) === value);
      best = Math.max(value, best);
    }
    memo.set(key, best);
    return best;
  }
  const v = search(state, free);
  assert.deepEqual(
    correct,
    free.filter((i) => result.get(i) === v),
  );
  for (const i of correct) {
    const end = continuation(state, i).reduce(play, state);
    assert(end.end);
    assert.equal(lead(end) * end.turn * state.turn, lead(state) + v);
  }
  if (topic === 5) {
    assert.equal(correct.length, 1);
    assert.equal(
      [...result.values()].filter((n) => lead(state) + n > 0).length,
      1,
    );
    assert.equal(play(state, correct[0]).turn, -state.turn);
  }
}
function cascade(state: State): number {
  return Math.max(
    0,
    ...lines
      .filter((i) => !state.b[i])
      .map((i) => {
        const next = play(state, i);
        return next.turn === state.turn
          ? lead(next) - lead(state) + cascade(next)
          : 0;
      }),
  );
}
assert.equal(new Set(lines.map(label)).size, 24);
assert.equal(lessons.length, 24);
for (const { moves, topic } of lessons) {
  let state = position(moves);
  const goal = task(topic, state);
  assert(goal.correct.length < goal.options.length);
  for (const option of goal.options) {
    const next = play(state, option.i);
    assert.equal(option.chain, cascade(next));
    assert.equal(
      option.now,
      next.turn === state.turn ? lead(next) - lead(state) : 0,
    );
  }
  if (topic === 5) verify(state, topic);
  if (topic === 2) {
    const first = lead(state);
    do {
      const { correct } = task(2, state);
      const next = play(state, correct[0]);
      assert.equal(state.turn, next.turn);
      state = next;
    } while (cascade(state));
    assert.equal(lead(state) - first, goal.target);
  }
}
let fallback = 0;
const unique = new Set();
for (let seed = 1; seed <= 1000; seed++) {
  const item = mix(seed);
  assert.deepEqual(mix(seed), item);
  if (item.fallback) fallback++;
  const s = position(item.moves);
  unique.add(lines.filter((i) => !s.b[i]).join());
  verify(s, item.topic);
}
assert(unique.size >= 980);
console.log({
  lessons: lessons.length,
  seedCount: 1000,
  unique: unique.size,
  fallback,
  visited,
});
