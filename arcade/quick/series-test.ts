import assert from "node:assert/strict";
import { Play as Maze } from "../maze-chaser/game";
import { Play as Pinball } from "../pinball/game";
import { type Stage } from "./series";
import { dirs, random } from "./model";
import scenes from "./scenes.json";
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
void regression();
