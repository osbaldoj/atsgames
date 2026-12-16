import { near, mix } from "../fifteen/puzzle";
export { near, mix };
export { create } from "../fifteen/game";
import { initial, grid, button, type Rules } from "../table";
const init = (seed: number) => ({ ...initial(), b: mix(seed).b });
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    const j = s.b.indexOf(0);
    if (!s.b[i] || !near(i, j)) return -1;
    s.b[j] = s.b[i];
    s.b[i] = 0;
    if (s.b.every((v, k) => v === (k + 1) % 16))
      s.end = t("In order", "En orden");
    return 1;
  },
  hint: (s, t) =>
    s.b.filter((v, i) => v === i + 1).length +
    "/15 · " +
    t("In place", "En su lugar"),
  view: (s, t) =>
    grid(
      4,
      s.b
        .map((v, i) =>
          button(
            i,
            v ? String(v) : "",
            v === i + 1 ? "placed" : v ? "loose" : "hole",
            v ? String(v) : t("Empty", "Vacío"),
          ),
        )
        .join(""),
      "slider",
    ),
  help: [
    "Tap a tile beside the space to slide it. Read 1 to 15 from left to right with the gap at bottom right.",
    "Toca una ficha junto al hueco para deslizarla. Ordena del 1 al 15 de izquierda a derecha con el hueco abajo a la derecha.",
  ],
};
