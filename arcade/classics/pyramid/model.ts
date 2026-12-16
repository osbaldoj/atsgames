import { initial, range, type Rules } from "../table";
import { card, deck, rank } from "../rules/patience";
const faces = "A 2 3 4 5 6 7 8 9 10 J Q K".split(" ");
const init = (seed: number) => {
  const stock = deck(seed);
  return { ...initial(), p: stock.splice(0, 28), stock, waste: [] as number[] };
};
export type Position = ReturnType<typeof init>;
export const exposed = (s: Position, i: number) => {
  const r = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2);
  return i === 29
    ? (s.waste.at(-1) ?? 0)
    : r === 6 || (!s.p[i + r + 1] && !s.p[i + r + 2])
      ? s.p[i]
      : 0;
};
function partners(s: Position, i: number) {
  const value = exposed(s, i);
  if (!value) return [];
  return [...range(28), 29].filter(
    (j) => j !== i && exposed(s, j) && rank(exposed(s, j)) + rank(value) === 13,
  );
}
export const rules: Rules<Position> = {
  init,
  cards: {
    tips: [
      "Drag to match. Double-click or double-tap to pair a card with an exposed match.",
      "Arrastra para emparejar. Haz doble clic o toca dos veces para retirar una pareja disponible.",
    ],
    targets: (s) => (s.pick < 0 ? [] : partners(s, s.pick)),
    shortcut: (s) => partners(s, s.pick)[0],
    moves(s) {
      const available = [...range(28), 29].filter((i) => exposed(s, i));
      const king = available.find((i) => rank(exposed(s, i)) === 13);
      if (king !== undefined) return [[king]];
      return available.flatMap((i) =>
        partners(s, i)
          .filter((j) => j > i)
          .map((j) => [i, j]),
      );
    },
    flights: (s, i) =>
      i === 28
        ? [[28, 29]]
        : s.pick >= 0 && rank(exposed(s, i)) !== 13
          ? [[s.pick], [i]]
          : [[i]],
  },
  play(s, i, t) {
    if (i === 28) {
      if (!s.stock.length) return -1;
      s.waste.push(s.stock.pop()!);
      s.pick = -1;
      return 1;
    }
    const a = exposed(s, i);
    if (!a) return -1;
    if (i === s.pick) {
      s.pick = -1;
      return 0;
    }
    if (rank(a) !== 13) {
      if (s.pick < 0) {
        s.pick = i;
        return 0;
      }
      if (rank(exposed(s, s.pick)) + rank(a) !== 13) return -1;
      if (s.pick === 29) s.waste.pop();
      else s.p[s.pick] = 0;
    }
    if (i === 29) s.waste.pop();
    else s.p[i] = 0;
    s.pick = -1;
    if (s.p.every((v) => v === 0))
      s.end = t("Pyramid cleared", "Pirámide despejada");
    return 1;
  },
  hint(s, t) {
    const left = s.p.filter(Boolean).length;
    if (!s.stock.length && !rules.cards!.moves(s).length)
      return t("No moves · Undo", "Sin jugadas · Deshaz");
    if (s.pick >= 0) {
      const match = faces[12 - rank(exposed(s, s.pick))];
      return (
        (partners(s, s.pick).length
          ? t("Match ", "Busca ")
          : t("Missing ", "Falta ")) + match
      );
    }
    if (!rules.cards!.moves(s).length)
      return t("No pair · Draw", "Sin pareja · Roba");
    return t("Pair to 13", "Suma 13") + " · " + left;
  },
  rejection: (s, t) =>
    !s.stock.length && !rules.cards!.moves(s).length
      ? t("No moves · Undo", "Sin jugadas · Deshaz")
      : t("Choose an exposed card", "Elige una carta libre"),
  view(s, t) {
    return `<div class="cards py-field">${range(7)
      .map(
        (r) =>
          `<div class="tier">${range(r + 1)
            .map((c) => {
              const i = (r * (r + 1)) / 2 + c;
              return `<div class="${!s.p[i] ? "gone" : exposed(s, i) ? "free" : "buried"}">${s.p[i] ? card(i, s.p[i], s.pick === i, "·", exposed(s, i) ? "" : t("Covered", "Cubierta")) : ""}</div>`;
            })
            .join("")}</div>`,
      )
      .join(
        "",
      )}<div class="tier">${card(28, s.stock.length ? -1 : 0, false, "·", t("Draw", "Robar"))}${card(29, s.waste.at(-1) ?? 0, s.pick === 29)}<strong>${t("Stock", "Mazo")} <b>${s.stock.length}</b></strong></div></div>`;
  },
  help: [
    "Remove uncovered pairs worth 13. Aces count as one, jacks as 11, queens as 12. Tap a king alone. Draw once through the deck and use the top discard. Empty the pyramid.",
    "Retira parejas descubiertas que sumen 13. El as vale 1, la jota 11 y la dama 12. Toca un rey para retirarlo solo. Usa el último descarte y una pasada del mazo. Vacía la pirámide.",
  ],
};
