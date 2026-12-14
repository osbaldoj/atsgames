import { Campaign, launch, slots, cycle } from "../studio/campaign";
import { house, poly, pine } from "../studio/paint";
import { box, dot, line, label, type Pen } from "../quick/art";
import { field } from "../quick/series";
const fleet = [
  { seats: 30, delay: 1, hue: "#ff966c" },
  { seats: 55, delay: 2, hue: "#89dafa" },
  { seats: 85, delay: 3, hue: "#fcdb68" },
];
const lanes = cycle(3),
  goal = 850,
  close = 18;
function plane(c: Pen, x: number, y: number, k: number, hue: string) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  poly(c, "#cddfe8", -13, 0, -22, -23, -16, -23, 7, 0, -16, 23, -22, 23);
  box(c, -30, -5, 62, 10, 5, "#fbfaf1");
  poly(c, hue, -21, 0, -32, -12, -28, -13, -14, 0, -28, 13, -32, 12);
  box(c, 19, -4, 5, 8, 2, "#28507b");
  for (let i = 0; i < 6; i++) dot(c, -10 + i * 4, 0, 1, hue);
  c.restore();
}
export class Play extends Campaign {
  selected = 0;
  initial() {
    return {
      cash: 55,
      open: 1,
      crew: 0,
      passengers: 0,
      hour: 0,
      ...slots("q", lanes),
      ...slots("busy", [0, 0, 0]),
      ...slots("dock", lanes),
    };
  }
  refresh() {
    const s = this.s;
    this.status = s.passengers + "/" + goal + " · $" + s.cash;
    this.hint = this.t(
      "Pick a flight, then a free runway. Move the clock to board passengers before closing.",
      "Elige vuelo y pista libre. Avanza el reloj para embarcar antes del cierre.",
    );
    if (s.passengers >= goal || s.hour >= close) {
      this.end(s.passengers >= goal);
      this.status = s.passengers + this.t(" passengers", " pasajeros");
    }
  }
  act(id: number) {
    const s = this.s;
    if (id < 3) {
      this.selected = id;
      return;
    }
    if (id < 6) {
      const i = id - 3;
      if (i >= s.open) {
        if (!this.pay(105)) return;
        s.open++;
      } else {
        if (s["busy" + i]) {
          this.say(this.t("Runway occupied", "Pista ocupada"));
          return;
        }
        const q = "q" + this.selected,
          f = fleet[s[q]];
        s["dock" + i] = s[q];
        s["busy" + i] = Math.max(1, f.delay - s.crew);
        s[q] = Math.floor(this.roll(9) * fleet.length);
      }
    } else if (id === 6) {
      if (s.crew || !this.pay(125)) return;
      s.crew = 1;
    } else {
      s.hour++;
      let count = 0;
      for (const i of lanes)
        if (s["busy" + i] && !--s["busy" + i])
          count += fleet[s["dock" + i]].seats;
      s.cash += count + 5;
      s.passengers += count;
      this.commit(count, 210, 135);
      return;
    }
    this.commit();
  }
  paint(c: Pen) {
    this.begin();
    field(c, "#336b68", "#163346");
    const s = this.s;
    for (let i = 0; i < 10; i++) pine(c, 18 + i * 37, 90, 0.8);
    for (let i = 0; i < 4; i++) house(c, 55 + i * 61, 97, "#6292ae", 2, 56);
    house(c, 309, 98, "#fdb85a", 6, 18);
    box(c, 287, 39, 44, 14, 4, "#183957");
    box(c, 290, 42, 38, 6, 2, "#9df3ff");
    box(c, 0, 99, 360, 210, 0, "#536477");
    for (const i of lanes) {
      const y = 107 + i * 67,
        b = s["busy" + i],
        open = i < s.open;
      box(c, 10, y, 340, 58, 6, open ? "#253544" : "#39485b");
      if (open) {
        for (let j = 0; j < 18; j++) {
          box(c, 18 + j * 18, y + 28, 10, 2, 1, "#d6e7ee");
          for (const v of [5, 53])
            dot(c, 20 + j * 18, y + v, 1.6, b ? "#ff9165" : "#72fccc");
        }
        box(c, 20, y + 14, 42, 30, 4, "#173049");
        label(c, 41, y + 30, "0" + (i + 1), 16);
        if (b)
          plane(
            c,
            130 + Math.sin(this.clock * 2) * 7,
            y + 29,
            1,
            fleet[s["dock" + i]].hue,
          );
        box(c, 208, y + 14, 131, 30, 6, "#112233");
        label(
          c,
          273,
          y + 29,
          b
            ? fleet[s["dock" + i]].seats + " · " + b + " h"
            : this.t("Assign", "Asignar"),
          14,
          b ? "#ffc25b" : this.accent,
        );
        this.target(c, i + 3, 10, y, 340, 58);
      } else if (i === s.open)
        this.button(
          c,
          i + 3,
          10,
          y,
          340,
          58,
          this.t("+ Runway  $105", "+ Pista  $105"),
        );
    }
    for (const i of lanes) {
      const x = 9 + i * 115,
        f = fleet[s["q" + i]];
      this.button(c, i, x, 314, 111, 48, "", "", this.selected === i, f.hue);
      plane(c, x + 27, 337, 0.56, f.hue);
      label(
        c,
        x + 77,
        338,
        f.seats + " · " + Math.max(1, f.delay - s.crew) + "h",
        13,
        this.selected === i ? "#0c2032" : "white",
      );
    }
    this.button(
      c,
      6,
      9,
      368,
      165,
      35,
      s.crew
        ? this.t("Crew ✓", "Equipo ✓")
        : this.t("Crew −1h  $125", "Equipo −1h  $125"),
    );
    this.button(
      c,
      7,
      181,
      368,
      166,
      35,
      this.t("Next hour →", "Avanzar 1 h →"),
      "",
      true,
    );
    this.ribbon(
      c,
      this.t("Hour ", "Hora ") +
        s.hour +
        " / " +
        close +
        "    •    " +
        this.t("Goal", "Meta") +
        "  " +
        goal,
    );
  }
}
export const create = launch(Play, "#6af4cd");
