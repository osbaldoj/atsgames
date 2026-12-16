import "../space-invasion/test";
import "../brick-breaker/test";
import "../block-puzzle/test";
import assert from "node:assert/strict";
import { Play as Snake } from "../snake/game";
import { Play as Fusion } from "../fusion-2048/game";
import { Play as Mines } from "../minesweeper/game";
import { Play as Bricks } from "../brick-breaker/game";
import { Play as Rocks } from "../asteroid-rush/game";
import { Play as Gravity } from "../gravity-flip/game";
import { Play as Orbit } from "../orbit/game";
import { Play as Invaders } from "../space-invasion/game";
import { Play as Hole } from "../singularity/game";
import { Play as Blocks } from "../block-puzzle/game";
import { Play as Falling } from "../falling-blocks/game";
import "../bubble-shooter/test";
import { Play as Bubbles } from "../bubble-shooter/game";
import { Grid, rotate, shapes } from "./shapes";
import { type Round, dirs, random } from "./model";
const ctx = [1701, (en: string) => en, "#55ffff"] as const;
function tick(
  g: Pick<Round, "active" | "time" | "over" | "step">,
  n = 1,
  h = 0,
  v = 0,
) {
  for (let i = 0; i < n && !g.over; i++) {
    if (g.active) g.time += 1 / 60;
    g.step(1 / 60, h, v);
  }
}
const s = new Snake(ctx[0]);
s.key("left");
assert(!s.active);
s.key("right");
tick(s, 60);
assert.equal(s.score, 10);
assert.equal(s.body.length, 6);
tick(s, 100);
assert(s.over);
const wrap = new Snake(ctx[0]);
wrap.key("secondary");
wrap.key("right");
tick(wrap, 130);
assert(!wrap.over);
const portal = new Snake(ctx[0]);
portal.mode = 4;
portal.body = [51, 50, 49];
portal.key("right");
tick(portal);
assert.equal(portal.body[0], 236);
const fusion = new Fusion(...ctx);
fusion.grid.fill(0);
fusion.grid.splice(10, 5, 2, 2, 4, 4, 8);
fusion.key("left");
assert.deepEqual(fusion.grid.slice(10, 13), [4, 8, 8]);
assert.equal(fusion.score, 12);
fusion.grid.fill(0);
fusion.grid.splice(10, 5, 2, 4, 8, 8, 0);
fusion.key("left");
assert.equal(fusion.score, 44);
for (let i = 0; i < 81; i++) {
  const m = new Mines(i, ctx[1], ctx[2]);
  m.dig(i);
  assert.equal(m.grid[i], 0);
  assert.equal(m.grid.filter((v) => v < 0).length, 10);
  m.grid.forEach((v, i) => {
    if (v >= 0) m.dig(i);
  });
  assert(m.over && m.won);
}
const m = new Mines(...ctx);
m.dig(40);
m.dig(m.grid.indexOf(-1));
assert(m.over && !m.won);
const grid = new Grid(3, 3);
grid.cells = [0, 1, 0, 1, 1, 1, 0, 1, 0];
assert.equal(grid.clear(false), 2);
assert(!grid.cells.some(Boolean));
grid.cells = [1, 0, 0, 1, 1, 1, 1, 1, 1];
assert.equal(grid.clear(true), 2);
assert.equal(grid.cells[6], 1);
for (const shape of shapes)
  assert.deepEqual(rotate(rotate(rotate(rotate(shape)))), shape);
const blocks = new Blocks(...ctx);
blocks.key("boost");
assert.equal(blocks.score, 15);
assert.equal(blocks.rack[0], -1);
const falling = new Falling(...ctx);
for (let i = 0; i < 20 && !falling.over; i++) falling.key("boost");
assert(falling.over);
const bubbles = new Bubbles(...ctx);
bubbles.grid.fill(0);
bubbles.grid[0] = bubbles.grid[1] = 1;
bubbles.grid[10] = 2;
bubbles.connect(2);
assert(bubbles.won);
assert.equal(bubbles.score, 50);
const gravity = new Gravity(...ctx);
gravity.key("boost");
tick(gravity, 130);
assert.equal(gravity.score, 25);
tick(gravity, 90);
assert(gravity.over);
const orbit = new Orbit(...ctx);
tick(orbit);
orbit.key("boost");
tick(orbit, 60);
assert.equal(orbit.score, 50);
const bricks = new Bricks(...ctx);
bricks.key("boost");
tick(bricks, 90);
assert(bricks.score > 0);
const waves = new Invaders(...ctx);
waves.key("boost");
tick(waves, 120);
assert(waves.score > 0);
const hole = new Hole(...ctx);
hole.bodies = [{ x: 181, y: 204, vx: 0, vy: 0, r: 7, color: "#fff" }];
hole.key("boost");
tick(hole);
assert(hole.mass > 0);
assert(hole.radius > 12);
for (let i = 1; i <= 20; i++) {
  const rocks = new Rocks(i, ctx[1], ctx[2]);
  rocks.key("boost");
  tick(rocks, 60 * 20);
  assert(rocks.over, "Idle ship survived red zones");
}
const games = [
  class extends Snake {
    constructor(seed: number) {
      super(seed);
    }
  },
  Fusion,
  Mines,
  Bricks,
  Rocks,
  Gravity,
  Orbit,
  Invaders,
  Hole,
  Blocks,
  Falling,
  Bubbles,
];
for (const Model of games)
  for (let seed = 1; seed <= 12; seed++) {
    const simulate = () => {
      const run = new Model(seed, ctx[1], ctx[2]),
        rnd = random(seed);
      for (let k = 0; k < 180 && !run.over; k++) {
        const action = [...dirs, "boost", "secondary"][Math.floor(rnd() * 6)];
        run.key(action);
        tick(
          run,
          15,
          action === "right" ? 1 : action === "left" ? -1 : 0,
          action === "up" ? -1 : action === "down" ? 1 : 0,
        );
      }
      assert(Number.isInteger(run.score) && run.score >= 0);
      const result = { ...run.snapshot(), score: run.score, over: run.over };
      assert(!JSON.stringify(result).includes("null"));
      return result;
    };
    assert.deepEqual(simulate(), simulate());
  }
console.log(
  "Quick Play: 12 rulesets, 81 safe starts, 20 idle ships and 144 deterministic pairs passed",
);
