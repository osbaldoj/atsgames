import assert from "node:assert/strict";
import { Race, ready, neutral, tune, type Signal } from "./sim";
import { cars, available } from "./garage";
async function run() {
  await ready;
  for (const model of [
    ...cars,
    { ...cars[0], name: "loose", grip: 0.58 },
    { ...cars[0], name: "sharp", grip: 1.7 },
  ]) {
    const r = new Race(45, undefined, false);
    r.model = model;
    let lane = 0,
      peak = 0;
    for (let i = 0; i < 60; i++) {
      r.step({ ...neutral, move: i === 0 ? 1 : 0 });
      if (!lane && r.x > 3.7 * 0.95) lane = r.time;
      peak = Math.max(peak, r.player.linvel().x);
    }
    console.log(model.name, lane, peak);
    if (cars.includes(model)) assert(lane >= 0.35 && lane < 0.55);
    r.destroy();
  }
  for (const side of [-1, 1]) {
    for (const [kind, x, signal] of [
      ["car", tune.width, "near"],
      ["van", 2.32, "near"],
      ["van", 1.6, "scrape"],
      ["car", 1.54, "scrape"],
      ["car", 0.35, "hit"],
      ["van", 0.52, "hit"],
      ["barrier", 0.27, "debris"],
      ["cone", 0.35, "debris"],
    ] as const) {
      const events: Signal[] = [];
      const run = new Race(101, (e) => events.push(e), false);
      run.chain = 3;
      run.combo = 4;
      const a = run.spawn(kind, 0, 7, signal === "near" ? 10 : 0);
      a.body.setTranslation({ x: x * side, y: 7 }, true);
      for (let i = 0; i < 90; i++) run.step(neutral);
      assert.deepEqual(events, [signal]);
      assert.equal(run.lastSide, side);
      assert.equal(run.armor, tune.armor - Number(signal === "hit"));
      assert.equal(
        run.chain,
        signal === "near" ? 4 : signal === "debris" ? 3 : 1,
      );
      assert(Math.abs(run.x) < 0.01 && Math.abs(run.player.rotation()) < 0.01);
      assert(run.speed > 30 && !run.recoveries);
      run.destroy();
    }
  }
  const patterns = new Set<string>();
  for (let seed = 1; seed <= 200; seed++) {
    const race = new Race(seed);
    const vehicles = race.actors.filter((a) => a.kind !== "coin");
    const [first, second, third] = vehicles;
    assert.notEqual(second.lane, third.lane);
    assert(
      tune.stagger.some(
        (n) =>
          Math.abs(
            third.body.translation().y - second.body.translation().y - n,
          ) < 0.001,
      ),
    );
    const firstCoin = race.actors.find((a) => a.kind === "coin")!;
    assert.notEqual(first.lane, firstCoin.lane);
    patterns.add(
      vehicles
        .slice(0, 3)
        .map((a) => a.kind + a.lane)
        .join(","),
    );
    race.destroy();
  }
  assert(patterns.size > 8);
  console.log(
    "Both sides, 16 passes and contacts. Opening patterns:",
    patterns.size,
  );
  assert.equal(available(0).length, 1);
  assert.equal(available(1000).length, 3);
  const r = new Race(12, undefined, false);
  r.boost = 0.13;
  for (let i = 0; i < 20; i++) r.step({ ...neutral, boost: i === 0 });
  assert(r.boost > 2);
  r.destroy();
}
run();
