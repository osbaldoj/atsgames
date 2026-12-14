import { Board, shuffle, control } from "./series";
import { colors, box, jewel, label, line, type Pen } from "./art";
import { type Touch } from "./model";
export abstract class Sort extends Board {
  abstract pour: boolean;
  selected = -1;
  history: number[][][] = [];
  tubes: number[][] = [];
  palette = shuffle([0, 1, 2, 3, 4, 5], this.random);
  controls = control(
    ["secondary", this.t("Undo", "Deshacer")],
    ["use", this.t("Reset", "Reiniciar")],
  );
  setup() {
    const n = 2 + this.round;
    this.tubes = Array.from({ length: n }, (_, i) =>
      Array.from(
        { length: 4 },
        (_, j) => this.palette[(i + (this.pour ? Math.floor(j / 2) : j)) % n],
      ),
    );
    this.tubes.push([], []);
    this.cols = this.tubes.length;
    this.rows = 1;
    this.side = 338 / this.cols;
    this.left = 11;
    this.cursor = 0;
    this.selected = -1;
    this.history = [];
    this.status = this.round + " / 4";
  }
  key(a: string) {
    if (a === "use") this.setup();
    else if (a === "secondary") {
      this.tubes = this.history.pop() ?? this.tubes;
      this.selected = -1;
    } else super.key(a);
  }
  choose(i: number) {
    this.play();
    const dest = this.tubes[i];
    if (this.selected < 0) {
      if (dest.length) {
        this.selected = i;
        this.sound(314);
      }
      return;
    }
    const src = this.tubes[this.selected],
      v = src.at(-1)!;
    this.selected = -1;
    if (src === dest) return;
    if (dest.length === 4 || (dest.length && dest.at(-1) !== v)) {
      this.sound(123);
      this.selected = dest.length ? i : -1;
      return;
    }
    this.history.push(this.tubes.map((t) => t.slice()));
    do {
      dest.push(src.pop()!);
    } while (this.pour && src.at(-1) === v && dest.length < 4);
    this.sound(400 + dest.length * 60);
    if (
      this.tubes.every(
        (t) => !t.length || (t.length === 4 && t.every((v) => v === t[0])),
      )
    ) {
      this.hit(Math.max(50, 500 - 5 * this.history.length), 180, 180);
      if (this.next(4)) this.setup();
    }
  }
  pointer(k: Touch, x: number, y: number) {
    if (k !== "start" || y < 45 || y > 335) return;
    const i = Math.floor((x - this.left) / this.side);
    if (i >= 0 && i < this.cols) {
      this.cursor = i;
      this.choose(i);
    }
  }
  paint(c: Pen) {
    const w = Math.min(54, this.side - 6);
    this.tubes.forEach((items, i) => {
      const x = this.center(i).x,
        y = 303 - (i === this.selected ? 26 : 0);
      box(
        c,
        x - w / 2,
        y - 208,
        w,
        210,
        [5, 5, 18, 18],
        i === this.selected ? "#4a637d" : "#213550",
      );
      line(
        c,
        x - w / 2,
        y - 206,
        x + w / 2,
        y - 206,
        i === this.cursor ? "#fff" : "#6589ab",
        5,
      );
      items.forEach((v, j) => {
        const Y = y - 26 - 46 * j;
        if (this.pour)
          box(
            c,
            x - w / 2 + 4,
            Y - 23,
            w - 8,
            46,
            j === 0 ? [0, 0, 14, 14] : 1,
            colors[v],
          );
        else jewel(c, x, Y, Math.min(20, w * 0.46), colors[v]);
        label(c, x, Y, "●◆▲■✦✚"[v], 13, "#102335aa");
      });
      label(c, x, 336, i + 1, 15, i === this.cursor ? "#fff" : "#8c9fb7");
    });
    label(
      c,
      180,
      383,
      this.t("Moves ", "Movimientos ") + this.history.length,
      15,
      this.accent,
    );
  }
}
