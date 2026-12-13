import assert from "node:assert/strict";
import { Basket, orchard as O, dailySeed } from "./sim";
const tick = (s: Basket, n: number) => {
  for (let i = 0; i < n; i++) s.step(1 / 60);
};
const start = new Basket(123);
assert.equal(start.active, 2);
assert.equal(start.fruits.length, 6);
tick(start, 600);
assert.equal(start.score, 0);
assert.equal(start.time, 0);
assert.equal(start.release(), true);
assert.equal(start.release(), false);
tick(start, 60);
assert(start.merges >= 1);
assert.equal(start.ripen(), false);
start.point(-500);
assert.equal(start.aim, O.radii[start.active]);
start.point(5000);
assert.equal(start.aim, O.width - O.radii[start.active]);
// A collision cascade through five tiers must consume mass once per pair.
const burst = new Basket(1);
const incoming = burst.fruits.splice(1);
burst.drops = 1;
Object.assign(burst.fruits[0], {
  tier: 0,
  r: O.radii[0],
  x: O.width / 2,
  y: O.floor / 2,
});
for (const f of incoming) {
  const current = burst.fruits[0];
  Object.assign(f, {
    tier: current.tier,
    r: current.r,
    x: current.x,
    y: current.y,
  });
  burst.fruits.push(f);
  tick(burst, 2);
}
assert.equal(burst.merges, 5);
assert.equal(burst.maxCombo, 5);
assert.equal(
  burst.score,
  O.points.slice(0, 5).reduce((sum, v, i) => sum + (i + 1) * v, 0),
);
assert.equal(burst.fruits.length, 1);
assert.equal(burst.fruits[0].tier, 5);
const active = burst.active;
assert.equal(burst.ripen(), true);
assert.equal(burst.active, active + 1);
assert(!burst.ripen());
assert.equal(burst.sunlight, 0);
const last = new Basket(88);
last.drops = 1;
last.fruits.length = 2;
for (const f of last.fruits) {
  f.x = 180;
  f.y = 180;
  f.tier = O.radii.length - 1;
  f.r = O.radii[f.tier];
}
tick(last, 4);
assert.equal(last.fruits.length, 0);
assert.equal(last.score, O.points.at(-1));
function run(seed: number, daily: boolean, pattern: number, cadence = 49) {
  const s = new Basket(seed, daily);
  for (let n = 0; n < (daily ? O.dailyDrops : 640) && !s.finished; n++) {
    const target = s.fruits
      .filter((f) => f.tier === s.active)
      .sort((a, b) => a.y - b.y)[0];
    s.point(
      pattern === 0 && target
        ? target.x
        : ((n * (139 + pattern * 29) + 50 + pattern * 19) % 355) + 17,
    );
    assert(s.ready);
    assert(s.release());
    tick(s, cadence);
    for (const f of s.fruits) {
      assert(Number.isFinite(f.x + f.y + f.vx + f.vy));
      assert(f.x >= f.r && f.x <= O.width - f.r && f.y <= O.floor - f.r);
      assert.equal(f.r, O.radii[f.tier]);
    }
  }
  if (daily) {
    assert(!s.release());
    tick(s, 330);
    assert(s.finished);
    assert.equal(s.victory, s.score >= O.dailyGoal);
    assert.equal(s.drops, O.dailyDrops);
  }
  const result = [
    s.drops,
    s.score,
    s.merges,
    s.maxCombo,
    s.highest,
    s.victory,
    s.finished,
  ];
  if (s.finished) {
    tick(s, 60);
    assert.equal(result[1], s.score);
    assert(!s.release());
    assert(!s.ripen());
  }
  return result;
}
let successes = 0,
  misses = 0,
  solved = 0;
for (let i = 0; i < 32; i++) {
  const seed = dailySeed(20800 + i),
    result = run(seed, true, 0);
  assert.deepEqual(run(seed, true, 0), result);
  if (result[5]) successes++;
  else misses++;
  if (result[5] || [1, 2, 3, 4, 5].some((n) => run(seed, true, n, 31 + n)[5]))
    solved++;
}
assert(successes > 0 && misses > 0);
assert.equal(solved, 32);
const free = run(1324, false, 0);
assert(free[6] && !free[5] && Number(free[0]) > O.dailyDrops);
console.log(
  "Fruit Merge · 32 daily seeds, exact repeats, daily wins",
  successes,
  "misses",
  misses,
  "solved with alternatives",
  solved,
  "free game",
  free,
);
