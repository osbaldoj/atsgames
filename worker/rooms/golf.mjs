// Replay with the same fixed tick as the browser. Never trust a claimed hole or turn.
import { holes, advance, hit, ball } from "../../arcade/golf/sim.ts";
export class Referee {
  player = 0;
  index = 0;
  count = 0;
  origin = holes[0].start;
  totals = [0, 0];
  next = 0;
  shot(seat, d, now) {
    const h = holes[this.index];
    if (
      !h ||
      seat !== this.player ||
      d.player !== seat ||
      d.index !== this.index ||
      now < this.next
    )
      return;
    if (
      ![d.angle, d.time, d.power].every(Number.isFinite) ||
      d.power < 0.6 ||
      d.power > 15 ||
      Math.abs(d.angle) > 10000 ||
      d.time < 0 ||
      d.time > 86400
    )
      return;
    const b = ball(this.origin);
    hit(b, d.angle, d.power);
    this.count++;
    this.totals[seat]++;
    let time = d.time;
    for (let j = 1; j <= 482; j++) {
      time += 1 / 60;
      const result = advance(h, b, time);
      const done = result === "cup";
      if (
        !done &&
        result !== "rest" &&
        result !== "water" &&
        time - d.time <= 8
      )
        continue;
      this.next = now + Math.max(0, (j * 1000) / 60 - 180);
      if (done || this.count >= 9) {
        this.count = 0;
        this.player = 1 - seat;
        if (!this.player) this.index++;
        this.origin = holes[this.index]?.start;
      } else if (result === "rest") this.origin = [b.x, b.z];
      break;
    }
    return {
      type: "shot",
      player: seat,
      index: d.index,
      angle: d.angle,
      time: d.time,
      power: d.power,
    };
  }
}
