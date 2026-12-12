import assert from "node:assert/strict";
import { Race, ready, tune, neutral, type Kind } from "../highway/sim";
async function verify() {
  await ready;
  const results: Record<string, string | number>[] = [];
  const start = performance.now();
  for (const kind of ["cop", "car", "van", "cone", "barrier"] as Kind[])
    for (let i = 0; i < 24; i++) {
      let contact = -1,
        deflection = 0,
        maxSpin = 0,
        recovery = -1,
        minimum = 99;
      const sim = new Race(
        i,
        () => {
          contact = sim.time;
        },
        false,
      );
      const speed = i % 2 ? 65 : 32;
      sim.speed = speed;
      sim.player.setLinvel({ x: 0, y: speed }, true);
      const rear = i % 3 === 0,
        side = i % 3 === 2;
      const actor = sim.spawn(
        kind,
        side ? 1 : ((i % 4) - 1.5) * 0.19,
        side ? 0 : rear ? -7 : 7,
        side ? speed : rear ? speed + 22 : 0,
      );
      if (side) actor.body.setLinvel({ x: -18, y: speed }, true);
      for (let n = 0; n < 135; n++) {
        sim.step(neutral);
        const angle = Math.abs(sim.player.rotation());
        maxSpin = Math.max(maxSpin, Math.abs(sim.player.angvel()));
        deflection = Math.max(deflection, angle);
        minimum = Math.min(sim.speed, minimum);
        if (
          contact > 0 &&
          recovery < 0 &&
          sim.time - contact > 0.1 &&
          angle < 0.04 &&
          Math.abs(sim.player.angvel()) < 0.3 &&
          Math.abs(sim.x) < 0.26 &&
          sim.speed > 10
        )
          recovery = sim.time - contact;
      }
      assert(contact > 0 && actor.hit, kind + i);
      assert(!actor.body.isValid() || Math.abs(actor.body.translation().x) > 3);
      const severity = sim.lastHit;
      for (let n = 0; n < 36; n++)
        sim.step({ ...neutral, move: n === 0 ? 1 : 0 });
      assert(
        sim.x > 3.5 &&
          recovery > 0 &&
          recovery < 1.2 &&
          deflection < 0.8 &&
          sim.speed > 10,
      );
      results.push({
        kind,
        recovery,
        maxSpin,
        minimum,
        severity,
        deflection,
        stuck: sim.stuck,
        steer: sim.x,
      });
      sim.destroy();
    }
  const lane = new Race(1, undefined, false);
  let duration = 0;
  for (let i = 0; i < 80; i++) {
    lane.step({ ...neutral, move: i === 0 ? 1 : 0 });
    if (!duration && lane.x >= tune.width * 0.95) duration = lane.time;
  }
  assert(duration >= 0.35 && duration <= 0.55, "lane " + duration);
  for (let i = 0; i < 120; i++)
    lane.step({
      ...neutral,
      brake: 1,
      move: i % 6 === 0 ? (i % 12 ? -1 : 1) : 0,
    });
  assert(lane.speed < 21);
  for (let i = 0; i < 120; i++) lane.step({ ...neutral, boost: true });
  assert(lane.speed > 48);
  lane.destroy();
  const long = new Race(1701);
  let maxBodies = 0;
  for (let n = 0; n < 36000; n++) {
    long.step({ ...neutral, move: n % 60 === 0 ? Math.sign(Math.sin(n)) : 0 });
    assert(
      Number.isFinite(long.x) &&
        Math.abs(long.x) < 7 &&
        Math.abs(long.player.rotation()) < 1,
    );
    maxBodies = Math.max(maxBodies, long.actors.length);
  }
  assert(maxBodies < 80);
  console.log({
    cases: results.length,
    lane95: duration,
    maxBodies,
    simulatedSeconds: long.time,
    elapsedMs: performance.now() - start,
    ...Object.fromEntries(
      Object.keys(results[0])
        .slice(1)
        .map((k) => [
          k,
          Math.max(...results.map((r) => Number(r[k as keyof typeof r]))),
        ]),
    ),
  });
  long.destroy();
}
verify();
