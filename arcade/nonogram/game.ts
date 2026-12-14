import { label, tile, type Pen } from "../quick/art";
import { control, Board, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Board {
  side = 52;
  left = 86;
  top = 90;
  cells = Array<number>(25).fill(0);
  cross = false;
  status = "1 / " + images.length;
  controls = control(
    ["secondary", this.t("Mark ×", "Marcar ×")],
    ["use", this.t("Clear", "Limpiar")],
  );
  clues(index: number, column: boolean, answer: boolean) {
    const data = Array.from({ length: 5 }, (_, j) => {
      const i = column ? index + j * 5 : j + index * 5;
      return answer
        ? Number(images[this.round - 1][Math.floor(i / 5)][i % 5])
        : +(this.cells[i] === 1);
    });
    return (data.join("").match(/1+/g) ?? [""]).map((s) => s.length);
  }
  key(a: string) {
    if (a === "secondary") {
      this.cross = !this.cross;
      this.controls[0][1] = this.cross
        ? this.t("Fill", "Pintar")
        : this.t("Mark ×", "Marcar ×");
    } else if (a === "use") this.cells.fill(0);
    else super.key(a);
  }
  choose(i: number) {
    this.play();
    const val = this.cross ? -1 : 1;
    this.cells[i] = this.cells[i] === val ? 0 : val;
    this.sound(323 + i * 8);
    if (
      [false, true].every((col) =>
        [0, 1, 2, 3, 4].every(
          (j) =>
            String(this.clues(j, col, true)) ===
            String(this.clues(j, col, false)),
        ),
      )
    ) {
      this.reward(i, 350);
      if (this.next(images.length)) {
        this.cells.fill(0);
        this.status = this.round + " / " + images.length;
      }
    }
  }
  paint(c: Pen) {
    for (let k = 0; k < 5; k++) {
      const { x } = this.center(k),
        { y } = this.center(k * 5);
      for (const col of [false, true]) {
        const a = this.clues(k, col, true),
          done = String(a) === String(this.clues(k, col, false));
        a.forEach((n, j) =>
          label(
            c,
            col ? x : 79 - (a.length - j) * 20,
            col ? 87 - (a.length - j) * 21 : y,
            n,
            19,
            done ? this.accent : "#fff",
          ),
        );
      }
    }
    this.cells.forEach((v, i) => {
      const { x, y } = this.center(i);
      tile(c, x - 24, y - 24, 48, 48, v === 1 ? this.accent : "#263751");
      if (v < 0) label(c, x, y, "×", 25);
    });
    this.focus(c);
  }
}
export const images = [
  ["01110", "11111", "11011", "11111", "01110"],
  ["01010", "11111", "11111", "01110", "00100"],
  ["00100", "01110", "11111", "00100", "00100"],
  ["01110", "10001", "10101", "10001", "01110"],
  ["11011", "01010", "11111", "10001", "01110"],
  ["00100", "10101", "11111", "11111", "01110"],
];
export const create = entry(Play, 0, listing.controls);
