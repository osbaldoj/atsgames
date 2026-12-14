import { type Touch, clamp } from "../quick/model";
import { colors, box, label, tile, type Pen } from "../quick/art";
import { control, arrow, Board, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Board {
  cols = 6;
  rows = 6;
  side = 54;
  left = 18;
  top = 42;
  selected = -1;
  status = "1 / " + bays.length;
  items = bays[0].map((v) => v.slice());
  undo: number[][][] = [];
  controls = control(
    ["secondary", this.t("Undo", "Deshacer")],
    ["use", this.t("Reset", "Reiniciar")],
  );
  key(a: string) {
    if (a === "secondary") {
      this.items = this.undo.pop() ?? this.items;
      this.selected = -1;
    } else if (a === "use") {
      this.reset();
    } else super.key(a);
  }
  reset() {
    this.items = bays[this.round - 1].map((v) => v.slice());
    this.undo = [];
    this.selected = -1;
    this.status = this.round + " / " + bays.length;
  }
  occupant(i: number) {
    return this.items.findIndex(
      ([at, len, step]) =>
        i >= at && i < at + len * step && (i - at) % step === 0,
    );
  }
  choose(i: number) {
    this.play();
    const k = this.occupant(i);
    if (k >= 0) {
      this.selected = k;
      return;
    }
    if (this.selected < 0) return;
    const piece = this.items[this.selected],
      [origin, len, step] = piece;
    if (
      step === 1
        ? Math.floor(i / 6) !== Math.floor(origin / 6)
        : i % 6 !== origin % 6
    )
      return;
    const d = i > origin ? step : -step;
    const target = i > origin ? i - step * (len - 1) : i;
    this.undo.push(this.items.map((v) => v.slice()));
    while (piece[0] !== target) {
      if (this.occupant(d > 0 ? piece[0] + len * step : piece[0] - step) >= 0)
        break;
      piece[0] += d;
    }
    if (piece[0] === origin) this.undo.pop();
    else this.sound(410);
    if (this.items[0][0] === 16) {
      this.hit(Math.max(80, 500 - this.undo.length * 10), 313, 177);
      if (this.next(bays.length)) this.reset();
    }
  }
  pointer(k: Touch, x: number, y: number) {
    const i = this.cell(clamp(x, 19, 341), clamp(y, 43, 365));
    if (i < 0) return;
    if (k === "start") {
      this.cursor = i;
      this.choose(i);
    }
    if (k === "end" && i !== this.cursor) {
      this.cursor = i;
      this.choose(i);
    }
  }
  paint(c: Pen) {
    for (let i = 0; i < 36; i++) {
      const { x, y } = this.center(i);
      box(c, x - 25, y - 25, 50, 50, 7, "#1a2a41");
    }
    this.items.forEach(([at, len, step], i) => {
      const { x, y } = this.center(at),
        w = (step === 1 ? len : 1) * 54 - 6,
        h = (step === 6 ? len : 1) * 54 - 6;
      tile(
        c,
        x - 24,
        y - 24,
        w,
        h,
        i === 0 ? this.accent : i === this.selected ? colors[0] : colors[2],
        9,
      );
      label(
        c,
        x - 24 + w / 2,
        y - 24 + h / 2,
        step === 6 ? "↕" : i ? "↔" : "→",
        24,
        "#102236",
      );
    });
    arrow(c, 350, 177, 0, this.accent);
    this.focus(c);
  }
}
export const bays = [
  [
    [12, 2, 1],
    [9, 2, 6],
    [22, 2, 1],
    [25, 2, 6],
    [4, 2, 1],
  ],
  [
    [13, 2, 1],
    [9, 3, 6],
    [16, 2, 6],
    [26, 3, 1],
    [1, 2, 1],
    [6, 2, 6],
  ],
  [
    [12, 2, 1],
    [2, 3, 6],
    [10, 2, 6],
    [17, 3, 6],
    [19, 2, 1],
    [27, 2, 1],
    [6, 2, 1],
  ],
];
export const create = entry(Play, 1, listing.controls);
