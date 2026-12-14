import { Campaign, launch, cycle, slots, outline } from "../studio/campaign";
import { pine, poly } from "../studio/paint";
import { box, dot, line, label, type Pen } from "../quick/art";
import { field } from "../quick/series";
const cells = cycle(25),
  hues = ["#96bb81", "#56d9ff", "#ff886b"],
  forts = [-1, 22, 2];
const routes = cells.map((i) =>
  cells.filter(
    (j) =>
      Math.abs((i % 5) - (j % 5)) +
        Math.abs(Math.floor(i / 5) - Math.floor(j / 5)) ===
      1,
  ),
);
const valleys = [
  { pass: [5, 9, 15, 19], gold: [6, 8, 12, 16, 18] },
  { pass: [7, 17, 10, 14], gold: [5, 9, 12, 15, 19] },
  { pass: [6, 13, 18, 11], gold: [5, 9, 12, 15, 19] },
];
function castle(c: Pen, x: number, y: number, hue: string) {
  box(c, x - 13, y, 26, 16, 2, "#f1d7b3");
  for (const d of [-13, 13]) {
    box(c, x + d - 5, y - 12, 10, 28, 1, "#fcf3d8");
    poly(c, "#34455d", x + d - 8, y - 12, x + d, y - 24, x + d + 8, y - 12);
    box(c, x + d - 2, y - 8, 4, 7, 2, "#30374a");
  }
  box(c, x - 5, y + 4, 10, 12, [4, 4, 0, 0], "#293544");
  line(c, x, y, x, y - 22, "#273641");
  poly(c, hue, x, y - 22, x + 13, y - 18, x, y - 13);
}
export class Play extends Campaign {
  setup(map: number) {
    return slots(
      "c",
      cells.map((i) =>
        valleys[map].pass.includes(i) ? -1 : i === 2 ? 2 : i === 22 ? 1 : 0,
      ),
    );
  }
  initial() {
    return { map: 0, finished: 0, ...this.setup(0) };
  }
  get(i: number) {
    return this.s["c" + i];
  }
  value(i: number) {
    return valleys[this.s.map].gold.includes(i) ? 3 : 1;
  }
  sum(p: number) {
    return cells.reduce(
      (n, i) => n + (this.get(i) === p ? this.value(i) : 0),
      0,
    );
  }
  options(p: number) {
    return cells.filter(
      (i) => this.get(i) === 0 && routes[i].some((j) => this.get(j) === p),
    );
  }
  closed(p: number) {
    return routes[forts[p]].filter((i) => this.get(i) === 3 - p).length >= 2;
  }
  chooseAI() {
    const legal = this.options(2);
    const weight = (i: number) => {
      if (routes[22].includes(i) && routes[22].some((j) => this.get(j) === 2))
        return 100;
      const contested = routes[i].some((j) => this.get(j) === 1);
      return (
        this.value(i) * 2 +
        Number(contested) * 4 +
        Math.floor(i / 5) +
        this.roll(i) * 4
      );
    };
    return legal.sort((a, b) => weight(b) - weight(a))[0];
  }
  refresh() {
    this.status =
      this.t("Valley ", "Valle ") +
      (this.s.map + 1) +
      "/3 · " +
      this.sum(1) +
      " : " +
      this.sum(2);
    this.hint = this.t(
      "Blue moves first. Take two plots beside the red keep or finish with more land. Gold is worth three.",
      "Azul empieza. Toma dos casillas junto al castillo rojo o termina con más puntos. El oro vale tres.",
    );
    if (
      this.s.finished === 2 ||
      (this.s.finished && this.s.map === valleys.length - 1)
    )
      this.end(this.s.finished === 1);
  }
  act(i: number) {
    if (this.s.finished) {
      if (
        i === 25 &&
        this.s.finished === 1 &&
        this.s.map < valleys.length - 1
      ) {
        Object.assign(this.s, this.setup(++this.s.map));
        this.s.finished = 0;
        this.commit();
      }
      return;
    }
    if (!this.options(1).includes(i)) return;
    this.s["c" + i] = 1;
    while (!this.closed(2)) {
      const j = this.chooseAI();
      if (j === undefined) break;
      this.s["c" + j] = 2;
      if (this.closed(1) || this.options(1).length) break;
    }
    if (
      this.closed(2) ||
      this.closed(1) ||
      (!this.options(1).length && !this.options(2).length)
    ) {
      this.s.finished =
        this.closed(2) || (!this.closed(1) && this.sum(1) > this.sum(2))
          ? 1
          : 2;
    }
    this.commit(
      10 * this.value(i) + (this.s.finished === 1 ? 100 : 0),
      72 + (i % 5) * 54,
      109 + Math.floor(i / 5) * 54,
    );
  }
  paint(c: Pen) {
    this.begin();
    field(c, "#437373", "#1a3546");
    const moves = this.options(1);
    this.ribbon(
      c,
      this.t("Blue ", "Azul ") +
        this.sum(1) +
        "     •     " +
        this.t("Red ", "Rojo ") +
        this.sum(2) +
        "     •     " +
        this.t("Gold +3", "Oro +3"),
    );
    for (let i = 0; i < 10; i++) {
      pine(c, 12 + (i % 2) * 336, 70 + i * 32, 1.5);
    }
    for (const i of cells) {
      const v = this.get(i),
        x = 72 + (i % 5) * 54,
        y = 109 + Math.floor(i / 5) * 54;
      box(c, x - 26, y - 24, 52, 53, 7, "#173343");
      box(c, x - 26, y - 27, 52, 52, 7, v < 0 ? "#4c6474" : hues[v]);
      if (v < 0) {
        poly(c, "#223750", x - 23, y + 16, x - 1, y - 21, x + 22, y + 16);
        poly(c, "#f7f5dd", x - 9, y - 8, x - 1, y - 21, x + 7, y - 8);
      } else if (forts.includes(i))
        castle(c, x, y, v === 1 ? "#166dae" : "#aa363f");
      else if (v) {
        line(c, x - 7, y + 13, x - 7, y - 15, "#132636", 3);
        poly(
          c,
          v === 1 ? "#125697" : "#a62440",
          x - 7,
          y - 15,
          x + 15,
          y - 8,
          x - 7,
          y,
        );
      } else if (this.value(i) === 3) {
        dot(c, x, y, 12, "#b97127");
        dot(c, x, y - 2, 11, "#ffe16c");
        label(c, x, y, "3", 14, "#653638");
      } else if (moves.includes(i)) label(c, x, y, "+", 23, "#173444");
      else pine(c, x, y + 12, 0.9);
      if (moves.includes(i) && !this.s.finished) {
        outline(c, x - 25, y - 26, 50, 50, "#eaffff", 3);
        this.target(c, i, x - 26, y - 27, 52, 52);
      }
    }
    label(c, 180, 56, this.t("Rival keep", "Fortaleza rival"), 14, "#ffaf8e");
    if (this.s.finished === 1 && !this.over)
      this.button(
        c,
        25,
        45,
        359,
        270,
        41,
        this.t("Valley secured · Next →", "Valle conquistado · Seguir →"),
        "",
        true,
      );
    else
      label(c, 180, 378, this.t("Your keep", "Tu fortaleza"), 16, this.accent);
  }
}
export const create = launch(Play, "#62d9ff");
