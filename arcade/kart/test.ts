import { strict as assert } from "node:assert";
import { Race, neutral, type Control } from "./sim";
import { tracks, pilots } from "./content";
import { wrap, clamp } from "../drift/circuit";
const dt = 1 / 60;
function run(
  track: number,
  level: number,
  seed: number,
  strategy: string,
  grip = 1,
) {
  const r = new Race(track, level, seed, seed % 6, false);
  r.course = { ...r.course, grip: r.course.grip * grip };
  const k = r.human,
    n = r.road.length,
    input: Control = { ...neutral(), gas: strategy === "idle" ? 0 : 1 };
  for (let i = 0; !r.ended; i++) {
    assert(i < 18000);
    if (strategy === "guide") {
      const bend = r.road.turn(k.pos, 12),
        s = wrap(k.pos, n) / n,
        [a, b] = r.course.shortcut;
      const target =
        s > a - 0.062 && s < b
          ? 4.7 * r.cutSide
          : 1.38 * Math.sin(k.pos * 0.059);
      input.steer = clamp(
        (target - k.offset) * 0.32 - k.side * 0.045 - bend * 0.68,
        -1,
        1,
      );
      input.drift = Math.abs(bend) > 0.26;
      input.use = k.item !== -1;
    }
    r.step([input], dt);
    assert(Math.abs(k.offset) < r.course.width);
  }
  assert(k.best > 0 && k.lap === 3);
  return {
    rank: k.rank,
    time: +k.finish.toFixed(1),
    hits: k.hits,
    boosts: k.boosts,
    items: k.items,
    used: k.used,
    cuts: k.cuts,
    jumps: k.jumps,
  };
}
for (const [i, t] of tracks.entries()) {
  const guide = run(i, 1, 1701, "guide");
  const line = new Race(i, 0, 1701).road;
  console.log(
    t.name,
    line.length,
    "guide",
    JSON.stringify(guide),
    "grip",
    [0.53, 1, 1.4].map((g) => run(i, 1, 1701, "guide", g).time),
    "idle",
    run(i, 0, 1701, "idle").rank,
    "gas",
    run(i, 0, 1701, "gas").rank,
  );
}
for (let l = 0; l < 3; l++) {
  const list = Array.from({ length: 18 }, (_, k) =>
    run(k % 6, l, 1307 + k, "guide"),
  );
  const mean = (f: keyof (typeof list)[number]) =>
    +(list.reduce((n, k) => n + k[f], 0) / list.length).toFixed(1);
  console.log(
    "level",
    l,
    "rank",
    mean("rank"),
    "boosts",
    mean("boosts"),
    "hits",
    mean("hits"),
    "wins",
    list.filter((k) => k.rank === 1).length,
    "avg time",
    mean("time"),
  );
}

function boostOnRelease(seconds: number) {
  const r = new Race(0, 0, 32);
  r.elapsed = 0;
  r.human.drift = seconds;
  r.human.speed = 20;
  r.step([neutral()], 1 / 60);
  return r.human.boost;
}
assert.equal(boostOnRelease(0.2), 0);
assert(boostOnRelease(1.25) > boostOnRelease(0.8));
