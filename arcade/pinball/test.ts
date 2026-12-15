import assert from "node:assert/strict";
import { Play } from "./rules";
import { rules, table } from "./table";
import { collidePair, marble } from "./physics";

const game = (seed = 14) => new Play(seed, (en) => en, "#00ddcc");
function advance(g: Play, ticks: number) {
  for (let i = 0; i < ticks; i++) g.step(1 / 60);
}
const drain = (g: Play) => {
  Object.assign(g.live[0], {
    x: table.center,
    y: table.height + table.radius + 1,
    vy: 120,
    inLane: false,
  });
  advance(g, 1);
};
const launch = game();
launch.beginCharge();
advance(launch, 50);
assert(launch.precision);
launch.release();
assert.equal(launch.score, rules.points.skill);
drain(launch);
assert.equal(launch.balls, rules.lives);
assert.equal(launch.shield, 0);
assert.equal(launch.live.length, 1);
drain(launch);
assert.equal(launch.balls, rules.lives - 1);
assert(!launch.active);
launch.beginCharge();
launch.cancel();
launch.release();
assert(!launch.active);
launch.key("boost");
advance(launch, 43);
launch.nudge();
assert(launch.cooldown > 0);
const velocity = launch.live[0].vy;
launch.nudge();
assert.equal(launch.live[0].vy, velocity);

// A held bat can cradle. Release the ball, then flip to return it.
for (const side of [0, 1]) {
  const g = game();
  g.key("boost");
  const b = g.bats[side];
  b.held = true;
  const p = g.live[0];
  Object.assign(p, {
    inLane: false,
    x: b.a.x + 10 * b.sign,
    y: 401,
    vx: 10 * b.sign,
    vy: 90,
  });
  advance(g, 140);
  assert.equal(b.height, 1);
  assert(Math.hypot(p.vx, p.vy) < 4);
  assert(Math.abs(p.x - b.a.x) < 4);
  b.held = false;
  // Let the ball roll clear of the underside of the slingshot.
  for (let n = 0; n < 45 && Math.abs(p.x - b.a.x) < table.bat.length / 2; n++)
    advance(g, 1);
  g.key(side ? "right" : "left");
  advance(g, 6);
  assert(p.vy < -200);
}
const a = marble(0),
  b = marble(0);
Object.assign(a, { inLane: false, x: 80, vx: 100 });
Object.assign(b, { inLane: false, x: 95, vx: -100 });
collidePair(a, b);
assert(a.vx < 0 && b.vx > 0);
assert(Math.abs(b.x - a.x - 2 * table.radius) < 0.001);

// This replay completes the whole route with real contacts only.
const replay = game();
replay.key("boost");
advance(replay, 269);
replay.key("left");
advance(replay, 156);
assert.equal(replay.mult, 2);
assert(replay.multi && !replay.armed);
replay.key("left");
advance(replay, 2);
assert(replay.armed);
advance(replay, 20);
assert.equal(replay.jackpots, 1);
assert.equal(replay.balls, rules.lives + 1);
assert(!replay.armed);
const other = replay.jackpot;
replay.contact("target", other, replay.live[0]);
assert.equal(replay.jackpots, 1);
advance(replay, 14);
replay.contact("bat", 0, replay.live[0]);
replay.contact("target", other, replay.live[0]);
assert.equal(replay.jackpots, 2);
assert.equal(replay.balls, rules.lives + 1);
drain(replay);
assert(!replay.multi && replay.active);
assert.equal(replay.balls, rules.lives + 1);
drain(replay);
assert.equal(replay.balls, rules.lives);
assert(!replay.active);

const end = game();
for (let i = 0; i < rules.lives; i++) {
  end.key("boost");
  for (let j = 0; j < 1800 && end.active; j++) advance(end, 1);
  assert.equal(end.balls, rules.lives - i - 1);
}
assert(end.over);
end.key("boost");
assert(!end.active);

// Sample different launch powers, including the zero and full-scale boundaries.
const durations: number[] = [];
for (let seed = 0; seed < 600; seed++) {
  const g = game(seed * 11929);
  g.beginCharge();
  g.charge = (table.launch.cycle * seed) / 599;
  g.release();
  let ticks = 0;
  while (g.active && ticks < 3600) {
    advance(g, 1);
    ticks++;
    for (const p of g.live) {
      assert(p.x > 0 && p.x < table.width && p.y > 0 && Number.isFinite(p.y));
    }
  }
  assert(!g.active && !g.over && !g.extra && g.jackpots === 0);
  assert.equal(g.balls, rules.lives - 1);
  durations.push(ticks / 60);
}
durations.sort((a, b) => a - b);
console.log(
  "Pinball · 600 launches, manual returns, ball save, nudge, multiball, jackpots and end OK",
  {
    min: durations[0],
    median: (durations[299] + durations[300]) / 2,
    max: durations[599],
  },
);
