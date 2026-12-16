import assert from "node:assert/strict";
import { Play } from "./run";
import { distance, rules as R, seedFor, zones } from "./space";
import { decode, encode, medals, total, unlocked } from "./progress";
const en = (s: string) => s;
const make = (level = 0, seed = 347) => new Play(seed, en, "#ffad67", level);
const tick = (p: Play) => p.step(1 / R.hz);
const p = make();
for (let i = 0; i < R.hz; i++) tick(p);
assert.equal(p.elapsed, 0);
assert(!decode(encode(p), 0, en));
p.key("boost");
assert(p.active);
p.charge = R.cost;
const big = p.bodies[0];
big.x = p.x + 68;
big.y = p.y;
big.vx = 0;
big.vy = 0;
const small = p.bodies.at(-1)!;
small.x = p.x - 56;
small.y = p.y;
small.vx = 0;
small.vy = 0;
p.key("boost");
p.key("boost");
tick(p);
assert.equal(p.pulses, 1);
assert(big.vx > 0 && small.vx > 0);
assert(p.safe > 0 && !p.ready);
const raw = encode(p);
for (const edit of [
  { version: 4 },
  { active: false },
  { charge: -1 },
  { bodies: [] },
  { elapsed: 9999 },
  { state: null },
  { flares: [{}] },
  { sun: { x: 20, y: 90 } },
  { bodies: [null, ...p.bodies.slice(1)] },
])
  assert(!decode(JSON.stringify({ ...JSON.parse(raw), ...edit }), 0, en));
assert(!decode("not json", 0, en));
assert(!decode(raw, 1, en));
const hit = make();
hit.key("boost");
for (const b of hit.bodies.filter((x) => x.giant)) {
  b.x = hit.x;
  b.y = hit.y;
}
tick(hit);
assert.equal(hit.life, 2);
assert.equal(hit.hits, 1);
assert.equal(hit.lastHurt, "giant");
const storm = make();
storm.bodies = [];
storm.key("boost");
for (let i = 0; i < storm.zone.storm * 60 + R.warning - 2; i++) tick(storm);
assert(storm.warning && storm.life === R.hearts);
tick(storm);
assert.equal(storm.life, 2);
assert.equal(storm.lastHurt, "storm");
assert(storm.warning);
for (let i = 0; i < R.flare - 1; i++) tick(storm);
assert(storm.warning);
tick(storm);
assert(!storm.warning);
const safe = make();
safe.key("boost");
safe.bodies = [];
safe.nextStorm = 1;
for (let i = 0; i < R.warning + R.flare; i++) safe.step(1 / 60, 1, 0);
assert.equal(safe.life, 3);
assert.equal(safe.flares.length, 0);
const saved: Record<string, number> = {};
for (let i = 1; i <= zones.length; i++) {
  const route = make(i);
  assert.deepEqual(route.bodies, make(i, 0).bodies);
  assert.equal(unlocked(saved), i);
  route.sun = { x: route.x, y: route.y };
  route.suns = route.zone.suns - 1;
  route.key("boost");
  for (let n = 0; n < Math.max(0, route.zone.lock - 1); n++) {
    tick(route);
    assert(!route.over);
  }
  tick(route);
  assert(route.won && route.over);
  Object.assign(saved, medals(route, saved));
  assert.equal(total(saved["sgStars" + i]), 2);
  route.hits = 1;
  route.peak = R.combo;
  Object.assign(saved, medals(route, saved));
  assert.equal(total(saved["sgStars" + i]), 3);
}
console.log(
  "Input, hazard windows, damage protection, pulse, solar capture and cumulative awards passed",
);
const unique = new Set<string>();
let wins = 0,
  longest = 0;
for (let i = 1; i <= 1000; i++) {
  const seed = seedFor(i);
  const game = make(0, seed);
  unique.add(JSON.stringify(game.bodies.map((b) => [b.x, b.y, b.r])));
  for (const b of game.bodies.filter((b) => b.giant))
    assert(distance(game, b) > 110);
  game.key("boost");
  function follow(a: Play, n: number) {
    if (n % 10 === 0) {
      let nearest = Infinity,
        target = a.sun;
      if (!target)
        for (const b of a.bodies) {
          const d = distance(a, b);
          if (b.r < a.radius && d < nearest) {
            target = b;
            nearest = d;
          }
        }
      if (target) a.pointer("move", target.x, target.y);
      if (
        a.ready &&
        (a.warning ||
          a.bodies.some(
            (b) => b.r >= a.radius && distance(a, b) < a.radius + b.r + 24,
          ))
      )
        a.key("boost");
    }
    tick(a);
  }
  const start = 50 + (i % 565);
  for (let n = 0; n < start && !game.over; n++) follow(game, n);
  assert(!game.over, String(seed));
  const copy = decode(encode(game), 0, en);
  assert(copy, String(seed));
  copy.lowMotion = true;
  for (let n = start; n < start + 120; n++) {
    follow(game, n);
    follow(copy, n);
  }
  assert.equal(encode(copy), encode(game));
  for (let n = start + 120; n < 60 * R.hz && !game.over; n++) {
    follow(game, n);
    assert(
      game.sparks.length <= 16 &&
        game.trail.length <= 10 &&
        game.flares.length <= 2 &&
        Number.isFinite(game.x + game.y),
    );
  }
  assert(game.over);
  if (game.won) wins++;
  longest = Math.max(longest, game.elapsed);
}
assert.equal(unique.size, 1000);
assert.equal(longest, 60 * R.hz);
console.log(
  "1000 seeds, distinct maps and deterministic resumes",
  wins,
  "survived with simple tracking",
);
