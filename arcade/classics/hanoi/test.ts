import assert from "node:assert/strict";
import {
  stages,
  endings,
  towers,
  stageById,
  standard,
  minimum,
  advice,
  distance,
  decode,
  allowed,
  opening,
  goal,
  objective,
  expedition,
  modes,
} from "./puzzle";
import { towerRules } from "./board";
const en = (text: string) => text;
let states = 0,
  moves = 0;
assert.equal(new Set(stages.map((s) => s.id)).size, stages.length);
assert.equal(expedition.length, 36);
for (const mode of modes) {
  const route = expedition.filter((s) => s.mode === mode);
  assert.equal(route.length, 12);
  let previous = 0;
  for (const stage of route) {
    assert.equal(stageById(stage.id), stage);
    assert(minimum(stage) > previous);
    previous = minimum(stage);
    assert.notEqual(
      opening(stage).findIndex((p) => p.includes(stage.count)),
      decode(stage.count, objective(stage)).findIndex((p) =>
        p.includes(stage.count),
      ),
    );
  }
}
assert.equal(towers.length, 13);
assert.equal(endings.length, 18);
assert.equal(stageById(0), standard);
const costs = [5, 7, 10, 13, 18, 25, 3, 7, 10, 15, 21, 29, 3, 6, 9, 13, 19, 26];
assert.deepEqual(endings.map(minimum), costs);
for (const stage of endings) {
  assert(opening(stage).every((p) => p.length));
  assert.equal(stageById(stage.id), stage);
}
for (const stage of stages) {
  const { count, mode } = stage;
  const rules = towerRules(stage);
  if (!stage.ending && !stage.journey && mode.id === 1)
    assert.equal(minimum(stage), 2 ** count - 1);
  if (!stage.ending && !stage.journey && mode.id === 2)
    assert.equal(minimum(stage), 3 ** count - 1);
  if (!stage.ending && !stage.journey && mode.id === 3)
    assert.equal(minimum(stage), [7, 21, 59, 163][count - 2]);
  const s = rules.init(0);
  assert.deepEqual(s.pegs, opening(stage));
  for (let n = 0; n < minimum(stage); n++) {
    const hint = advice(stage, s.pegs)!;
    assert.equal(rules.play(s, hint.from, en), 0);
    assert.equal(rules.play(s, hint.to, en), 1);
    s.steps++;
  }
  assert.match(s.end!, /Perfect/);
  assert.deepEqual(s.pegs, decode(count, objective(stage)));
  assert.equal(rules.play(s, goal, en), -1);
  if (stage.ending) continue; // Same state graph as the corresponding tower.
  for (let code = 0; code < 3 ** count; code++) {
    states++;
    const pegs = decode(count, code);
    const left = distance(stage, pegs);
    const hint = advice(stage, pegs);
    if (code === objective(stage)) {
      assert.equal(left, 0);
      assert.equal(hint, undefined);
      continue;
    }
    assert(left > 0 && hint);
    // Check the shortest-path recurrence against every legal forward edge.
    // Also reject wrong-way edges, empty sources and larger discs.
    let shortest = Infinity;
    for (let from = 0; from < 3; from++)
      for (let to = 0; to < 3; to++) {
        const top = pegs[from].at(-1);
        const can =
          !!top &&
          mode.links[from].includes(to) &&
          top < (pegs[to].at(-1) ?? Infinity);
        assert.equal(allowed(mode, pegs, from, to), can);
        if (!can) continue;
        moves++;
        const next = pegs.map((p) => p.slice());
        next[to].push(next[from].pop()!);
        const cost = distance(stage, next);
        shortest = Math.min(shortest, cost);
        if (hint.from === from && hint.to === to) {
          assert.equal(hint.disc, top);
          assert.equal(cost, left - 1);
        }
      }
    assert(allowed(mode, pegs, hint.from, hint.to));
    assert.equal(shortest + 1, left);
  }
}
const classic = towerRules(standard),
  s = classic.init(0);
assert.equal(classic.play(s, 2, en), -1);
assert.match(s.error, /Empty/);
for (const i of [0, 1, 0]) classic.play(s, i, en);
const before = structuredClone(s.pegs);
assert.equal(classic.play(s, 1, en), -1);
assert.match(s.error, /too big/);
assert.deepEqual(s.pegs, before);
assert.equal(s.pick, 0);
console.log({ challenges: stages.length, states, moves });
