import assert from "node:assert/strict";
import { Play } from "./game";
import { opening, prompt, rules as r, waves } from "./balance";
import { random } from "../quick/model";

function start(seed = 1701) {
  return new Play(seed, (en) => en, "#64eadd");
}
function advance(g: Play, ticks: number) {
  for (let i = 0; i < ticks && !g.over; i++) {
    if (g.active) g.time += 1 / 60;
    g.step(1 / 60);
    g.bursts.length = 0;
  }
}
const first = start();
advance(first, 300);
assert.equal(first.elapsed, 0);
first.pointer("start", -10, 100);
assert.equal(first.energy, r.capacity);
first.pointer("start", prompt.x + 2, prompt.y + 2);
advance(first, 24);
assert.equal(first.score, 150);
assert.equal(first.bestChain, 2);
assert.deepEqual(first.cursor, opening);
first.key("boost");
first.key("boost");
const left = first.energy;
first.key("boost");
assert.equal(left, first.energy);
assert(first.empty > 0);
advance(first, 65);
assert(first.energy >= 1);
function lastDrop(kind: "twin" | "ice" | "plasma") {
  const g = start();
  g.key("boost");
  g.fields.length = 0;
  g.beat = g.wave.groups.length;
  g.drops = [{ x: 180, y: r.splitY - 1, kind, city: 1, vx: 0, vy: 90 }];
  return g;
}
const split = lastDrop("twin");
advance(split, 1);
assert.equal(split.phase, "playing");
assert.equal(split.drops.length, 2);
assert.notEqual(split.drops[0].city, split.drops[1].city);
advance(split, 180);
assert.equal(split.phase, "choice");
assert.equal(split.cities[1], 2);
const broken = lastDrop("plasma");
broken.cities[1] = 1;
advance(broken, 180);
assert.equal(broken.cities[1], 0);
assert.equal(broken.bonus, 2 * r.cityBonus);
assert.match(broken.rewards[2].title, /center/);
broken.choose(2);
assert.equal(broken.cities[1], r.repair);
assert.equal(broken.energy, r.capacity);
const ice = lastDrop("ice");
ice.drops.push({ kind: "plasma", x: 100, y: 70, vx: 0, vy: 90, city: 1 });
ice.pointer("start", 180, r.splitY);
advance(ice, 1);
assert.equal(ice.chill, r.chill);
const y = ice.drops[0].y;
advance(ice, 60);
assert(Math.abs(ice.drops[0].y - y - 90 * r.slowRate) < 0.01);
const bonus = lastDrop("plasma");
bonus.pointer("start", 180, r.splitY);
advance(bonus, 1);
bonus.choose(2);
assert.equal(bonus.round, 1);
advance(bonus, 30);
bonus.key("up");
bonus.key("ok");
assert.equal(bonus.upgrades.bonus, r.chainBonus);
const end = lastDrop("plasma");
end.round = waves.length;
end.beat = end.wave.groups.length;
end.cities = [0, 1, 0];
advance(end, 90);
assert(!end.over);
advance(end, 60);
assert(end.over && !end.won);
const finalScore = end.score;
end.key("boost");
advance(end, 60);
assert.equal(end.score, finalScore);

// These are repeatable input policies, not player win-rate estimates.
function simulate(
  seed: number,
  interval: number,
  noise: number,
  option: number,
) {
  const g = start(seed),
    rng = random(seed);
  g.key("boost");
  for (let frame = 1; frame < 60 * 120 && !g.over; frame++) {
    if (g.phase === "choice" && !g.delay) g.choose(option);
    if (g.active && interval && frame % interval === 0 && g.energy >= 1) {
      const b = g.drops.slice().sort((a, b) => b.y - a.y)[0];
      if (b && b.y > 70)
        g.pointer(
          "start",
          b.x + (rng() - 0.5) * noise,
          b.y + 16 + (rng() - 0.5) * noise,
        );
    }
    advance(g, 1);
    assert(g.energy >= 0 && g.energy <= r.capacity);
  }
  assert(g.over);
  return g;
}
const trials = 100;
for (const [name, interval, noise, option] of [
  ["idle", 0, 0, 0],
  ["slow", 70, 80, 1],
  ["recharge", 55, 60, 1],
  ["bonus or repair", 55, 60, 2],
  ["fast", 24, 40, 1],
] as const) {
  let wins = 0,
    score = 0;
  for (let i = 0; i < trials; i++) {
    const g = simulate(i, interval, noise, option);
    if (g.won) wins++;
    score += g.score;
  }
  if (name === "idle") assert.equal(wins, 0);
  if (name === "fast") assert(wins >= 95);
  console.log(
    name,
    wins + "/" + trials,
    "wins, mean score",
    Math.round(score / trials),
  );
}

import { serialize, restore } from "./storage";
import { makeWave, survival } from "./balance";
const chain = start();
chain.key("boost");
advance(chain, 17);
assert(chain.fields.length >= 2);
const saved = serialize(chain),
  copy = start(43);
assert(restore(copy, saved));
assert.equal(copy.fields[0].chain, copy.fields[1].chain);
assert.equal(serialize(copy), saved);
advance(copy, 200);
advance(chain, 200);
assert.equal(serialize(copy), serialize(chain));
for (const bad of [
  "{",
  null,
  ...[
    { phase: "done" },
    { round: -1 },
    { cities: [0, 0, 0] },
    { fields: [{}] },
    { rngState: "bad" },
    { energy: 99 },
    { drops: [{ kind: "unknown" }] },
  ].map((p) => JSON.stringify({ ...JSON.parse(saved), ...p })),
])
  assert(!restore(start(), bad));
const pick = lastDrop("plasma");
advance(pick, 160);
assert.equal(pick.phase, "choice");
pick.key("down");
const resumed = start();
assert(restore(resumed, serialize(pick)));
assert.equal(resumed.choice, 1);
assert.deepEqual(pick.rewards, resumed.rewards);
resumed.key("ok");
resumed.choose(1);
assert.equal(resumed.upgrades.power, 1);
assert.equal(resumed.round, 2);
const run = start();
run.endless = true;
run.key("boost");
run.cities[2] = 0;
for (const hp of [1, 2, 3]) {
  run.drops = [{ ...opening, vx: 0, vy: 0, kind: "star", city: 1 }];
  advance(run, 1);
  assert.equal(run.cities[2], hp);
}
run.drops = [{ ...opening, vx: 0, vy: 0, kind: "star", city: 1 }];
advance(run, 1);
assert.equal(run.energy, r.capacity);
run.beat = run.wave.groups.length;
advance(run, 1);
assert.equal(run.round, 2);
assert.equal(run.transition, survival.intermission);
const again = start();
assert(!restore(again, serialize(run)));
again.endless = true;
assert(restore(again, serialize(run)));
advance(again, 240);
advance(run, 240);
assert.equal(serialize(run), serialize(again));
for (let i = 1; i <= 1000; i++) {
  const wave = makeWave(i * 17, i);
  assert.deepEqual(makeWave(i * 17, i), wave);
  assert(wave.beat >= survival.minBeat && wave.speed <= survival.maxSpeed);
  assert(wave.groups.length <= survival.maxGroups);
  for (const kind of ["ice", "star"])
    assert.equal(wave.groups.filter((k) => k === kind).length, 1);
}
console.log(
  "1000 survival waves, star, repair, chain identity, choice, transition and save checks OK",
);
