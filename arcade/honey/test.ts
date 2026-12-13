import { Flight, center, tuning } from "./sim";
import assert from "node:assert/strict";
export function simulate(cfg: typeof tuning, lag: number) {
  let near = 0,
    passed = 0,
    collection = 0;
  for (let seed = 1; seed <= 24; seed++) {
    const f = new Flight(seed, undefined, cfg);
    let hold = false;
    for (let i = 0; i < 7800; i++) {
      const previous = hold;
      if (i % lag === 0) {
        const g = f.gates.find((g) => !g.passed)!;
        hold = f.y + f.speed * 0.12 > center(g, f.time);
      }
      f.step(hold, i === 0 || (hold && !previous));
      if (f.life < 3) {
        near++;
        f.life = 3;
      }
      assert(Number.isFinite(f.y) && f.gates.length <= 10);
    }
    passed += f.passed;
    collection += f.honey;
  }
  return { cfg, lag, passed, near, collection };
}
const result = simulate(tuning, 8);
assert.equal(result.near, 0);
console.log(result);
for (const cfg of [
  tuning,
  { speed: 330, drag: 7, pulse: 285 },
  { speed: 390, drag: 6, pulse: 270 },
]) {
  console.log(simulate(cfg, 21));
  const f = new Flight(1, undefined, cfg);
  let min = f.y,
    frames = 0;
  for (let n = 0; n < 28; n++) {
    f.step(false, n === 0);
    if (f.y < min) {
      min = f.y;
      frames = n;
    }
  }
  console.log("tap height", 360 - min, frames);
}

// Follow the optional violet route with an ordinary on/off control signal.
for (let seed = 1; seed <= 24; seed++) {
  const f = new Flight(seed);
  let hold = false;
  while (f.passed < 11 && f.life) {
    const gate = f.gates.find((g) => !g.passed)!;
    const previous = hold;
    if (Math.round(f.time * 60) % 6 === 0)
      hold = f.y + f.speed * 0.09 > center(gate, f.time) + gate.petal + 22;
    f.step(hold, !f.active || (hold && !previous));
  }
  assert.equal(f.life, 3);
  assert.equal(f.petals, 3);
}
