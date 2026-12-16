import { build } from "../sum-lines/classic";
export { build, solutions } from "../sum-lines/classic";
export { create } from "../sum-lines/game";
import { lines } from "../line-patterns";
import { range, initial, button, grid, type Rules } from "../table";
const n = 5,
  indices = range(n),
  cells = range(n * n),
  groups = lines(n);
const totals = (values: number[], active: boolean[]) =>
  groups.map((line) =>
    line.reduce((acc, i) => acc + (active[i] ? values[i] : 0), 0),
  );
const init = (seed: number) => ({
  ...initial(),
  ...build(seed),
  active: cells.map(() => true),
});
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    if (i < 0 || i >= cells.length) return -1;
    s.active[i] = !s.active[i];
    if (s.active.every((keep, j) => keep === s.solution[j]))
      s.end = t("All totals match", "Todas las sumas cuadran");
    return 1;
  },
  hint(s, t) {
    const progress = totals(s.values, s.active).filter(
      (v, j) => v === s.targets[j],
    ).length;
    return (
      t("Matched lines · ", "Líneas correctas · ") +
      progress +
      "/" +
      groups.length
    );
  },
  view(s, t) {
    const current = totals(s.values, s.active);
    const goal = (j: number) =>
      `<span class="sum-goal ${current[j] === s.targets[j] ? "met" : current[j] < s.targets[j] ? "low" : ""}"><b>${s.targets[j]}</b><small>${current[j]}</small></span>`;
    return (
      grid(
        n + 1,
        indices
          .map(
            (r) =>
              indices
                .map((c) => {
                  const i = r * n + c;
                  return button(
                    i,
                    String(s.values[i]),
                    s.active[i] ? "kept" : "crossed",
                    t("Row ", "Fila ") +
                      (r + 1) +
                      t(" column ", " columna ") +
                      (c + 1) +
                      ", " +
                      s.values[i] +
                      t(", targets ", ", objetivos ") +
                      s.targets[r] +
                      ", " +
                      s.targets[c + n],
                    `aria-pressed="${!s.active[i]}"`,
                  );
                })
                .join("") + goal(r),
          )
          .join("") +
          indices.map((c) => goal(n + c)).join("") +
          '<span class="sigma">Σ</span>',
        "sum-grid",
      ) +
      `<div class="sum-guide"><b>${t("Target", "Objetivo")}</b> · ${t("Current sum below", "Suma actual debajo")}</div>`
    );
  },
  help: [
    "Tap to cross out a number or restore it. Make each row and column add up to its bold target. The smaller value shows the current sum. Green totals match. A red total needs a number back.",
    "Toca un número para tacharlo o restaurarlo. Cada fila y columna debe sumar el objetivo en negrita. Debajo aparece la suma actual. El verde indica acierto. En rojo necesitas recuperar algún número.",
  ],
};
