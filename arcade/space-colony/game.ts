import { Campaign, launch, cycle, slots } from "../studio/campaign";
import { orb, poly } from "../studio/paint";
import { box, dot, line, label, type Pen } from "../quick/art";
import { field, stars } from "../quick/series";
const modules = cycle(4),
  cost = [12, 14, 18, 20],
  shades = ["#f2af5c", "#8fe396", "#a699ff", "#7fe5f5"];
const place = (i: number) => [94 + (i % 2) * 172, 140 + Math.floor(i / 2) * 90];
export class Play extends Campaign {
  initial() {
    return { cash: 45, air: 20, food: 20, day: 1, ...slots("m", [1, 1, 1, 1]) };
  }
  report() {
    const s = this.s,
      storm = s.day % 4 === 0;
    const people = 4 * s.m3;
    const power = s.m0 * 4 - (storm ? 2 : 0),
      need = s.m1 + s.m2 + s.m3;
    const rate = Math.min(1, power / need);
    return {
      people,
      storm,
      power,
      need,
      air: Math.floor(s.m1 * 6 * rate) - people,
      food: Math.floor(s.m2 * 6 * rate) - people,
      ore: Math.floor((6 + people) * rate),
    };
  }
  refresh() {
    const r = this.report(),
      s = this.s;
    this.status = r.people + "/16 · " + s.cash + " ◈";
    this.hint = this.t(
      "Keep 16 settlers alive through day 12. Build life support before habitats. Storms cut power every fourth day.",
      "Mantén 16 colonos hasta el día 12. Prepara aire y alimento antes de ampliar. Hay tormentas cada 4 días.",
    );
    if (s.food < 0 || s.air < 0 || s.day > 12) {
      this.end(s.food >= 0 && s.air >= 0 && r.people >= 16);
      if (!this.won)
        this.status =
          s.air < 0
            ? this.t("No oxygen", "Sin oxígeno")
            : s.food < 0
              ? this.t("No food", "Sin alimento")
              : this.t("Need 16 settlers", "Faltan colonos");
    }
  }
  act(i: number) {
    const s = this.s;
    if (i === 4) {
      const r = this.report();
      s.air += r.air;
      s.food += r.food;
      s.cash += r.ore;
      s.day++;
      this.commit(r.people * 5);
      return;
    }
    if (i === 5) {
      if (!this.pay(8)) return;
      s.air += 9;
      s.food += 9;
    } else {
      if (!this.pay(cost[i])) return;
      s["m" + i]++;
    }
    this.commit();
  }
  paint(c: Pen) {
    this.begin();
    field(c, "#10152f", "#74457e");
    stars(c, this.clock, "#fe94ae");
    orb(c, 285, 88, 54, "#e59c70");
    poly(
      c,
      "#7a526c",
      0,
      161,
      52,
      94,
      119,
      167,
      242,
      162,
      322,
      105,
      360,
      130,
      360,
      408,
      0,
      408,
    );
    poly(c, "#422e51", 0, 160, 144, 147, 360, 188, 360, 408, 0, 408);
    for (let i = 0; i < 50; i++)
      dot(c, (i * 47) % 360, 175 + ((i * i) % 220), 1 + (i % 3), "#94637a");
    const r = this.report(),
      s = this.s;
    const names = [
      this.t("Solar", "Solar"),
      this.t("Oxygen", "Oxígeno"),
      this.t("Farm", "Granja"),
      this.t("Habitat", "Hábitat"),
    ];
    for (const i of modules) {
      const [x, y] = place(i);
      line(c, x, y, 180, 187, "#172339", 12);
      line(c, x, y, 180, 187, shades[i], 2);
    }
    dot(c, 180, 187, 15, "#213449");
    dot(c, 180, 187, 8, "#e4f8fa");
    for (const i of modules) {
      const [x, y] = place(i);
      box(c, x - 42, y - 2, 84, 10, 5, "#1d233d");
      if (i === 0) {
        for (let j = 0; j < 3; j++) {
          const a = x - 41 + j * 29;
          box(c, a, y - 24, 26, 23, 2, "#6585bc");
          for (let k = 0; k < 3; k++)
            for (let l = 0; l < 3; l++)
              box(c, a + 2 + k * 8, y - 22 + l * 7, 6, 5, 1, "#153560");
        }
      } else {
        for (let j = -1; j <= 1; j++) {
          const u = x + j * 24;
          dot(c, u, y - 6, 16, shades[i]);
          box(c, u - 16, y - 6, 32, 10, 1, shades[i]);
          box(c, u - 13, y - 9, 26, 6, 2, "#263757");
          dot(c, u - 6, y - 14, 3, "#fff9");
        }
      }
      this.button(
        c,
        i,
        x - 78,
        y + 9,
        156,
        39,
        names[i] + " ×" + s["m" + i] + "  +" + cost[i] + "◈",
        "",
        false,
        shades[i],
      );
    }
    const sign = (n: number) => (n < 0 ? String(n) : "+" + n);
    [
      "O₂ " + s.air + " (" + sign(r.air) + ")",
      this.t("Food ", "Comida ") + s.food + " (" + sign(r.food) + ")",
      "⚡ " + r.power + "/" + r.need,
    ].forEach((txt, i) => {
      box(c, 6 + i * 117, 39, 114, 34, 7, "#09142bd9");
      label(
        c,
        63 + i * 117,
        56,
        txt,
        13,
        [s.air + r.air < 0, s.food + r.food < 0, r.power < r.need][i]
          ? "#ff786e"
          : "#fff",
      );
    });
    this.ribbon(
      c,
      this.t("Day ", "Día ") +
        Math.min(s.day, 12) +
        "/12    •    " +
        (r.storm
          ? this.t("Solar storm −2 ⚡", "Tormenta solar −2 ⚡")
          : this.t("Colony online", "Colonia activa")),
    );
    this.button(
      c,
      5,
      12,
      300,
      335,
      42,
      this.t(
        "Supply pod   +9 O₂  +9 food   ·  8 ◈",
        "Suministros   +9 O₂  +9 comida   ·  8 ◈",
      ),
    );
    this.button(
      c,
      4,
      12,
      352,
      335,
      44,
      this.t("Next day   +", "Siguiente día   +") + r.ore + " ◈",
      "",
      true,
    );
  }
}
export const create = launch(Play, "#88dcff");
