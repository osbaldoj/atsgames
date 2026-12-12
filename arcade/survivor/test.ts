import assert from "node:assert/strict";
import { Castaway, tuning, dist, nodes, gates } from "./sim";
export function run(cfg = tuning, stop = 8) {
  let g = new Castaway({}, undefined, cfg);
  let presses = 0,
    stall = 0;
  for (let i = 0; i < 18000 && g.stage < stop; i++) {
    if (g.busy <= 0 && !g.destination) {
      if (g.focus) {
        if (g.bite) {
          g.act();
          presses++;
        }
      } else if (g.goal && g.nearby === g.goal) {
        g.act();
        presses++;
      } else if (g.goal) g.guide();
    }
    const x = g.x,
      z = g.z;
    g.step(0, 0);
    if (g.destination && dist({ x, z }, g) < 0.001) stall++;
    else stall = 0;
    if (stall > 60)
      throw Error(JSON.stringify([g.stage, g.x, g.z, g.goal, g.via, g.nearby]));
    assert(g.passable(g.x, g.z) && g.stock.every((n) => n >= 0));
  }
  if (g.stage !== stop)
    console.log(g.save(), g.nearby, g.goal, g.destination, g.via);
  assert.equal(g.stage, stop);
  assert.deepEqual(new Castaway(g.save()).save(), g.save());
  return { speed: cfg.speed, reach: cfg.reach, presses, time: g.time };
}
for (const cfg of [
  tuning,
  { speed: 3.65, friction: 14, reach: 1.64, regen: 8 },
  { speed: 6, friction: 11, reach: 1.4, regen: 5 },
])
  console.log(run(cfg));
for (let stage = 0; stage < 8; stage++) {
  for (let i = 0; i < 36; i++) {
    const g = new Castaway({ stage });
    for (let f = 0; f < 280; f++) g.step(Math.cos(i), Math.sin(i));
    g.guide();
    for (let f = 0; f < 620 && g.destination; f++) g.step(0, 0);
    assert.equal(g.goal, g.nearby, JSON.stringify([g.save(), g.via, g.goal]));
  }
}
for (const o of nodes.filter((o) => o.kind === 5)) {
  const g = new Castaway({ stage: 7, x: o.x, z: o.z });
  g.act();
  assert.equal(g.discoveries, 1);
}
for (const runs of [0, 1]) {
  const state = { stage: 6, x: 12, z: 4, runs };
  const g = new Castaway(state);
  g.act();
  g.act();
  assert.equal(g.stock[3], 0);
  for (let i = 0; i < 60; i++) g.step(0, 0);
  g.act();
  for (let i = 0; i < 60; i++) g.step(0, 0);
  g.act();
  assert.equal(g.stock[3], 2);
  assert.equal(g.perfect, 1);
}
let paths = 0;
for (let stage = 0; stage < 8; stage++) {
  for (let x = -5; x <= 17; x += 0.75)
    for (let z = -16; z <= 5; z += 0.75) {
      for (const full of [false, true]) {
        const all = full ? 100 : 0;
        const g = new Castaway({
          stage,
          x,
          z,
          mat0: all,
          mat1: all,
          mat2: all,
          mat3: all,
        });
        if (g.x !== x || g.z !== z) continue;
        g.guide();
        const target = g.destination;
        assert(target);
        for (let i = 0; i < 740 && g.destination; i++) g.step(0, 0);
        paths++;
        assert(
          !g.destination && dist(g, target) < 0.67,
          JSON.stringify({ stage, x, z, target, via: g.via, end: [g.x, g.z] }),
        );
      }
    }
}
console.log("Guided paths", paths);
