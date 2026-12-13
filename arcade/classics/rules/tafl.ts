import {
  initial,
  range,
  tabletop,
  side,
  wins,
  grid,
  button,
  token,
  mark,
  square,
  type Rules,
} from "../table";
import { offset, other, tie } from "../network";
export const corners = [0, 6, 42, 48],
  throne = 24;
const special = (i: number) => corners.includes(i) || i === throne;
const init = () => ({
  ...initial(),
  turn: -1,
  b: range(49).map((i) =>
    i === throne
      ? 2
      : [17, 23, 25, 31].includes(i)
        ? 1
        : [3, 10, 21, 22, 26, 27, 38, 45].includes(i)
          ? -1
          : 0,
  ) as number[],
  seen: [] as string[],
});
const dirs = [
  [0, 1],
  [0, -1],
  [1, 0],
  [-1, 0],
];
type S = ReturnType<typeof init>;
export function reach(s: S, a: number) {
  const targets: number[] = [];
  for (const [x, y] of dirs)
    for (let n = 1; n <= 6; n++) {
      const j = offset(a, x * n, y * n, 7);
      if (j < 0 || s.b[j]) break;
      if (s.b[a] === 2 || !special(j)) targets.push(j);
    }
  return targets;
}
export const rules: Rules<S> = {
  init,
  play(s, i, t) {
    if (s.b[i] * s.turn > 0) {
      s.pick = i === s.pick ? -1 : i;
      return 0;
    }
    if (s.pick < 0 || !reach(s, s.pick).includes(i)) return -1;
    s.b[i] = s.b[s.pick];
    s.b[s.pick] = 0;
    for (const [x, y] of dirs) {
      const a = offset(i, x, y, 7),
        b = offset(i, 2 * x, 2 * y, 7);
      if (a < 0 || b < 0 || s.b[a] * s.turn >= 0) continue;
      if (s.b[b] * s.turn > 0 || (!s.b[b] && special(b))) s.b[a] = 0;
    }
    other(s);
    if (!s.b.includes(2)) s.end = t("King captured", "Rey capturado");
    else if (corners.includes(i))
      s.end = t("The king escaped", "El rey escapó");
    else if (!s.b.some((v, j) => v * s.turn > 0 && reach(s, j).length))
      s.end = wins(-s.turn, t);
    const key = s.turn + ":" + s.b.join(",");
    s.seen.push(key);
    if (!s.end && s.seen.filter((p) => p === key).length >= 3) tie(s, t);
    return 1;
  },
  hint: (s, t) =>
    side(s.turn, t) +
    (s.turn === 1
      ? t(" · Escape", " · Escapa")
      : t(" · Surround the king", " · Rodea al rey")),
  view(s, t) {
    const targets = s.pick < 0 ? [] : reach(s, s.pick);
    return grid(
      7,
      s.b
        .map((v, i) =>
          button(
            i,
            token(v),
            (special(i) ? "refuge" : "") + mark(i, s.pick, targets),
            square(i, 7) +
              (v
                ? " " +
                  side(Math.sign(v), t) +
                  (v === 2 ? t(" king", " rey") : "")
                : ""),
          ),
        )
        .join(""),
      "tafl-grid",
    );
  },
  help: [
    "Seven by seven, weak king variant. Onyx attacks first. Slide straight without jumping. Trap enemies, including the king, between two allies or an ally and an empty special square. Only the king may stop on gold squares. Reach a corner to escape. Three repetitions draw.",
    "Variante de rey débil. Ónix ataca primero. Desliza en línea recta sin saltar. Atrapa rivales, incluido el rey, entre dos aliados o un aliado y una casilla dorada vacía. Solo el rey se detiene en las doradas. Escapa a una esquina. Tres repeticiones empatan.",
  ],
};
export const create = tabletop(rules);
