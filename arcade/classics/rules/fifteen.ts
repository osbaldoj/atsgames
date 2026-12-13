import {
  tabletop,
  range,
  initial,
  random,
  grid,
  button,
  type Rules,
} from "../table";
export const near = (i: number, j: number) =>
  Math.abs((i % 4) - (j % 4)) + Math.abs((i >> 2) - (j >> 2)) === 1;
export function mix(seed: number) {
  const rand = random(seed),
    b = range(16).map((i) => (i + 1) % 16),
    solution: number[] = [];
  let hole = 15,
    last = -1;
  for (let n = 0; n < 112 || b.every((v, i) => v === (i + 1) % 16); n++) {
    const options = range(16).filter((i) => i !== last && near(i, hole)),
      next = options[Math.floor(rand() * options.length)];
    solution.unshift(hole);
    b[hole] = b[next];
    b[next] = 0;
    last = hole;
    hole = next;
  }
  return { b, solution };
}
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
export const create = tabletop(rules);
