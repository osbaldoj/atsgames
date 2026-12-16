import assert from "node:assert/strict";
import { Stack, type Piece } from "./sim";
import { stageCount, stageSeed, remix, grade } from "./plans";

// Independent oracle: compute each supporting interval and the mass
// above it directly from the pieces, without calling the game's solver.
function stable(p: Piece[]) {
  for (let i = 1; i < p.length; i++) {
    const above = p.slice(i);
    const centre =
      above.reduce((v, f) => v + f.x * f.mass, 0) /
      above.reduce((v, f) => v + f.mass, 0);
    for (const x of [p[i - 1], p[i]])
      if (Math.abs(centre - x.x) > x.width / 2 - 0.01) return false;
  }
  return true;
}
let opportunities = 0,
  placements = 0;
const layouts = new Set<string>();
for (let k = 1; k <= stageCount + 1000; k++) {
  const stage = k <= stageCount ? k : remix;
  const s = new Stack(stage === remix ? k : stageSeed(stage), stage);
  const plan = s.plan!;
  const signature = JSON.stringify([plan.kinds, plan.wind, plan.markers]);
  assert(!layouts.has(signature));
  layouts.add(signature);
  while (!s.done) {
    let fired = false;
    for (let n = 0; n < 500; n++) {
      s.step(1 / 60);
      if (n % 11 === 0) {
        const test = {
          x: s.landing,
          width: s.width,
          mass: s.mass,
          kind: s.kind,
        };
        assert.equal(s.stable, stable([...s.pieces, test]));
        opportunities++;
      }
      if (s.ready && Math.abs(s.predicted - s.target) < 0.12) {
        assert(s.stable && s.drop());
        assert(!s.drop());
        fired = true;
        break;
      }
    }
    assert(fired);
    while (s.flight >= 0) s.step(1 / 60);
    assert(!s.failed && s.perfect && stable(s.pieces));
    placements++;
  }
  assert.equal(s.stars, 3);
  assert.equal(grade(plan.minimum - 1, plan, 0), 0);
  assert.equal(grade(plan.floors, plan, 1), 2);
}
const press = new Stack();
assert(press.brake() && !press.brake());
assert(press.drop() && !press.brake());
while (press.flight >= 0) press.step(1 / 60);
assert(press.failed && press.built === 0);
console.log(
  layouts.size,
  "distinct and reachable",
  placements,
  "landings",
  opportunities,
  "independent checks",
);
