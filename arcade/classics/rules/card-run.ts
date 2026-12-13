import { tabletop, initial, range, type Rules } from "../table";
import { card, deck, rank } from "./patience";
const init = (seed: number) => {
  const stock = deck(seed);
  return {
    ...initial(),
    piles: range(7).map(() => stock.splice(0, 5)),
    top: stock.pop()!,
    stock,
  };
};
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  cards: {
    tips: [
      "Tap once to play. Finish appears when a continuous run clears every column.",
      "Basta un toque para jugar. Terminar aparece si una secuencia continua vacía las columnas.",
    ],
    targets: (s) => rules.cards!.moves(s).map(([i]) => i),
    moves: (s) =>
      s.piles.flatMap((p, i) =>
        p.length && Math.abs(rank(p.at(-1)!) - rank(s.top)) === 1 ? [[i]] : [],
      ),
    flights: (_, i) => [[i, 8]],
  },
  play(s, i, t) {
    if (i === 7) {
      if (!s.stock.length) return -1;
      s.top = s.stock.pop()!;
    } else {
      const v = s.piles[i]?.at(-1);
      if (!v || Math.abs(rank(v) - rank(s.top)) !== 1) return -1;
      s.top = s.piles[i].pop()!;
    }
    if (s.piles.every((p) => !p.length))
      s.end = t("Table cleared", "Mesa despejada");
    else if (
      !s.stock.length &&
      s.piles.every(
        (p) => !p.length || Math.abs(rank(p.at(-1)!) - rank(s.top)) !== 1,
      )
    ) {
      s.end = t("Out of cards", "Sin cartas");
      s.lost = true;
    }
    return 1;
  },
  hint: (s, t) =>
    t("One up or down", "Sube o baja uno") + " · " + s.stock.length,
  view: (s, t) =>
    `<div class="cards run"><div class="reserve">${card(7, s.stock.length ? -1 : 0, false, "·", t("Draw", "Robar"))}${card(8, s.top, false)}<strong>${t("Target", "Objetivo")}</strong></div><div class="columns">${s.piles.map((p, j) => `<div class="column">${p.map((v, k) => card(k === p.length - 1 ? j : 9 + k + 5 * j, v)).join("")}</div>`).join("")}</div></div>`,
  help: [
    "Clear every column. Tap a bottom card one higher or lower than the target, ignoring suit. Queens connect to kings. Aces never connect to kings. Draw when stuck.",
    "Vacía las columnas. Toca una carta inferior que esté un punto por encima o por debajo del objetivo, sin importar el palo. La dama conecta con el rey. El as solo conecta con el dos. Roba si te atascas.",
  ],
};
export const create = tabletop(rules);
