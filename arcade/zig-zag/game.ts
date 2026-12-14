import { colors, halo, jewel, type Pen } from "../quick/art";
import { pos, action, path, arrow, stars, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  side = 1;
  offset = 0;
  road = [pos(0, 0), pos(80, 80)];
  x = 0;
  y = 0;
  status = "0 ◆";
  controls = this.main("Turn", "Girar");
  key(a: string) {
    if (!action(a)) return;
    if (this.active) this.side *= -1;
    this.play();
    this.sound(365);
  }
  step(dt: number) {
    while (this.road.length < 8) {
      const p = this.road.at(-1)!,
        len = 57 + this.pick(51);
      this.road.push(
        pos(p.x + (this.road.length % 2 ? 1 : -1) * len, p.y + len),
      );
    }
    if (!this.active) return;
    const d = dt * Math.min(160, 76 + this.time * 2.7);
    this.x += this.side * d;
    this.y += d;
    if (this.y >= this.road[1].y) {
      this.road.shift();
      if (Math.abs(this.x - this.road[0].x) < 30) {
        this.hit(50, 180, 305);
        this.status = this.score / 50 + " ◆";
      }
    }
    const [a, b] = this.road;
    this.offset = this.x - (a.x + ((b.x - a.x) * (this.y - a.y)) / (b.y - a.y));
    if (Math.abs(this.offset) > 38) this.end();
  }
  paint(c: Pen) {
    stars(c, this.time, this.accent);
    const pts = this.road.map((p) =>
      pos(180 + p.x - this.x, 305 - p.y + this.y),
    );
    for (const [col, w] of [
      [this.accent, 58],
      ["#104343", 53],
      ["#276163", 42],
    ] as const)
      path(c, pts, col, w);
    for (const p of pts.slice(1)) jewel(c, p.x, p.y, 9, colors[3]);
    halo(c, 180, 305, 34, "#ffffffa0");
    jewel(c, 180, 305, 15, "#fff");
    arrow(c, 180 + this.side * 24, 280, this.side > 0 ? -0.8 : -2.35, "#fff");
  }
}

export const create = entry(Play, 0, listing.controls);
