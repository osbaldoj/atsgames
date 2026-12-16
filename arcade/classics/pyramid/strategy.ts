import type { Copy } from "../../kit/core";
import { rank } from "../rules/patience";
import { exposed, type Position } from "./model";
import deals from "./deals.json";

export const { trail, daily } = deals;
export const todaySlot = trail.length + 1;
export const dayAt = (time = Date.now()) => Math.floor(time / 86400000);
export const seedOf = (slot: number, day: number, fallback: number) =>
  slot === todaySlot
    ? daily[day % daily.length]
    : (trail[slot - 1]?.[0] ?? fallback);
export const faces = [
  "",
  "A",
  "2",
  "3",
  "4",
  "5",
  "6",
  "7",
  "8",
  "9",
  "10",
  "J",
  "Q",
  "K",
];
export const starsFor = (draws: number, target: number, helped: boolean) =>
  1 + Number(draws <= target) + Number(!helped);

// A search node consists of the remaining pyramid, the stock cursor and
// the surviving discards. Group by cursor so the remaining 52 bits fit exactly in a number.
const children = Array.from({ length: 28 }, (_, i) => {
  const row = Math.floor((Math.sqrt(8 * i + 1) - 1) / 2);
  return row === 6 ? 0 : 3 << (i + row + 1);
});
export function guide(s: Position, budget = 2400) {
  const values = [...s.p, ...s.waste, ...s.stock.slice().reverse()].map(rank);
  const start = s.p.reduce((a, v, i) => (v ? a | (1 << i) : a), 0);
  const seen: Set<number>[] = [];
  let best: number[] | undefined, first: number[] | undefined;
  function visit(
    mask: number,
    cursor: number,
    pile: number,
    depth: number,
  ): boolean {
    if (!mask) return true;
    if (--budget < 0) return false;
    const key = pile * 2 ** 28 + mask,
      visited = (seen[cursor] ??= new Set<number>());
    if (visited.has(key)) return false;
    visited.add(key);
    const top = 31 - Math.clz32(pile),
      free: number[] = [];
    for (let i = 27; i >= 0; i--)
      if (mask & (1 << i) && !(mask & children[i])) free.push(i);
    if (pile) free.push(28 + top);
    const ui = (i: number) => (i < 28 ? i : 29);
    function play(a: number, b?: number) {
      let board = mask,
        rest = pile;
      if (a < 28) board ^= 1 << a;
      else rest ^= 1 << top;
      if (b !== undefined) {
        if (b < 28) board ^= 1 << b;
        else rest ^= 1 << top;
      }
      const move = depth
        ? undefined
        : b === undefined
          ? [ui(a)]
          : [ui(a), ui(b)];
      if (!depth) first ??= move;
      if (!visit(board, cursor, rest, depth + 1)) return false;
      if (!depth) best = move;
      return true;
    }
    for (let i = 0; i < free.length && budget >= 0; i++) {
      const a = free[i];
      // A king never needs a partner, so removing it cannot block a solution.
      if (values[a] === 13) return play(a);
      for (let j = i + 1; j < free.length; j++) {
        const b = free[j];
        if (values[a] + values[b] === 13 && play(a, b)) return true;
      }
    }
    if (
      28 + cursor < values.length &&
      visit(mask, cursor + 1, pile | (1 << cursor), depth + 1)
    ) {
      if (!depth) best = [28];
      return true;
    }
    return false;
  }
  const solved = visit(start, s.waste.length, (1 << s.waste.length) - 1, 0);
  if (solved) return { kind: "route", move: best ?? [] } as const;
  if (budget < 0)
    return {
      kind: "local",
      move: first ?? (s.stock.length ? [28] : []),
    } as const;
  return { kind: "dead", move: [] } as const;
}
export function explain(
  s: Position,
  tip: ReturnType<typeof guide>,
  t: Copy,
  canPair: boolean,
) {
  const { move, kind } = tip;
  if (kind === "dead")
    return s.steps
      ? t("No way through · Undo", "Sin salida · Deshaz la jugada")
      : t("No solution · New deal", "Sin solución · Otro reparto");
  const [a, b] = move;
  if (a === 28)
    return canPair
      ? t("Save the pair · Draw first", "Guarda la pareja · Roba antes")
      : t("Draw to find a match", "Roba para buscar pareja");
  if (b === undefined) return t("A king clears alone", "Retira el rey solo");
  const pair = faces[rank(exposed(s, a))] + " + " + faces[rank(exposed(s, b))];
  if (kind === "local") return t("Try ", "Prueba ") + pair;
  return (
    pair +
    (b === 29
      ? t(" · Reveal discard", " · Libera descarte")
      : t(" · Clear a path", " · Abre paso"))
  );
}
