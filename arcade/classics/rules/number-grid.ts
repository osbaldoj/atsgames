import { latin } from "../latin";
import { sudoku } from "../sudoku/game";
export const { rules, build, solutions } = latin({
  freeEntry: true,
  size: 9,
  boxRows: 3,
  holes: [32, 42, 53],
  help: [
    "Use 1–9 once in each row, column and 3×3 box. Start a new game to choose difficulty. Tap a cell and a digit. Pencil (N) adds notes. Check (V) shows repeats.",
    "Usa del 1 al 9 una vez en cada fila, columna y bloque de 3×3. Elige la dificultad al crear una partida. Toca una casilla y una cifra. Lápiz (N) añade notas. Revisar (V) señala repeticiones.",
  ],
});
export const create = sudoku(rules, 3);
