import { mapAt, missions } from "./maps";
import { Realm, isFrame } from "./sim";
import assert from "node:assert/strict";
function battle(id: number, seed: number, timing: number, profile: number) {
  const r = new Realm(mapAt(id, seed));
  const seen = new Set([0]);
  for (const k of seen) for (const j of r.sites[k].links) seen.add(j);
  assert.equal(seen.size, r.sites.length, r.map.name[0]);
  let next = 0.5;
  while (r.elapsed < 180 && !r.winner) {
    if (r.elapsed > next) {
      next += timing;
      r.bot(1, profile);
    }
    r.step(0.1);
  }
  return r.winner === 1 ? Math.round(r.elapsed) : r.winner === 2 ? -1 : 0;
}
for (let i = 0; i < missions.length; i++) {
  const attempts = [1.35, 1.8, 2.4].flatMap((t) =>
    [1, 2].map((p) => battle(i, 1712, t, p)),
  );
  assert(attempts.some((t) => t > 0));
  console.log(i + 1, attempts);
}
console.log(
  "skirmish wins",
  Array.from({ length: 20 }, (_, i) =>
    battle(missions.length, i + 500, 0.9, 1),
  ).filter((t) => t > 0).length,
);

const r = new Realm(mapAt(missions.length, 127), false);
const b = r.bases.findIndex((b) => b.team === 2),
  j = r.sites[b].links[0];
assert(!r.order(1, b, j));
assert(r.order(2, b, j));
assert(isFrame(JSON.parse(JSON.stringify(r.state())), r));
assert(!isFrame({ ...r.state(), waves: [{ from: -1 }] }, r));
console.log("order and snapshot validation OK");
