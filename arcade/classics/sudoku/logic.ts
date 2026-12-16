import type { latin } from "../latin";
import type { Copy } from "../../kit/core";
import { range } from "../table";
export type SudokuRules = ReturnType<typeof latin>["rules"];
export type Puzzle = ReturnType<SudokuRules["init"]>;
export const levels: [string, string][] = [
  ["Easy", "Fácil"],
  ["Medium", "Medio"],
  ["Hard", "Difícil"],
];

// Fixed seeds are part of the save format. Append stages without renumbering.
export const course = [
  [480, 142, 430, 291],
  [235, 191, 199, 47],
  [40, 219, 139, 55],
].flatMap((group, level) => group.map((seed) => ({ seed, level })));

export function geometry(n: number, height: number) {
  const width = n / height,
    cells = range(n * n),
    digits = range(n).map((i) => i + 1);
  const row = (i: number) => Math.floor(i / n),
    col = (i: number) => i % n;
  const box = (i: number) =>
    Math.floor(row(i) / height) * height + Math.floor(col(i) / width);
  const groups = [row, col, box].map((unit) =>
    digits.map((d) => cells.filter((i) => unit(i) === d - 1)),
  );
  const units = cells.map((i) => [
    groups[0][row(i)],
    groups[1][col(i)],
    groups[2][box(i)],
  ]);
  const peers = units.map((u) => [...new Set(u.flat())]);
  const choices = (s: Puzzle, i: number) =>
    digits.filter((d) => !peers[i].some((j) => j !== i && s.b[j] === d));
  const labels: [string, string][] = [
    ["row", "fila"],
    ["column", "columna"],
    ["box", "bloque"],
  ];
  // A manual check reports visible repetitions only, without consulting the solution.
  function duplicates(board: number[]) {
    return cells.filter(
      (i) => board[i] && peers[i].some((j) => j !== i && board[j] === board[i]),
    );
  }
  function completeUnits(board: number[], at: number) {
    return units[at].filter(
      (group) =>
        group.every((i) => board[i]) &&
        new Set(group.map((i) => board[i])).size === n,
    );
  }
  function explain(
    s: Puzzle,
    t: Copy,
  ): { at: number; message: string; evidence?: number[]; group?: number[] } {
    const wrong = cells.find((i) => s.b[i] && s.b[i] !== s.solution[i]);
    if (wrong !== undefined)
      return {
        at: wrong,
        message: t(
          "This digit blocks the solution. Erase it.",
          "Esta cifra impide resolverlo. Bórrala.",
        ),
      };
    const empty = cells.filter((i) => !s.b[i]);
    const options = new Map(empty.map((i) => [i, choices(s, i)]));
    for (const i of empty) {
      const list = options.get(i)!;
      if (list.length === 1)
        return {
          at: i,
          evidence: peers[i].filter((j) => s.b[j]),
          message: t(
            "Only " + list[0] + " fits all three groups.",
            "Solo el " + list[0] + " cabe en los tres grupos.",
          ),
        };
    }
    for (const i of empty)
      for (const d of options.get(i)!) {
        const k = units[i].findIndex((group) =>
          group.every((j) => j === i || !options.get(j)?.includes(d)),
        );
        if (k >= 0)
          return {
            at: i,
            group: units[i][k],
            evidence: cells.filter(
              (j) =>
                s.b[j] === d &&
                units[i][k].some(
                  (other) => !s.b[other] && peers[other].includes(j),
                ),
            ),
            message: t(
              "Only spot for " + d + " in this " + labels[k][0] + ".",
              "Solo aquí cabe el " +
                d +
                " en " +
                ["esta fila", "esta columna", "este bloque"][k] +
                ".",
            ),
          };
      }
    const at = empty.reduce((a, b) =>
      options.get(a)!.length <= options.get(b)!.length ? a : b,
    );
    return {
      at,
      message:
        t("Compare these candidates", "Compara estos candidatos") +
        " · " +
        options.get(at)!.join(" / "),
    };
  }
  return {
    n,
    height,
    width,
    cells,
    digits,
    row,
    col,
    units,
    peers,
    labels,
    choices,
    duplicates,
    completeUnits,
    explain,
  };
}
export type Grid = ReturnType<typeof geometry>;
