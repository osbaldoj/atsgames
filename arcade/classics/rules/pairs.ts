import {
  initial,
  grid,
  range,
  random,
  shuffle,
  button,
  tabletop,
  type Rules,
} from "../table";
const shapes = ["◆", "●", "▲", "★", "✦", "■", "✚", "♥"];
const init = (seed: number) => ({
  ...initial(),
  b: shuffle([...range(8), ...range(8)], random(seed)),
  open: [] as number[],
  cleared: [] as number[],
});
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    if (s.b[i] === undefined || s.cleared.includes(i)) return -1;
    if (s.open.length === 2) s.open = [];
    if (s.open.includes(i)) return -1;
    s.open.push(i);
    if (s.open.length === 1) return 0;
    if (s.b[s.open[0]] === s.b[i]) {
      s.cleared.push(...s.open);
      s.open = [];
    }
    if (s.cleared.length === 16)
      s.end = t("All pairs found", "Todas las parejas");
    return 1;
  },
  hint: (s, t) =>
    s.cleared.length / 2 +
    "/8 · " +
    (s.open.length === 2
      ? t("Try another pair", "Prueba otra pareja")
      : t("Find a pair", "Encuentra la pareja")),
  view: (s, t) =>
    grid(
      4,
      s.b
        .map((v, i) => {
          const face = s.open.includes(i) || s.cleared.includes(i);
          return button(
            i,
            face ? shapes[v] : "",
            face
              ? "revealed shape" + v + (s.cleared.includes(i) ? " matched" : "")
              : "covered",
            String(i + 1) + " " + (face ? shapes[v] : t("Face down", "Oculta")),
          );
        })
        .join(""),
      "pairs-board",
    ),
  help: [
    "Turn over two tiles. Matching shapes stay visible. If they differ, remember them and tap the next tile. Find all eight pairs in as few tries as possible.",
    "Destapa dos fichas. Las figuras iguales se quedan visibles. Si son distintas, recuérdalas y toca la siguiente ficha. Encuentra ocho parejas en el menor número de intentos.",
  ],
};
export const create = tabletop(rules);
