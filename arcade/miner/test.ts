import assert from "node:assert/strict";
import { Flight } from "./sim";
for (const responsiveness of [4, 6, 10, 14]) {
  const sim = new Flight(22, {});
  sim.grip = responsiveness;
  for (let f = 0; f < 40; f++) sim.update(0, -1);
  const start = sim.z;
  for (let f = 0; f < 60; f++) sim.update(0, 0);
  console.log({
    responsiveness,
    glide: start - sim.z,
    stop: sim.z,
    units: sim.cargo,
  });
}
let flights = 0,
  harvested = 0,
  seconds = 0;
for (let sector = 0; sector < 3; sector++)
  for (let seed = 1; seed <= 32; seed++) {
    let win = false;
    const s = new Flight(seed, { sector }, (e) => {
      if (e === "end" || e === "advance") win = true;
    });
    for (const a of s.rocks) {
      assert(Math.hypot(a.x, a.z) < s.map.size + 0.1);
      for (const b of s.rocks)
        if (a !== b) assert(Math.hypot(a.x - b.x, a.z - b.z) > 2.45);
    }
    // Route agent: pick a near asteroidal deposit and return the load.
    let goal = s.rocks[0];
    for (let frame = 0; frame < 5400 && !win && !s.ended; frame++) {
      if (s.docked && s.cargo === 0)
        goal = s.rocks.find((a) => a.rest <= 0 && a.kind > 0) ?? s.rocks[0];
      if (s.cargo === s.capacity || goal.rest > 0) s.home = true;
      if (s.home || (s.target >= 0 && !goal.rest)) s.update(0, 0);
      else s.update(goal.x - s.x, goal.z - s.z);
    }
    assert(win, "stalled " + seed + " " + sector);
    harvested += s.saved.delivered;
    seconds += s.timer;
    flights++;
  }
console.log({ flights, harvested, seconds });
for (let seed = 1; seed < 40; seed++) {
  const s = new Flight(seed, {});
  Object.assign(s, s.vault);
  for (let i = 0; i < 10; i++) s.update(0, 0);
  assert.equal(s.saved.bank, 36);
  assert.equal(s.saved.ruins, 1);
  const restored = new Flight(seed, s.saved);
  assert.equal(restored.signal, Infinity);
  assert(restored.purchase("laser"));
  assert(!restored.purchase("laser"));
}

for (let sector = 0; sector < 3; sector++) {
  const s = new Flight(7, { sector });
  for (let kind = 0; kind < 2; kind++) {
    const rock = s.rocks[0];
    rock.kind = kind;
    s.z = rock.z + 2;
    const before = s.cargo;
    while (s.cargo === before && s.timer < 2) s.update(0, 0);
    assert.equal(s.cargo, before + 1);
    assert.equal(s.surveyBonus, kind === 0 ? 0 : (sector + 1) * 6);
  }
  const expected = s.payout;
  s.home = true;
  for (let frame = 0; frame < 60; frame++) s.update(0, 0);
  assert.equal(s.saved.earned, expected);
  assert.equal(s.saved.bank, expected);
  assert.equal(s.surveyBonus, 0);
}
