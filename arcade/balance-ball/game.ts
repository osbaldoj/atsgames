import { type Touch, clamp, dirs, dx, dy, buttons } from "../quick/model";
import { colors, dot, ring, line, label, jewel, type Pen } from "../quick/art";
import {
  type Point,
  pos,
  ball,
  dist,
  move,
  bumper,
  field,
  Stage,
  entry,
} from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  p = ball(42, 353);
  target?: Point;
  controls = buttons;
  lives = 3;
  status = "♥♥♥  ·  1/3";
  key(a: string) {
    const d = dirs.indexOf(a);
    this.play();
    if (d >= 0) {
      this.p.vx += dx[d] * 20;
      this.p.vy += dy[d] * 20;
    }
  }
  pointer(k: Touch, x: number, y: number) {
    if (k === "cancel" || k === "end") {
      this.target = undefined;
      return;
    }
    if (k === "start" || k === "move") {
      this.play();
      this.target = pos(x, y);
    }
  }
  step(dt: number, h: number, v: number) {
    if (!this.active) return;
    const p = this.p;
    if (this.target) {
      h = clamp((this.target.x - p.x) / 60, -1, 1);
      v = clamp((this.target.y - p.y) / 60, -1, 1);
    }
    p.vx = (p.vx + h * dt * 540) * 0.96;
    p.vy = (p.vy + v * dt * 540) * 0.96;
    move(p, dt);
    for (const [a, b] of limits) bumper(p, a, b, 18, 0.43);
    if (pits.slice(0, this.round * 2).some((q) => dist(q, p) < 17)) {
      this.hit(0, p.x, p.y, colors[5]);
      if (!--this.lives) {
        this.end();
        return;
      }
      this.p = ball(42, 353);
    }
    if (dist(p, goal) < 21) {
      this.hit(450, goal.x, goal.y);
      if (this.next(3)) this.p = ball(42, 353);
    }
    this.status = "♥".repeat(this.lives) + " · " + this.round + "/3";
  }
  paint(c: Pen) {
    field(c, "#244050", "#172735");
    c.lineCap = "round";
    for (const [a, b] of limits) {
      line(c, a.x, a.y, b.x, b.y, "#668694", 12);
      line(c, a.x, a.y - 2, b.x, b.y - 2, "#9cc4c6", 4);
    }
    for (const p of pits.slice(0, this.round * 2)) {
      dot(c, p.x, p.y, 19, "#071021");
      ring(c, p.x, p.y, 19, "#ef718177", 2);
    }
    ring(c, goal.x, goal.y, 23, colors[0], 5);
    label(c, goal.x, goal.y, "◆", 18, colors[0]);
    jewel(c, this.p.x, this.p.y, 13, "#e0eeff");
  }
}
const limits = [
  [8, 8, 352, 8],
  [8, 8, 8, 400],
  [352, 8, 352, 400],
  [8, 400, 352, 400],
  [8, 281, 251, 281],
  [97, 195, 352, 195],
  [8, 109, 236, 109],
].map(([x, y, X, Y]) => [pos(x, y), pos(X, Y)]);
const pits = [
    pos(171, 332),
    pos(144, 155),
    pos(223, 239),
    pos(265, 48),
    pos(86, 245),
    pos(278, 293),
  ],
  goal = pos(312, 51);
export const create = entry(Play, 0, listing.controls);
