import { Campaign, launch, cycle } from "../studio/campaign";
import { box, dot, line, label, type Pen } from "../quick/art";
import { field } from "../quick/series";
import { pine, house, poly } from "../studio/paint";
const fees = [4, 7, 10],
  weeks = 15,
  goal = 450,
  max = 18,
  holes = cycle(max);
export class Play extends Campaign {
  initial() {
    return {
      week: 1,
      fee: 1,
      cash: 130,
      holes: 3,
      team: 1,
      green: 100,
      guests: 0,
    };
  }
  forecast() {
    const s = this.s,
      rain = this.roll(7) < 0.25;
    const demand = Math.max(0, 22 + s.holes * 3 - 9 * s.fee - (rain ? 10 : 0));
    const guests = Math.min(
      s.holes * 4,
      s.team * 13,
      Math.floor((demand * s.green) / 100),
    );
    return {
      rain,
      guests,
      payout: guests * fees[s.fee] + 8,
      wear: Math.ceil(guests * 0.8) + (rain ? 0 : 6),
    };
  }
  roll(salt: number = 0) {
    return (
      (Math.imul(this.s.seed + this.s.week * 257 + salt, 2654435761) >>> 0) /
      4294967296
    );
  }
  refresh() {
    const s = this.s;
    this.status = s.guests + "/" + goal + " · $" + s.cash;
    this.hint = this.t(
      "Reach 18 holes and 450 visits in 15 weeks. Each worker serves 13 guests. Restore worn greens.",
      "Logra 18 hoyos y 450 visitas en 15 semanas. Cada empleado atiende a 13 clientes. Repara el césped.",
    );
    const won = s.holes === max && s.guests >= goal;
    if (won || s.week > weeks) this.end(won);
  }
  act(i: number) {
    const s = this.s;
    if (i === 0) {
      if (s.holes === max || !this.pay(85)) return;
      s.holes += 3;
    }
    if (i === 1) {
      if (s.team >= 6 || !this.pay(45)) return;
      s.team++;
    }
    if (i === 2) {
      if (s.green === 100 || !this.pay(28)) return;
      s.green = Math.min(100, s.green + 60);
    }
    if (i === 3) s.fee = (s.fee + 1) % fees.length;
    if (i === 4) {
      const { guests, payout, wear } = this.forecast();
      s.guests += guests;
      s.week++;
      s.cash += payout;
      s.green = Math.max(20, s.green - wear);
      this.commit(guests * 5);
      return;
    }
    this.commit();
  }
  paint(c: Pen) {
    this.begin();
    field(c, "#3a9ec0", "#164060");
    const s = this.s,
      f = this.forecast();
    for (let i = 0; i < 60; i++)
      box(
        c,
        ((i * 41) % 360) + Math.sin(this.clock + i) * 4,
        34 + ((i * 67) % 232),
        17,
        2,
        1,
        "#ffffff45",
      );
    box(c, 26, 50, 307, 200, 72, "#ffe4b3");
    box(c, 32, 47, 296, 194, 67, s.green < 38 ? "#9e9b50" : "#53a86e");
    for (const i of holes) {
      const col = i % 6,
        row = Math.floor(i / 6),
        x = 65 + (row % 2 ? 5 - col : col) * 46,
        y = 81 + row * 59;
      if (i >= s.holes) {
        pine(c, x - 4, y + 15, 1.2);
        pine(c, x + 6, y + 22, 0.8);
        continue;
      }
      line(c, x - 7, y + 15, x + 6, y - 9, "#b9da66", 20);
      dot(c, x + 7, y - 8, 11, "#d1ed81");
      dot(c, x - 10, y + 3, 5, "#ffe7a7");
      dot(c, x + 6, y - 8, 2.5, "#1e3947");
      line(c, x + 6, y - 8, x + 6, y - 27, "white");
      poly(c, "#f35740", x + 6, y - 27, x + 18, y - 23, x + 6, y - 19);
      dot(c, x - 7, y + 14, 2, "#fff");
    }
    house(c, 175, 238, "#d87e4a", 2, 70);
    if (f.rain)
      for (let i = 0; i < 65; i++) {
        const y = 34 + ((i * 51 + this.clock * 118) % 201),
          x = (i * 47) % 360;
        line(c, x, y, x - 4, y + 9, "#fff9", 1);
      }
    this.ribbon(
      c,
      this.t("Week ", "Semana ") +
        Math.min(s.week, weeks) +
        "/15   •   " +
        (f.rain ? this.t("Rain", "Lluvia") : this.t("Sun", "Sol")) +
        "   •   " +
        f.guests +
        this.t(" guests", " visitas"),
    );
    const names = [
      this.t("Holes ", "Hoyos ") + s.holes,
      this.t("Staff ", "Equipo ") + s.team,
      this.t("Turf ", "Pasto ") + s.green + "%",
    ];
    const sub = [
      s.holes === max ? "MAX" : "+3   $85",
      s.team === 6 ? "MAX" : "+1   $45",
      s.green === 100 ? "MAX" : "+60%   $28",
    ];
    label(
      c,
      180,
      269,
      this.t("Capacity ", "Capacidad ") +
        Math.min(s.holes * 4, s.team * 13) +
        "   •   " +
        this.t("Wear ", "Desgaste ") +
        f.wear +
        "%",
      14,
    );
    names.forEach((n, j) =>
      this.button(c, j, 8 + j * 116, 290, 111, 52, n, sub[j]),
    );
    this.button(
      c,
      3,
      8,
      349,
      111,
      51,
      this.t("Fee ", "Tarifa ") + "$" + fees[s.fee] + " ↻",
    );
    this.button(
      c,
      4,
      124,
      349,
      227,
      51,
      this.t("Open  +$", "Abrir  +$") + f.payout,
      "",
      true,
    );
  }
}
export const create = launch(Play, "#bdf785");
