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
const n = 6,
  indices = range(n),
  cells = range(n * n),
  groups = lines(n);
const patterns = range(1 << n).filter(
  (p) =>
    indices.reduce((acc, i) => acc + bit(p, i), 0) === n / 2 &&
    !indices
      .slice(2)
      .some((i) => bit(p, i) === bit(p, i - 1) && bit(p, i) === bit(p, i - 2)),
);
function fits(b: number[], line: number[], pattern: number) {
  return line.every((i, k) => b[i] === -1 || b[i] === bit(pattern, k));
}
export function solutions(b: number[]) {
  const allowed = groups.map((line) =>
    patterns.filter((p) => fits(b, line, p)),
  );
  return arrangements(allowed.slice(0, n), allowed.slice(n), true).length;
}
export function build(seed: number) {
  const rand = random(seed);
  const [rows] = arrangements(
    indices.map(() => shuffle(patterns.slice(), rand)),
    indices.map(() => patterns),
    true,
    1,
  );
  const solution = rows.flatMap((r) => indices.map((i) => bit(r, i))),
    board = solution.slice();
  let remaining = 23;
  for (const i of shuffle(cells.slice(), rand)) {
    board[i] = -1;
    if (solutions(board) !== 1) board[i] = solution[i];
    else if (!--remaining) break;
  }
  return { board, solution };
}
function conflicts(b: number[]) {
  const bad = new Set<number>();
  groups.forEach((line, k) => {
    if (!patterns.some((p) => fits(b, line, p)))
      line.forEach((i) => bad.add(i));
    if (line.some((i) => b[i] < 0)) return;
    for (let j = k + 1; j < (k < n ? n : 2 * n); j++)
      if (line.every((i, x) => b[i] === b[groups[j][x]])) {
        line.forEach((i) => bad.add(i));
        groups[j].forEach((i) => bad.add(i));
      }
  });
  return bad;
}
function init(seed: number) {
  const { board, solution } = build(seed);
  return { ...initial(), given: board, b: board.slice(), solution };
}
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    if (s.given[i] !== -1) return -1;
    s.b[i] = ((s.b[i] + 2) % 3) - 1;
    if (s.b.every((d, k) => s.solution[k] === d))
      s.end = t("Perfect balance", "Equilibrio perfecto");
    return 1;
  },
  hint(s, t) {
    return conflicts(s.b).size
      ? t("Check highlighted lines", "Revisa las líneas marcadas")
      : t("Tap to cycle · 0 / 1 / blank", "Toca para cambiar · 0 / 1 / vacío");
  },
  view(s, t) {
    const bad = conflicts(s.b);
    return (
      grid(
        n,
        s.b
          .map((d, i) =>
            button(
              i,
              d < 0 ? "" : String(d),
              (s.given[i] === -1 ? "edit" : "given") +
                (bad.has(i) ? " conflict" : ""),
              t("Row ", "Fila ") +
                (Math.floor(i / n) + 1) +
                t(" column ", " columna ") +
                ((i % n) + 1) +
                " " +
                (d < 0 ? t("empty", "vacía") : d) +
                (s.given[i] !== -1 ? t(", fixed", ", fijo") : ""),
              `data-value="${d}"`,
            ),
          )
          .join(""),
        "binary",
      ) +
      `<div class="binary-guide"><span>0 × ${n / 2}</span>${t("per line", "por línea")}<span>1 × ${n / 2}</span></div>`
    );
  },
  help: [
    "Tap an empty cell for 0, again for 1 and once more to clear it. Fixed digits have a small dot. Each row and column needs three of each digit. No triples in a row. All rows must differ, as must all columns.",
    "Toca una casilla vacía para poner 0, otra vez para 1 y una más para borrar. Las cifras fijas tienen un punto. Cada fila y columna lleva tres ceros y tres unos. Evita tres iguales seguidos, filas repetidas y columnas repetidas.",
  ],
};
export const create = tabletop(rules);
