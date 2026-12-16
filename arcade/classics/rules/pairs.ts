import { initial, grid, button, type Rules } from "../table";
import { classic, shapes, reveal } from "../pairs/puzzle";
const init = (seed: number) => ({
  ...initial(),
  b: classic(seed),
  open: [] as number[],
  cleared: [] as number[],
});
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    const result = reveal(s, i, 2, shapes.length);
    if (s.cleared.length === 16)
      s.end = t("All pairs found", "Todas las parejas");
    return result;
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
export { create } from "../pairs/game";
