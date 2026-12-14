import { type Touch, clamp } from "../quick/model";
import {
  colors,
  dot,
  ring,
  line,
  label,
  halo,
  jewel,
  type Pen,
} from "../quick/art";
import {
  pos,
  ball,
  polar,
  move,
  bounce,
  bumper,
  action,
  control,
  arrow,
  field,
  Stage,
  entry,
} from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  p = ball(331, 335);
  balls = 3;
  mult = 1;
  lit = new Set<number>();
  flips = [0, 0];
  pushed = [0, 0];
  status = "● ● ●  ×1";
  controls = control(
    ["left", "↖"],
    ["boost", this.t("Serve", "Sacar")],
    ["right", "↗"],
  );
  key(a: string) {
    if (!this.active) {
      this.play();
      this.p = ball(331, 331, 0, -725);
      this.sound(410);
      return;
    }
    if (a === "left" || a === "right") this.pushed[a === "left" ? 0 : 1] = 0.12;
    else if (action(a)) this.pushed = [0.12, 0.12];
  }
  pointer(k: Touch, x: number) {
    if (k === "start") this.key(x < 180 ? "left" : "right");
    if (k === "move" && this.active) this.pushed[x < 180 ? 0 : 1] = 0.12;
  }
  flipper(i: number) {
    const a = pos(i ? 258 : 84, 332),
      b = polar(
        a.x,
        a.y,
        68,
        i ? Math.PI - 0.35 + this.flips[i] * 0.98 : 0.35 - this.flips[i] * 0.98,
      );
    return { a, b };
  }
  step(dt: number) {
    if (!this.active) return;
    const p = this.p;
    for (let n = 0; n < 5; n++) {
      const d = dt / 5;
      p.vy += 720 * d;
      move(p, d);
      for (const [a, b] of rails) bumper(p, a, b, 12, 0.83);
      for (let i = 0; i < 2; i++) {
        this.pushed[i] -= d;
        const last = this.flips[i];
        this.flips[i] = clamp(last + (this.pushed[i] > 0 ? 14 : -7) * d, 0, 1);
        const { a, b } = this.flipper(i),
          kick = this.flips[i] > last;
        if (bumper(p, a, b, 16, 0.75, 0, kick ? -310 : 0) && kick) {
          p.vy = Math.min(-460, p.vy);
          this.sound(470);
        }
      }
      posts.forEach((o, i) => {
        if (bounce(p, o.x, o.y, 31, 1.15)) {
          this.hit(40 * this.mult, o.x, o.y);
          this.lit.add(i);
          if (this.lit.size === 3) {
            this.lit.clear();
            this.mult = Math.min(9, this.mult + 1);
          }
          const factor =
            clamp(Math.hypot(p.vx, p.vy), 338, 710) /
            (Math.hypot(p.vx, p.vy) || 1);
          p.vx *= factor;
          p.vy *= factor;
        }
      });
      if (p.y > 421) {
        this.p = ball(331, 335);
        this.active = false;
        if (!--this.balls) this.end();
        break;
      }
    }
    this.status = "● ".repeat(this.balls) + " ×" + this.mult;
  }
  paint(c: Pen) {
    field(c, "#251747", "#091836");
    ring(c, 170, 139, 111, "#744cbd", 2);
    c.lineCap = "round";
    for (const [a, b] of rails) {
      line(c, a.x, a.y, b.x, b.y, "#4b4589", 9);
      line(c, a.x, a.y, b.x, b.y, colors[2], 3);
    }
    posts.forEach(({ x, y }, i) => {
      const hue = this.lit.has(i) ? colors[0] : colors[i + 3];
      halo(c, x, y, 46, hue + "77");
      ring(c, x, y, 21, hue, 6);
      label(c, x, y, "◆", 19, hue);
    });
    for (let i = 0; i < 2; i++) {
      const { a, b } = this.flipper(i);
      line(c, a.x, a.y, b.x, b.y, this.accent, 15);
      dot(c, a.x, a.y, 4, "#fff");
    }
    jewel(c, this.p.x, this.p.y, 10, "#ebf8ff");
    for (let i = 0; i < 6; i++)
      arrow(c, 331, 380 - i * 8, -Math.PI / 2, colors[3], 0.4);
  }
}
const posts = [pos(108, 111), pos(228, 105), pos(166, 198)];
const rails = [
  [8, 58, 8, 290],
  [8, 58, 85, 10],
  [85, 10, 270, 10],
  [270, 10, 350, 69],
  [350, 69, 350, 403],
  [8, 290, 84, 325],
  [307, 285, 258, 325],
  [307, 92, 307, 285],
  [308, 285, 309, 402],
  [29, 212, 82, 267],
  [279, 208, 237, 262],
].map(([x, y, X, Y]) => [pos(x, y), pos(X, Y)]);
export const create = entry(Play, 5, listing.controls);
