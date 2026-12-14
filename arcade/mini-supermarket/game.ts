import { Campaign, launch, slots, cycle } from "../studio/campaign";
import { box, dot, line, label, type Pen } from "../quick/art";
import { field } from "../quick/series";
const goods = cycle(3),
  cost = [1, 2, 4],
  colors = ["#ff796b", "#99daf9", "#ffca65"],
  goal = 400;
export class Play extends Campaign {
  initial() {
    return {
      cash: 45,
      staff: 1,
      day: 1,
      yesterday: 0,
      ...slots("s", [4, 3, 2]),
      ...slots("p", [1, 2, 3]),
    };
  }
  demand(i: number) {
    return Math.max(
      1,
      8 + Math.floor(this.roll(5 + i) * 6) - 2 * this.s["p" + i],
    );
  }
  // Demand is fixed for a trading day, independent of the number of purchases.
  roll(salt = 0) {
    return (
      (Math.imul(this.s.day * 1151 + salt * 71 + this.s.seed, 2654435761) >>>
        0) /
      4294967296
    );
  }
  refresh() {
    const s = this.s;
    this.status = "$" + s.cash + " / $" + goal;
    this.hint = this.t(
      "Buy stock and tap prices to change demand. Staff serve 8 items each, top shelf first. Reach $400 in 12 days.",
      "Compra y toca los precios para cambiar la demanda. Cada cajero vende 8 unidades desde arriba. Junta $400 en 12 días.",
    );
    if (s.cash >= goal || s.day > 12) this.end(s.cash >= goal);
  }
  act(id: number) {
    const i = id % 3,
      s = this.s;
    if (id < 3) {
      if (s["s" + i] + 4 > 8 * s.staff) {
        this.say(
          this.t("Hire to expand shelves", "Contrata para ampliar estantes"),
        );
        return;
      }
      if (!this.pay(4 * cost[i])) return;
      s["s" + i] += 4;
    } else if (id < 6) s["p" + i] = (s["p" + i] % 4) + 1;
    else if (id === 6) {
      if (s.staff >= 3 || !this.pay(42)) return;
      s.staff++;
    } else {
      let left = s.staff * 8,
        sales = 0;
      for (const j of goods) {
        const count = Math.min(left, this.demand(j), s["s" + j]);
        sales += count * (cost[j] + s["p" + j]);
        left -= count;
        s["s" + j] -= count;
      }
      s.yesterday = sales;
      s.cash += sales + 2;
      s.day++;
      this.say(
        this.t("Sales $", "Ventas $") +
          sales +
          this.t("   •   Tips $2", "   •   Propinas $2"),
      );
      this.commit(sales);
      return;
    }
    this.commit();
  }
  paint(c: Pen) {
    this.begin();
    field(c, "#794347", "#202337");
    const names = [
        this.t("Apples", "Manzanas"),
        this.t("Milk", "Leche"),
        this.t("Bread", "Pan"),
      ],
      s = this.s;
    for (let j = 0; j < 15; j++)
      box(c, j * 24, 27, 24, 29, [0, 0, 12, 12], j % 2 ? "#fcebc1" : "#ee6551");
    for (const i of goods) {
      const y = 62 + i * 78,
        count = s["s" + i],
        color = colors[i];
      box(c, 8, y, 344, 74, 8, "#301e2c");
      box(c, 8, y + 64, 344, 10, 3, "#bc805b");
      label(
        c,
        87,
        y + 13,
        names[i] + "   " + count + "/" + s.staff * 8,
        13,
        color,
      );
      for (let j = 0; j < Math.min(count, 8); j++) {
        const x = 24 + j * 18;
        if (i === 0) {
          dot(c, x, y + 49, 8, color);
          dot(c, x - 4, y + 46, 2, "#ffcfac");
          line(c, x, y + 42, x + 4, y + 35, "#8ae48c", 3);
        }
        if (i === 1) {
          box(c, x - 7, y + 31, 14, 28, 2, "#f7faf1");
          box(c, x - 7, y + 37, 14, 15, 0, color);
          box(c, x - 4, y + 27, 8, 4, 1, "#459ade");
        }
        if (i === 2) {
          box(c, x - 8, y + 38, 16, 22, 7, color);
          for (let k = 0; k < 3; k++)
            line(c, x - 6, y + 45 + 5 * k, x + 1, y + 41 + 5 * k, "#cb7641");
        }
      }
      this.button(
        c,
        i,
        169,
        y + 6,
        80,
        52,
        "+4",
        "−$" + 4 * cost[i],
        false,
        color,
      );
      this.button(
        c,
        3 + i,
        255,
        y + 6,
        90,
        52,
        "$" + (cost[i] + s["p" + i]) + " ↻",
        this.t("Want ", "Piden ") + this.demand(i),
        true,
        color,
      );
    }
    for (let i = 0; i < 7; i++) {
      const x = 24 + i * 28 + Math.sin(this.clock * 2 + i) * 2;
      box(c, x - 10, 322, 20, 23, 7, colors[i % 3]);
      dot(c, x, 318, 9, i % 2 ? "#db9760" : "#ffcf94");
      box(c, x - 10, 307, 20, 9, 5, "#302539");
    }
    box(c, 8, 339, 193, 10, 3, "#cb9871");
    this.button(
      c,
      6,
      206,
      303,
      146,
      46,
      s.staff === 3 ? "MAX" : this.t("Hire $42", "Contrata $42"),
      this.t("Capacity ", "Capacidad ") + s.staff * 8,
    );
    this.button(
      c,
      7,
      8,
      358,
      344,
      43,
      this.t("Open store  →", "Abrir tienda  →"),
      "",
      true,
    );
    this.ribbon(
      c,
      this.t("Day ", "Día ") +
        Math.min(s.day, 12) +
        " / 12   •   " +
        this.t("Last sales $", "Últimas ventas $") +
        s.yesterday,
    );
  }
}
export const create = launch(Play, "#ffbe67");
