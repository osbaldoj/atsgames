import { random } from "../quick/model";
import { box, ring, label, halo, jewel, type Pen } from "../quick/art";
import { control, shuffle, Board, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Board {
  lit = Array<boolean>(25).fill(false);
  history: number[] = [];
  solution: number[] = [];
  controls = control(["secondary", this.t("Undo", "Deshacer")]);
  constructor(...args: ConstructorParameters<typeof Board>) {
    super(...args);
    this.reset();
  }
  reset() {
    this.lit.fill(false);
    this.history = [];
    this.solution = shuffle(
      this.lit.map((_, i) => i),
      this.random,
    ).slice(0, 2 + this.round);
    this.solution.forEach((i) => this.flip(i));
    if (!this.lit.includes(true)) {
      this.solution.push(12);
      this.flip(12);
    }
    this.status = this.round + " / 6";
  }
  flip(i: number) {
    this.lit.forEach((v, k) => {
      if (k === i || this.adjacent(i, k)) this.lit[k] = !v;
    });
  }
  key(a: string) {
    if (a === "secondary") {
      const i = this.history.pop();
      if (i !== undefined) this.flip(i);
    } else super.key(a);
  }
  choose(i: number) {
    this.play();
    this.flip(i);
    this.history.push(i);
    this.sound(this.lit[i] ? 570 : 345);
    if (!this.lit.includes(true)) {
      this.reward(i, Math.max(50, 500 - 10 * this.history.length));
      if (this.next(6)) this.reset();
    }
  }
  paint(c: Pen) {
    this.lit.forEach((on, i) => {
      const { x, y } = this.center(i);
      box(c, x - 31, y - 31, 62, 62, 12, on ? "#644925" : "#162338");
      if (on) {
        halo(c, x, y, 44, this.accent + "ba");
        jewel(c, x, y, 17, this.accent);
      } else ring(c, x, y, 16, "#38485e", 3);
    });
    this.focus(c);
    label(c, 180, 389, this.history.length, 15);
  }
}

export const create = entry(Play, 3, listing.controls);
