import { type Touch, dirs } from "../quick/model";
import { colors, ring, label, halo, jewel, type Pen } from "../quick/art";
import {
  pos,
  dist,
  move,
  action,
  control,
  path,
  stars,
  Stage,
  entry,
} from "../quick/series";
import listing from "./listing.json";
export class Play extends Stage {
  trail: number[] = [];
  cursor = 0;
  status = "1 / " + drawings.length;
  controls = control(
    ["secondary", this.t("Undo", "Deshacer")],
    ["use", this.t("Clear", "Limpiar")],
  );
  get edges() {
    return drawings[this.round - 1];
  }
  key(a: string) {
    if (a === "secondary") this.trail.pop();
    if (a === "use") this.trail = [];
    const d = dirs.indexOf(a);
    if (d >= 0)
      this.cursor =
        (this.cursor + points.length + (d < 2 ? 1 : -1)) % points.length;
    if (action(a)) this.choose(this.cursor);
  }
  used(i: number, j: number) {
    return this.trail.some(
      (v, k) =>
        k > 0 &&
        ((v === i && this.trail[k - 1] === j) ||
          (v === j && this.trail[k - 1] === i)),
    );
  }
  choose(i: number) {
    this.play();
    const last = this.trail.at(-1);
    if (
      last !== undefined &&
      (!this.edges.some(
        (v, k) =>
          k &&
          ((v === last && this.edges[k - 1] === i) ||
            (v === i && this.edges[k - 1] === last)),
      ) ||
        this.used(i, last))
    )
      return;
    this.trail.push(i);
    this.sound(340 + this.trail.length * 27);
    if (this.trail.length === this.edges.length) {
      this.hit(400, 180, 205);
      if (this.next(drawings.length)) {
        this.trail = [];
        this.status = this.round + " / " + drawings.length;
      }
    }
  }
  pointer(k: Touch, x: number, y: number) {
    if (k !== "start" && k !== "move") return;
    const i = points.findIndex((p) => dist(p, { x, y }) < 31);
    if (i >= 0) {
      this.cursor = i;
      this.choose(i);
    }
  }
  paint(c: Pen) {
    stars(c, this.time, this.accent);
    path(
      c,
      this.edges.map((i) => points[i]),
      "#526382",
      6,
    );
    path(
      c,
      this.trail.map((i) => points[i]),
      this.accent,
      7,
    );
    points.forEach(({ x, y }, i) => {
      halo(c, x, y, 37, "#bd9eff66");
      jewel(c, x, y, 15, this.trail.at(-1) === i ? colors[3] : this.accent);
      if (i === this.cursor) ring(c, x, y, 22, "#fff", 2);
    });
    label(
      c,
      180,
      373,
      Math.max(0, this.trail.length - 1) + " / " + (this.edges.length - 1),
      18,
    );
  }
}
const points = [
  pos(65, 310),
  pos(65, 157),
  pos(180, 58),
  pos(295, 157),
  pos(295, 310),
];
const drawings = [
  [0, 1, 2, 3, 4, 0, 3, 1, 4],
  [2, 0, 4, 2, 3, 1, 2],
  [0, 2, 4, 1, 3, 0],
  [0, 1, 2, 3, 4, 0, 2, 4, 1, 3, 0],
];
export const create = entry(Play, 4, listing.controls);
