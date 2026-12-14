import { type Touch, clamp } from "../quick/model";
import {
  colors,
  dot,
  ring,
  line,
  jewel,
  tile,
  hole,
  type Pen,
} from "../quick/art";
import {
  type Ball,
  pos,
  ball,
  dist,
  action,
  control,
  stars,
  meter,
  Stage,
  entry,
} from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  p = ball(52, 327);
  angle = -0.91;
  power = 268;
  strokes = 0;
  flight = 0;
  status = "1 / 5";
  controls = control(
    ["left", "↶"],
    ["boost", this.t("Putt", "Golpe")],
    ["right", "↷"],
  );
  get course() {
    return holes[this.round - 1];
  }
  key(a: string) {
    if (this.flight) return;
    if (a === "left" || a === "right")
      this.angle += a === "left" ? -0.04 : 0.04;
    if (a === "up" || a === "down")
      this.power = clamp(this.power + (a === "up" ? 8 : -8), 110, 360);
    if (action(a)) {
      this.play();
      this.strokes++;
      this.flight = 1;
      this.p.vx = Math.cos(this.angle) * this.power;
      this.p.vy = Math.sin(this.angle) * this.power;
      this.sound(403);
    }
  }
  pointer(k: Touch, x: number, y: number) {
    if (this.flight || k === "cancel" || k === "hover") return;
    this.angle = Math.atan2(y - this.p.y, x - this.p.x);
    this.power = clamp(Math.hypot(x - this.p.x, y - this.p.y) * 1.5, 110, 360);
    if (k === "end") this.key("boost");
  }
  simulate(p: Ball) {
    const [mass, cup] = this.course;
    gravitate(p, mass, 465000, 1 / 120);
    p.vx *= 0.996;
    p.vy *= 0.996;
    if (p.x < 9 || p.x > 351) {
      p.vx *= -0.76;
      p.x = clamp(p.x, 9, 351);
    }
    if (p.y < 9 || p.y > 399) {
      p.vy *= -0.76;
      p.y = clamp(p.y, 9, 399);
    }
    return dist(p, cup) < 17 ? 1 : dist(p, mass) < 23 ? -1 : 0;
  }
  step(dt: number) {
    if (!this.flight) return;
    for (let i = 0; i < 2; i++) {
      const result = this.simulate(this.p);
      if (result || ++this.flight > 375) {
        if (result === 1) {
          this.hit(Math.max(50, 550 - this.strokes * 50), this.p.x, this.p.y);
          if (!this.next(5)) return;
          this.strokes = 0;
        } else if (result < 0) this.hit(0, this.p.x, this.p.y, colors[5]);
        if (result) this.p = ball(52, 327);
        this.flight = 0;
        this.status = this.round + " / 5 · " + this.strokes + " ◆";
        break;
      }
    }
  }
  paint(c: Pen) {
    stars(c, this.time, colors[4]);
    const [mass, cup] = this.course;
    for (let i = 0; i < 3; i++)
      ring(c, mass.x, mass.y, 48 + i * 28, "#ffdda029");
    hole(c, mass.x, mass.y, 22);
    ring(c, cup.x, cup.y, 17, colors[0], 3);
    line(c, cup.x, cup.y, cup.x, cup.y - 31, "#fff");
    tile(c, cup.x, cup.y - 33, 20, 12, colors[1]);
    if (!this.flight) {
      const b = ball(
        this.p.x,
        this.p.y,
        Math.cos(this.angle) * this.power,
        Math.sin(this.angle) * this.power,
      );
      for (let i = 0; i < 148; i++) {
        const hit = this.simulate(b);
        if (i % 6 === 0) dot(c, b.x, b.y, 2.1, "#ffffffe0");
        if (hit) break;
      }
    }
    jewel(c, this.p.x, this.p.y, 8, "#fff");
    meter(c, this.power / 360, 388);
  }
}
import { gravitate } from "../quick/orbit";
export const holes = [
  [pos(176, 203), pos(295, 71)],
  [pos(120, 177), pos(220, 92)],
  [pos(255, 226), pos(304, 150)],
  [pos(182, 301), pos(302, 305)],
  [pos(111, 236), pos(66, 109)],
];
export const create = entry(Play, 1, listing.controls);
