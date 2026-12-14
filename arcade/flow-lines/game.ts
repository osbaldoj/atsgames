import { type Touch } from "../quick/model";
import { colors, box, label, jewel, type Pen } from "../quick/art";
import { move, control, path, Board, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Board {
  solution: number[][] = [];
  routes: number[][] = [];
  selected = -1;
  controls = control(["use", this.t("Clear", "Limpiar")]);
  constructor(...args: ConstructorParameters<typeof Board>) {
    super(...args);
    this.reset();
  }
  reset() {
    const walk = [...paths[(this.round - 1) % paths.length]];
    if (this.round > paths.length) walk.reverse();
    const sizes = this.round % 2 ? [4, 6, 7, 8] : [5, 4, 7, 5, 4];
    this.solution = sizes.map((n) => walk.splice(0, n));
    this.routes = this.solution.map(() => []);
    this.selected = -1;
    this.status = this.round + " / " + paths.length * 2;
  }
  key(a: string) {
    if (a === "use") this.reset();
    else super.key(a);
  }
  pointer(k: Touch, x: number, y: number) {
    const i = this.cell(x, y);
    if (i < 0) return;
    if (
      k === "start" ||
      (k === "move" && this.selected >= 0 && this.cursor !== i)
    ) {
      this.cursor = i;
      this.choose(i);
    }
  }
  choose(i: number) {
    this.play();
    const pair = this.solution.findIndex((p) => [p[0], p.at(-1)].includes(i)),
      r = this.routes[this.selected];
    if (r && this.adjacent(r.at(-1)!, i)) {
      if (i === r.at(-2)) {
        r.pop();
        return;
      }
      if (pair === this.selected && i !== r[0]) {
        r.push(i);
        this.selected = -1;
        this.sound(610);
        if (
          this.routes.flat().length === 25 &&
          this.routes.every(
            (q, j) => q.length > 1 && this.solution[j].includes(q.at(-1)!),
          )
        ) {
          this.reward(i, 500);
          if (this.next(paths.length * 2)) this.reset();
        }
        return;
      }
      if (pair < 0 && !this.routes.some((p) => p.includes(i))) {
        r.push(i);
        this.sound(330);
        return;
      }
    }
    if (pair >= 0) {
      this.selected = pair;
      this.routes[pair] = [i];
    }
  }
  paint(c: Pen) {
    for (let i = 0; i < 25; i++) {
      const { x, y } = this.center(i);
      box(c, x - 32, y - 32, 64, 64, 6, "#17243b");
    }
    this.routes.forEach((p, j) =>
      path(
        c,
        p.map((i) => this.center(i)),
        colors[j],
        16,
      ),
    );
    this.solution.forEach((p, j) => {
      for (const i of [p[0], p.at(-1)!]) {
        const { x, y } = this.center(i);
        jewel(c, x, y, 21, colors[j]);
        label(c, x, y, "◆●▲■✚"[j], 15, "#13263a");
      }
    });
    this.focus(c);
  }
}
const paths = [
  [
    0, 1, 2, 3, 4, 9, 8, 7, 6, 5, 10, 15, 20, 21, 16, 11, 12, 13, 14, 19, 24,
    23, 18, 17, 22,
  ],
  [
    4, 3, 2, 1, 0, 5, 10, 15, 20, 21, 22, 23, 24, 19, 14, 9, 8, 7, 6, 11, 16,
    17, 18, 13, 12,
  ],
  [
    20, 15, 10, 5, 0, 1, 6, 11, 16, 21, 22, 17, 12, 7, 2, 3, 4, 9, 8, 13, 14,
    19, 24, 23, 18,
  ],
];
export const create = entry(Play, 5, listing.controls);
