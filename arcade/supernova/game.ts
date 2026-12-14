import { type Touch, clamp, dirs, dx, dy } from "../quick/model";
import { colors, ring, label, halo, jewel, type Pen } from "../quick/art";
import {
  pos,
  ball,
  dist,
  move,
  action,
  stars,
  Stage,
  entry,
} from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  cursor = pos(180, 204);
  points = this.make();
  waves: { x: number; y: number; age: number }[] = [];
  charges = 3;
  target = 12;
  status = "◆◆◆ · 0/12";
  controls = this.main("Ignite", "Detonar");
  make() {
    return Array.from({ length: 46 }, () =>
      ball(
        18 + this.pick(325),
        22 + this.pick(360),
        this.pick(46) - 23,
        this.pick(46) - 23,
      ),
    );
  }
  key(a: string) {
    const d = dirs.indexOf(a);
    if (d >= 0) {
      this.cursor.x = clamp(this.cursor.x + dx[d] * 21, 0, 360);
      this.cursor.y = clamp(this.cursor.y + dy[d] * 21, 0, 408);
    }
    if (action(a) && this.charges) {
      this.play();
      this.charges--;
      this.waves.push({ ...this.cursor, age: 0 });
      this.sound(231);
    }
  }
  pointer(k: Touch, x: number, y: number) {
    if (k === "start") {
      this.cursor = pos(x, y);
      this.key("boost");
    }
  }
  step(dt: number) {
    this.waves = this.waves.filter((w) => (w.age += dt) < 0.91);
    for (let i = this.points.length - 1; i >= 0; i--) {
      const p = this.points[i];
      move(p, dt);
      if (p.x < 9 || p.x > 351) p.vx *= -1;
      if (p.y < 9 || p.y > 399) p.vy *= -1;
      if (this.waves.some((w) => dist(w, p) < this.waveRadius(w.age) + 5)) {
        this.waves.push({ x: p.x, y: p.y, age: 0 });
        this.points.splice(i, 1);
        this.hit(20, p.x, p.y);
      }
    }
    this.status =
      "◆".repeat(this.charges) +
      " · " +
      (46 - this.points.length) +
      "/" +
      this.target;
    if (!this.waves.length) {
      if (this.points.length <= 46 - this.target) {
        if (this.next(5)) {
          this.target += 4;
          this.charges = 3;
          this.points = this.make();
        }
      } else if (!this.charges) this.end();
    }
  }
  waveRadius(age: number) {
    return 53 * Math.sin((age / 0.91) * Math.PI);
  }
  paint(c: Pen) {
    stars(c, this.time, colors[4]);
    for (const w of this.waves) {
      const r = this.waveRadius(w.age);
      halo(c, w.x, w.y, r + 8, "#ffa02ac0");
      ring(c, w.x, w.y, r, "#fff49998", 2);
    }
    for (const p of this.points) {
      halo(c, p.x, p.y, 19, "#ffab3699");
      jewel(c, p.x, p.y, 5, this.accent);
    }
    ring(c, this.cursor.x, this.cursor.y, 18, "#ffffff99");
    label(c, 180, 392, this.t("Cluster ", "Cúmulo ") + this.round, 14);
  }
}

export const create = entry(Play, 3, listing.controls);
