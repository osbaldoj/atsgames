import assert from "node:assert/strict";
import { Circuit, clamp } from "./circuit";
import { Drift, tracks } from "./sim";
const dt = 1 / 60;
for (const p of tracks) {
  const road = new Circuit(p);
  const drive = (assist: number, mode: string, grip = 1) => {
    const r = new Drift(road, grip, assist);
    let peak = 0,
      near = 0;
    for (let i = 0; r.time > 0; i++) {
      assert(i < 5000);
      const bend = road.turn(r.pos, 13);
      // Driver reacts to the approaching curve and catches changes in momentum.
      const target =
        mode === "weave"
          ? Math.cos(i * 0.066) * 3.2
          : clamp(-bend * 4.1, -4, 4);
      const steer =
        mode === "idle"
          ? 0
          : mode === "stick"
            ? 1
            : clamp((target - r.offset) * 0.39 - r.course * 1.23, -1, 1);
      r.step(
        {
          steer,
          brake: 0,
          gas: mode === "idle" ? 0 : 1,
          hand: mode !== "idle" && (mode !== "bend" || Math.abs(bend) > 0.21),
        },
        dt,
      );
      peak = Math.max(peak, r.combo);
      if (r.drifting && r.near) near++;
      assert(Math.abs(r.offset) < p.width);
    }
    return {
      score: r.score,
      hits: r.crashes,
      near,
      peak: +peak.toFixed(2),
      clean: +r.clean.toFixed(1),
    };
  };
  const idle = drive(0.7, "idle"),
    stuck = drive(0.7, "stick"),
    weave = drive(0.7, "weave");
  assert.equal(idle.score, 0);
  assert(stuck.score < weave.score);
  const options = [0, 0.45, 0.7, 0.92].map((assist) => drive(assist, "bend"));
  assert(options[2].score > weave.score && options[2].hits === 0);
  console.log(
    p.name,
    "length",
    road.length,
    "stick",
    stuck.score,
    "weave",
    weave.score,
    "assist",
    options.map((v) => v.score + "/" + v.hits),
    "curve",
    options[2],
  );
}
for (const p of tracks) {
  const road = new Circuit(p);
  let min = Infinity,
    peaks = [],
    count = 0;
  for (let s = 0; s < road.length; s++) {
    const curvature = 1 / Math.abs(road.turn(s, 1));
    min = Math.min(min, curvature);
    if (curvature < p.width + 0.8) peaks.push(s);
    if (Math.abs(road.turn(s, 13)) > 0.235) count++;
  }
  assert(!peaks.length && count > 80);
  console.log(
    p.name,
    Math.round(min * 10) / 10,
    "radius",
    peaks.length,
    peaks.slice(0, 18),
    "apex",
    count,
  );
}
