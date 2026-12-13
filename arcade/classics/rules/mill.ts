import { tabletop, range, initial, side, wins, type Rules } from "../table";
import { board, neighbors, other, tie, type Edge } from "../network";
export const lines = [
  [0, 3, 6],
  [8, 10, 12],
  [16, 17, 18],
  [21, 22, 23],
  [25, 26, 27],
  [30, 31, 32],
  [36, 38, 40],
  [42, 45, 48],
  [0, 21, 42],
  [8, 22, 36],
  [16, 23, 30],
  [3, 10, 17],
  [31, 38, 45],
  [18, 25, 32],
  [12, 26, 40],
  [6, 27, 48],
];
export const edges: Edge[] = lines.flatMap(
  ([a, b, c]) =>
    [
      [a, b],
      [b, c],
    ] as Edge[],
);
export const paths = range(49).map((i) => neighbors(i, edges));
const init = () => ({
  ...initial(),
  b: range(49).map((i) => (lines.some((l) => l.includes(i)) ? 0 : NaN)),
  remaining: 18,
  take: false,
  quiet: 0,
});
type S = ReturnType<typeof init>;
export const made = (s: S, i: number) =>
  lines.some((l) => l.includes(i) && l.every((j) => s.b[i] === s.b[j]));
const count = (s: S) => s.b.filter((v) => v === s.turn).length;
export const targets = (s: S, i: number) =>
  s.take
    ? s.b.flatMap((v, j) =>
        v === -s.turn &&
        (!made(s, j) || s.b.every((q, k) => q !== v || made(s, k)))
          ? [j]
          : [],
      )
    : (s.remaining || count(s) === 3 ? range(49) : paths[i]).filter(
        (j) => s.b[j] === 0,
      );
export const rules: Rules<S> = {
  init,
  play(s, i, t) {
    if (s.take) {
      if (!targets(s, -1).includes(i)) return -1;
      s.b[i] = 0;
      s.take = false;
      s.quiet = 0;
    } else {
      if (!s.remaining && s.b[i] === s.turn) {
        s.pick = i === s.pick ? -1 : i;
        return 0;
      }
      if ((!s.remaining && s.pick < 0) || !targets(s, s.pick).includes(i))
        return -1;
      if (s.remaining) s.remaining--;
      else {
        s.b[s.pick] = 0;
        s.quiet++;
      }
      s.b[i] = s.turn;
      s.pick = -1;
      if (made(s, i) && s.b.includes(-s.turn)) {
        s.take = true;
        return 1;
      }
    }
    other(s);
    if (
      !s.remaining &&
      (count(s) < 3 ||
        !s.b.some((v, j) => v === s.turn && targets(s, j).length))
    )
      s.end = wins(-s.turn, t);
    else if (s.quiet >= 100) tie(s, t);
    return 1;
  },
  hint: (s, t) =>
    side(s.turn, t) +
    " · " +
    (s.take
      ? t("Remove one", "Retira una")
      : s.remaining
        ? t("Place one · Left ", "Coloca una · Quedan ") + s.remaining
        : t("Move", "Mueve")),
  view: (s, t) =>
    board(s, t, 7, 7, edges, s.pick >= 0 || s.take ? targets(s, s.pick) : []),
  help: [
    "Place nine pieces each. Three in a straight line lets you take a rival outside a mill if possible. Then slide along lines. With three pieces you may fly anywhere free. Block or reduce the rival to two. Draw after 100 quiet slides.",
    "Coloca nueve fichas por lado. Al formar una línea de tres quita una rival fuera de un molino si puedes. Después desliza por las líneas. Con tres fichas puedes volar a cualquier punto libre. Bloquea al rival o déjalo con dos. Empate tras 100 pasos sin captura.",
  ],
};
export const create = tabletop(rules);
