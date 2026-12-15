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
  assert.equal(unlocked(saved, index + 1), !!routes[index + 1]?.entry);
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
assert.equal(totalStars(saved), routes.length * 3);
assert.equal(looks(saved).length, 7);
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

// Recreate the exact motion and earned drops after unloading every route.
// A restart only clears the current slot. A different daily seed starts fresh.
import { hangar } from "./storage";
const slots = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  configurable: true,
  value: {
    getItem: (key: string) => slots.get(key) ?? null,
    setItem: (key: string, value: string) => slots.set(key, value),
    removeItem: (key: string) => slots.delete(key),
  },
});
const context = { seed: 1234 };
const dock = () => hangar(context, () => {});
let frames = 0;
for (const r of routes) {
  const { keys, f } = fly(r);
  frames += keys.length;
  let live = dock().restore(r);
  for (let i = 0; i < keys.length; i++) {
    live.step(keys[i], !i || (keys[i] && !keys[i - 1]));
    if (i % 179 === 115 && !live.won) {
      dock().save(live);
      live = dock().restore(r);
    }
  }
  assert.equal(live.score, f.score);
  assert.equal(live.stars, 3);
  assert.equal(live.honey, f.honey);
  assert.equal(live.lights, f.lights);
}
dock().clear(routes[0]);
assert(!dock().saved(routes[0]));
assert(dock().saved(routes[1]));
const endless = dock().restore();
for (let i = 0; i < 160; i++) endless.step(false, i % 20 === 0);
dock().save(endless);
const copy = hangar({ seed: 321 }, () => {}).restore();
assert.equal(copy.startSeed, context.seed);
for (let i = 0; i < 360; i++) {
  for (const f of [endless, copy]) f.step(false, i % 32 === 0);
  assert.equal(endless.score, copy.score);
  assert.deepEqual(endless.gates, copy.gates);
}
const special = (seed: number) => hangar({ seed, variant: "daily" }, () => {});
special(1234).save(copy);
assert(special(1234).saved());
assert(!special(1235).saved());
slots.set("ats.honey.1.endless", '{"gates":null}');
assert.equal(dock().restore().active, false);
console.log(
  "Campaign seconds",
  frames / 60,
  "Restoration, saved seed, invalid data and daily rollover OK",
);

import { worldFor, worlds, gatesPerWorld } from "./worlds";
for (const [index, w] of worlds.entries()) {
  assert.equal(worldFor(w.first), w);
  assert.equal(worldFor(undefined, index * gatesPerWorld), w);
  assert.equal(worldFor(undefined, (index + 1) * gatesPerWorld - 1), w);
  assert.equal(routes.filter((route) => worldFor(route.id) === w).length, 5);
}
assert.equal(worldFor(undefined, worlds.length * gatesPerWorld), worlds[0]);

import { FlightFeedback, warningEdge, cues } from "./feedback";
const risky = new Flight(123, undefined, undefined, routes[1]);
const gate = risky.gates[0];
risky.active = true;
risky.y = 84;
assert.equal(warningEdge(risky, gate), undefined);
risky.x = gate.x - 1;
for (const sign of [-1, 1]) {
  risky.y = gate.base + sign * (gate.half - flightRules.beeRadius);
  assert.equal(warningEdge(risky, gate), undefined);
  risky.y += sign;
  assert.equal(warningEdge(risky, gate)?.climb, sign > 0);
}
risky.power = 1;
assert.equal(warningEdge(risky, gate), undefined);
risky.power = 0;
risky.cool = 0.12;
assert.equal(warningEdge(risky, gate), undefined);
risky.cool = 0;
const fork = risky.gates.find((g) => g.secret)!;
risky.x = fork.x - 10;
risky.y = fork.secret;
assert.equal(warningEdge(risky, fork), undefined);
risky.y = fork.base;
assert.equal(warningEdge(risky, fork), undefined);
risky.y = 360;
assert(warningEdge(risky, fork));
const reactions = new FlightFeedback();
assert(reactions.show("shield", risky));
assert(reactions.show("block", risky));
assert(!reactions.show("petal", risky));
assert.equal(reactions.active(0)?.kind, "block");
assert.equal(reactions.active(cues.impact), undefined);
assert(reactions.show("hit", risky));
assert(!reactions.show("power", risky));
reactions.reset();
assert.equal(reactions.active(0), undefined);
console.log(
  "Warning boundaries, alternate routes, immunity and cue priority OK",
);
