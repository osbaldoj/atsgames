import {
  initial,
  range,
  tabletop,
  side,
  wins,
  grid,
  button,
  square,
  token,
  mark,
  type Rules,
} from "../table";
import { offset, other, tie } from "../network";
export const home = (i: number) =>
  (i % 8) + (i >> 3) < 3 ? -1 : (i % 8) + (i >> 3) > 11 ? 1 : 0;
const init = () => ({
  ...initial(),
  b: range(64).map(home) as number[],
  seen: [] as string[],
});
type S = ReturnType<typeof init>;
const dirs = [-1, 0, 1]
  .flatMap((x) => [-1, 0, 1].map((y) => [x, y]))
  .filter(([x, y]) => x || y);
export function reach(s: S, a: number) {
  const result = new Set<number>(),
    queue = new Set([a]);
  for (const i of queue)
    for (const [x, y] of dirs) {
      const j = offset(i, x, y, 8);
      if (j < 0) continue;
      const jump = s.b[j] && j !== a,
        k = jump ? offset(j, x, y, 8) : j;
      if (
        k < 0 ||
        s.b[k] ||
        (!jump && i !== a) ||
        (home(i) === -s.turn && home(k) !== -s.turn)
      )
        continue;
      if (jump) queue.add(k);
      result.add(k);
    }
  return [...result];
}
export const rules: Rules<S> = {
  init,
  play(s, i, t) {
    if (s.b[i] === s.turn) {
      s.pick = s.pick === i ? -1 : i;
      return 0;
    }
    if (s.pick < 0 || !reach(s, s.pick).includes(i)) return -1;
    s.b[s.pick] = 0;
    s.b[i] = s.turn;
    if (
      s.b.every((v, k) => home(k) !== -s.turn || v) &&
      s.b.some((v, k) => home(k) === -s.turn && v === s.turn)
    )
      s.end = wins(s.turn, t);
    other(s);
    const key = s.turn + ":" + s.b.join(",");
    s.seen.push(key);
    if (!s.end && s.seen.filter((p) => p === key).length >= 3) tie(s, t);
    return 1;
  },
  hint: (s, t) =>
    side(s.turn, t) + t(" · Cross the board", " · Cruza el tablero"),
  view(s, t) {
    const targets = s.pick < 0 ? [] : reach(s, s.pick);
    return grid(
      8,
      s.b
        .map((v, i) =>
          button(
            i,
            token(v),
            (home(i) > 0 ? "south" : home(i) < 0 ? "north" : "") +
              mark(i, s.pick, targets),
            square(i, 8) + (v ? " " + side(v, t) : ""),
          ),
        )
        .join(""),
      "camps",
    );
  },
  help: [
    "Compact board, six pieces per side. Step to a neighbor or hop over either color. Choose the end of a linked jump directly. Stay in the far camp once inside. Fill it with at least one of your pieces. Third repetition draws.",
    "Versión compacta con seis fichas por lado. Da un paso o salta sobre cualquier color. Toca directamente el final de una cadena de saltos. No puedes salir del campo rival una vez dentro. Llénalo con al menos una ficha propia. Triple repetición empata.",
  ],
};
export const create = tabletop(rules);
