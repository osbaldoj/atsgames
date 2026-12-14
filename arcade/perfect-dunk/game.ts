import { colors, box, line, jewel, type Pen } from "../quick/art";
import { pos, action, arrow, field, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  from = pos(57, 286);
  p = pos(57, 286);
  hoop = pos(286, 186);
  clock = 0;
  flight = 0;
  target = 0;
  side = 1;
  lives = 3;
  status = "♥♥♥";
  controls = this.main("Dunk", "Saltar");
  key(a: string) {
    if (!action(a) || this.flight) return;
    this.play();
    this.flight = 0.8;
    this.target = this.hoop.x + Math.sin(this.clock * 2.6) * 56;
    this.sound(345);
  }
  step(dt: number) {
    this.clock += dt;
    this.hoop.x =
      (this.side === 1 ? 278 : 82) + Math.sin(this.clock * 1.4) * 16;
    if (!this.flight) return;
    this.flight = Math.max(0, this.flight - dt);
    const u = 1 - this.flight / 0.8;
    this.p = pos(
      this.from.x + (this.target - this.from.x) * u,
      this.from.y + (this.hoop.y - this.from.y) * u - 420 * u * (1 - u),
    );
    if (!this.flight) {
      const delta = Math.abs(this.p.x - this.hoop.x);
      if (delta < 28) {
        this.hit(delta < 10 ? 150 : 75, this.p.x, this.p.y);
        this.side *= -1;
        this.from = pos(this.hoop.x, this.hoop.y);
        this.hoop.y = 158 + this.pick(125);
      } else {
        this.hit(0, this.p.x, this.p.y, colors[5]);
        if (!--this.lives) this.end();
      }
      this.status = "♥".repeat(this.lives);
      this.p = this.from;
    }
  }
  paint(c: Pen) {
    field(c, "#1f1951", "#a2435f");
    for (let i = 0; i < 13; i++)
      box(c, i * 30, 294 + ((i * 41) % 70), 28, 127, 2, "#201d43");
    for (const { x, y } of [this.from, this.hoop]) {
      for (let i = -3; i <= 3; i++)
        line(c, x + i * 10, y, x + i * 6, y + 33, "#fff9");
      line(c, x - 32, y, x + 32, y, this.accent, 6);
    }
    if (!this.flight) {
      const x = this.hoop.x + Math.sin(this.clock * 2.6) * 56;
      arrow(c, x, this.hoop.y - 27, Math.PI / 2, colors[0], 1.6);
    }
    jewel(c, this.p.x, this.p.y - 10, 15, this.accent);
    line(
      c,
      this.p.x - 14,
      this.p.y - 10,
      this.p.x + 14,
      this.p.y - 10,
      "#672317",
    );
  }
}

export const create = entry(Play, 1, listing.controls);
