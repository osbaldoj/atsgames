import assert from "node:assert/strict";
import { Play } from "./run";
import { rivals, rules as R, bracketSeed } from "./courts";
import { encode, decode, unlocked, medals, total } from "./progress";
const en = (s: string) => s;
const make = (level = 0, seed = 347) => new Play(seed, en, "#47ffe5", level);
const tick = (p: Play) => p.step(1 / R.hz);
const contact = R.bottom - R.contact;
const aim = (p: Play, frame: number, offset: number) => {
  if (!p.active) p.key("boost");
  if (frame % 4 === 0) {
    const { x, y, vy, vx } = p.p;
    let tx = x;
    if (vy > 0 && y > 245) {
      const u = x + vx * Math.max(0, (contact - y) / vy);
      tx =
        (u < R.left ? 2 * R.left - u : u > R.right ? 2 * R.right - u : u) +
        (p.cpu >= 180 ? 1 : -1) * offset;
    }
    p.pointer("move", tx);
    if (p.ready && y >= 276) p.key("boost");
  }
  tick(p);
};
const edge = make();
edge.key("boost");
edge.p = { x: edge.x + R.reach, y: contact - 1, vx: 0, vy: R.launch };
tick(edge);
assert(edge.p.vy < 0 && edge.slice && edge.charge === R.charge);
edge.p = { x: edge.x, y: contact - 1, vx: 0, vy: R.launch };
assert(edge.ready);
edge.key("boost");
edge.key("boost");
tick(edge);
assert.equal(edge.smashes, 1);
assert.equal(edge.charge, 0);
assert.equal(edge.p.vy, -R.smashSpeed);
const miss = make();
miss.key("boost");
miss.charge = R.charge;
miss.p = { x: miss.x + R.reach + 1, y: contact - 1, vx: 0, vy: R.launch };
tick(miss);
assert(miss.passed && !miss.ready);
miss.key("boost");
assert.equal(miss.charge, R.charge);
miss.pointer("move", miss.p.x);
for (let i = 0; i < 20; i++) tick(miss);
assert.equal(miss.ai, 1);
assert(!miss.active && miss.delay > 0);
miss.key("boost");
assert(!miss.active);
while (miss.delay) tick(miss);
miss.key("boost");
assert(miss.active);
miss.key("boost");
for (let i = 0; i < R.window; i++) tick(miss);
assert(!miss.primed && miss.missed > 0);
const good = encode(miss);
assert.equal(encode(decode(good, 0, en)!), good);
assert(!decode(good, 1, en));
for (const raw of [
  null,
  "{",
  "[]",
  encode(make()),
  ...[
    { wins: R.goal },
    { charge: 99 },
    { x: -20 },
    { ball: { x: 40, y: 20, vx: 0, vy: 0 } },
    { elapsed: -1 },
    { version: 1 },
  ].map((delta) => JSON.stringify({ ...JSON.parse(good), ...delta })),
])
  assert(!decode(raw, 0, en));
const earned: Record<string, number> = {};
for (let level = 1; level <= rivals.length; level++) {
  assert.equal(unlocked(earned), level);
  assert.equal(make(level).phase, make(level, 24).phase);
  for (const offset of [13, 19, 24, 29, 32, 36, -13, -19, -24, -29, -32, -36]) {
    const game = make(level);
    for (let i = 0; i < 110 * R.hz && !game.over; i++) aim(game, i, offset);
    if (game.stars !== 3) continue;
    Object.assign(earned, medals(game, earned));
    assert.equal(total(earned["npStars" + level]), 3);
    assert.equal(game.wins, R.circuitGoal);
    assert(!decode(encode(game), level, en));
    break;
  }
  assert.equal(earned["npStars" + level], 7);
}
console.log(
  "All rivals beatable with full stars. Contact, late input, timing, unlocks and damaged data OK",
);
const phases = new Set<number>();
let worst = 0;
for (let seed = 1; seed <= 1000; seed++) {
  const id = bracketSeed(seed);
  const p = make(0, id);
  phases.add(p.phase);
  assert.equal(make(0, id).phase, p.phase);
  const at = 145 + (seed % 121);
  for (let i = 0; i < at; i++) aim(p, i, 18);
  const q = decode(encode(p), 0, en);
  assert(q, String(seed));
  q.lowMotion = true;
  for (let i = at; i < at + 100; i++) {
    aim(p, i, 18);
    aim(q, i, 18);
  }
  assert.equal(encode(q), encode(p));
  for (let i = at + 100; i < 180 * R.hz && !p.over; i++) {
    aim(p, i, 18);
    assert(
      p.p.x >= R.left &&
        p.p.x <= R.right &&
        Math.abs(p.p.vy) <= R.ceiling + R.smashSpeed,
    );
    assert(p.trail.length <= 11 && p.flashes.length <= 14);
  }
  assert(p.over, String(seed));
  worst = Math.max(worst, p.longest);
}
assert.equal(phases.size, 1000);
console.log(
  "1000 seeds, distinct phases, exact restore, 180s simulation limit, longest rally",
  worst,
);
