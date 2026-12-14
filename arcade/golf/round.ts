import type { Copy } from "../kit/core";
import { classic, courses, totalPar, holeNumber } from "./tours";
import { worlds, theme } from "./worlds";
export const worldEnd = (i: number) => theme(i) !== theme(i + 1);
export function title(t: Copy, n: number, par: number) {
  if (n === 1) return t("Hole in one!", "¡Hoyo en uno!");
  if (n === par) return "Par";
  if (n === par - 1) return "Birdie";
  if (n === par - 2) return "Eagle";
  return n + " " + t("strokes", "golpes");
}
export function ribbon(
  t: Copy,
  index: number,
  n: number,
  award: number,
  reward: boolean,
  improved: boolean,
  list = classic,
) {
  const area = worlds[theme(index)];
  const caption =
    index === list.at(-1) && list.length > 1
      ? t("Tour complete", "Circuito completo")
      : worldEnd(index) && list.length > 3
        ? t(area[0], area[1]) + " ✓"
        : reward
          ? t("New ball unlocked", "Nueva bola disponible")
          : improved
            ? t("Personal best", "Récord personal")
            : t("Hole ", "Hoyo ") +
              holeNumber(index, list) +
              " · Par " +
              courses[index].par;
  return (
    "<small>" +
    caption +
    "</small><strong>" +
    title(t, n, courses[index].par) +
    "</strong><span>" +
    "<b>★</b>".repeat(award) +
    "<i>" +
    "★".repeat(3 - award) +
    "</i></span>"
  );
}
export function medal(t: Copy, strokes: number, stars: number, list = classic) {
  const delta = strokes - totalPar(list);
  const relative = delta === 0 ? "Par" : (delta > 0 ? "+" : "") + delta;
  return (
    strokes +
    " " +
    t("strokes", "golpes") +
    " (" +
    relative +
    ") · ★ " +
    stars +
    "/" +
    list.length * 3
  );
}
