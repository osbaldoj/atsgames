import { label as dotsLabel } from "./dots/tactics";
import type { Copy } from "../kit/core";
import { catalog, colorName } from "./config";
import { square } from "../classics/table";
export function sideLabels(id: string, s: string, t: Copy) {
  const board = catalog[id];
  if (!board.colors) return s;
  return s
    .replace(t("Ivory", "Marfil"), colorName(board, 1, t))
    .replace(t("Onyx", "Ónix"), colorName(board, -1, t));
}
export function moveLabel(id: string, taps: number[], t: Copy) {
  const board = catalog[id];
  const label = (i: number) => {
    if (id === "dots") return dotsLabel(i);
    if (id === "oware") return (i < 6 ? "↓ " : "↑ ") + (i < 6 ? i + 1 : 12 - i);
    if (id === "go" && i === 81) return t("Pass", "Pasar");
    if (id === "fanorona" && i >= 100)
      return [
        t("End turn", "Terminar"),
        t("Approach", "Acercar"),
        t("Withdraw", "Alejar"),
      ][i - 100];
    if (id === "backgammon" && i >= 24)
      return [t("Bar", "Barra"), t("Off", "Sacar"), t("Roll", "Tirar")][i - 24];
    return board.grid ? square(i, board.grid[0], board.grid[1]) : String(i + 1);
  };
  return taps.map(label).join(" → ");
}
