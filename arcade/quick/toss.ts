import { Stage, ball, move, bounce, control, field } from "./series";
import { clamp, dirs, dx, dy, type Touch } from "./model";
import {
  colors,
  box,
  line,
  dot,
  tile,
  jewel,
  label,
  tau,
  type Pen,
} from "./art";
export abstract class Toss extends Stage {
  abstract paper: boolean;
  p = ball(53, 316);
  vx = 218;
  vy = -497;
  flying = false;
  shots = 0;
  baskets = 0;
  wind = 90;
  hoop = 265;
  y = 196;
  clock = 0;
  bank = false;
  delay = 0;
  controls = control(
    ["left", "←"],
    ["boost", this.t("Throw", "Lanzar")],
    ["right", "→"],
  );
  key(a: string) {
    if (this.flying || this.delay > 0) return;
    const d = dirs.indexOf(a);
    if (d >= 0) {
      this.vx = clamp(this.vx + dx[d] * 6, 60, 370);
      this.vy = clamp(this.vy + dy[d] * 10, -590, -260);
    } else if (a === "boost" || a === "ok") {
      this.play();
      this.shots++;
      this.flying = true;
      this.bank = false;
      this.p = ball(53, 316, this.vx, this.vy);
      this.sound(325);
    }
  }
  pointer(k: Touch, x: number, y: number) {
    if (k === "cancel" || k === "hover" || this.flying) return;
    this.vx = clamp(x - 53, 60, 370);
    this.vy = clamp((y - 316) * 1.28 - 337, -590, -260);
    if (k === "end") this.key("boost");
  }
  step(dt: number) {
    this.clock += dt;
    if (this.paper) this.hoop = 261 + Math.sin(this.clock * 1.85) * 31;
    this.status = this.paper
      ? (this.wind > 0 ? "→ " : "← ") +
        Math.round(Math.abs(this.wind) / 10) +
        " · " +
        this.shots +
        "/10"
      : this.baskets + " ◆ · " + Math.max(0, Math.ceil(60 - this.time)) + " s";
    if (!this.paper && this.time >= 60 && !this.flying) {
      this.end();
      return;
    }
    this.delay -= dt;
    if (!this.flying) return;
    const p = this.p;
    for (let n = 0; n < 4; n++) {
      const d = dt / 4,
        old = p.y;
      p.vx += this.paper ? this.wind * d : 0;
      p.vy += 765 * d;
      move(p, d);
      if (
        !this.paper &&
        p.x > this.hoop + 30 &&
        p.x < this.hoop + 45 &&
        p.y < this.y &&
        p.y > this.y - 82 &&
        p.vx > 0
      ) {
        this.bank = true;
        p.vx *= -0.65;
      }
      const inBasket =
        p.vy > 0 &&
        old <= this.y &&
        p.y > this.y &&
        Math.abs(p.x - this.hoop) < 24;
      if (inBasket || p.y > 399 || p.x > 383 || p.x < -14) {
        if (inBasket) {
          this.baskets++;
          this.hit(this.bank ? 120 : 150, this.hoop, this.y);
          if (!this.paper) {
            this.hoop = 202 + this.pick(92);
            this.y = 164 + this.pick(83);
          }
        }
        if (this.paper)
          this.wind = (this.pick(2) ? 1 : -1) * (36 + this.pick(98));
        this.flying = false;
        this.delay = 0.2;
        this.p = ball(53, 316);
        if (this.paper && this.shots >= 10) this.end(this.baskets >= 5);
        return;
      }
      for (const s of [-1, 1])
        if (bounce(p, this.hoop + s * 33, this.y, 12, 0.58)) this.sound(235);
    }
  }
  paint(c: Pen) {
    const x = this.hoop,
      y = this.y;
    if (this.paper) {
      field(c, "#324b53", "#233145");
      tile(c, 21, 41, 130, 100, "#cbab79");
      for (let i = 0; i < 5; i++)
        box(
          c,
          30 + i * 22,
          55 + (i % 2) * 45,
          20,
          30,
          2,
          i % 2 ? "#fffce4" : colors[3],
        );
      box(c, x - 31, y, 62, 75, [4, 4, 15, 15], "#8facc0");
      for (let i = 0; i < 6; i++)
        line(c, x - 25 + i * 10, y + 6, x - 22 + i * 9, y + 66, "#526583", 4);
      line(c, x - 36, y, x + 36, y, colors[2], 8);
      for (let i = 0; i < 4; i++) {
        const l = 70 + ((i * 61 + this.clock * Math.abs(this.wind)) % 125);
        label(c, l, 173 + i * 20, this.wind > 0 ? "→" : "←", 24, "#fff9");
      }
    } else {
      field(c, "#16214a", "#84403b");
      for (let i = 0; i < 50; i++)
        dot(c, (i % 10) * 40, 245 + Math.floor(i / 10) * 21, 9, "#291e3b");
      tile(c, x + 38, y - 79, 10, 215, "#566883");
      tile(c, x + 33, y - 81, 15, 79, "#e1ecfe");
      for (let i = -3; i <= 3; i++)
        line(c, x + i * 10, y, x + i * 6, y + 39, "#fff8");
      line(c, x - 33, y, x + 33, y, colors[1], 6);
    }
    tile(c, 0, 340, 360, 68, this.paper ? "#9e714e" : "#c77a47");
    if (!this.flying)
      for (let j = 1; j <= 17; j++) {
        const t = j * 0.045;
        dot(c, 53 + t * this.vx, 316 + this.vy * t + 382.5 * t * t, 2, "#fff9");
      }
    if (this.paper) {
      c.save();
      c.translate(this.p.x, this.p.y);
      c.rotate(this.time * 6);
      tile(c, -11, -12, 22, 24, "#fff");
      line(c, -8, -8, 7, 4, "#b3b6c3");
      line(c, 7, 4, -6, 8, "#b3b6c3");
      c.restore();
    } else {
      jewel(c, this.p.x, this.p.y, 13, colors[1]);
      for (let i = 0; i < 2; i++) {
        const a = this.time * 4 + (i * tau) / 4;
        line(
          c,
          this.p.x + Math.cos(a) * 12,
          this.p.y + Math.sin(a) * 12,
          this.p.x - Math.cos(a) * 12,
          this.p.y - Math.sin(a) * 12,
          "#432334",
        );
      }
    }
  }
}
