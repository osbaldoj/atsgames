import { available, routes, stars, starKey, tuning, xAt } from "./city";
import type { Courier } from "./rules";
type Save = Record<string, number>;
const slot = (g: Courier) => "cross" + g.delivery + "_";
export function selected(saved: Save) {
  if (saved.crossRoute === 0) return undefined;
  const i = routes.findIndex((r) => r.id === saved.crossRoute);
  return routes[available(saved, i) ? i : 0];
}
export function restore(g: Courier, s: Save) {
  if (!g.delivery) return;
  const key = slot(g);
  const row = s[key + "row"];
  if (
    !Number.isInteger(row) ||
    row < 0 ||
    row >= g.goal ||
    g.lanes[row].kind !== "park"
  )
    return;
  const lives = s[key + "lives"],
    best = s[key + "best"],
    mask = s[key + "mask"];
  if (
    !(
      Number.isInteger(lives) &&
      lives > 0 &&
      lives <= tuning.lives &&
      Number.isInteger(best) &&
      best >= row &&
      best <= g.goal &&
      Number.isInteger(mask) &&
      mask >= 0 &&
      mask < 1 << g.route.stamps.length
    )
  )
    return;
  g.row = g.checkpoint = row;
  g.highest = best;
  g.lives = lives;
  g.collected = mask;
  g.x = xAt(tuning.start);
  const bonus = s[key + "express"] || 0;
  g.express =
    Number.isInteger(bonus) &&
    bonus >= 0 &&
    bonus <= best * tuning.expressPoints
      ? bonus
      : 0;
  g.score =
    g.express + g.highest * tuning.rowPoints + g.count * tuning.stampPoints;
  if (row || best || mask)
    g.message(g.t("Back at your safe stop", "Vuelves al refugio"), 1.8);
  g.refresh();
}
export function record(g: Courier, s: Save): Save {
  if (!g.delivery) return { crossRoute: 0 };
  const key = slot(g);
  const values: Save = {
    crossRoute: g.delivery,
    [key + "row"]: g.over ? -1 : g.checkpoint,
    [key + "best"]: g.highest,
    [key + "express"]: g.express,
    [key + "mask"]: g.collected,
    [key + "lives"]: g.lives,
  };
  if (g.won)
    values[starKey(g.delivery)] = Math.max(g.rating, stars(s, g.delivery));
  return values;
}
