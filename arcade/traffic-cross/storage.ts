import {
  endless,
  available,
  routes,
  stars,
  starKey,
  tuning,
  xAt,
} from "./city";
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

// Keep the original numeric safe stops in the Arcade profile as a fallback.
// A separate local slot per route preserves even mid-hop and moving platforms.
const fields = [
  "seed",
  "section",
  "clock",
  "time",
  "score",
  "x",
  "row",
  "highest",
  "checkpoint",
  "express",
  "lastAdvance",
  "lives",
  "collected",
  "delay",
  "hop",
  "queued",
  "lastFailure",
] as const;
export const exactKey = (g: Courier, duel: boolean) =>
  "ats.cross." + (duel ? "duel" : g.delivery) + ".v2";
export function serialize(g: Courier) {
  return JSON.stringify({
    id: g.delivery,
    legacy: g.legacy,
    ...Object.fromEntries(fields.map((k) => [k, g[k]])),
  });
}
const valid = (n: number, max = Number.MAX_SAFE_INTEGER, min = 0) =>
  Number.isFinite(n) && n >= min && n <= max;
const count = (n: number, max = Number.MAX_SAFE_INTEGER, min = 0) =>
  Number.isInteger(n) && valid(n, max, min);
export function resumeExact(g: Courier, raw: string | null, duel = false) {
  if (!raw) return false;
  try {
    const s = JSON.parse(raw);
    if (
      !s ||
      g.delivery !== s.id ||
      !Number.isSafeInteger(s.seed) ||
      (duel && (s.seed !== g.seed || s.legacy !== g.legacy)) ||
      !count(s.section, g.delivery ? 0 : Number.MAX_SAFE_INTEGER) ||
      !count(s.score) ||
      !valid(s.time) ||
      !valid(s.clock) ||
      !valid(s.lastAdvance, s.clock, -1) ||
      !count(s.lives, g.delivery ? tuning.lives : 1, 1) ||
      !count(s.delay, tuning.respawn) ||
      !count(s.row, g.goal) ||
      !count(s.highest, g.goal, s.delay ? 0 : s.row) ||
      !count(s.checkpoint, s.highest) ||
      !valid(s.x, tuning.columns * tuning.cell) ||
      !count(s.express, s.highest * tuning.expressPoints) ||
      !count(s.collected, g.delivery ? (1 << g.route.stamps.length) - 1 : 0) ||
      !["", "up", "down", "left", "right", "boost", "ok"].includes(s.queued) ||
      (s.lastFailure !== undefined &&
        !["car", "truck", "train", "drift", "raft"].includes(s.lastFailure)) ||
      (s.hop &&
        (!count(s.hop.row, g.goal) ||
          Math.abs(s.hop.row - s.row) > 1 ||
          !valid(s.hop.x, tuning.columns * tuning.cell) ||
          !count(s.hop.ticks, tuning.hop - 1)))
    )
      return false;
    const route = g.delivery ? g.route : endless(s.seed, s.section, g.legacy);
    if (route.lanes[s.checkpoint]?.kind !== "park") return false;
    const stampCount = route.stamps.reduce(
      (n, _, i) => n + ((s.collected >> i) & 1),
      0,
    );
    if (
      s.score !==
      (s.highest + s.section * g.goal) * tuning.rowPoints +
        stampCount * tuning.stampPoints +
        s.express
    )
      return false;
    g.seed = s.seed;
    g.section = s.section;
    g.startBlock();
    Object.assign(g, Object.fromEntries(fields.map((k) => [k, s[k]])));
    g.active = true;
    if (g.delay && g.lastFailure) g.recallFailure();
    g.refresh();
    return true;
  } catch {
    return false;
  }
}
export function loadPosition(
  g: Courier,
  s: Save,
  restart: boolean,
  duel: boolean,
) {
  try {
    const key = exactKey(g, duel);
    if (!restart && resumeExact(g, localStorage.getItem(key), duel)) return;
    if (restart) localStorage.removeItem(key);
  } catch {
    /* A restricted browser can still use Arcade safe stops. */
  }
  if (!restart && !duel) restore(g, s);
}
export function storePosition(g: Courier, duel: boolean) {
  try {
    const key = exactKey(g, duel);
    if (g.over) localStorage.removeItem(key);
    else if (g.active) localStorage.setItem(key, serialize(g));
    return true;
  } catch {
    return false;
  }
}
