import assert from "node:assert/strict";
import { Play, signals, timing } from "./game";
import { campaign } from "./campaign";
import { compile, simulate } from "./optics";
const play = () => new Play(1701, (en) => en, "#52f6eb");
let states = 0;
for (let i = 0; i < signals.length; i++) {
  const p = campaign(i),
    c = compile(p);
  assert(simulate(c, 0).hit);
  for (let mask = 0; mask < 2 ** p.nodes.length; mask++) {
    const r = simulate(c, mask);
    assert(r.length > 0 && r.events <= 4 * p.n * p.n + 2);
    states++;
  }
}
const run = play();
run.startMode("friend");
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
import { procedural } from "./generator";
import { Journey, stars } from "./session";
import { closest } from "./solver";
import { total } from "./chapters";
function solveByHint(g: Play) {
  let n = 0;
  while (!g.solved && n++ < 11) {
    const before = closest(g.board.solutions, g.mask).distance;
    const mask = g.mask;
    g.help();
    assert.equal(g.assist, 1);
    g.help();
    assert.equal(g.mask, mask);
    g.help();
    assert.equal(closest(g.board.solutions, g.mask).distance, before - 1);
  }
  assert(g.solved);
}
for (let i = 0; i < total; i++) {
  const g = play();
  g.startMode("campaign", i);
  const initial = g.mask;
  const unused = [...g.circuit.bits].find(
    ([, b]) => !simulate(g.circuit, g.mask ^ b).hit,
  )!;
  g.choose(unused[0]);
  g.key("secondary");
  assert.equal(g.mask, initial);
  g.choose(unused[0]);
  g.key("use");
  assert.equal(g.mask, initial);
  solveByHint(g);
  g.step(3);
  assert.equal(g.levelStars, 3);
  assert.equal(g.journey.data["star" + i], 3);
  assert.equal(g.turns, g.board.par);
  assert.equal(g.journey.data["hints" + i], g.board.par * 3);
}
assert.deepEqual(
  [1, 3, 5].map((i) => stars(i, 1)),
  [3, 2, 1],
);
const test = play();
for (const duration of [60, 120, 180]) {
  test.journey.duration = duration;
  test.startMode("attack");
  test.help();
  assert.equal(test.hints, 0);
  for (let k = 0; k < 3; k++) {
    const { changes } = closest(test.board.solutions, test.mask);
    for (const bit of new Set(test.circuit.bits.values())) {
      if (changes & bit)
        test.choose([...test.circuit.bits].find(([, b]) => bit === b)![0]);
    }
    test.step(0.7);
    assert.equal(test.journey.combo, k + 1);
  }
  test.step(duration);
  assert(test.over && test.won);
}
test.startMode("zen");
solveByHint(test);
assert.equal(test.score, 0);
test.step(5);
test.advance();
assert(!test.over);
test.startMode("perfect");
const bad = [...test.circuit.bits].find(
  ([, b]) => !simulate(test.circuit, test.mask ^ b).hit,
)!;
test.choose(bad[0]);
test.choose(bad[0]);
solveByHint(test);
assert(test.perfectMiss);
test.key("use");
solveByHint(test);
assert(!test.perfectMiss);
const infinite = play();
infinite.startMode("infinite");
for (let i = 0; i < 32; i++) {
  const p = infinite.board;
  solveByHint(infinite);
  infinite.step(3);
  const s = infinite.journey.data,
    k = i % 12;
  assert.deepEqual(
    p,
    procedural(s["seed" + k], s["diff" + k], s["size" + k], s["theme" + k]),
  );
  infinite.advance();
  assert.notEqual(infinite.board.theme, p.theme);
}
const day = new Journey(6);
for (const date of [1, 1, 2, 3, 3]) {
  day.day = date;
  day.begin("daily");
  const p = day.puzzle();
  day.solved(p, p.par, 3, 0);
}
assert.equal(day.data.signalStreak, 3);
console.log(
  "Campaign hints, undo and reset, perfect retry, Zen, 3 timers, daily streak, 32 history replays passed",
);
