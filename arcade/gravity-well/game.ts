import { type Touch, clamp, dirs, dx, dy } from "../quick/model";
import {
  colors,
  dot,
  ring,
  label,
  halo,
  jewel,
  ship,
  type Pen,
} from "../quick/art";
import {
  pos,
  ball,
  dist,
  action,
  stars,
  Stage,
  entry,
} from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  mass = pos(180, 276);
  p = this.launch();
  target = this.destination();
  flying = false;
  attempt = 0;
  status = "1 / 5";
  controls = this.main("Launch", "Lanzar");
  launch() {
    return ball(19, 204, 175, 0);
  }
  destination() {
    const p = this.launch(),
      well = solutions[this.round - 1];
    for (let i = 0; i < 192; i++) gravitate(p, well, gravity, 1 / 120);
    return pos(p.x, p.y);
  }
  key(a: string) {
    if (this.flying) return;
    const d = dirs.indexOf(a);
    if (d >= 0) this.place(this.mass.x + dx[d] * 7, this.mass.y + dy[d] * 7);
    if (action(a)) {
      this.play();
      this.flying = true;
      this.attempt++;
      this.sound(364);
    }
  }
  place(x: number, y: number) {
    this.mass = pos(clamp(x, 55, 273), clamp(y, 43, 365));
  }
  pointer(k: Touch, x: number, y: number) {
    if (!this.flying && (k === "move" || k === "start")) this.place(x, y);
  }
  tick = 0;
  step(dt: number) {
    if (!this.flying) return;
    for (let i = 0; i < 2; i++) {
      gravitate(this.p, this.mass, gravity, dt / 2);
      const win = dist(this.p, this.target) < 19;
      if (
        win ||
        dist(this.p, this.mass) < 20 ||
        ++this.tick >= 300 ||
        this.p.x > 360 ||
        this.p.y < 0 ||
        this.p.y > 408
      ) {
        if (win) {
          this.hit(Math.max(100, 600 - 50 * this.attempt), this.p.x, this.p.y);
          if (this.next(5)) {
            this.target = this.destination();
            this.attempt = 0;
            this.status = this.round + " / 5";
          }
        } else this.hit(0, this.p.x, this.p.y, colors[5]);
        this.tick = 0;
        this.p = this.launch();
        this.flying = false;
        break;
      }
    }
  }
  paint(c: Pen) {
    stars(c, this.time, this.accent);
    const { x, y } = this.mass;
    halo(c, x, y, 79, this.accent + "96");
    ring(c, x, y, 49, this.accent + "50");
    jewel(c, x, y, 22, this.accent);
    if (!this.flying) {
      const p = this.launch();
      for (let j = 0; j < 171; j++) {
        gravitate(p, this.mass, gravity, 1 / 120);
        if (j % 7 === 0) dot(c, p.x, p.y, 2, "#fffc");
        if (dist(p, this.mass) < 20) break;
      }
    }
    for (let i = 0; i < 3; i++)
      ring(
        c,
        this.target.x,
        this.target.y,
        18 + i * 5,
        colors[0] + ["ff", "88", "55"][i],
        2,
      );
    ship(
      c,
      this.p.x,
      this.p.y,
      Math.atan2(this.p.vy, this.p.vx) + Math.PI / 2,
      0.8,
    );
    label(c, 180, 389, this.t("Launches ", "Lanzamientos ") + this.attempt, 14);
  }
}
import { gravitate } from "../quick/orbit";
export const solutions = [
  pos(190, 143),
  pos(135, 271),
  pos(203, 286),
  pos(111, 115),
  pos(171, 154),
];
const gravity = 390000;
export const create = entry(Play, 2, listing.controls);
