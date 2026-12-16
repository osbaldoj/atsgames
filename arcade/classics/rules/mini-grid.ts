import { latin } from "../latin";
import { sudoku } from "../sudoku/game";
export const { rules, build, solutions } = latin({
  freeEntry: true,
  size: 6,
  boxRows: 2,
  holes: [15, 21, 26],
  help: [
    "Use 1–6 once in each row, column and 2×3 box. Select a level before playing. Tap a cell and a digit. Use Pencil (N) for candidates and Hint to fix an error or fill a cell. Restart to change levels.",
    "Usa del 1 al 6 una vez en cada fila, columna y bloque de 2×3. Elige nivel antes de jugar. Toca una casilla y una cifra. Usa Lápiz (N) para anotar candidatos y Pista para corregir o rellenar. Reinicia para cambiar de nivel.",
  ],
});
export const create = sudoku(rules, 2);
