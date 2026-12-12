import { turnRate, shotPower, ball, advance, holes, hit } from "./sim";
import assert from "node:assert/strict";
for (const max of [1.5, 1.88, 2.4]) {
  let theta = 0,
    half = 0;
  for (let f = 1; f <= 180; f++) {
    theta += turnRate(f / 60, max) / 60;
    if (f === 4) half = (theta * 180) / Math.PI;
    if (theta >= Math.PI / 2) {
      console.log({ max, tapDegrees: half, to90: f / 60 });
      break;
    }
  }
}
assert.equal(shotPower(4, 130), 0);
for (const h of holes) {
  const b = ball(h.start);
  hit(b, 0.11, 11);
  const preview = { ...b };
  for (let i = 0; i < 110; i++) {
    const a = advance(h, b, i / 60),
      p = advance(h, preview, i / 60);
    assert.equal(a, p);
    assert.deepEqual(b, preview);
    if (a === "water" || a === "cup" || a === "rest") break;
  }
}
