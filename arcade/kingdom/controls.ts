import { Realm } from "./sim";
import { missions } from "./maps";
for (const time of [1.2, 1.85, 2.65]) {
  const r = new Realm(missions[0], true, time);
  r.order(1, 4, 2);
  for (let i = 0; i < 1200 && !r.winner; i++) {
    r.step(1 / 60);
    if (i === Math.floor((time + 0.35) * 60)) r.order(1, 2, 0);
  }
  console.log(
    time,
    "seconds, daylight over approach",
    Math.round(0.34 * time * 60),
    "frames, opening",
    r.winner,
    r.elapsed,
  );
}
