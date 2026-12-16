import { intensity, trafficSpeed, escalation } from "./progression";
import {
  district,
  districts,
  scenery,
  span,
  segment,
  routeSize,
} from "./districts";
import {
  active,
  catalog,
  cost,
  design,
  goals,
  quote,
  slots,
  stock,
  type Part,
} from "./custom";
import assert from "node:assert/strict";
import { Race, ready, neutral, tune, pursuit, type Signal } from "./sim";
import { chase } from "./interceptor";
import { cars, available } from "./garage";
async function run() {
  await ready;
  testPursuit();
  testEscalation();
  testHearts();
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
      const loss = signal === "hit" ? 1 : signal === "scrape" ? 0.5 : 0;
      assert.equal(run.armor, tune.armor - loss);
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
// A clear stretch keeps the normal patrol controller and Rapier timestep,
// but excludes generated traffic from the collision fixtures below.
function highway(distance = 900) {
  const events: Signal[] = [];
  const race = new Race(1701, (signal) => events.push(signal), false);
  race.auto = true;
  race.distance = distance;
  race.speed = race.cruise;
  race.player.setTranslation({ x: 0, y: distance }, true);
  race.player.setLinvel({ x: 0, y: race.speed }, true);
  race.next = distance + 480;
  return { race, events };
}
function testPursuit() {
  for (const model of cars)
    for (const distance of [350, 4600]) {
      const { race, events } = highway(distance);
      race.model = model;
      const cop = race.spawn(
        "cop",
        0,
        distance - pursuit.spawnGap,
        race.patrolSpeed,
      );
      for (let i = 0; i < 150; i++) {
        race.step({ ...neutral, boost: i === 0 });
        if (i >= 40 && cop.body.isValid())
          assert(cop.body.linvel().y < race.speed);
      }
      assert.equal(race.armor, tune.armor);
      assert.equal(events.filter((x) => x === "escape").length, 1, model.name);
      race.destroy();
    }
  {
    const { race, events } = highway();
    const car = race.spawn("car", 1, race.distance + 20, 10);
    const van = race.spawn("van", 1, race.distance + 14, 19);
    const cop = race.spawn("cop", 1, race.distance - 8, race.patrolSpeed);
    for (let i = 0; i < 50; i++) race.step(neutral);
    assert(car.wreck && van.wreck && cop.wreck);
    assert(car.hitAt === van.hitAt && van.hitAt < cop.hitAt);
    assert(cop.body.linvel().y < van.body.linvel().y);
    assert.deepEqual(events, ["pileup", "patrolCrash"]);
    race.destroy();
  }
  // Regression for a patrol accelerating a queue of five faster than nitro.
  {
    const { race, events } = highway();
    const cop = race.spawn("cop", 1, race.distance - pursuit.spawnGap, 57);
    const cars = [-10, -4, 2, 8, 14].map((y) =>
      race.spawn("car", 1, race.distance + y, 14),
    );
    for (let i = 0; i < 210; i++) {
      race.step({ ...neutral, boost: i === 38 });
      for (const c of cars)
        if (c.body.isValid()) assert(c.body.linvel().y <= 14.01);
      if (cop.wreck && cop.body.isValid())
        assert(cop.body.linvel().y <= pursuit.wreckSpeed);
    }
    assert(cop.wreck && cars[0].wreck);
    assert(cars.slice(1).every((c) => !c.wreck));
    assert.equal(events.filter((x) => x === "patrolCrash").length, 1);
    assert.equal(race.armor, tune.armor);
    race.destroy();
  }
  for (const kind of ["car", "van"] as const)
    for (const move of [-1, 1]) {
      for (const late of [true, false]) {
        const { race, events } = highway();
        const cop = race.spawn("cop", 0, race.distance - 11, race.patrolSpeed);
        const vehicle = race.spawn(
          kind,
          0,
          race.distance + (late ? 16 : 34),
          14,
        );
        for (let i = 0; i < 155; i++)
          race.step({ ...neutral, move: i === 0 ? move : 0 });
        assert.equal(cop.wreck, late);
        assert.equal(vehicle.wreck, late);
        if (!late) {
          assert(cop.body.isValid() && !cop.hit);
          assert.equal(cop.lane, move);
          assert(Math.abs(cop.body.translation().x - race.x) < 0.05);
          assert(
            Math.abs(
              race.distance - cop.body.translation().y - chase.followingGap,
            ) < 0.35,
          );
        }
        assert.equal(race.armor, tune.armor);
        assert(!events.includes("escape"));
        assert.equal(
          events.filter((x) => x === "outfoxed").length,
          Number(late),
        );
        assert.equal(events.filter((x) => x === "patrolCrash").length, 0);
        if (late) assert(!cop.body.isValid() && !vehicle.body.isValid());
        race.destroy();
      }
    }
  {
    const { race, events } = highway();
    const van = race.spawn("van", 1, race.distance + 12, 9);
    const car = race.spawn("car", 1, race.distance + 4, 16);
    for (let i = 0; i < 55; i++) race.step(neutral);
    assert(van.wreck && car.wreck && events.includes("pileup"));
    assert(
      van.body.translation().y < race.distance &&
        car.body.translation().y < race.distance,
    );
    assert.equal(race.armor, tune.armor);
    race.destroy();
  }
  {
    const { race, events } = highway();
    race.spawn("cop", 0, race.distance - pursuit.spawnGap, race.patrolSpeed);
    for (let i = 0; i < 145; i++) race.step(neutral);
    assert.equal(race.armor, tune.armor);
    assert(race.chaser && !race.chaser.passed);
    for (let i = 0; i < 160; i++) race.step(neutral);
    assert.equal(race.armor, tune.armor - 1);
    assert.deepEqual(events, ["hit"]);
    race.destroy();
  }
  // A visible obstacle on the passing line sends the patrol back to
  // the clear lane behind the player instead of a free crash bonus.
  for (const side of [-1, 1]) {
    const { race, events } = highway();
    const cop = race.spawn("cop", side, race.distance - 17, race.patrolSpeed);
    const car = race.spawn("car", side, race.distance + 17, 14);
    for (let i = 0; i < 128; i++) race.step(neutral);
    assert(!car.hit && !cop.hit && !events.includes("patrolCrash"));
    assert.equal(cop.lane, 0);
    assert.equal(cop.interceptor?.phase, "follow");
    race.destroy();
  }
  // Commit to the threatened lane, so the player has a fair chance to counter.
  for (const side of [-1, 1])
    for (const brake of [0, 1])
      for (const evade of [false, true]) {
        const { race, events } = highway();
        const cop = race.spawn(
          "cop",
          side,
          race.distance - pursuit.spawnGap,
          race.patrolSpeed,
        );
        let warning = 0,
          cut = 0,
          lead = -Infinity;
        for (let i = 0; i < 400; i++) {
          const ai = cop.interceptor!;
          let move = 0;
          if (ai.phase === "signal" && !warning) {
            warning = race.time;
            if (evade) move = -side;
          }
          if (ai.phase === "cut" && !cut) cut = race.time;
          race.step({ ...neutral, brake, move });
          if (!cop.hit && cop.body.isValid())
            lead = Math.max(lead, cop.body.translation().y - race.distance);
          if (cop.hit || cop.passed) break;
        }
        assert(warning > 0 && cut - warning >= chase.warning - tune.dt);
        assert(lead > 0 && lead < 3);
        assert.equal(cop.hit, !evade);
        assert.equal(race.armor, tune.armor - (evade ? 0 : 0.5));
        assert.equal(
          events.filter((s) => s === "scrape").length,
          Number(!evade),
        );
        assert.equal(
          events.filter((s) => s === "escape").length,
          Number(evade),
        );
        race.destroy();
      }
  {
    const { race } = highway();
    const cop = race.spawn("cop", 0, race.distance - 6, race.patrolSpeed);
    for (let i = 0; i < 110; i++) {
      race.step({ ...neutral, move: i === 0 ? 1 : i === 23 ? -1 : 0 });
      if (i < 33) assert(Math.abs(cop.body.translation().x) < 0.01);
      if (i === 55) assert(cop.body.translation().x > 3);
    }
    assert(Math.abs(cop.body.translation().x) < 0.1);
    race.destroy();
  }
  for (const model of cars) {
    const { race, events } = highway(4600);
    race.model = model;
    const cop = race.spawn(
      "cop",
      0,
      race.distance - chase.followingGap,
      race.patrolSpeed,
    );
    for (let i = 0; i < 430; i++) {
      race.step({
        ...neutral,
        boost: cop.interceptor!.phase === "press" && race.charge >= 50,
      });
      if (cop.passed || cop.hit) break;
    }
    assert.deepEqual(events, ["nitro", "escape"], model.name);
    assert.equal(race.armor, tune.armor);
    race.destroy();
  }
  for (const distance of [350, 4600])
    for (const lane of [-1, 1])
      for (const action of ["brake", "nitro"]) {
        const { race, events } = highway(distance);
        race.lane = lane;
        race.player.setTranslation({ x: lane * tune.width, y: distance }, true);
        const cop = race.spawn(
          "cop",
          0,
          distance - pursuit.spawnGap,
          race.patrolSpeed,
        );
        let cue = 0;
        for (let i = 0; i < 550; i++) {
          if (!cue && cop.interceptor!.phase === "signal") cue = race.time;
          const react = cue > 0 && race.time - cue >= 0.25;
          race.step({
            ...neutral,
            brake: react && action === "brake" ? 1 : 0,
            boost: react && action === "nitro" && race.charge >= 50,
          });
          if (cop.passed || cop.hit) break;
        }
        assert(
          cue && !cop.hit && events.includes("escape"),
          [distance, lane, action, events].join(" "),
        );
        race.destroy();
      }
  console.log(
    "Patrol: nitro, convoy, civilian braking, late vs early swerves and direct contact OK",
  );
}

// Successive collisions outside the grace period, including overkill
// when the last half-heart is lost to a full impact.
function testHearts() {
  for (const hits of ["ssssss", "hhh", "shsh", "shhs", "shhh"]) {
    const events: Signal[] = [];
    const race = new Race(101, (s) => events.push(s), false);
    let expected = 3;
    assert.equal(race.armor, expected);
    for (const kind of hits) {
      const side = kind === "s";
      const car = race.spawn("car", 0, race.distance, 0);
      car.body.setTranslation(
        { x: race.x + (side ? 1.54 : 0), y: race.distance },
        true,
      );
      race.contact(car);
      expected = Math.max(0, expected - (side ? 0.5 : 1));
      assert.equal(race.armor, expected);
      assert.equal(events.pop(), side ? "scrape" : "hit");
      assert(race.shield > 0);
      race.contact(car);
      race.contact(race.spawn("van", 0, race.distance, 0));
      assert.equal(race.armor, expected);
      assert.equal(events.length, 0);
      if (expected > 0)
        for (let i = 0; i <= tune.shield / tune.dt; i++) race.step(neutral);
    }
    assert.equal(race.armor, 0);
    race.destroy();
  }
}
run();

// Old profiles, saved designs and purchases all share the same numeric profile.
function testGarage() {
  const save: Record<string, number> = {
    coins: 25,
    car: 2,
    paint: 5,
    closeCalls: 5,
    distance: 1000,
  };
  assert.equal(design(save, 2).paint, 5);
  assert.equal(quote(save, 3, 0, stock(3)).update, null);
  assert.equal(quote(save, 2, 0, stock(2), true).update, null);
  assert.equal(quote(save, 2, slots, stock(2)).update, null);
  assert.equal(quote(save, 2, 0, { ...stock(2), paint: 999 }).update, null);
  const custom = { ...stock(2), paint: 8, finish: 1 };
  const price = quote(save, 2, 1, custom);
  assert.equal(price.total, 22);
  assert.equal(save.coins, 25);
  Object.assign(save, price.update);
  assert.equal(save.coins, 3);
  assert.equal(active(save, 2), 1);
  assert.deepEqual(design(save, 2), custom);
  assert.equal(quote(save, 0, 2, custom).total, 0);
  assert.equal(quote(save, 2, 0, { ...custom, wheel: 1 }).update, null);
  assert.equal(quote(save, 2, 0, { ...custom, wing: 3 }).update, null);
  for (const part of Object.keys(catalog) as Part[])
    catalog[part].forEach(({ goal }, i) => {
      if (!goal) return;
      const key = goal === "mastery" ? "mastery_2" : goal;
      const target = goals[goal][0];
      assert.equal(cost({ [key]: target - 1 }, 2, part, i), Infinity);
      assert.equal(cost({ [key]: target }, 2, part, i), 0);
      if (goal === "mastery")
        assert.equal(cost({ [key]: target }, 1, part, i), Infinity);
    });
  for (const [id, car] of cars.entries()) {
    assert.equal(available(car.record).length, id + 1);
    const data: Record<string, number> = { distance: car.record };
    for (let slot = 0; slot < slots; slot++)
      Object.assign(
        data,
        quote(data, id, slot, { ...stock(id), paint: slot }).update,
      );
    for (let slot = 0; slot < slots; slot++)
      assert.equal(design(data, id, slot).paint, slot);
  }
}
testGarage();
function testEscalation() {
  const { opening, backup, peak } = escalation;
  assert.deepEqual([intensity(opening), intensity(peak)], [0, 1]);
  assert.deepEqual([trafficSpeed(0, 0), trafficSpeed(0, 1)], [12, 16]);
  assert.deepEqual([trafficSpeed(1, 0), trafficSpeed(1, 1)], [8, 26]);
  const seen = new Set<number>();
  for (let i = 0; i < routeSize; i++) {
    const id = district(i * segment);
    seen.add(id);
    assert.equal(id, district((i + routeSize) * segment));
    assert.equal(id, Math.floor(scenery(i) / span));
  }
  assert.equal(seen.size, districts.length);
  for (const lane of [-1, 0, 1]) {
    for (const start of [opening, backup, peak]) {
      const { race } = highway(6100);
      race.time = start;
      race.patrol = 0;
      race.lane = lane;
      race.player.setTranslation(
        { x: lane * tune.width, y: race.distance },
        true,
      );
      race.step(neutral);
      const announced = race.backupLane;
      for (let i = 0; i < 180 && !race.chaser; i++) race.step(neutral);
      const cops = race.actors.filter((a) => a.kind === "cop");
      assert.equal(cops.length, start >= backup ? 2 : 1);
      assert.equal(cops[0].lane, lane);
      assert.equal(cops[1]?.lane, announced);
      if (cops[1]) assert.equal(Math.abs(lane - cops[1].lane), 1);
      race.destroy();
    }
  }
  // The second car must wait for the adjacent lane to clear.
  {
    const { race } = highway(6000);
    race.time = backup;
    race.warning = tune.dt;
    race.backupLane = 1;
    race.spawn("van", 1, race.distance - pursuit.spawnGap, 12);
    race.step(neutral);
    assert(!race.chaser && race.warning > 0 && race.waitingForGap);
    for (let i = 0; i < 60; i++) race.step(neutral);
    assert.equal(race.actors.filter((a) => a.kind === "cop").length, 2);
    assert(!race.waitingForGap);
    race.destroy();
  }
  // A driver who reacts to the flanker can outrun both cars on nitro.
  for (const model of cars)
    for (const side of [-1, 1]) {
      const { race, events } = highway(6200);
      race.time = peak;
      race.model = model;
      race.patrol = 20;
      race.charge = 90;
      race.spawn("cop", 0, race.distance - pursuit.spawnGap, race.patrolSpeed);
      const other = race.spawn(
        "cop",
        side,
        race.distance - pursuit.spawnGap,
        race.patrolSpeed,
      );
      let cue = 0;
      for (let i = 0; i < 360 && race.chaser; i++) {
        if (!cue && other.interceptor!.phase === "signal") {
          cue = race.time;
          assert.equal(race.threat, other);
        }
        race.step({
          ...neutral,
          boost: cue > 0 && race.time - cue >= 0.4 && race.charge >= 50,
        });
      }
      assert.equal(race.armor, 3, model.name);
      assert.equal(
        events.filter((k) => k === "escape").length,
        2,
        model.name + " " + events,
      );
      race.destroy();
    }
}
