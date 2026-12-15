import { Campaign, slots, cycle, outline } from "../studio/campaign";
import { house, pine, poly } from "../studio/paint";
import { dot, box, line, label, type Pen } from "../quick/art";
import { field } from "../quick/series";
const side = 6,
  tiles = cycle(side ** 2),
  stations = [0, 4, 17, 19, 30, 34],
  water = [2, 8, 15, 16, 22, 28, 27, 26, 32],
  peaks = [7, 13, 24, 11, 21],
  adjacent = (a: number, b: number) =>
    Math.abs((a % side) - (b % side)) +
      Math.abs(Math.floor(a / side) - Math.floor(b / side)) ===
    1;
const cost = (i: number) =>
  water.includes(i) ? 42 : peaks.includes(i) ? 28 : 12;
const pt = (i: number) => [
  40 + (i % side) * 56,
  68 + Math.floor(i / side) * 53,
];
export class Play extends Campaign {
  initial() {
    return {
      cash: 82,
      trains: 1,
      day: 1,
      ...slots(
        "t",
        tiles.map((i) => +(i === 0)),
      ),
    };
  }
  built(i: number) {
    return this.s["t" + i];
  }
  count() {
    return stations.filter((i) => this.built(i)).length;
  }
  income() {
    return 7 + this.s.trains * (this.count() - 1) * 6;
  }
  refresh() {
    this.status = this.count() + "/6 · $" + this.s.cash;
    this.hint = this.t(
      "Connect all six stations in 16 days. Extend from a lit track. Collect fares each day.",
      "Conecta las seis estaciones en 16 días. Extiende la vía iluminada y cobra cada día.",
    );
    if (this.count() === stations.length || this.s.day > 16)
      this.end(this.count() === stations.length);
  }
  act(i: number) {
    const s = this.s;
    if (i === 36) {
      s.cash += this.income();
      s.day++;
      this.commit();
      return;
    }
    if (i === 37) {
      if (s.trains >= 4 || !this.pay(45)) return;
      s.trains++;
      this.commit();
      return;
    }
    if (this.built(i)) return;
    if (!tiles.some((j) => this.built(j) && adjacent(i, j))) {
      this.say(this.t("Build next to a track", "Construye junto a una vía"));
      return;
    }
    if (!this.pay(cost(i))) return;
    s["t" + i] = 1;
    const [x, y] = pt(i);
    this.commit(stations.includes(i) ? 200 : 5, x, y);
  }
  paint(c: Pen) {
    this.begin();
    field(c, "#173648", "#315b51");
    const edges: number[][] = [];
    for (const i of tiles) {
      const [x, y] = pt(i);
      box(
        c,
        x - 27,
        y - 25,
        54,
        51,
        6,
        water.includes(i)
          ? "#3489b2"
          : peaks.includes(i)
            ? "#7a8574"
            : i % 3
              ? "#4c9270"
              : "#5c9f71",
      );
      if (water.includes(i))
        for (let j = 0; j < 4; j++)
          box(c, x - 20 + (j % 2) * 12, y - 18 + j * 10, 18, 2, 1, "#9ce3ff88");
      else if (peaks.includes(i)) {
        poly(c, "#424962", x - 22, y + 10, x, y - 20, x + 22, y + 10);
        poly(c, "#eee", x - 8, y - 9, x, y - 20, x + 8, y - 9);
      } else if (!this.built(i)) pine(c, x - 9, y + 5, 0.85);
    }
    for (const i of tiles)
      if (this.built(i)) {
        const [x, y] = pt(i);
        dot(c, x, y, 7, "#473a34");
        for (const j of [i + 1, i + side])
          if (this.built(j) && adjacent(i, j)) {
            const [u, v] = pt(j);
            edges.push([x, y, u, v]);
            line(c, x, y, u, v, "#232537", 12);
            line(c, x, y, u, v, "#ffd386", 7);
            line(c, x, y, u, v, "#775846", 4);
          }
      }
    for (const i of tiles) {
      const [x, y] = pt(i);
      if (stations.includes(i)) {
        house(c, x, y + 6, this.built(i) ? "#ffe893" : "#ff8870", 2, 25);
        label(c, x, y - 12, String.fromCharCode(65 + stations.indexOf(i)), 13);
      }
      if (
        !this.built(i) &&
        tiles.some((j) => this.built(j) && adjacent(i, j))
      ) {
        outline(c, x - 25, y - 24, 50, 48, "#fff49f");
        box(c, x - 17, y + 5, 34, 17, 4, "#132335");
        label(c, x, y + 14, "$" + cost(i), 12, "#fff09b");
      }
      this.target(c, i, x - 27, y - 25, 54, 51);
    }
    for (let j = 0; j < this.s.trains && edges.length; j++) {
      const [x, y, u, v] =
          edges[Math.floor((this.clock * 0.7 + j * 2) % edges.length)],
        k = (this.clock * 0.7) % 1;
      c.save();
      c.translate(x + (u - x) * k, y + (v - y) * k);
      c.rotate(Math.atan2(v - y, u - x));
      box(c, -11, -6, 22, 12, 4, "#d14431");
      box(c, -9, -5, 14, 9, 2, "#ff9266");
      dot(c, 8, 0, 3, "#fff");
      c.restore();
    }
    this.ribbon(
      c,
      this.t("Day ", "Día ") +
        Math.min(16, this.s.day) +
        "/16    •    " +
        this.s.trains +
        (this.s.trains === 1
          ? this.t(" train", " tren")
          : this.t(" trains", " trenes")),
    );
    this.button(
      c,
      37,
      12,
      362,
      156,
      40,
      this.s.trains === 4 ? "MAX" : this.t("+ Train  $45", "+ Tren  $45"),
    );
    this.button(
      c,
      36,
      175,
      362,
      173,
      40,
      this.t("Day +$", "Día +$") + this.income(),
      "",
      true,
    );
  }
}
