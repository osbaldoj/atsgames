import { Stack, margin } from "./sim";
import assert from "node:assert/strict";
// Apply a reaction-time offset to predicted centre crossing, at three tower speeds.
for (const delay of [0.05, 0.1, 0.15])
  console.log(
    "lag ms",
    delay * 1000,
    [0.14, 0.22, 0.3].map((tol) =>
      [0, 8, 16].map((n) => {
        const max = (1.11 + Math.min(1.64, n * 0.085)) * delay;
        return Math.min(100, Math.round((100 * Math.asin(tol / 3.8)) / max));
      }),
    ),
  );
for (let seed = 1; seed <= 30; seed++) {
  const s = new Stack(seed);
  for (let n = 0; n < 100; n++) {
    for (let t = 0; t < 300; t++) {
      s.step(1 / 60);
      if (Math.abs(s.predicted) < 0.15 && s.drop()) break;
    }
    assert(s.flight >= 0);
    while (s.flight >= 0) s.step(1 / 60);
    assert(!s.failed);
  }
  assert(margin(s.pieces).worst > 1);
}
console.log("100 floors × 30 clean");

for (const offset of [1.8, 2.3]) {
  const piece = { x: 0, width: 4.2, kind: 0, mass: 1 };
  const m = margin([piece, { ...piece, x: offset }]);
  assert.equal(m.worst > 0, offset < 2);
}
