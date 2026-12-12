import type { Copy } from "../kit/core";
import { holes } from "./sim";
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
) {
  const area = worlds[theme(index)];
  const caption =
    index === holes.length - 1
      ? t("Tour complete", "Circuito completo")
      : worldEnd(index)
        ? t(area[0], area[1]) + " ✓"
        : reward
          ? t("New ball unlocked", "Nueva bola disponible")
          : improved
            ? t("Personal best", "Récord personal")
            : t("Hole ", "Hoyo ") + (index + 1) + " · Par " + holes[index].par;
  return (
    "<small>" +
    caption +
    "</small><strong>" +
    title(t, n, holes[index].par) +
    "</strong><span>" +
    "★".repeat(award) +
    "<i>" +
    "★".repeat(3 - award) +
    "</i></span>"
  );
}
export function medal(t: Copy, strokes: number, stars: number) {
  const delta = strokes - holes.reduce((sum, h) => sum + h.par, 0);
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
    holes.length * 3
  );
}
