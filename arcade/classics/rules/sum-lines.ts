import { arrangements, bit, lines } from "../line-patterns";
import {
  range,
  shuffle,
  random,
  initial,
  button,
  grid,
  tabletop,
  type Rules,
} from "../table";
const n = 5,
  indices = range(n),
  cells = range(n * n),
  groups = lines(n),
  patterns = range(1 << n);
const totals = (values: number[], active: boolean[]) =>
  groups.map((line) =>
    line.reduce((acc, i) => acc + (active[i] ? values[i] : 0), 0),
  );
export function solutions(values: number[], targets: number[]) {
  const choices = groups.map((line, j) =>
    patterns.filter(
      (p) =>
        line.reduce((acc, i, k) => acc + bit(p, k) * values[i], 0) ===
        targets[j],
    ),
  );
  return arrangements(choices.slice(0, n), choices.slice(n)).length;
}
export function build(seed: number) {
  const rand = random(seed);
  const mixed = patterns.filter((p) => {
    const count = indices.reduce((s, i) => s + bit(p, i), 0);
    return count === 2 || count === 3;
  });
  for (let trial = 0; trial < 48; trial++) {
    const solution = indices.flatMap(() => {
      const p = mixed[Math.floor(rand() * mixed.length)];
      return indices.map((i) => !!bit(p, i));
    });
    if (
      groups
        .slice(n)
        .some(
          (line) =>
            line.every((i) => solution[i]) || line.every((i) => !solution[i]),
        )
    )
      continue;
    const values = cells.map(() => 1 + Math.floor(rand() * 9)),
      targets = totals(values, solution);
    if (solutions(values, targets) === 1) return { values, targets, solution };
  }
  // Guaranteed unique fallback: only two small entries per line can contribute.
  const order = shuffle(indices.slice(), rand);
  const solution = cells.map((i) => (order[i % n] + Math.floor(i / n)) % n < 2);
  const values = solution.map((keep) =>
    keep ? 1 + Math.floor(rand() * 2) : 5 + Math.floor(rand() * 5),
  );
  return { values, targets: totals(values, solution), solution };
}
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
export const create = tabletop(rules);
