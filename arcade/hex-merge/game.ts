import { type Touch, dirs, random } from "../quick/model";
import { colors, tau, label, jewel, type Pen } from "../quick/art";
import { pos, dist, polar, action, Stage, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  cells = hex.map(() => 0);
  cursor = 9;
  value = 2;
  status = this.t("Next 2", "Sigue 2");
  key(a: string) {
    if (action(a)) this.choose(this.cursor);
    const d = dirs.indexOf(a);
    if (d >= 0) this.cursor = (this.cursor + 19 + [1, 4, -1, -4][d]) % 19;
  }
  pointer(k: Touch, x: number, y: number) {
    if (k !== "start") return;
    const i = hex.findIndex((p) => dist(p, { x, y }) <= 30);
    if (i >= 0) this.choose(i);
  }
  choose(i: number) {
    if (this.cells[i]) return;
    this.play();
    this.cursor = i;
    this.cells[i] = this.value;
    this.score += 2;
    this.sound(310);
    for (;;) {
      const group = new Set([i]);
      for (const j of group)
        this.cells.forEach((v, k) => {
          if (v === this.cells[i] && dist(hex[j], hex[k]) < 63) group.add(k);
        });
      if (group.size < 3) break;
      for (const j of group) if (j !== i) this.cells[j] = 0;
      this.cells[i] *= 2;
      this.hit(group.size * this.cells[i], hex[i].x, hex[i].y);
    }
    this.value = this.random() < 0.64 ? 2 : 4;
    this.status = this.t("Next ", "Sigue ") + this.value;
    if (this.cells.every(Boolean)) this.end();
  }
  paint(c: Pen) {
    hex.forEach(({ x, y }, i) => {
      const v = this.cells[i];
      c.beginPath();
      for (let j = 0; j < 6; j++) {
        const p = polar(x, y, 32, (j * tau) / 6 + Math.PI / 6);
        c.lineTo(p.x, p.y);
      }
      c.closePath();
      c.fillStyle = v ? colors[Math.log2(v) % 7] : "#263854";
      c.fill();
      if (i === this.cursor) {
        c.strokeStyle = "#fff";
        c.stroke();
      }
      if (v) label(c, x, y, v, 21, "#14263a");
    });
    jewel(c, 180, 378, 19, colors[Math.log2(this.value)]);
    label(c, 180, 378, this.value, 16, "#111a27");
  }
}
const hex = [3, 4, 5, 4, 3].flatMap((n, j) =>
  Array.from({ length: n }, (_, i) =>
    pos(180 + (i - (n - 1) / 2) * 60, 204 + (j - 2) * 52),
  ),
);
export const create = entry(Play, 3, listing.controls);
