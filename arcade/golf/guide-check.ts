import {
  courses,
  trioV1,
  expert,
  holeNumber,
  personalKey,
  route,
} from "./tours";

import { Guide } from "./guide";
import { holes, hit, ball, advance, shotLimit } from "./sim";
import { worldEnd, ribbon, medal } from "./round";
import assert from "node:assert/strict";
const g = new Guide(false);
const t = (a: string) => a;
let checked = 0,
  waters = 0,
  cups = 0;
for (const [id, h] of courses.entries()) {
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
        assert.equal(g.lights, b.lit);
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

assert.equal(
  new Set(courses.map((_, i) => personalKey(i))).size,
  courses.length,
);
assert.equal(holeNumber(19, route("practice", 19)), 2);
assert.match(
  ribbon(t, 19, 2, 3, false, false, route("practice", 19)),
  /Hole 2/,
);
const cycle = new Set<string>();
for (let day = 20000; day < 21728; day++) {
  const ids = trioV1(day);
  assert.deepEqual(ids, route("trio", 0, day + 1728));
  assert.equal(new Set(ids).size, 3);
  assert(ids.every((id, i) => Math.floor(id / 6) % 3 === i));
  cycle.add(ids.join(","));
}
assert.equal(cycle.size, 1728);
for (const id of expert) {
  const h = courses[id];
  if (h.lantern) {
    const b = ball(h.goal);
    hit(b, 0, 1);
    assert.notEqual(advance(h, b, 0), "cup");
    b.lit = true;
    assert.equal(advance(h, b, 0), "cup");
  }
}
console.log({ trios: cycle.size });
