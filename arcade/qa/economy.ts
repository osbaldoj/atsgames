import "../tycoon/test";
import assert from "node:assert/strict";
import { buy, restore, tick, plans, harvest, cap } from "../tycoon/sim";
const time = 1700000000000;
const { town } = restore({}, time);
assert(!buy(town, plans[0]));
for (let i = 0; i < 4; i++) harvest(town);
assert(buy(town, plans[0]));
tick(town, 14);
assert(buy(town, plans[1]));
tick(town, 12);
assert(buy(town, plans[2]));
const day = time + 24 * 3600 * 1000;
const offline = restore(town, day);
assert.equal(offline.away, cap);
const active = { ...town };
tick(active, cap);
assert.deepEqual(offline.town, { ...active, last: day });
assert.deepEqual(restore(offline.town, day).town, offline.town);
for (const plan of plans) {
  while (buy(offline.town, plan)) {}
  assert.equal(offline.town[plan.id], plan.limit);
}
console.log("Full island after capped absence", offline.town);
