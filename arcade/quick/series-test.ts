import assert from "node:assert/strict";
import { Play as Maze } from "../maze-chaser/game";
import { Play as Pinball } from "../pinball/game";
import { type Stage } from "./series";
import { dirs, random } from "./model";
import scenes from "./scenes.json";
import { Play as Water } from "../water-sort/game";
import { Play as Balls } from "../ball-sort/game";
import { Play as Flow } from "../flow-lines/game";
import { Play as Nonogram, images } from "../nonogram/game";
import { Play as Lights } from "../lights-out/game";
import { Play as Trace } from "../one-line/game";
import { Play as Unblock } from "../unblock/game";
import { Play as Parking } from "../parking-jam/game";
import { total, Play as Lane } from "../bowling/game";
import { Play as Hockey } from "../air-hockey/game";
import { Play as Signal, signals } from "../last-signal/game";
import { Play as Probe, solutions } from "../gravity-well/game";
import { Play as Golf } from "../black-hole-golf/game";
const setup = [1701, (en: string) => en, "#ffaa66"] as const;
const maze = new Maze(...setup);
for (const code of "RRLLDDDDDDDDRRRRRRLLLLUURUURRUURUURR") {
  assert(!maze.over);
  maze.key(dirs["RDLU".indexOf(code)]);
}
assert(maze.won && maze.score === 800);
const pin = new Pinball(...setup);
pin.key("boost");
for (let i = 0; i < 1800 && pin.active; i++) pin.step(1 / 60);
assert.equal(pin.balls, 2);
function advance(run: Stage, ticks: number, h = 0, v = 0) {
  for (let i = 0; i < ticks && !run.over; i++) {
    if (run.active) run.time += 1 / 60;
    run.step(1 / 60, h, v);
  }
}
async function regression() {
  for (const [id, actions] of Object.entries(scenes)) {
    const { Play } = await import("../" + id + "/game");
    const test = (seed: number) => {
      const run: Stage = new Play(seed, setup[1], setup[2]),
        rng = random(seed);
      for (const a of actions) {
        if (run.over) break;
        if (typeof a === "string")
          run.key(
            a
              .replace("Arrow", "")
              .toLowerCase()
              .replace("space", "boost")
              .replace("keyx", "secondary"),
          );
        else if (typeof a === "number") advance(run, Math.round(a * 0.06));
        else if (Array.isArray(a)) {
          run.pointer("start", a[0], a[1]);
          if (a.length === 4) run.pointer("move", a[2], a[3]);
          run.pointer("end", a.at(-2)!, a.at(-1)!);
        }
        advance(run, 4);
      }
      for (let j = 0; j < 160 && !run.over; j++) {
        const k = Math.floor(rng() * 6);
        run.key([...dirs, "boost", "secondary"][k]);
        advance(
          run,
          17,
          k === 0 ? 1 : k === 2 ? -1 : 0,
          k === 1 ? 1 : k === 3 ? -1 : 0,
        );
      }
      assert(Number.isInteger(run.score) && run.score >= 0, id);
      return JSON.stringify(run, (_, value) => {
        if (typeof value === "number") assert(Number.isFinite(value), id);
        return value instanceof Set ? [...value] : value;
      });
    };
    for (let i = 1; i <= 8; i++) assert.equal(test(i), test(i), id);
  }
  console.log("Verified replay pairs for", Object.keys(scenes).length, "games");
}
const water = new Water(...setup),
  balls = new Balls(...setup);
for (const i of "0314132024" +
  "04151421253013" +
  "051615212632134024" +
  "0617162127321341245015")
  water.choose(+i);
assert(water.won);
for (const i of "030410131401010320041220200101200324" +
  "0405201214150101202024253213253131030332303002340202" +
  "0506302312151601013030232325263232323543143641410404434040032403032424" +
  "06074034231216170101404034342323262732323236434343245715242451510505525050023502023535")
  balls.choose(+i);
assert(balls.won);
const flow = new Flow(...setup),
  lights = new Lights(...setup),
  trace = new Trace(...setup),
  pic = new Nonogram(...setup);
for (let i = 0; i < 6; i++) {
  for (const n of flow.solution.flat()) flow.choose(n);
  for (const n of lights.solution) lights.choose(n);
  if (!trace.over) for (const n of trace.edges) trace.choose(n);
  images[i]
    .join("")
    .split("")
    .forEach((v, k) => {
      if (+v) pic.choose(k);
    });
}
assert(flow.won && lights.won && trace.won && pic.won);
const slide = new Unblock(...setup);
for (const cells of [
  [9, 27, 12, 17],
  [26, 24, 9, 33, 16, 4, 13, 17],
  [19, 22, 2, 32, 10, 4, 17, 35, 12, 17],
]) {
  for (const i of cells) slide.choose(i);
}
assert(slide.won);
for (let seed = 0; seed < 30; seed++) {
  const lot = new Parking(seed, setup[1], setup[2]);
  for (let j = 0; j < 180 && !lot.won; j++) {
    const i = lot.cars.findIndex((d, i) => d >= 0 && lot.clear(i, d));
    assert(i >= 0);
    lot.choose(i);
  }
  assert(lot.won);
}
const frames = (frame: number[], last: number[]) =>
  Array.from({ length: 10 }, (_, i) => (i === 9 ? last : frame));
assert.equal(total(frames([10], [10, 10, 10])), 300);
assert.equal(total(frames([5, 5], [5, 5, 5])), 150);
assert.equal(total(frames([7, 1], [8, 0])), 80);
const lane = new Lane(...setup);
for (let i = 0; i < 21 && !lane.over; i++) {
  lane.key("boost");
  advance(lane, 100);
}
assert(lane.over && lane.marks.length === 10 && lane.score <= 300);
const hockey = new Hockey(...setup);
hockey.key("boost");
for (let i = 0; i < 5; i++) {
  hockey.p = { x: 180, y: 12, vx: 0, vy: -360 };
  advance(hockey, 2);
}
assert(hockey.won && hockey.score === 500);
const light = new Signal(...setup);
light.startMode("friend");
for (const s of signals) {
  for (const [id, orientation] of s.nodes)
    if (light.mirrors.get(id) !== orientation) light.choose(id);
  assert(light.award > 0);
  advance(light, 155);
  if (!light.over) light.key("boost");
}
assert(light.won && light.score === 2100);
const probe = new Probe(...setup);
for (const p of solutions) {
  probe.place(p.x, p.y);
  probe.key("boost");
  advance(probe, 155);
}
assert(probe.won);
const golf = new Golf(...setup);
let previous = 0;
for (const ticks of [-4, -34, 4, 24, -30]) {
  const n = ticks - previous;
  for (let i = 0; i < Math.abs(n); i++) golf.key(n < 0 ? "left" : "right");
  golf.key("boost");
  advance(golf, 200);
  previous = ticks;
}
assert(golf.won);
void regression();
