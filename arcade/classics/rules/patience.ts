import {
  tabletop,
  initial,
  button,
  random,
  shuffle,
  range,
  type Rules,
} from "../table";
const ranks = "A 2 3 4 5 6 7 8 9 10 J Q K".split(" "),
  suits = ["♠", "♥", "♣", "♦"];
export const rank = (v: number) => ((v - 1) % 13) + 1,
  suit = (v: number) => Math.floor((v - 1) / 13) % 4;
export function deck(seed: number, count = 1) {
  return shuffle(
    range(52 * count).map((i) => i + 1),
    random(seed),
  );
}
const face = (v: number) => ranks[rank(v) - 1] + suits[suit(v)];
export const card = (
  i: number,
  v: number,
  selected = false,
  empty = "·",
  name = "",
) =>
  button(
    i,
    v < 0 ? "" : v ? `<b>${face(v)}</b><em>${suits[suit(v)]}</em>` : empty,
    "paper " +
      (v < 0 ? "back" : !v ? "vacant" : suit(v) % 2 ? "red" : "black") +
      (selected ? " chosen" : ""),
    [name, v > 0 ? face(v) : name ? "" : empty].filter(Boolean).join(" "),
  );
const stock = 2000,
  waste = 2001,
  bases = 2100,
  cells = 2200;
