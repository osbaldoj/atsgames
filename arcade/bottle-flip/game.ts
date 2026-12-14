import { clamp } from "../quick/model";
import { colors, tau, box, label, tile, type Pen } from "../quick/art";
import { action, field, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  lives = 3;
  target = 260;
  pointerAt = 0.5;
  power = 0;
  u = 0;
  clock = 0;
  turn = 0;
  status = "♥♥♥";
  controls = this.main("Flip", "Saltar");
  get margin() {
    return Math.max(21, 43 - this.score / 55);
  }
  key(a: string) {
    if (!action(a) || this.u) return;
    this.play();
    this.power = this.pointerAt;
    this.u = 0.001;
    this.sound(298);
  }
  step(dt: number) {
    if (!this.u) {
      this.clock += dt;
      this.pointerAt =
        0.5 +
        0.5 * Math.sin(this.clock * (2.6 + Math.min(this.turn * 0.16, 2.4)));
      return;
    }
    this.u += dt * 1.12;
    if (this.u >= 1) {
      const error = Math.abs(155 + this.power * 153 - this.target);
      if (error <= this.margin - 10) {
        this.hit(error <= 8 ? 200 : 100, this.target, 283);
        this.turn++;
        this.target = 168 + this.pick(134);
      } else {
        this.hit(0, this.target, 290, colors[5]);
        if (!--this.lives) this.end();
      }
      this.u = 0;
      this.status = "♥".repeat(this.lives) + " · " + this.turn;
    }
  }
  paint(c: Pen) {
    field(c, "#244353", "#142638");
    for (let i = 0; i < 9; i++)
      box(c, i * 45, 50 + (i % 3) * 30, 36, 130, 8, "#314d5b");
    tile(c, 0, 307, 115, 35, "#ae784b");
    tile(c, this.target - this.margin, 307, this.margin * 2, 35, colors[0]);
    const u = this.u,
      x = 56 + u * (99 + 153 * this.power),
      y = 274 - 710 * u * (1 - u);
    c.save();
    c.translate(x, y);
    c.rotate(u * (tau + (155 + this.power * 153 - this.target) * 0.014));
    box(c, -14, -19, 28, 52, 7, "#c4f7ff");
    box(c, -11, -2, 22, 32, 4, "#3bbddd");
    box(c, -7, -29, 14, 14, 4, "#a2ddeb");
    box(c, -9, -34, 18, 8, 3, colors[1]);
    box(c, -15, 1, 30, 16, 3, "#ff7138");
    label(c, 0, 9, "ats.", 13);
    c.restore();
    const px = (v: number) => 28 + 304 * clamp((v - 155) / 153, 0, 1);
    box(c, 28, 364, 304, 14, 7, "#506582");
    const l = px(this.target - this.margin + 10),
      r = px(this.target + this.margin - 10);
    box(c, l, 364, r - l, 14, 5, colors[0]);
    box(c, 25 + 304 * this.pointerAt, 357, 6, 28, 3, "white");
  }
}

export const create = entry(Play, 0, listing.controls);
