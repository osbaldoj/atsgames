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
const indices = range(81),
  digits = range(9).map((i) => i + 1);
const row = (i: number) => Math.floor(i / 9),
  box = (i: number) => Math.floor(i / 27) * 3 + Math.floor((i % 9) / 3);
const peers = indices.map((i) =>
  indices.filter(
    (j) =>
      i !== j && (row(i) === row(j) || i % 9 === j % 9 || box(i) === box(j)),
  ),
);
export function solutions(b: number[], limit = 2): number {
  let at = -1,
    opts: number[] = [];
  for (const i of indices)
    if (!b[i]) {
      const choices = digits.filter((n) => !peers[i].some((j) => b[j] === n));
      if (!choices.length) return 0;
      if (at < 0 || choices.length < opts.length) {
        at = i;
        opts = choices;
      }
      if (opts.length === 1) break;
    }
  if (at < 0) return 1;
  let total = 0;
  for (const n of opts) {
    b[at] = n;
    total += solutions(b, limit - total);
    b[at] = 0;
    if (total >= limit) break;
  }
  return total;
}
export function build(seed: number) {
  const rand = random(seed),
    perm = () =>
      shuffle(range(3), rand).flatMap((a) =>
        shuffle(range(3), rand).map((x) => 3 * a + x),
      );
  const rows = perm(),
    cols = perm(),
    numbers = shuffle(digits.slice(), rand);
  const solution = indices.map((i) => {
    const y = rows[row(i)];
    return numbers[(3 * y + Math.floor(y / 3) + cols[i % 9]) % 9];
  });
  const board = solution.slice();
  let remove = 42;
  for (const i of shuffle(indices.slice(), rand)) {
    board[i] = 0;
    if (solutions(board) !== 1) board[i] = solution[i];
    else if (!--remove) break;
  }
  return { board, solution };
}
const init = (seed: number) => {
  const given = build(seed).board;
  return { ...initial(), given, b: given.slice(), pick: given.indexOf(0) };
};
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    if (i < 81) {
      if (s.given[i]) return -1;
      s.pick = i;
      return 0;
    }
    const digit = i - 81;
    if (
      digit < 0 ||
      digit > 9 ||
      s.b[s.pick] === digit ||
      (digit && peers[s.pick].some((j) => s.b[j] === digit))
    )
      return -1;
    s.b[s.pick] = digit;
    if (!s.b.includes(0)) s.end = t("Grid solved", "Cuadrícula resuelta");
    else if (digit)
      for (let n = 1; n < 81; n++) {
        const j = (s.pick + n) % 81;
        if (!s.b[j]) {
          s.pick = j;
          break;
        }
      }
    return 1;
  },
  hint: (s, t) =>
    s.b.filter((x) => !x).length + t(" cells left", " casillas pendientes"),
  view: (s, t) =>
    grid(
      9,
      s.b
        .map((v, i) =>
          button(
            i,
            v ? String(v) : "",
            (s.given[i] ? "given" : "edit") +
              (i === s.pick
                ? " chosen"
                : peers[s.pick].includes(i)
                  ? " peer"
                  : ""),
            t("Row ", "Fila ") +
              (row(i) + 1) +
              t(" column ", " columna ") +
              ((i % 9) + 1) +
              " " +
              (v || ""),
          ),
        )
        .join(""),
      "digits",
    ) +
    `<div class="digit-keys">${[...digits, 0].map((n) => button(n + 81, n ? String(n) : "⌫", "", n ? String(n) : t("Erase", "Borrar"))).join("")}</div>`,
  help: [
    "Place 1 to 9 exactly once in every row, column and 3×3 box. Choose a pale cell and tap a number. Conflicting entries are blocked. Erase or undo to change direction.",
    "Usa el 1 al 9 una vez en cada fila, columna y bloque de 3×3. Toca una casilla y un número. No se admiten repeticiones. Usa borrar o deshacer para corregir.",
  ],
};
export const create = tabletop(rules);
