import {
  tabletop,
  range,
  button,
  grid,
  initial,
  square,
  mark,
  type Rules,
} from "../table";
const valid = (i: number) =>
  Math.abs((i % 7) - 3) < 2 || Math.abs(Math.floor(i / 7) - 3) < 2;
export const jumps = range(49)
  .filter(valid)
  .flatMap((a) =>
    [-1, 1, -7, 7]
      .map((d) => [a, a + d, a + d * 2])
      .filter(
        ([a, b, c]) =>
          c >= 0 &&
          c < 49 &&
          valid(b) &&
          valid(c) &&
          Math.abs((c % 7) - (a % 7)) <= 2,
      ),
  );
const init = () => ({
  ...initial(),
  b: range(49).map((i) => Number(valid(i) && i !== 24)),
});
export const options = (b: number[]) =>
  jumps.filter(([a, m, c]) => b[a] && b[m] && !b[c]);
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    if (s.b[i]) {
      s.pick = s.pick === i ? -1 : i;
      return 0;
    }
    const jump = options(s.b).find(([a, , c]) => a === s.pick && c === i);
    if (!jump) return -1;
    s.b[jump[0]] = s.b[jump[1]] = 0;
    s.b[i] = 1;
    s.pick = -1;
    if (!options(s.b).length) {
      s.lost = s.b.filter(Boolean).length !== 1;
      s.end = s.lost
        ? t("No more jumps", "Sin saltos")
        : t("Just one left", "Solo queda una");
    }
    return 1;
  },
  hint: (s, t) => s.b.filter(Boolean).length + t(" pegs", " clavijas"),
  view(s, t) {
    const targets = options(s.b)
      .filter(([a]) => a === s.pick)
      .map((x) => x[2]);
    return grid(
      7,
      s.b
        .map((v, i) =>
          valid(i)
            ? button(
                i,
                v ? "<span></span>" : "",
                "peg" + mark(i, s.pick, targets),
                square(i, 7) +
                  " " +
                  (v ? t("peg", "clavija") : t("hole", "hueco")),
              )
            : "<span></span>",
        )
        .join(""),
      "pegs-board",
    );
  },
  help: [
    "Jump over a neighbor to an empty hole two spaces away, horizontally or vertically. The jumped peg disappears. Finish with one peg.",
    "Salta una clavija hacia un hueco a dos posiciones en horizontal o vertical. Se retira la clavija saltada. Deja solo una.",
  ],
};
export const create = tabletop(rules);
