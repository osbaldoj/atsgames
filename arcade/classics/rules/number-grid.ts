import { latin } from "../latin";
import { sudoku } from "../sudoku/game";
export const { rules, build, solutions } = latin({
  freeEntry: true,
  size: 9,
  boxRows: 3,
  holes: [32, 42, 53],
  help: [
    "Use 1–9 once in each row, column and 3×3 box. Pick a level before the first move. Tap a cell and a digit. Pencil (N) toggles candidates. Hint corrects an error first, then helps with the selected cell. Restart to change levels.",
    "Usa del 1 al 9 una vez en cada fila, columna y bloque de 3×3. Elige nivel antes de jugar. Toca una casilla y una cifra. Lápiz (N) activa los candidatos. Pista corrige primero errores y luego ayuda en la casilla elegida. Reinicia para cambiar de nivel.",
  ],
});
export const create = sudoku(rules, 3);
