import { dirs, dx, dy, random } from "../quick/model";
import { colors, box, dot, label, tile, type Pen } from "../quick/art";
import { arrow, shuffle, Board, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Board {
  cols = 6;
  rows = 6;
  side = 54;
  left = 18;
  top = 42;
  cars: number[] = [];
  misses = 0;
  constructor(...args: ConstructorParameters<typeof Board>) {
    super(...args);
    this.reset();
  }
  reset() {
    this.cars = Array(36).fill(-1);
    const order = shuffle(
      this.cars.map((_, i) => i),
      this.random,
    );
    for (const i of order) {
      const free = dirs.map((_, d) => d).filter((d) => this.clear(i, d));
      if (free.length) this.cars[i] = free[this.pick(free.length)];
      if (this.cars.filter((v) => v >= 0).length >= 12 + this.round * 4) break;
    }
    this.status = this.round + " / 5";
  }
  clear(i: number, d: number) {
    let x = (i % 6) + dx[d],
      y = Math.floor(i / 6) + dy[d];
    while (x >= 0 && x < 6 && y >= 0 && y < 6) {
      if (this.cars[6 * y + x] >= 0) return false;
      x += dx[d];
      y += dy[d];
    }
    return true;
  }
  choose(i: number) {
    const d = this.cars[i];
    if (d < 0) return;
    this.play();
    if (!this.clear(i, d)) {
      this.misses++;
      this.hit(0, this.center(i).x, this.center(i).y, colors[5]);
      return;
    }
    this.cars[i] = -1;
    this.reward(i, 25);
    if (this.cars.every((v) => v < 0)) {
      this.score += Math.max(0, 150 - this.misses * 15);
      this.misses = 0;
      if (this.next(5)) this.reset();
    }
  }
  paint(c: Pen) {
    this.cars.forEach((d, i) => {
      const { x, y } = this.center(i);
      box(c, x - 26, y - 26, 52, 52, 6, "#273540");
      if (d < 0) return;
      c.save();
      c.translate(x, y);
      c.rotate((d * Math.PI) / 2);
      tile(c, -23, -15, 46, 30, colors[(i + 2) % 7], 6);
      box(c, -13, -12, 25, 24, 6, "#19263d");
      arrow(c, 0, 0, 0, "#fff", 0.9);
      dot(c, 19, 9, 2, "#fff");
      dot(c, 19, -9, 2, "#fff");
      c.restore();
    });
    this.focus(c);
    label(
      c,
      180,
      389,
      this.t("Blocked ", "Bloqueos ") + this.misses,
      14,
      this.accent,
    );
  }
}

export const create = entry(Play, 0, listing.controls);
