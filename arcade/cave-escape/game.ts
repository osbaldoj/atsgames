import { colors, line, halo, ship, type Pen } from "../quick/art";
import { action, stars, field, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  y = 201;
  vy = 0;
  scroll = 0;
  gap = 117;
  status = "0 m";
  controls = this.main("Thrust", "Impulso");
  key(a: string) {
    if (action(a)) {
      this.play();
      this.vy = -157;
      this.sound(281);
    }
  }
  tunnel(x: number) {
    return (
      204 +
      Math.sin((x + this.scroll) * 0.011) * 50 +
      Math.cos((x + this.scroll) * 0.025) * 25
    );
  }
  step(dt: number) {
    if (!this.active) return;
    this.scroll += dt * Math.min(176, 105 + this.time * 1.6);
    this.vy += 452 * dt;
    this.y += dt * this.vy;
    this.gap = Math.max(62, 117 - this.time * 0.9);
    this.score = Math.floor(this.scroll / 6);
    this.status = this.score + " m";
    if (Math.abs(this.y - this.tunnel(81)) > this.gap - 13) this.end();
  }
  paint(c: Pen) {
    field(c, "#123953", "#201338");
    stars(c, this.time, this.accent);
    for (const dir of [-1, 1]) {
      for (let x = 0; x <= 360; x += 6) {
        const y = this.tunnel(x) + dir * this.gap;
        line(c, x, y, x, dir === 1 ? 408 : 0, "#0b1728", 7);
        line(
          c,
          x,
          y,
          x + 6,
          this.tunnel(x + 6) + dir * this.gap,
          dir === 1 ? colors[4] : colors[0],
          4,
        );
        if ((x + Math.floor(this.scroll / 6) * 6) % 42 === 0)
          line(c, x, y, x - 15, y + dir * 34, "#22516b", 5);
      }
    }
    halo(c, 81, this.y, 34, this.accent + "88");
    ship(c, 81, this.y, Math.PI / 2 + this.vy * 0.002);
  }
}

export const create = entry(Play, 0, listing.controls);
