import { Flight, center, tuning } from "./sim";
import assert from "node:assert/strict";
export function simulate(cfg: typeof tuning, lag: number) {
  let near = 0,
    passed = 0,
    collection = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const f = new Flight(seed, undefined, cfg);
    let hold = false;
    for (let i = 0; i < 7800; i++) {
      const previous = hold;
      if (i % lag === 0) {
        const g = f.gates.find((g) => !g.passed)!;
        hold = f.y + f.speed * 0.12 > center(g, f.time);
      }
      f.step(hold, i === 0 || (hold && !previous));
      if (f.life < 3) {
        near++;
        f.life = 3;
      }
      assert(Number.isFinite(f.y) && f.gates.length <= 10);
    }
    passed += f.passed;
    collection += f.honey;
  }
  return { cfg, lag, passed, near, collection };
}
const result = simulate(tuning, 8);
assert.equal(result.near, 0);
console.log(result);
for (const cfg of [
  tuning,
  { speed: 330, drag: 7, pulse: 285 },
  { speed: 390, drag: 6, pulse: 270 },
]) {
  console.log(simulate(cfg, 21));
  const f = new Flight(1, undefined, cfg);
  let min = f.y,
    frames = 0;
  for (let n = 0; n < 28; n++) {
    f.step(false, n === 0);
    if (f.y < min) {
      min = f.y;
      frames = n;
    }
  }
  console.log("tap height", 360 - min, frames);
}

// Follow the optional violet route with an ordinary on/off control signal.
for (let seed = 1; seed <= 24; seed++) {
  const f = new Flight(seed);
  let hold = false;
  while (f.passed < 11 && f.life) {
    const gate = f.gates.find((g) => !g.passed)!;
    const previous = hold;
    if (Math.round(f.time * 60) % 6 === 0)
      hold = f.y + f.speed * 0.09 > center(gate, f.time) + gate.petal + 22;
    f.step(hold, !f.active || (hold && !previous));
  }
  assert.equal(f.life, 3);
  assert.equal(f.petals, 3);
}

import { fly } from "./pilot";
import {
  routes,
  flightRules,
  looks,
  selection,
  stars,
  starKey,
  totalStars,
  unlocked,
  type Save,
} from "./routes";
const saved: Save = { honey: 42, petals: 3, skin: 3, best: 780 };
assert.deepEqual(looks(saved), [0, 1, 2, 3]);
assert.equal(selection(saved), routes[0]);
assert.equal(selection({ flightRoute: 10 }), routes[0]);
assert.equal(selection({ flightRoute: 0 }), undefined);
assert.equal(new Set(routes.map((r) => r.id)).size, routes.length);
for (const [index, r] of routes.entries()) {
  assert(unlocked(saved, index));
  assert(!unlocked(saved, index + 1));
  for (const lag of [4, 6, 8]) {
    const { f } = fly(r, lag);
    assert.equal(f.stars, 3, "route " + r.id + " lag " + lag);
    assert.equal(f.passed, r.path.length);
    assert.equal(f.y, 360);
    const score = f.score;
    f.step(true, true);
    assert.equal(f.score, score);
  }
  const missed = new Flight(1, undefined, undefined, r);
  for (let i = 0; i < 1200; i++) missed.step(true, i === 0);
  assert.equal(missed.life, 0);
  assert.equal(missed.stars, 0);
  saved[starKey(r)] = 3;
  assert.equal(stars(saved, r), 3);
}
assert.equal(totalStars(saved), 30);
assert.equal(looks(saved).length, 6);
const guarded = new Flight(1, undefined, undefined, routes[1]);
guarded.shield = true;
while (guarded.passed < 1) guarded.step(true);
assert.equal(guarded.shield, false);
assert.equal(guarded.life, flightRules.lives);
while (guarded.passed < 2) guarded.step(true);
assert.equal(guarded.life, flightRules.lives - 1);
console.log(
  "All routes at three input rates, arrival, failed flights, shield absorption, unlocks and legacy wallet passed.",
);
