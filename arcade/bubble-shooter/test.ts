import assert from "node:assert/strict";
import {
  cols,
  count,
  generate,
  flood,
  maxAngle,
  near,
  pearl,
  stages,
  trace,
  chargeGoal,
} from "./board";
import { Play } from "./rules";
import { snapshot, restore, slot } from "./storage";
function launch(level = 0, seed = 1701) {
  const game = new Play(seed, (a) => a, "#fff");
  game.stage(level);
  return game;
}
for (const offset of [0, 1])
  for (let i = 0; i < count; i++) {
    for (const j of near(i, offset)) assert(near(j, offset).includes(i));
  }
let banks = 0;
for (let seed = 0; seed < 1000; seed++) {
  const level = 1 + (seed % stages.length),
    grid = generate(seed, level);
  assert.deepEqual(grid, generate(seed, level));
  assert.equal(
    grid.filter((v) => v === pearl).length,
    stages[level - 1][2].length,
  );
  const roots = grid.slice(0, cols).flatMap((v, i) => (v ? [i] : []));
  assert.equal(flood(grid, 0, roots).size, grid.filter(Boolean).length);
  for (const angle of [-maxAngle, -0.66, 0, 0.69, maxAngle]) {
    const shot = trace(grid, 0, angle);
    assert(shot.index >= 0 && !grid[shot.index]);
    if (shot.path.length > 2) banks++;
  }
}
assert(banks > 1000);
const g = launch(1);
g.key("boost");
g.step(0.04, 0);
assert(g.flight);
const copy = launch(1, 600);
assert(restore(copy, JSON.stringify(snapshot(g))));
assert(!restore(launch(2), JSON.stringify(snapshot(g))));
assert(!restore(launch(1), '{"grid":[]}'));
assert(
  !restore(launch(1), JSON.stringify({ ...snapshot(g), angle: "Infinity" })),
);
assert.notEqual(slot(1), slot(2));
assert.notEqual(slot(1), slot(0));
while (g.flight) g.step(1 / 30, 0);
while (copy.flight) copy.step(1 / 120, 0);
assert.deepEqual(snapshot(copy), snapshot(g));
assert(g.score > 0);
const bank = launch();
bank.grid.fill(0);
bank.grid[0] = 2;
bank.angle = maxAngle;
const destination = bank.guide.index;
assert(bank.guide.path.length > 3);
bank.key("boost");
while (bank.flight) bank.step(1 / 60, 0);
assert.equal(bank.grid[destination], 1);
const rescue = launch(3);
rescue.grid.fill(0);
rescue.grid[0] = rescue.grid[1] = rescue.current = 1;
rescue.grid[10] = pearl;
rescue.connect(2);
assert(rescue.won);
assert.equal(rescue.stars, 3);
assert.equal(rescue.score, 50);
rescue.connect(2);
assert.equal(rescue.score, 50);
const charged = launch(12);
charged.charge = chargeGoal - 1;
assert(!charged.charged);
charged.charge++;
const color = charged.current;
charged.key("secondary");
assert.equal(charged.current, color);
charged.connect(charged.guide.index);
assert.equal(charged.charge, 0);
const miss = launch();
miss.grid.fill(0);
miss.grid[0] = 3;
miss.misses = miss.limit - 1;
miss.connect(1);
assert.equal(miss.offset, 1);
assert.equal(miss.grid[10], 3);
miss.connect(100);
assert(miss.over && !miss.won);
const change = launch();
change.key("secondary");
assert.equal(change.current, 2);
change.pointer("cancel", 180, 150);
assert.equal(change.flight, 0);
console.log(
  "Bubble Shooter: 1000 boards, 5000 traces, banks, save, rescue, swaps, charge and pressure OK",
);
