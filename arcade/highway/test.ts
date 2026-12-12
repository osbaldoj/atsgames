import assert from "node:assert/strict";
import { Race, ready, neutral } from "./sim";
import { cars, available } from "./garage";
async function run() {
  await ready;
  for (const model of [
    ...cars,
    { ...cars[0], name: "loose", grip: 0.58 },
    { ...cars[0], name: "sharp", grip: 1.7 },
  ]) {
    const r = new Race(45, undefined, false);
    r.model = model;
    let lane = 0,
      peak = 0;
    for (let i = 0; i < 60; i++) {
      r.step({ ...neutral, move: i === 0 ? 1 : 0 });
      if (!lane && r.x > 3.7 * 0.95) lane = r.time;
      peak = Math.max(peak, r.player.linvel().x);
    }
    console.log(model.name, lane, peak);
    if (cars.includes(model)) assert(lane >= 0.35 && lane < 0.55);
    r.destroy();
  }
  assert.equal(available(0).length, 1);
  assert.equal(available(1000).length, 3);
  const r = new Race(12, undefined, false);
  r.boost = 0.13;
  for (let i = 0; i < 20; i++) r.step({ ...neutral, boost: i === 0 });
  assert(r.boost > 2);
  r.destroy();
}
run();