type Mode = "solitaire" | "spider" | "cells" | "yukon" | "forty";
const descriptions: Record<Mode, [string, string]> = {
  solitaire: [
    "Draw one and recycle as needed. Stack downward in alternating colors. Only a king can fill a gap. Select any exposed sequence, then its destination. Build each suit from ace to king above.",
    "Roba de una en una y recicla el mazo. Baja alternando colores. Solo un rey ocupa una columna vacía. Toca una secuencia visible y luego su destino. Arriba ordena cada palo del as al rey.",
  ],
  spider: [
    "One suit. Stack lower ranks on higher ones by one. Move ordered runs as a unit. Fill gaps before dealing a row. Clear eight runs from king to ace.",
    "Un palo. Baja de uno en uno. Mueve secuencias ordenadas en bloque. Llena los huecos antes de repartir otra fila. Retira ocho series del rey al as.",
  ],
  cells: [
    "Use each of four cells for one spare card. Build down in alternate colors and up by suit on the foundations. Move one card or a run that fits your empty cells and columns.",
    "Reserva una carta por celda. Baja alternando colores y sube por palo en las bases. Mueve una carta o un grupo que quepa en tus celdas y columnas vacías.",
  ],
  yukon: [
    "Select any face-up card with all cards below it, even if unordered. Build down in alternating colors, kings in empty columns. Finish all suits from ace to king.",
    "Mueve una carta visible y todas las que cuelguen de ella, incluso desordenadas. Baja alternando colores. Solo un rey llena un hueco. Sube por palo del as al rey.",
  ],
  forty: [
    "Two decks, one trip through the stock. Move one card at a time, down within a suit. Any card fills a gap. Build eight foundations from ace to king.",
    "Dos barajas y una pasada. Mueve una carta por vez, en orden descendente del mismo palo. Cualquier carta llena un hueco. Completa ocho bases del as al rey.",
  ],
};
export function patience(mode: Mode) {
  const spider = mode === "spider",
    free = mode === "cells",
    yukon = mode === "yukon",
    forty = mode === "forty",
    cols = spider || forty ? 10 : free ? 8 : 7;
  const init = (seed: number) => {
    const draw = deck(seed, spider || forty ? 2 : 1);
    const piles = range(cols).map((c) =>
      range(
        free
          ? c < 4
            ? 7
            : 6
          : forty
            ? 4
            : spider
              ? c < 4
                ? 6
                : 5
              : c + 1 + (yukon && c ? 4 : 0),
      ).map((_, i, arr) => {
        const id = draw.pop()!;
        const v = spider ? rank(id) : id;
        return free || forty || i >= (spider ? arr.length - 1 : c) ? v : -v;
      }),
    );
    return {
      ...initial(),
      draw,
      piles,
      waste: [] as number[],
      bases: range(forty ? 8 : 4).map(() => [] as number[]),
      free: range(4).map(() => [] as number[]),
      complete: 0,
    };
  };
  type S = ReturnType<typeof init>;
  const pile = (s: S, i: number) =>
    i === waste
      ? s.waste
      : i >= cells
        ? s.free[i - cells]
        : i >= bases
          ? s.bases[i - bases]
          : s.piles[Math.floor(i / 100)];
  const matches = (a: number, b: number) =>
    rank(a) === rank(b) + 1 &&
    (spider || (forty ? suit(a) === suit(b) : suit(a) % 2 !== suit(b) % 2));
  function foundation(s: S, i: number) {
    if ((i >= bases && i < cells) || i === stock) return;
    const src = pile(s, i),
      v = src?.at(-1);
    if (!v || v < 0 || (i < waste && i % 100 !== src.length - 1)) return;
    const target = s.bases.findIndex(
      (p, j) => j % 4 === suit(v) && p.length + 1 === rank(v),
    );
    if (target >= 0) return bases + target;
  }
  function joins(s: S, i: number) {
    const from = Math.floor(i / 100);
    const v = s.piles[from]?.[i % 100];
    if (!v || v < 0) return [];
    return s.piles.flatMap((p, c) =>
      c !== from && p.length && matches(p.at(-1)!, v)
        ? [100 * c + p.length - 1]
        : [],
    );
  }
  function finalMoves(s: S) {
    if (s.draw.length || s.piles.some((p) => p[0] < 0)) return [];
    if (spider) {
      // Join entire ordered fragments only. Never rearrange the tableau to solve a puzzle.
      return s.piles.flatMap((p, c) =>
        !p.length || p.slice(1).some((v, j) => !matches(p[j], v))
          ? []
          : joins(s, c * 100).map((to) => [c * 100, to]),
      );
    }
    const sources = [
      waste,
      ...s.free.map((_, j) => cells + j),
      ...s.piles.flatMap((p, c) => (p.length ? [100 * c + p.length - 1] : [])),
    ];
    for (const i of sources) {
      const to = foundation(s, i);
      if (to !== undefined) return [[i, to]];
    }
    return [];
  }
  const rules: Rules<S> = {
    cards: {
      tips: spider
        ? [
            "Drag to move. Double-click or double-tap a run to join a matching column.",
            "Arrastra para mover. Haz doble clic o toca dos veces una serie para unirla a otra columna compatible.",
          ]
        : [
            "Drag to move. Double-click or double-tap an exposed card to send it to its foundation.",
            "Arrastra para mover. Haz doble clic o toca dos veces una carta libre para subirla a su base.",
          ],
      shortcut: (s) => (spider ? joins(s, s.pick)[0] : foundation(s, s.pick)),
      moves: finalMoves,
      targets(s) {
        if (s.pick < 0) return [];
        const spots = s.piles.map(
          (p, c) => 100 * c + Math.max(p.length - 1, 0),
        );
        if (!spider) spots.push(...s.bases.map((_, i) => bases + i));
        if (free) spots.push(...s.free.map((_, i) => cells + i));
        // Only the end of each column is a distinct destination. Validate with
        // the real rules, including cell capacity and the selected run length.
        return spots.filter(
          (i) => rules.play(structuredClone(s), i, (a) => a) === 1,
        );
      },
      flights(s, i) {
        if (i === stock) {
          if (spider) return s.piles.map((p, c) => [stock, 100 * c + p.length]);
          return s.draw.length ? [[stock, waste]] : [[waste, stock]];
        }
        if (s.pick < 0 || s.pick === i || i === waste) return [];
        if (i >= bases) return [[s.pick, i]];
        const dest = pile(s, i);
        if (!dest) return [];
        const length =
          s.pick >= waste ? 1 : pile(s, s.pick).length - (s.pick % 100);
        const start = i - (i % 100) + dest.length;
        return range(length).map((j) => [s.pick + j, start + j]);
      },
    },
    init,
    help: descriptions[mode],
    play(s, i, t) {
      if (i === stock) {
        if (spider) {
          if (s.draw.length < cols || s.piles.some((p) => !p.length)) return -1;
          for (const p of s.piles) p.push(rank(s.draw.pop()!));
        } else if (s.draw.length) s.waste.push(s.draw.pop()!);
        else if (mode === "solitaire" && s.waste.length)
          s.draw = s.waste.splice(0).reverse();
        else return -1;
      } else {
        const dest = pile(s, i);
        if (!dest) return -1;
        if (s.pick === i) {
          s.pick = -1;
          return 0;
        }
        if (s.pick < 0) {
          const at = i >= waste ? dest.length - 1 : i % 100;
          if (!(dest[at] > 0) || (forty && at !== dest.length - 1)) return -1;
          if (
            !yukon &&
            dest.slice(at + 1).some((v, k) => !matches(dest[at + k], v))
          )
            return -1;
          s.pick = i;
          return 0;
        }
        const src = pile(s, s.pick),
          from = s.pick >= waste ? src.length - 1 : s.pick % 100,
          first = src[from],
          len = src.length - from,
          top = dest.at(-1);
        if (src === dest || i === waste) return -1;
        if (i >= cells) {
          if (!free || len !== 1 || top) return -1;
        } else if (i >= bases) {
          if (
            len !== 1 ||
            suit(first) !== (i - bases) % 4 ||
            rank(first) !== (top ? rank(top) + 1 : 1)
          )
            return -1;
        } else {
          if (
            top
              ? !matches(top, first)
              : !free && !spider && !forty && rank(first) !== 13
          )
            return -1;
          if (
            free &&
            len >
              (1 + s.free.filter((p) => !p.length).length) *
                2 ** s.piles.filter((p) => p !== dest && !p.length).length
          )
            return -1;
        }
        dest.push(...src.splice(from));
        if (src.length && src.at(-1)! < 0) src[src.length - 1] *= -1;
      }
      s.pick = -1;
      if (spider)
        for (const p of s.piles) {
          if (p.length >= 13 && p.slice(-13).every((v, k) => v === 13 - k)) {
            p.splice(-13);
            s.complete++;
            if (p.at(-1)! < 0) p[p.length - 1] *= -1;
          }
        }
      if (spider ? s.complete === 8 : s.bases.every((p) => p.length === 13))
        s.end = t("All suits complete", "Palos completos");
      return 1;
    },
    hint(s, t) {
      return (
        (s.pick >= 0
          ? t("Choose destination", "Elige destino")
          : spider
            ? t("Runs", "Series")
            : t("At the top", "En bases")) +
        " · " +
        (spider
          ? s.complete + "/8"
          : s.bases.reduce((n, p) => n + p.length, 0) +
            "/" +
            (forty ? 104 : 52))
      );
    },
    view(s, t) {
      const slot = (i: number, v: number, label: string) =>
        card(i, v, s.pick === i, label, label);
      const top = free
        ? s.free.map((p, j) => slot(cells + j, p[0], "◇")).join("")
        : yukon
          ? ""
          : slot(
              stock,
              s.draw.length ? -1 : 0,
              t("Draw", "Robar") + " " + s.draw.length,
            ) +
            (spider ? "" : slot(waste, s.waste.at(-1) ?? 0, t("Top", "Tope")));
      const goals = spider
        ? `<strong>${t("Deal row", "Repartir")} · ${s.draw.length / 10}</strong>`
        : s.bases
            .map((p, j) => slot(bases + j, p.at(-1) ?? 0, suits[j % 4]))
            .join("");
      return `<div class="cards c${cols}"><div class="reserve">${top}<span></span>${goals}</div><div class="columns">${s.piles.map((p, c) => `<div class="column">${p.length ? p.map((v, j) => card(c * 100 + j, v, s.pick === c * 100 + j, "", t("Column ", "Columna ") + (c + 1))).join("") : slot(c * 100, 0, "+")}</div>`).join("")}</div></div>`;
    },
  };
  return rules;
}
export const create = (ctx: Parameters<ReturnType<typeof tabletop>>[0]) =>
  tabletop(patience(ctx.listing!.id as Mode))(ctx);
