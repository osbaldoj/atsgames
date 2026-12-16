import assert from "node:assert/strict";
import { Play, formation, rules } from "./flight";
import { encode, restore } from "./save";
import { schedule, awardDaily } from "../kit/daily";
import type { Profile } from "../kit/profile";
const make = (seed = 17) => new Play(seed, (a) => a, "#6ff");
const tick = (p: Play, n: number) => {
  for (let i = 0; i < n && !p.over; i++) {
    p.time += 1 / 60;
    p.step(1 / 60, 0, 0);
  }
};
const layouts = new Set<string>();
for (let seed = 1; seed <= 1000; seed++) {
  const p = make(seed);
  p.key("ok");
  tick(p, 180);
  const other = make();
  assert(restore(other, encode(p)));
  tick(p, 155);
  tick(other, 155);
  assert.equal(encode(p), encode(other));
  tick(p, 900);
  assert(p.over && p.score < 1200);
  for (const wave of [1, 2, 3, 4, 7, 10, 23, 100]) {
    const ship = { x: 14 + ((seed * 43) % 333), y: 14 + ((seed * 17) % 381) };
    const rocks = formation(seed, wave, ship);
    assert.deepEqual(rocks, formation(seed, wave, ship));
    layouts.add(rocks.map((r) => r.x + "," + r.y).join(";"));
    for (const r of rocks) {
      assert(Math.hypot(ship.x - r.x, ship.y - r.y) > 123);
      for (const b of rocks)
        if (b !== r) assert(Math.hypot(b.x - r.x, b.y - r.y) > r.r + b.r);
    }
  }
}
assert(layouts.size > 7000);
for (const raw of [
  "",
  "{}",
  "null",
  "[]",
  encode(make()).replace('"wave":1', '"wave":-1'),
  encode(make()).replace('"hp":1', '"hp":0'),
])
  assert(!restore(make(), raw));
for (const parry of [true, false]) {
  const p = make();
  p.key("ok");
  p.impact = { x: p.x, y: p.y, remaining: parry ? 0.24 : 0.8 };
  p.key("boost");
  tick(p, 52);
  assert.equal(p.returns, +parry);
  assert.equal(p.shield, parry ? 3 : 2);
  const cooldown = p.pulse;
  p.key("boost");
  assert.equal(p.pulse, cooldown);
}
for (const repair of [true, false]) {
  const p = make();
  p.key("ok");
  p.shield = 2;
  p.wave = 2;
  p.rocks = [];
  tick(p, 1);
  assert.equal(p.breakTime, rules.intermission);
  const g = p.loot.find((g) => g.kind === (repair ? "repair" : "rapid"))!;
  p.pointer("move", g.x, g.y);
  tick(p, 90);
  assert.equal(p.shield, repair ? 3 : 2);
  assert.equal(p.rapid > 0, !repair);
  assert.equal(p.wave, 3);
}
const day = Array.from({ length: 120 }, (_, i) => 20700 + i).find((d) =>
  schedule(d).some((g) => g.id === "asteroid-rush"),
)!;
const task = schedule(day).find((g) => g.id === "asteroid-rush")!;
const profile = {
  challengeDay: -1,
  streakDay: -1,
  xp: 0,
  completed: [],
  calendar: [],
  streak: 0,
} as unknown as Profile;
assert.equal(awardDaily(profile, task, 1199, false, day), 0);
assert.equal(awardDaily(profile, task, 1200, false, day + 1), 0);
assert.equal(awardDaily(profile, task, 1200, false, day), 100);
assert.equal(awardDaily(profile, task, 1200, false, day), 0);
console.log(
  "Asteroid Rush: 8,000 formations,",
  layouts.size,
  "distinct ordered starts; 1,000 continuations, idle, pulse, recovery, corrupt saves and Daily passed",
);
