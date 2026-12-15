import assert from "node:assert/strict";
import { Play, paddleY, radius } from "./rules";
import { Block, wall, patterns, left, top, grid } from "./walls";
import { snapshot, restore } from "./storage";
const make = (seed = 1701) => new Play(seed, (en) => en, "#fff");
const step = (g: Play, n = 1) => {
  for (let i = 0; i < n; i++) {
    if (g.active) g.time += 1 / 60;
    g.step(1 / 60, 0);
  }
};
assert.equal(new Set(patterns.map((p) => p.join(","))).size, patterns.length);
for (let i = 1; i <= 1000; i++) {
  const level = (i % patterns.length) + 1;
  const b = wall(i, level);
  assert.deepEqual(b, wall(i, level));
  assert(b.includes(Block.Blast) && b.length === grid.rows * grid.columns);
  assert(b.every((x) => x >= 0 && x <= Block.Blast));
}
for (const sign of [-1, 1]) {
  const g = make();
  g.key("ok");
  Object.assign(g.balls[0], {
    x: g.pad + sign * g.half * 0.87,
    y: paddleY - radius - 1,
    vx: 0,
    vy: 382,
  });
  step(g);
  assert(g.balls[0].vx * sign > 220 && g.balls[0].vy < 0);
}
const game = make();
game.key("boost");
step(game, 87);
assert(game.score > 0);
game.drops.push({ x: game.pad, y: paddleY - 9, kind: 1 });
step(game);
assert.equal(game.balls.length, 3);
for (const kind of [0, 2, 3])
  game.drops.push({ x: game.pad, y: paddleY - 9, kind });
step(game);
assert(game.wide > 0 && game.fire > 0 && game.shield);
const copy = make(7);
const raw = JSON.stringify(snapshot(game));
assert(restore(copy, raw));
assert.deepEqual(snapshot(copy), snapshot(game));
step(copy, 135);
step(game, 135);
assert.deepEqual(snapshot(copy), snapshot(game));
for (const bad of [
  "{",
  "null",
  JSON.stringify({ ...snapshot(game), balls: [] }),
  JSON.stringify({ ...snapshot(game), bricks: [9] }),
])
  assert(!restore(make(), bad));
const rush = make();
rush.rush = true;
step(rush, 60);
assert.equal(rush.seconds, 90);
rush.key("boost");
rush.seconds = 1;
step(rush, 61);
assert(rush.over);
const clear = make();
clear.key("boost");
clear.bricks.fill(0);
clear.bricks[0] = Block.Glass;
Object.assign(clear.balls[0], {
  x: left(0) + 16,
  y: top(0) + grid.h + radius + 1,
  vx: 0,
  vy: -370,
});
step(clear);
assert.equal(clear.level, 2);
assert.equal(clear.score, 110);
assert(!clear.active && clear.bricks.length);
const seam = make();
seam.key("boost");
seam.bricks.fill(0);
seam.bricks[7] = Block.Blast;
seam.bricks[8] = Block.Glass;
Object.assign(seam.balls[0], {
  x: left(7) + 16,
  y: top(7) + grid.h + radius + 1,
  vx: 0,
  vy: -370,
});
step(seam);
assert.equal(seam.bricks[8], Block.Glass);
const miss = make();
for (let i = 0; i < 3; i++) {
  miss.key("boost");
  Object.assign(miss.balls[0], { x: 33, y: 412, vy: 200 });
  step(miss);
}
assert(miss.over && miss.life === 0);
console.log(
  "Brick Breaker: 1000 seeds, walls, steering, collisions, split, boosts, save, timer and results OK",
);
