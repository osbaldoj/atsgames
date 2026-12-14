import { type Touch, dirs, dx, dy, buttons } from "../quick/model";
import { colors, box, dot, label, halo, tile, type Pen } from "../quick/art";
import { Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  swipe = true;
  controls = buttons;
  at = 0;
  enemy = 80;
  turns = 0;
  gems = new Set([2, 8, 18, 24, 40, 56, 72, 78]);
  status = "0 / 8";
  walls = new Set([
    10, 12, 14, 16, 20, 21, 25, 28, 31, 33, 37, 38, 42, 43, 47, 49, 52, 55, 59,
    60, 64, 66, 68, 70,
  ]);
  neighbors(p: number) {
    return [p + 1, p + 9, p - 1, p - 9].filter(
      (i) =>
        i >= 0 &&
        i < 81 &&
        Math.abs((i % 9) - (p % 9)) <= 1 &&
        !this.walls.has(i),
    );
  }
  key(a: string) {
    const d = dirs.indexOf(a);
    if (d < 0) return;
    const n = this.at + dx[d] + dy[d] * 9;
    if (!this.neighbors(this.at).includes(n)) return;
    this.play();
    this.at = n;
    this.turns++;
    if (n === this.enemy) {
      this.end();
      return;
    }
    if (this.gems.delete(n)) {
      this.hit(100, 28 + 38 * (n % 9), 52 + 38 * Math.floor(n / 9));
      this.status = 8 - this.gems.size + " / 8";
      if (!this.gems.size) {
        this.end(true);
        return;
      }
    }
    if (this.turns % 3 !== 0) {
      const q = [this.at],
        seen = new Set(q);
      for (const p of q) {
        for (const i of this.neighbors(p)) {
          if (i === this.enemy) {
            this.enemy = p;
            if (this.enemy === n) this.end();
            return;
          }
          if (!seen.has(i)) {
            seen.add(i);
            q.push(i);
          }
        }
      }
    }
  }
  pointer(k: Touch, x: number, y: number) {
    if (k === "start") {
      this.ox = x;
      this.oy = y;
    }
    if (k === "end" && Math.hypot(x - this.ox, y - this.oy) < 10) {
      const X = x - (28 + 38 * (this.at % 9)),
        Y = y - (52 + 38 * Math.floor(this.at / 9));
      this.key(
        Math.abs(X) > Math.abs(Y)
          ? X > 0
            ? "right"
            : "left"
          : Y > 0
            ? "down"
            : "up",
      );
    }
  }
  ox = 0;
  oy = 0;
  paint(c: Pen) {
    for (let i = 0; i < 81; i++) {
      const x = 28 + 38 * (i % 9),
        y = 52 + 38 * Math.floor(i / 9);
      if (this.walls.has(i)) {
        tile(c, x - 18, y - 18, 36, 36, "#3e558e");
        box(c, x - 13, y - 13, 26, 26, 6, "#21315b");
      } else if (this.gems.has(i)) {
        halo(c, x, y, 21, "#ffd04088");
        label(c, x, y, "◆", 23, this.accent);
      } else dot(c, x, y, 2, "#43516c");
      if (i === this.enemy || i === this.at) {
        const col = i === this.at ? colors[0] : colors[5];
        halo(c, x, y, 24, col + "77");
        box(c, x - 14, y - 14, 28, 28, 10, col);
        box(c, x - 10, y - 6, 20, 11, 5, "#15202e");
        for (const d of [-1, 1]) dot(c, x + 4 * d, y, 2, col);
      }
    }
    label(
      c,
      180,
      392,
      this.turns % 3 === 2
        ? this.t("Hunter rests", "Cazador en pausa")
        : this.t("Hunter moves", "Cazador activo"),
      12,
      colors[5],
    );
  }
}

export const create = entry(Play, 3, listing.controls);
