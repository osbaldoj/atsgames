import assert from "node:assert/strict";
import {
  encode,
  readRun,
  trioRecord,
  latest,
  score,
  all,
  medals,
  collection,
  slots,
  modeOf,
  type Run,
} from "./progress";
import { route, courses } from "./tours";
import { ball } from "./sim";
const s: Record<string, number> = {
  resume: 7,
  stars: 8,
  strokes: 20,
  expertResume: 15,
  expertStars: 31,
  expertStrokes: 42,
};
assert.equal(readRun(s, "classic")?.index, 7);
assert.equal(readRun(s, "masters")?.id, 33);
assert.equal(readRun({ ...s, resume: 50 }, "classic"), undefined);
const day = 20001;
let cases = 0;
for (const slot of slots) {
  const ids = slot === "practice" ? all : route(modeOf(slot), 0, day);
  for (const [n, id] of ids.entries()) {
    const h = courses[id];
    const run: Run = {
      index: slot === "practice" ? 0 : n,
      id,
      day,
      player: +(slot === "duo"),
      strokes: 2,
      stars: [1, 2],
      totals: [2, 3],
      origin: h.start,
      time: 1,
      rolling: true,
      angle: 0.4,
      power: 7,
      b: { ...ball(h.start), vz: -1, lit: !!h.lantern },
      outcome: 0,
      elapsed: 0.2,
      prior: 3,
    };
    Object.assign(s, encode(slot, run));
    assert.deepEqual(readRun(s, slot, day), run);
    ++cases;
  }
}
for (const id of all) assert.equal(readRun(s, "practice", day, id)?.id, id);
assert.equal(readRun(s, "trio", day + 1), undefined);
assert.equal(readRun(s, "classic")?.id, 17);
assert.equal(latest(s), "duo");
assert.equal(readRun({ ...s, duo_active: 0 }, "duo"), undefined);
for (const [d, n] of [
  [day, 1],
  [day, 1],
  [day + 1, 2],
  [day + 3, 1],
]) {
  Object.assign(s, trioRecord(s, d, 8, true));
  assert.equal(s.golfStreak, n);
}
for (const i of all) s[i < 18 ? "hole" + i : "expertHole" + (i - 18)] = 1;
assert.equal(score(s, all), 108);
assert(medals(s).every(Boolean));
assert(collection(s, (en) => en).every((b) => b.unlocked));
console.log(
  cases,
  "saved positions, independent practice, legacy, expiry, streaks and unlocks OK",
);
