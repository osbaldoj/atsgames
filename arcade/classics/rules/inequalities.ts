import { latin } from "../latin";
import { tabletop } from "../table";
export const { rules, build, solutions } = latin({
  size: 5,
  signs: 12,
  holes: [12, 16, 21],
  help: [
    "Use 1–5 once in each row and column. Each sign points to the smaller number, even vertically. Select a level before playing. Use Notes (N) for candidates and Hint for a correction or a digit. Restart to change levels.",
    "Usa del 1 al 5 una vez por fila y columna. La punta del signo señala el número menor, también en vertical. Elige nivel antes de empezar. Notas (N) guarda candidatos y Pista corrige o da una cifra. Reinicia para cambiar de nivel.",
  ],
});
export const create = tabletop(rules);
