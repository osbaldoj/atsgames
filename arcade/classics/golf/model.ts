import { initial, range, type Rules } from "../table";
import { deck, rank, suit } from "../rules/patience";
import type { Copy } from "../../kit/core";
import deals from "./deals.json";

export const draw = 7,
  daily = -1,
  classic = 0;
export const dayNumber = () => Math.floor(Date.now() / 86400000);
export const greens = [
  { name: ["Pine Valley", "Valle de pinos"], rows: 3, spare: 5 },
  { name: ["Sunset Bay", "Bahía del sol"], rows: 4, spare: 3 },
  { name: ["Moon Lake", "Lago lunar"], rows: 5, spare: 1 },
] as const;
const holesPerGreen = deals.holes.length / greens.length;
// Version one. Each tuple is [shuffle seed, draw target, streak target].
// Both targets have been replayed together. Par is not a minimum.
export const course = deals.holes.map(([seed, par, chain], index) => {
  const green = Math.floor(index / holesPerGreen),
    region = greens[green];
  return {
    slot: index + 1,
    green,
    seed,
    par,
    chain,
    rows: region.rows,
    limit: Math.min(16, par + region.spare),
  };
});
export function deal(slot: number, seed: number, day = dayNumber()) {
  const hole = course[slot - 1];
  if (hole) return hole;
  const today = slot === daily;
  return {
    slot: today ? daily : classic,
    seed: today ? deals.daily[day % deals.daily.length] : seed,
    green: today ? 1 : 0,
    rows: 5,
    limit: 16,
    chain: 0,
    par: 0,
  };
}
export type Deal = ReturnType<typeof deal>;
export const label = (slot: number, t: Copy) =>
  slot === classic
    ? t("Classic", "Clásico")
    : slot === daily
      ? t("Daily deal", "Reto diario")
      : t("Hole ", "Hoyo ") + slot;
export function setup(d: Deal) {
  const stock = deck(d.seed);
  const piles = range(draw).map(() => stock.splice(0, 5).slice(-d.rows));
  const top = stock.pop()!;
  return {
    ...initial(),
    piles,
    top,
    stock: stock.slice(-d.limit),
    combo: 0,
    longest: 0,
  };
}
export type Table = ReturnType<typeof setup>;
export const legal = (s: Table) =>
  s.piles.flatMap((p, i) =>
    p.length && Math.abs(rank(p[p.length - 1]) - rank(s.top)) === 1 ? [i] : [],
  );
export const remaining = (s: Table) =>
  s.piles.reduce((n, p) => n + p.length, 0);
export const stars = (s: Table, d: Deal) =>
  d.slot > 0 && s.end && !s.lost
    ? 1 +
      Number(d.limit - s.stock.length <= d.par) +
      Number(s.longest >= d.chain)
    : 0;
export const ranks = "A 2 3 4 5 6 7 8 9 10 J Q K".split(" ");
export const face = (v: number) => ranks[rank(v) - 1] + "♠♥♣♦"[suit(v)];
export function targets(s: Table, t: Copy) {
  const n = rank(s.top) - 1;
  return [ranks[n - 1], ranks[n + 1]].filter(Boolean).join(t(" or ", " o "));
}
function paper(v: number, i?: number) {
  const f = face(v),
    cls = "paper " + (suit(v) % 2 ? "red" : "black");
  const inside =
    "<b>" + f + '</b><em aria-hidden="true">' + f.slice(-1) + "</em>";
  if (i === 8)
    return '<div class="' + cls + '" data-move="8">' + inside + "</div>";
  return i === undefined
    ? '<div class="' + cls + '">' + inside + "</div>"
    : '<button class="' +
        cls +
        '" data-move="' +
        i +
        '" aria-label="' +
        f +
        '">' +
        inside +
        "</button>";
}
export const rules: Rules<Table> = {
  init: (seed) => setup(deal(classic, seed)),
  cards: {
    tips: [
      "Consecutive cards build a streak. Drawing resets it.",
      "Encadena cartas para sumar una racha. Robar la corta.",
    ],
    targets: legal,
    moves: (s) => legal(s).map((i) => [i]),
    flights: (_, i) => [[i, 8]],
  },
  play(s, i, t) {
    if (i === draw) {
      if (!s.stock.length) return -1;
      s.top = s.stock.pop()!;
      s.combo = 0;
    } else {
      const p = s.piles[i],
        v = p?.at(-1);
      if (!v || Math.abs(rank(v) - rank(s.top)) !== 1) return -1;
      s.top = p.pop()!;
      s.longest = Math.max(s.longest, ++s.combo);
    }
    if (!remaining(s)) s.end = t("Table cleared", "Mesa despejada");
    else if (!s.stock.length && !legal(s).length) {
      s.end = t("Out of moves", "Sin jugadas");
      s.lost = true;
    }
    return 1;
  },
  hint: (s, t) =>
    legal(s).length
      ? t("Play ", "Juega ") + targets(s, t)
      : t("Draw a card", "Roba una carta"),
  view: (s, t) =>
    '<div class="columns">' +
    s.piles
      .map(
        (p, i) =>
          '<div class="column">' +
          (p.length
            ? p
                .map((v, k) => paper(v, k === p.length - 1 ? i : undefined))
                .join("")
            : '<span class="g-clear">✓</span>') +
          "</div>",
      )
      .join("") +
    '</div><div class="reserve"><div><button data-move="7" class="paper back" aria-label="' +
    t("Draw", "Robar") +
    '" ' +
    (!s.stock.length ? "disabled" : "") +
    "><strong>" +
    s.stock.length +
    "</strong></button><small>" +
    t("Draw", "Robar") +
    "</small></div><div>" +
    paper(s.top, 8) +
    "<small>" +
    t("Target", "Objetivo") +
    "</small></div></div>",
  help: [
    "Clear the columns. Play a bottom card one rank above or below the target, any suit. Aces only connect to twos. Kings only connect to queens.",
    "Vacía las columnas. Juega una carta inferior un valor mayor o menor que el objetivo, de cualquier palo. El as solo conecta con el 2 y el rey con la dama.",
  ],
};
