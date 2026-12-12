import { Plant, step, awayLimit } from "./sim";
import assert from "node:assert/strict";
for (const seconds of [0.16, 0.2, 0.25]) {
  const p = new Plant();
  let ticks = 0;
  while (p.shipments === 0) {
    p.tick();
    ticks++;
  }
  console.log({
    step: seconds,
    first: ticks * seconds,
    rate: Math.round(((p.income * step) / seconds) * 100) / 100,
  });
}
for (let power = -1; power < 3; power++) {
  const p = new Plant();
  p.route(power);
  p.advance(120);
  console.log({ power, rate: p.income, shipments: p.shipments, cash: p.cash });
}
const start = new Plant(),
  now = 321456789;
for (let t = 0; t < 1200 && !start.prestige; t++) {
  const slow = start.bottleneck(start.lines - 1);
  start.route(slow);
  if (start.machines[slow].level < 2) start.improve(slow);
  else if (start.expand())
    console.log("expansion", start.lines, start.prestige, "seconds", t);
  start.advance(1);
}
assert.equal(start.prestige, 1);
assert.equal(start.lines, 1);
assert.equal(start.multiplier, 1.5);
const all = new Plant();
all.lines = 3;
all.cash = 1e6;
for (let i = 0; i < all.count; i++) {
  while (all.improve(i)) {}
  assert.equal(all.machines[i].level, 6);
}
all.route(7);
all.advance(8.17);
const frame = all.pack(now);
const t = performance.now();
const { p, bonus } = Plant.restore(frame, now + 10 * awayLimit * 1000);
console.log("offline bonus at cap", bonus, "ms", performance.now() - t);
all.advance(awayLimit);
assert.equal(p.shipments, all.shipments);
assert.equal(p.cash, all.cash);
assert.equal(Plant.restore(p.pack(p.last), now).bonus, 0);
assert.equal(Plant.restore(p.pack(p.last), p.last).bonus, 0);
const base = new Plant();
base.advance(80);
assert.equal(base.machines[0].belt, 63);
console.log("full feeder, persistence, clock rollback OK");
