import assert from "node:assert/strict";
import { Play, signals, timing } from "./game";
import { trace, grid } from "./optics";

const play = () => new Play(1701, (en) => en, "#52f6eb");
let states = 0;
for (const level of signals) {
  const solutions = [];
  for (let mask = 0; mask < 2 ** level.nodes.length; mask++) {
    const mirrors = new Map(level.nodes.map(([i], j) => [i, (mask >> j) & 1]));
    const { vertices, length, hit } = trace(level, mirrors);
    assert(vertices.length <= 4 * grid.rows * grid.cols + 2);
    assert(length > 0);
    for (let i = 1; i < vertices.length; i++)
      assert(vertices[i].distance > vertices[i - 1].distance);
    if (hit) solutions.push(mask);
    states++;
  }
  assert(solutions.length > 0);
  assert(trace(level, new Map(level.nodes.map(([i, d]) => [i, d]))).hit);
  console.log("winning states", solutions.length);
}
const run = play();
run.choose(16);
run.step(0.06);
run.key("secondary");
assert.equal(run.turns, 0);
for (let j = 0; j < 200; j++) {
  run.choose(16);
  run.step(0.012);
}
assert(run.history.length <= 64);
run.step(0.3);
assert(Math.abs(Math.cos(2 * run.rotors.get(16)!.angle)) < 0.0001);
assert(Math.sin(2 * run.rotors.get(16)!.angle) > 0.999);
run.key("use");
for (const level of signals) {
  const score = run.score;
  for (const [i, d] of level.nodes) if (run.mirrors.get(i) !== d) run.choose(i);
  assert(run.award > 0 && run.score === score + run.award);
  assert.equal(run.displayedScore, score);
  const expected = run.score;
  run.choose(run.cursor);
  assert.equal(run.score, expected);
  assert(run.completion >= 1.5 && run.completion <= 2.5);
  run.step(timing.rotate + 0.01);
  assert.equal(run.travel, 0);
  run.step(0.45);
  assert(run.travel > 0 && run.travel < run.route.length);
  assert.equal(run.charge, 0);
  run.key("boost");
  assert.equal(run.charge, 1);
  assert.equal(run.displayedScore, expected);
  assert.equal(run.travel, run.route.length);
  for (const r of run.rotors.values()) assert.equal(r.target, r.angle);
  run.key("boost");
}
assert(run.won && run.over && run.score === 2100);
for (const seconds of [0.18, 0.215, 0.25]) {
  const g = play();
  timing.rotate = seconds;
  g.choose(1);
  g.step(seconds / 2);
  const angle = g.rotors.get(1)!.angle;
  assert(angle > -Math.PI / 4 && angle < Math.PI / 4);
  g.step(seconds / 2 + 0.001);
  assert.equal(g.rotors.get(1)!.angle, Math.PI / 4);
}
console.log(
  states,
  "configurations, rapid turns, undo, all rewards and three timings passed",
);
