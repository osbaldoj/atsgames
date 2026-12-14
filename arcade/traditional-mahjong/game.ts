import { Campaign, launch, cycle, slots, outline } from "../studio/campaign";
import { box, label, type Pen } from "../quick/art";
import { field } from "../quick/series";
import { deck, group, claims, wins, discard, pung, kong, seats } from "./rules";
function sym(t: number) {
  return t < 27
    ? String((t % 9) + 1) + ["●", "B", "C"][Math.floor(t / 9)]
    : ["E", "S", "W", "N", "R", "G", "白"][t - 27];
}
function tile(c: Pen, x: number, y: number, w: number, t: number) {
  const h = w * 1.13,
    col = ["#1961af", "#138368", "#b64237", "#472960"][Math.floor(t / 9)];
  box(c, x, y + 3, w, h, 4, "#bb9f72");
  box(c, x, y, w, h, 4, "#fff5d6");
  label(c, x + w / 2, y + h * 0.5, sym(t), w * 0.46, col);
}
const capacity = 14,
  wall = 136;
export class Play extends Campaign {
  cards: number[] = [];
  pickIndex = -1;
  initial() {
    const data = {
      draw: 53,
      last: -1,
      from: -1,
      done: -1,
      ...slots("d", Array(8).fill(-1)),
      ...slots("h", Array(56).fill(-1)),
      ...slots("m", Array(16).fill(-1)),
    };
    const cards = deck(this.seed);
    for (const i of seats)
      this.write(
        data,
        i,
        cards.slice(i * 13, (i + 1) * 13).concat(i ? [] : [cards[52]]),
      );
    return data;
  }
  hand(i: number) {
    return cycle(capacity)
      .map((j) => this.s["h" + (i * capacity + j)])
      .filter((t) => t >= 0);
  }
  meld(i: number) {
    return seats.map((j) => this.s["m" + (i * 4 + j)]).filter((t) => t >= 0);
  }
  write(s: Record<string, number>, i: number, hand: number[]) {
    hand.sort((a, b) => a - b);
    for (let j = 0; j < capacity; j++)
      s["h" + (i * capacity + j)] = hand[j] ?? -1;
  }
  refresh() {
    if (!this.cards.length) this.cards = deck(this.s.seed);
    if (
      !this.waiting() &&
      this.s.done < 0 &&
      wins(this.hand(0), this.meld(0).length)
    )
      this.s.done = 0;
    this.status = this.t("Wall ", "Muro ") + (wall - this.s.draw);
    this.hint = this.waiting()
      ? this.t(
          "Claim this discard or pass. Make four groups and a pair, or seven pairs.",
          "Reclama o pasa. Forma cuatro grupos y un par, o siete pares.",
        )
      : this.t(
          "Tap a tile twice to discard. Match triples or runs in one suit. B bamboo, C characters, ● dots.",
          "Toca dos veces para descartar. Junta tríos o escaleras del mismo palo. B bambú, C caracteres, ● círculos.",
        );
    if (this.s.done >= 0) {
      this.status =
        this.s.done === 0
          ? this.t("Mahjong!", "¡Mahjong!")
          : this.s.done === 4
            ? this.t("Draw", "Empate")
            : "CPU " + this.s.done + " · Mahjong";
      this.end(this.s.done === 0);
    }
  }
  waiting() {
    return this.s.last >= 0;
  }
  options(i: number) {
    const s = this.s;
    if (!this.waiting() || s.from === i) return [];
    return claims(this.hand(i), s.last, (s.from + 1) % 4 === i, s.draw < wall);
  }
  draw(i: number) {
    if (this.s.draw === wall) {
      this.s.done = 4;
      return;
    }
    this.write(this.s, i, this.hand(i).concat(this.cards[this.s.draw++]));
    if (wins(this.hand(i), this.meld(i).length)) this.s.done = i;
  }
  throwTile(i: number, t: number) {
    const h = this.hand(i);
    h.splice(h.indexOf(t), 1);
    this.write(this.s, i, h);
    this.s.last = t;
    this.s.from = i;
    for (let d = 1; d < 4; d++) {
      const j = (i + d) % 4;
      if (wins(this.hand(j).concat(t), this.meld(j).length)) {
        this.write(this.s, j, this.hand(j).concat(t));
        this.s.done = j;
        return;
      }
    }
  }
  take(i: number, code: number) {
    const h = this.hand(i).concat(this.s.last);
    for (const tile of group(code)) h.splice(h.indexOf(tile), 1);
    this.s["m" + (4 * i + this.meld(i).length)] = code;
    this.write(this.s, i, h);
    this.s.last = -1;
    if (code >= kong) this.draw(i);
  }
  // Resolve winning hands before other calls. A pung or kong takes precedence over a run.
  resolve(pass = false) {
    while (this.s.done < 0) {
      const s = this.s;
      const next = (s.from + 1) % 4;
      let caller = -1,
        code = -1;
      for (let d = 1; d < 4; d++) {
        const i = (s.from + d) % 4;
        if (!i && pass) continue;
        const opt = this.options(i)[0];
        if (opt === undefined) continue;
        if (opt >= pung || caller < 0) {
          caller = i;
          code = opt;
        }
        if (opt >= pung) break;
      }
      pass = false;
      if (caller === 0) return;
      if (caller > 0) this.take(caller, code);
      else {
        for (let k = 7; k > 0; k--) s["d" + k] = s["d" + (k - 1)];
        s.d0 = s.last;
        s.last = -1;
        this.draw(next);
        caller = next;
      }
      if (this.s.done >= 0 || caller === 0) return;
      this.throwTile(caller, discard(this.hand(caller)));
    }
  }
  act(i: number) {
    if (this.waiting()) {
      if (i === 24) this.resolve(true);
      else {
        const claim = this.options(0)[i - 20];
        if (claim === undefined) return;
        this.take(0, claim);
      }
    } else {
      const tile = this.hand(0)[i];
      if (tile === undefined) return;
      if (i !== this.pickIndex) {
        this.pickIndex = i;
        this.sound(450);
        return;
      }
      this.throwTile(0, tile);
      this.resolve();
    }
    this.pickIndex = -1;
    this.focusId = -1;
    this.commit(this.s.done === 0 ? 500 : 5, 180, 135);
  }
  paint(c: Pen) {
    this.begin();
    field(c, "#20554e", "#082429");
    this.ribbon(
      c,
      this.waiting()
        ? this.t("Discard", "Descarte") +
            "   CPU " +
            this.s.from +
            "    ·    " +
            sym(this.s.last)
        : this.t(
            "Four groups + pair   /   Seven pairs",
            "4 grupos + par   /   7 pares",
          ),
    );
    for (const i of [1, 2, 3]) {
      const x = 8 + (i - 1) * 116;
      box(c, x, 40, 110, 68, 9, "#0a2c30");
      label(
        c,
        x + 55,
        55,
        "CPU " + i + "   ·   " + this.hand(i).length,
        12,
        "#aeeedd",
      );
      const m = this.meld(i);
      if (!m.length)
        for (let k = 0; k < 8; k++)
          box(c, x + 11 + k * 11, 73, 9, 21, 2, "#579f92");
      m.forEach((a, j) => {
        tile(c, x + 5 + j * 25, 70, 21, a % 100);
        label(
          c,
          x + 15 + j * 25,
          102,
          a >= kong ? "4" : a >= pung ? "3" : "↗",
          10,
        );
      });
    }
    label(c, 180, 123, this.t("Discard river", "Descartes"), 12, "#91c9b7");
    for (let j = 0; j < 8; j++) {
      const t = this.s["d" + j],
        x = 22 + j * 40;
      if (t >= 0) tile(c, x, 137, 34, t);
      else box(c, x, 137, 34, 38, 5, "#0d3c3c");
    }
    const m = this.meld(0);
    if (!m.length)
      label(
        c,
        180,
        217,
        this.t("Claimed sets appear here", "Aquí aparecerán tus grupos"),
        13,
        "#b0d5bd",
      );
    m.forEach((v, i) =>
      group(v).forEach((t, j) => tile(c, 7 + i * 87 + j * 20, 199, 19, t)),
    );
    const hand = this.hand(0);
    hand.forEach((t, i) => {
      const x = 10 + (i % 7) * 49,
        y = 244 + Math.floor(i / 7) * 59 - (this.pickIndex === i ? 9 : 0);
      tile(c, x, y, 44, t);
      if (this.pickIndex === i) outline(c, x, y, 44, 50, this.accent, 3);
      if (!this.waiting())
        this.target(c, i, x, y, 45, this.pickIndex === i ? 63 : 54);
    });
    if (this.waiting()) {
      const options = this.options(0),
        w = 260 / options.length;
      options.forEach((v, i) =>
        this.button(
          c,
          20 + i,
          5 + i * w,
          365,
          w - 5,
          38,
          v >= kong ? "Kong" : v >= pung ? "Pung" : "Chi " + sym(v),
          "",
          true,
        ),
      );
      this.button(c, 24, 267, 365, 87, 38, this.t("Pass", "Pasar"));
    } else
      label(
        c,
        180,
        384,
        this.pickIndex < 0
          ? this.t("Choose a discard", "Elige tu descarte")
          : this.t("Tap again to discard ", "Toca para descartar ") +
              sym(hand[this.pickIndex]),
        15,
        this.accent,
      );
  }
}
export const create = launch(Play, "#ffcd64");
