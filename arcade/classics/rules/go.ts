import { range, initial, tabletop, side, wins, type Rules } from "../table";
import { board, lattice, neighbors, action, other } from "../network";
export const edges = lattice(9, 9),
  links = range(81).map((i) => neighbors(i, edges));
export function group(b: number[], i: number) {
  const area = new Set([i]),
    border = new Set<number>();
  for (const j of area)
    for (const k of links[j]) {
      if (b[k] === b[i]) area.add(k);
      else border.add(b[k]);
    }
  return { area, border };
}
export function placement(b: number[], i: number, turn: number) {
  if (b[i] !== 0) return null;
  const next = b.slice();
  next[i] = turn;
  for (const j of links[i])
    if (next[j] === -turn) {
      const chain = group(next, j);
      if (!chain.border.has(0)) for (const k of chain.area) next[k] = 0;
    }
  return group(next, i).border.has(0) ? next : null;
}
export function area(b: number[]) {
  const counted = new Set<number>();
  let ivory = 5.5,
    onyx = 0;
  b.forEach((v, i) => {
    if (v === 1) ivory++;
    else if (v === -1) onyx++;
    else if (!counted.has(i)) {
      const { area, border } = group(b, i);
      for (const j of area) counted.add(j);
      if (border.size === 1) {
        if (border.has(1)) ivory += area.size;
        else onyx += area.size;
      }
    }
  });
  return [ivory, onyx];
}
const init = () => ({
  ...initial(),
  turn: -1,
  b: range(81).fill(0),
  passes: 0,
  seen: [] as string[],
  last: -1,
});
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    if (i === 81) {
      if (++s.passes === 2) {
        const [a, b] = area(s.b);
        s.end = wins(a > b ? 1 : -1, t) + " · " + a + " / " + b;
      }
    } else {
      const b = placement(s.b, i, s.turn);
      if (!b || s.seen.includes(b.join(","))) return -1;
      s.b = b;
      s.seen.push(b.join(","));
      s.passes = 0;
      s.last = i;
    }
    other(s);
    return 1;
  },
  hint: (s, t) =>
    side(s.turn, t) +
    (s.passes
      ? t(" · One pass", " · Un pase")
      : t(" · Place a stone", " · Pon una piedra")),
  view: (s, t) =>
    board(s, t, 9, 9, edges, [], (i) => (i === s.last ? "recent-stone" : "")) +
    action(81, t("Pass", "Pasar")),
  help: [
    "Onyx starts. Place a stone on a crossing. Surround a connected group on all open sides to take it. Suicide and repeating a board are forbidden. Play out dead groups before passing twice. Count stones and empty areas bordered by one side. Ivory gets 5.5 points. Scores show Ivory first.",
    "Ónix empieza. Coloca una piedra en un cruce. Rodea un grupo sin dejar salidas ortogonales para capturarlo. Sin suicidio ni repetir el tablero. Retira los grupos muertos jugando antes de pasar dos veces. Suman las piedras y zonas vacías de un solo color. Marfil recibe 5.5 y aparece primero.",
  ],
};
export const create = tabletop(rules);
