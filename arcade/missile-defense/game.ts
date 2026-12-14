import { type Touch, clamp, dirs, dx, dy } from "../quick/model";
import {
  colors,
  dot,
  ring,
  line,
  label,
  jewel,
  tile,
  type Pen,
} from "../quick/art";
import {
  type Ball,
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
  cursor = pos(180, 164);
  cities = [3, 3, 3];
  rain: Ball[] = [ball(60, 21, 0, 61), ball(210, 54, 8, 63)];
  shields: { x: number; y: number; life: number }[] = [];
  charge = 3;
  wait = 0.9;
  status = "◆ ◆ ◆";
  key(a: string) {
    if (action(a)) this.protect(this.cursor.x, this.cursor.y);
    const d = dirs.indexOf(a);
    if (d >= 0) {
      this.cursor.x = clamp(this.cursor.x + dx[d] * 12, 0, 360);
      this.cursor.y = clamp(this.cursor.y + dy[d] * 12, 0, 350);
    }
  }
  protect(x: number, y: number) {
    if (this.charge < 1) return;
    this.play();
    this.charge--;
    this.shields.push({ x, y, life: 1 });
    this.sound(396);
  }
  pointer(k: Touch, x: number, y: number) {
    if (k === "start") this.protect(x, y);
  }
  step(dt: number, h: number, v: number) {
    this.cursor.x = clamp(this.cursor.x + h * 180 * dt, 0, 360);
    this.cursor.y = clamp(this.cursor.y + v * 180 * dt, 0, 350);
    if (!this.active) return;
    this.charge = Math.min(3, this.charge + dt * 1.7);
    this.status =
      "◆ ".repeat(Math.floor(this.charge)) +
      " · " +
      Math.ceil(60 - this.time) +
      "s";
    if ((this.wait -= dt) <= 0) {
      const alive = [0, 1, 2].filter((i) => this.cities[i]);
      const end = 60 + 120 * alive[this.pick(alive.length)],
        x = 20 + this.pick(320),
        vy = 71 + this.time * 1.6;
      this.rain.push(ball(x, 0, ((end - x) * vy) / 352, vy));
      this.wait = Math.max(0.39, 1.08 - this.time * 0.013);
    }
    this.shields = this.shields.filter((s) => (s.life -= dt) > 0);
    this.rain = this.rain.filter((b) => {
      move(b, dt);
      if (
        this.shields.some(
          (s) => dist(s, b) < 9 + 49 * Math.sin(s.life * Math.PI),
        )
      ) {
        this.hit(50, b.x, b.y);
        return false;
      }
      if (b.y < 352) return true;
      const i = clamp(Math.floor(b.x / 120), 0, 2);
      this.cities[i] = Math.max(0, this.cities[i] - 1);
      this.hit(0, b.x, b.y, colors[1]);
      return false;
    });
    if (!this.cities.some(Boolean) || this.time >= 60)
      this.end(this.cities.some(Boolean));
  }
  paint(c: Pen) {
    stars(c, this.time, colors[4]);
    this.cities.forEach((n, i) => {
      const x = 60 + 120 * i;
      for (let k = -2; k <= 2; k++)
        tile(
          c,
          x + 16 * k - 7,
          353 + Math.abs(k) * 9,
          14,
          55,
          n ? this.accent : "#344260",
        );
      label(c, x, 331, "♥".repeat(n), 15, colors[0]);
    });
    for (const b of this.rain) {
      line(c, b.x, b.y, b.x - b.vx * 0.5, b.y - b.vy * 0.5, colors[1], 4);
      jewel(c, b.x, b.y, 9, colors[1]);
    }
    for (const s of this.shields) {
      const r = 9 + 49 * Math.sin(s.life * Math.PI);
      dot(c, s.x, s.y, r, "#60ffff44");
      ring(c, s.x, s.y, r, colors[0], 3);
    }
    ring(c, this.cursor.x, this.cursor.y, 12, "#fff");
    dot(c, this.cursor.x, this.cursor.y, 3, "#fff");
  }
}

export const create = entry(Play, 2, listing.controls);
