import { type Touch, clamp } from "../quick/model";
import {
  colors,
  ring,
  line,
  label,
  halo,
  jewel,
  tile,
  type Pen,
} from "../quick/art";
import {
  ball,
  move,
  bounce,
  action,
  control,
  field,
  Stage,
  entry,
} from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  p = ball(180, 344);
  x = 180;
  goal = 180;
  cpu = 180;
  ai = 0;
  wins = 0;
  rally = 0;
  controls = control(
    ["left", "←"],
    ["boost", this.t("Serve", "Sacar")],
    ["right", "→"],
  );
  status = "0   /   0";
  key(a: string) {
    if (action(a) && !this.active) {
      this.play();
      this.p = ball(this.x, 344, this.pick(2) ? 105 : -105, -245);
    }
    if (a === "left" || a === "right")
      this.goal = this.x + (a === "left" ? -25 : 25);
  }
  pointer(k: Touch, x: number) {
    if (k === "start" || k === "move" || k === "hover") this.goal = x;
    if (k === "start") this.key("boost");
  }
  step(dt: number, h: number) {
    if (h) this.goal = this.x + h * 380 * dt;
    this.x = clamp(
      this.x + clamp(this.goal - this.x, -430 * dt, 430 * dt),
      39,
      321,
    );
    const p = this.p;
    if (!this.active) {
      p.x = this.x;
      return;
    }
    this.cpu = clamp(
      this.cpu +
        clamp(
          (p.vy < 0 ? p.x : 180) - this.cpu,
          -dt * (132 + 5 * this.wins),
          dt * (132 + 5 * this.wins),
        ),
      36,
      324,
    );
    move(p, dt);
    if (p.x < 11 || p.x > 349) {
      p.x = clamp(p.x, 11, 349);
      p.vx *= -1;
    }
    const m = 180 + 90 * Math.sin(this.time * 1.7);
    if (bounce(p, m, 204, 26, 1)) {
      p.vy = (Math.sign(p.vy) || 1) * clamp(Math.abs(p.vy), 175, 440);
      this.sound(285);
    }
    for (const s of [1, -1]) {
      const px = s > 0 ? this.x : this.cpu,
        y = 204 + s * 152;
      if (p.vy * s > 0 && Math.abs(p.y - y) < 11 && Math.abs(p.x - px) < 43) {
        p.vx = (p.x - px) * 6;
        p.vy = -s * Math.min(455, 252 + 15 * this.rally++);
        this.sound(525);
        if (s > 0) this.hit(10, p.x, p.y);
      }
    }
    if (p.y < 0 || p.y > 408) {
      if (p.y < 0) {
        this.wins++;
        this.hit(100, p.x, 33);
      } else this.ai++;
      this.status = this.wins + " / " + this.ai;
      this.rally = 0;
      this.active = false;
      this.p = ball(this.x, 344);
      if (Math.max(this.wins, this.ai) === 7) this.end(this.wins === 7);
    }
  }
  paint(c: Pen) {
    court(c);
    tile(c, this.x - 39, 356, 78, 12, colors[0]);
    tile(c, this.cpu - 36, 40, 72, 12, colors[5]);
    const m = 180 + 90 * Math.sin(this.time * 1.7);
    halo(c, m, 204, 52, colors[4] + "90");
    ring(c, m, 204, 18, colors[4], 5);
    jewel(c, this.p.x, this.p.y, 9, "#fff");
    label(c, 180, 136, this.ai, 50, "#ff639040");
    label(c, 180, 272, this.wins, 50, "#42edbf40");
  }
}
function court(c: Pen) {
  field(c, "#371534", "#092c34");
  for (let i = 0; i < 360; i += 26) line(c, i, 204, i + 13, 204, "#ffffff66");
  for (const x of [3, 357]) line(c, x, 18, x, 390, colors[2], 4);
  ring(c, 180, 204, 64, "#ffffff30", 3);
}
export const create = entry(Play, 0, listing.controls);
