import assert from "node:assert/strict";
import { Farm, crops, jobs, egg, loaf, plans, awayLimit } from "./sim";
const now = 1_700_000_000_000;
const farm = new Farm({}, now);
assert.equal(farm.size, 3);
assert.equal(farm.next(), "harvest");
assert.equal(farm.deliver(), false);
assert.equal(farm.improve(), false);
assert.equal(farm.process(0), false);
const all = (action: string) => {
  for (let i = 0; i < farm.size; i++) assert.equal(farm.tend(i), action);
};
all("harvest");
assert.equal(farm.surplus, 0);
assert(farm.deliver());
assert.equal(farm.coins, 16);
farm.seed = 1;
all("plant");
all("water");
assert(farm.remaining() < crops[1].seconds / 2);
farm.tick(farm.remaining());
all("harvest");
assert(farm.sell());
assert.equal(farm.stock[1], 2);
assert(farm.deliver());
const before = farm.order;
assert(farm.improve());
assert.deepEqual(farm.order, before);
assert.equal(farm.size, 6);
assert.equal(farm.unlocked, 3);
assert.deepEqual(new Farm(farm.pack(now), now).order, before);
// Drive the entire expansion path through actual harvest and surplus sales.
while (farm.plan) {
  farm.seed = farm.unlocked - 1;
  while (farm.coins < farm.plan.cost) {
    all("plant");
    if (farm.stage < 5) all("water");
    else assert(farm.beds.every((b) => b.wet));
    farm.tick(crops[farm.seed].seconds);
    all("harvest");
    assert(farm.sell());
  }
  assert(farm.improve());
}
assert.equal(farm.stage, plans.length);
assert.equal(farm.size, 9);
assert.equal(farm.improve(), false);
farm.seed = 0;
all("plant");
farm.tick(crops[0].seconds);
all("harvest");
assert(farm.process(0));
assert(!farm.process(0));
assert(!farm.process(1));
farm.tick(jobs[0].seconds);
assert.equal(farm.stock[egg], 1);
assert(farm.process(1));
assert.equal(farm.stock[egg], 0);
all("plant");
const data = farm.pack(now);
const future = new Farm(data, now + 86400000);
assert.equal(future.away, awayLimit);
assert(future.beds.every((b) => b.growth === 1));
assert.equal(future.stock[loaf], 1);
future.tick(awayLimit);
assert.equal(future.stock[loaf], 1);
const rewind = new Farm(data, now - 60000);
assert.equal(rewind.away, 0);
assert.equal(rewind.stock[loaf], 0);
const corrupt = new Farm(
  { ...data, stage: -1, seed: Infinity, stock0: -7 },
  now,
);
assert.equal(corrupt.size, 3);
assert.equal(corrupt.seed, 0);
assert.equal(corrupt.stock[0], 0);
console.log(
  "Cozy Farm · orders, upgrades, production, away progress and recovery OK",
);
