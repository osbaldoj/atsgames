import { Race, ready, neutral } from "../highway/sim";
import assert from "node:assert/strict";
async function play() {
  await ready;
  for (const pilot of ["idle", "avoid"]) {
    let distance = 0,
      near = 0,
      sirens = 0,
      patrols = 0,
      stuck = 0;
    for (let seed = 1; seed <= 30; seed++) {
      const r = new Race(seed, (s) => {
        if (s === "siren") sirens++;
      });
      let old = false;
      for (let frame = 0; frame < 60 * 90 && r.armor > 0; frame++) {
        const police = r.actors.some((a) => a.kind === "cop" && !a.hit);
        if (police && !old) patrols++;
        old = police;
        const act = { ...neutral };
        if (pilot === "avoid" && frame % 12 === 0) {
          const danger = r.actors.filter((a) => {
            const gap = a.body.translation().y - r.distance;
            return (
              !a.hit &&
              a.kind !== "coin" &&
              gap > -4 &&
              gap < Math.max(18, r.speed - a.speed) * 1.13
            );
          });
          const safe = [0, -1, 1].filter(
            (l) =>
              !(l === r.copLane && (police || r.warning)) &&
              !danger.some((a) => a.lane === l),
          );
          if (!safe.includes(r.lane) && safe.length)
            act.move = Math.sign(safe[0] - r.lane);
        }
        r.step(act);
      }
      distance += r.distance;
      near += r.near;
      stuck += r.recoveries;
      r.destroy();
    }
    console.log({
      pilot,
      meanMetres: Math.round(distance / 30),
      near,
      sirens,
      patrols,
      stuck,
    });
    assert(!stuck);
  }
}
play();
