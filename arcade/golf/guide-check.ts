import { Guide } from "./guide";
import { holes, hit, ball, advance, shotLimit } from "./sim";
import { worldEnd, ribbon, medal } from "./round";
import assert from "node:assert/strict";
const g = new Guide(false);
const t = (a: string) => a;
let checked = 0,
  waters = 0,
  cups = 0;
for (const [id, h] of holes.entries()) {
  for (const start of [0, 1.25, 2.5]) {
    for (const angle of [-0.84, -0.3, 0, 0.28, 0.66]) {
      for (const power of [3, 6, 9, 12, 15]) {
        const b = ball(h.start);
        g.show(h, b, angle, power, start);
        hit(b, angle, power);
        let outcome = "unknown";
        for (let n = 1; n <= shotLimit * 60; n++) {
          const result = advance(h, b, start + n / 60);
          if (result === "water" || result === "rest" || result === "cup") {
            outcome = result;
            break;
          }
        }
        assert.equal(g.landing, outcome, "Mismatch at hole " + (id + 1));
        if (g.landing === "unknown") continue;
        if (g.landing === "cup") cups++;
        if (g.landing === "water") waters++;
        checked++;
      }
    }
  }
  assert.equal(worldEnd(id), id % 6 === 5);
}
assert(waters > 0 && cups > 0);
assert.match(ribbon(t, 17, 2, 3, false, true), /Tour complete/);
assert.match(ribbon(t, 0, 1, 3, true, false), /New ball unlocked/);
assert.match(
  medal(
    t,
    holes.reduce((s, h) => s + h.par, 0),
    54,
  ),
  /Par.*54\/54/,
);
console.log({ checked, cups, waters });
