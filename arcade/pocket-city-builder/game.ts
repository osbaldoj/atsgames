import { Campaign, launch, slots, cycle } from "../studio/campaign";
import { house, poly, pine } from "../studio/paint";
import { box, dot, label, type Pen } from "../quick/art";
import { field } from "../quick/series";
const lots = cycle(25),
  prices = [20, 31, 15, 0],
  goal = 120;
const center = (i: number) => [
  180 + ((i % 5) - Math.floor(i / 5)) * 34,
  79 + ((i % 5) + Math.floor(i / 5)) * 22,
];
const neighbors = lots.map((i) =>
  lots.filter(
    (j) =>
      Math.abs((i % 5) - (j % 5)) +
        Math.abs(Math.floor(i / 5) - Math.floor(j / 5)) ===
      1,
  ),
);
export class Play extends Campaign {
  tool = 0;
  initial() {
    return {
      cash: 90,
      year: 1,
      ...slots(
        "lot",
        lots.map((i) => (i === 12 ? 1 : i === 13 ? 2 : 0)),
      ),
    };
  }
  get(i: number) {
    return this.s["lot" + i];
  }
  stats() {
    let people = 0,
      income = 7;
    for (const i of lots) {
      const near = neighbors[i].map((n) => this.get(n));
      if (this.get(i) === 1)
        people +=
          5 +
          near.filter((x) => x === 3).length * 5 +
          (near.includes(2) ? 4 : 0);
      if (this.get(i) === 2)
        income += 3 + near.filter((x) => x === 1).length * 4;
    }
    return { people, income: income + Math.floor(people / 5) };
  }
  refresh() {
    this.status = this.stats().people + "/" + goal + " · $" + this.s.cash;
    this.hint = this.t(
      "Pick a tool and a lot. Homes gain residents near parks and shops. Shops earn more near homes.",
      "Elige obra y terreno. Las casas crecen junto a tiendas y parques. Las tiendas ganan más junto a casas.",
    );
    if (this.stats().people >= goal || this.s.year > 10)
      this.end(this.stats().people >= goal);
  }
  act(i: number) {
    if (i === 29) {
      this.s.cash += this.stats().income;
      this.s.year++;
      this.commit();
      return;
    }
    if (i >= 25) {
      this.tool = i - 25;
      return;
    }
    if (this.tool === 3) {
      if (!this.get(i)) return;
      this.s.cash += Math.floor(prices[this.get(i) - 1] / 2);
      this.s["lot" + i] = 0;
    } else {
      if (this.get(i)) {
        this.say(
          this.t(
            "Use Clear to replace a building",
            "Usa Quitar para sustituir un edificio",
          ),
        );
        return;
      }
      if (!this.pay(prices[this.tool])) return;
      this.s["lot" + i] = this.tool + 1;
    }
    const [x, y] = center(i);
    this.commit(Math.max(0, this.stats().people * 10 - this.score), x, y);
  }
  paint(c: Pen) {
    this.begin();
    field(c, "#70ccd4", "#15678e");
    for (let i = 0; i < 55; i++)
      box(
        c,
        (i * 73 + Math.sin(this.clock + i) * 4) % 360,
        35 + ((i * 47) % 279),
        18,
        2,
        1,
        "#fff5",
      );
    for (const i of lots) {
      const [x, y] = center(i);
      poly(
        c,
        "#27634f",
        x - 34,
        y,
        x + 34,
        y,
        x + 34,
        y + 11,
        x,
        y + 33,
        x - 34,
        y + 11,
      );
      poly(c, "#727b85", x - 34, y, x, y - 22, x + 34, y, x, y + 22);
      poly(
        c,
        this.get(i) === 3 ? "#62b579" : "#a3d980",
        x - 29,
        y,
        x,
        y - 19,
        x + 29,
        y,
        x,
        y + 19,
      );
    }
    for (const i of lots) {
      const [x, y] = center(i),
        v = this.get(i);
      if (v === 1)
        house(
          c,
          x,
          y + 5,
          "#fcaa61",
          1 + neighbors[i].filter((j) => this.get(j) > 1).length,
          23,
        );
      if (v === 2) {
        house(c, x, y + 5, "#4289aa", 2, 29);
        for (let k = 0; k < 7; k++)
          box(c, x - 17 + 5 * k, y - 12, 5, 7, 2, k % 2 ? "white" : "#ef6660");
      }
      if (v === 3) {
        pine(c, x - 9, y + 3, 1.15);
        pine(c, x + 9, y + 6, 0.8);
        dot(c, x, y + 10, 3, "#ff7c69");
      }
      if (!v) label(c, x, y, "+", 17, "#377b61");
      this.target(c, i, x - 17, y - 11, 34, 22);
    }
    this.ribbon(
      c,
      this.t("Year ", "Año ") +
        Math.min(10, this.s.year) +
        " / 10    •    " +
        this.t("Goal 120 residents", "Meta 120 habitantes"),
    );
    const names = [
      this.t("Home", "Casa"),
      this.t("Shop", "Tienda"),
      this.t("Park", "Parque"),
      this.t("Clear", "Quitar"),
    ];
    names.forEach((n, j) =>
      this.button(
        c,
        25 + j,
        8 + j * 87,
        307,
        82,
        49,
        n,
        j === 3 ? "↩ 50%" : "$" + prices[j],
        this.tool === j,
      ),
    );
    this.button(
      c,
      29,
      8,
      363,
      343,
      39,
      this.t("Next year   +$", "Siguiente año   +$") + this.stats().income,
      "",
      true,
      "#a6edbf",
    );
  }
  pointer(type: import("../quick/model").Touch, x: number, y: number) {
    if (type === "start" && y >= 32 && y < 307) {
      const i = lots.find((i) => {
        const [u, v] = center(i);
        return Math.abs(u - x) / 34 + Math.abs(v - y) / 22 <= 1;
      });
      if (i !== undefined) this.act(i);
      return;
    }
    super.pointer(type, x, y);
  }
}
export const create = launch(Play, "#ffcd74");
