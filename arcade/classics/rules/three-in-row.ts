import {
  tabletop,
  range,
  initial,
  button,
  grid,
  side,
  wins,
  square,
  type Rules,
} from "../table";
export const lines = [
  [0, 4, 8],
  [2, 4, 6],
  ...range(3).flatMap((i) => [
    [i, i + 3, i + 6],
    [3 * i, 3 * i + 1, 3 * i + 2],
  ]),
];
const init = () => ({ ...initial(), b: range(9).fill(0) });
export const rules: Rules<ReturnType<typeof init>> = {
  init,
  play(s, i, t) {
    if (s.b[i] !== 0) return -1;
    s.b[i] = s.turn;
    if (lines.some((l) => l.every((j) => s.b[j] === s.turn)))
      s.end = wins(s.turn, t);
    else if (!s.b.includes(0)) {
      s.tie = true;
      s.end = t("Draw", "Empate");
    }
    s.turn *= -1;
    return 1;
  },
  hint: (s, t) => side(s.turn, t) + " · " + (s.turn === 1 ? "×" : "○"),
  view: (s) =>
    grid(
      3,
      s.b
        .map((v, i) =>
          button(
            i,
            v === 1 ? "×" : v ? "○" : "",
            "",
            square(i, 3) + " " + (v === 1 ? "X" : v ? "O" : ""),
          ),
        )
        .join(""),
      "marks",
    ),
  help: [
    "Take turns on empty squares. Make a horizontal, vertical or diagonal line of three. A full board with no line is a draw.",
    "Ocupa una casilla vacía por turno. Forma una fila, columna o diagonal de tres. Si se llena el tablero sin una línea, hay empate.",
  ],
};
export const create = tabletop(rules);
