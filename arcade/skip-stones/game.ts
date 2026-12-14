import { colors, box, dot, line, tile, type Pen } from "../quick/art";
import {
  type Ball,
  ball,
  move,
  action,
  arrow,
  field,
  Stage,
  entry,
} from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  p = ball(78, 278, 189, -326);
  scroll = 0;
  hops = 0;
  boost = false;
  taps = 0;
  spray: Ball[] = [];
  controls = this.main("Skip", "Rebotar");
  status = "0 m";
  key(a: string) {
    if (!action(a)) return;
    if (!this.active) {
      this.play();
      return;
    }
    if (this.taps++) return;
    this.boost = this.p.vy > 0 && this.p.y > 233;
    this.sound(this.boost ? 695 : 170);
  }
  step(dt: number) {
    if (!this.active) return;
    const p = this.p;
    p.vy += 627 * dt;
    p.y += p.vy * dt;
    this.scroll += p.vx * dt;
    this.score = Math.floor(this.scroll / 7);
    if (p.y >= 278 && p.vy > 0) {
      this.hops++;
      p.y = 278;
      p.vy = -p.vy * (this.boost ? 0.95 : 0.68);
      p.vx *= this.boost ? 1.035 : 0.88;
      this.hit(0, 84, 277, colors[2]);
      this.spray = Array.from({ length: 16 }, () =>
        ball(84, 278, this.pick(172) - 110, -this.pick(145)),
      );
      if (-p.vy < 70 || this.hops === 18) this.end(this.hops === 18);
      this.taps = 0;
      this.boost = false;
    }
    for (const b of this.spray) {
      b.vy += 410 * dt;
      move(b, dt);
    }
    this.status = this.score + " m · " + this.hops + " ◆";
  }
  paint(c: Pen) {
    field(c, "#294e85", "#ffd49d");
    dot(c, 245, 141, 46, "#ffe5ae");
    box(c, 0, 181, 360, 227, 0, "#21648c");
    for (let i = 0; i < 62; i++) {
      const y = 184 + i * 3.6,
        x = ((((i * 79 - (this.scroll * i) / 60) % 410) + 410) % 410) - 45;
      line(c, x, y, x + 32, y, "#8fdef866", 2);
    }
    box(c, 0, 232, 360, 49, 5, this.boost ? "#42edbf55" : "#65ceff46");
    line(c, 0, 284, 360, 284, "#bdeefe");
    for (const p of this.spray) if (p.y < 282) dot(c, p.x, p.y, 2, "#fff");
    c.save();
    c.translate(84, this.p.y);
    c.rotate(this.scroll * 0.042);
    tile(c, -17, -7, 34, 14, "#c5cbd3", 7);
    c.restore();
    arrow(c, 40, 259, 0, "#fff");
  }
}

export const create = entry(Play, 2, listing.controls);
