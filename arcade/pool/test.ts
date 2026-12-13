import assert from "node:assert/strict";
import { Match, plan } from "./match";
import { ball, W, H, D, Table, distance, emptyShot, trace } from "./physics";
function settle(m: Match) {
  let frames = 0;
  while (m.table.rolling) {
    assert(++frames < 900, "shot failed to settle");
    m.step(1 / 60);
  }
}
const sim = new Table(1);
sim.balls = [ball(0, 120, 240), ball(1, 300, 240)];
assert.equal(trace(sim.balls, 0).hit?.id, 1);
sim.fire(0, 0.35);
while (!sim.shot.first) sim.step(1 / 60);
assert(sim.balls[1].vx > 400 && Math.abs(sim.balls[0].vx) < 14);
const testShot = (first: number, sunk: number[], railAfter = false) => {
  const m = new Match(1, "local", 1);
  m.shots = 1;
  m.solids = 0;
  m.shoot(0, 1);
  m.table.shot = { ...emptyShot(), first, sunk, railAfter };
  m.complete();
  return m;
};
assert.equal(testShot(1, [2]).turn, 0);
assert.equal(testShot(1, [9]).turn, 1);
assert.equal(testShot(9, [2]).foul, "wrong");
assert.equal(testShot(1, [0]).foul, "scratch");
assert.equal(testShot(1, []).foul, "rail");
assert.equal(testShot(1, [], true).hand, false);
assert.equal(testShot(1, [8]).winner, 1);
const last = new Match(11, "cpu", 2);
last.shots = 1;
last.solids = 0;
for (const b of last.balls) b.down = b.id > 0 && b.id < 8;
last.shoot(0, 0.5);
last.table.shot = { ...emptyShot(), first: 8, sunk: [8] };
last.complete();
assert.equal(last.winner, 0);
let shots = 0,
  completed = 0,
  drops = 0,
  breaks = 0;
for (let seed = 0; seed < 60; seed++) {
  const m = new Match(seed, "cpu", seed % 3);
  for (let j = 0; j < 80 && !m.ended; j++) {
    const p = plan(m);
    if (m.hand) assert(m.place(p.place));
    assert(m.shoot(p.angle, p.power));
    assert(!m.shoot(0, 1));
    settle(m);
    shots++;
    if (j === 0 && !m.foul) breaks++;
    drops += m.table.shot.sunk.length;
    const active = m.balls.filter((b) => !b.down);
    for (const [i, b] of active.entries()) {
      assert(b.x >= 0 && b.x <= W && b.y >= 0 && b.y <= H);
      for (const c of active.slice(i + 1)) assert(distance(b, c) > D - 0.5);
    }
    if (!m.ended) {
      const copy = new Match(seed, "cpu", seed % 3);
      assert(copy.restore(m.pack()));
      assert.deepEqual(copy.pack(), m.pack());
      assert(!copy.restore({ ...m.pack(), turn: 3 as 1 }));
    }
  }
  if (m.ended) completed++;
}
console.log({ shots, completed, drops, breaks });
assert.equal(breaks, 60);
assert.equal(completed, 60);

// A straight shot for the last legal ball must win, even if it is not the cue ball's nearest rail.
const win = new Match(3, "local", 1);
win.shots = 14;
win.solids = 0;
for (const b of win.balls) b.down = b.id !== 0 && b.id !== 8;
Object.assign(win.balls[0], { x: W / 2, y: 325 });
Object.assign(win.balls.find((b) => b.id === 8)!, { x: W / 2, y: 130 });
win.shoot(-Math.PI / 2, 0.5);
settle(win);
assert.equal(win.winner, 0);
assert.equal(win.shoot(0, 1), false);
const scratch = new Match(9, "local", 1);
scratch.shots = 1;
Object.assign(scratch.balls[0], { x: W / 2, y: H / 2 });
scratch.shoot(-Math.PI / 2, 0.3);
settle(scratch);
assert.equal(scratch.foul, "scratch");
assert.equal(scratch.turn, 1);
assert.equal(scratch.place(scratch.balls[1]), false);
assert.equal(scratch.place({ x: 300, y: 100 }), true);
assert.equal(scratch.place({ x: 0, y: 0 }), false);
const weak = new Match(9, "local", 1);
weak.shoot(0, 0.01);
settle(weak);
assert.equal(weak.foul, "miss");
assert.equal(weak.hand, true);
const fresh = new Match(4, "local", 1);
const black = fresh.balls.find((b) => b.id === 8)!;
fresh.shoot(0, 1);
black.down = true;
fresh.table.shot = { ...emptyShot(), first: 3, sunk: [8] };
fresh.complete();
assert(!black.down);
assert(!fresh.ended);
assert.equal(fresh.solids, -1);
const open = new Match(4, "local", 1);
open.shots = 1;
open.shoot(0, 0.4);
open.table.shot = { ...emptyShot(), first: 3, sunk: [12, 1] };
open.complete();
assert.equal(open.solids, 1);
assert.equal(open.turn, 0);
assert.equal(open.suit(), 1);
function english(side: number) {
  const table = new Table(7);
  table.balls = [ball(0, 210, 130)];
  table.fire(-Math.PI / 2, 0.5, side);
  for (let i = 0; i < 22; i++) table.step(1 / 60);
  return table.balls[0];
}
assert(english(1).x < english(-1).x);
assert(english(0).vy > 0);
function stop(follow: number) {
  const table = new Table(7);
  table.balls = [ball(0, 130, 120), ball(1, 260, 120)];
  table.fire(0, 0.5, 0, follow);
  for (let i = 0; i < 15; i++) table.step(1 / 60);
  return table.balls[0].vx;
}
assert(stop(1) > 0);
assert(stop(-1) < 0);
console.log(
  "legal 8, scratch, weak break, spotting, mixed pots, side, follow and draw passed",
);
