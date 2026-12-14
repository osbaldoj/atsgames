import { ball, type Ball, type Point, limit } from "./sim";
import {
  classic,
  courses,
  dayUTC,
  expert,
  isPar,
  personalKey,
  route,
  type Mode,
} from "./tours";
import type { Copy } from "../kit/core";

export const slots = ["classic", "masters", "trio", "practice", "duo"] as const;
export type Slot = (typeof slots)[number];
export const modeOf = (slot: Slot): Mode => (slot === "duo" ? "classic" : slot);
export function modeName(slot: Slot, t: Copy) {
  switch (slot) {
    case "classic":
      return t("Classic", "Clásico");
    case "masters":
      return t("Masters", "Maestros");
    case "practice":
      return t("Practice", "Práctica");
    case "trio":
      return t("Daily trio", "Trío diario");
    case "duo":
      return t("Two players", "Dos jugadores");
  }
}
type Save = Record<string, number>;
export type Run = {
  index: number;
  day: number;
  player: number;
  strokes: number;
  totals: number[];
  stars: number[];
  id: number;
  b: Ball;
  time: number;
  angle: number;
  power: number;
  origin: Point;
  rolling: boolean;
  elapsed: number;
  outcome: number;
  prior: number;
};
// A numeric namespace per activity keeps compatibility with the Arcade profile migration.
export function encode(slot: Slot, r: Run) {
  const data: Save = { lastGolf: slots.indexOf(slot) };
  if (slot === "classic" || slot === "masters")
    data.lastTour = +(slot === "masters");
  const values = {
    active: 1,
    index: r.index,
    day: r.day,
    id: r.id,
    player: r.player,
    strokes: r.strokes,
    total: r.totals[0],
    otherTotal: r.totals[1],
    stars: r.stars[0],
    otherStars: r.stars[1],
    x: r.b.x,
    z: r.b.z,
    lit: +r.b.lit,
    vx: r.b.vx,
    vz: r.b.vz,
    warp: r.b.warp,
    time: r.time,
    angle: r.angle,
    power: r.power,
    ox: r.origin[0],
    oz: r.origin[1],
    rolling: +r.rolling,
    elapsed: r.elapsed,
    outcome: r.outcome,
    prior: r.prior,
  };
  if (slot === "practice") data.practiceHole = r.id;
  const prefix = slot === "practice" ? "practice" + r.id : slot;
  for (const [key, value] of Object.entries(values))
    data[prefix + "_" + key] = value;
  return data;
}
export function readRun(
  s: Save,
  slot: Slot,
  day = dayUTC(),
  hole = s.practiceHole,
): Run | undefined {
  const prefix = slot === "practice" ? "practice" + hole : slot;
  const get = (k: string) => s[prefix + "_" + k];
  const legacy =
    slot === "masters" ? s.expertResume : slot === "classic" ? s.resume : 0;
  const old = get("active") === undefined;
  if (old ? !(legacy > 0) : !get("active")) return;
  if (slot === "trio" && day !== get("day")) return;
  const index = old ? legacy : get("index");
  const list = route(modeOf(slot), get("id"), day),
    id = list[index],
    h = courses[id];
  if (
    !Number.isInteger(index) ||
    !h ||
    (!old && get("id") !== id) ||
    (slot === "practice" && id !== hole)
  )
    return;
  const point = ball(h.start);
  if (!old) {
    if (
      !(
        Math.abs(get("x")) <= 4 &&
        Math.abs(get("z")) <= 6 &&
        Math.abs(get("ox")) <= 4 &&
        Math.abs(get("oz")) <= 6
      )
    )
      return;
    Object.assign(point, {
      x: get("x"),
      z: get("z"),
      vx: get("vx") || 0,
      vz: get("vz") || 0,
      warp: get("warp") || 0,
      lit: !!get("lit"),
    });
  }
  const value = (key: string, max: number) =>
    limit(Math.floor(get(key) || 0), 0, max);
  const masters = slot === "masters";
  return {
    index,
    id,
    day,
    player: slot === "duo" ? value("player", 1) : 0,
    strokes: value("strokes", 9),
    totals: [
      old ? s[masters ? "expertStrokes" : "strokes"] || 0 : value("total", 162),
      value("otherTotal", 162),
    ],
    stars: [
      old ? s[masters ? "expertStars" : "stars"] || 0 : value("stars", 54),
      value("otherStars", 54),
    ],
    b: point,
    time: get("time") || 0,
    angle: get("angle") || 0,
    power: old ? -1 : limit(get("power") ?? 9, 0, 15),
    origin: old ? h.start : [get("ox"), get("oz")],
    rolling: !!get("rolling"),
    elapsed: get("elapsed") || 0,
    outcome: value("outcome", 2),
    prior: value("prior", 9),
  };
}
export function latest(s: Save) {
  for (const slot of new Set([slots[s.lastGolf], ...slots])) {
    if (slot && readRun(s, slot)) return slot;
  }
}
export const starsFor = (id: number, n: number) =>
  n ? limit(courses[id].par - n + 3, 1, 3) : 0;
export const score = (s: Save, ids: number[]) =>
  ids.reduce((sum, id) => sum + starsFor(id, s[personalKey(id)]), 0);
export const all = [...classic, ...expert];
export const worldIds = (world: number) => all.slice(world * 6, world * 6 + 6);
export const medals = (s: Save) =>
  Array.from({ length: 6 }, (_, w) => worldIds(w).every((id) => isPar(s, id)));
export function collection(s: Save, t: Copy) {
  const cleared = classic.filter((id) => s[personalKey(id)] > 0).length;
  const masters = expert.filter((id) => isPar(s, id)).length;
  const gold = medals(s).filter(Boolean).length;
  const definitions: [string, number, number, number, string][] = [
    [t("Pearl", "Perla"), 0xfffdf3, 1, 1, ""],
    [
      t("Mandarin", "Mandarina"),
      0xff7042,
      cleared,
      1,
      t("Classic holes", "Hoyos de Clásico"),
    ],
    [
      t("Honey", "Miel"),
      0xffc519,
      cleared,
      6,
      t("Classic holes", "Hoyos de Clásico"),
    ],
    [
      t("Orchid", "Orquídea"),
      0xef51e2,
      cleared,
      12,
      t("Classic holes", "Hoyos de Clásico"),
    ],
    [
      t("Lagoon", "Laguna"),
      0x39eaff,
      classic.filter((i) => isPar(s, i)).length,
      18,
      t("Classic at par or better", "Clásico en par o mejor"),
    ],
    [
      t("Lime", "Lima"),
      0x98ff64,
      masters,
      6,
      t("Masters at par or better", "Maestros en par o mejor"),
    ],
    [
      t("Lilac", "Lila"),
      0xbaa6ff,
      masters,
      18,
      t("Masters at par or better", "Maestros en par o mejor"),
    ],
    [
      t("Aurora", "Aurora"),
      0xff8db9,
      gold,
      3,
      t("Gold worlds", "Mundos de oro"),
    ],
    [
      t("Eclipse", "Eclipse"),
      0x6d65f4,
      gold,
      6,
      t("Gold worlds", "Mundos de oro"),
    ],
  ];
  return definitions.map(([name, color, n, target, label], i) => ({
    name,
    color,
    unlocked: n >= target,
    goal: label + " · " + Math.min(n, target) + "/" + target,
    band: [0x174458, 0xfff2d1, 0x793500, 0xffffff][i % 4],
  }));
}
export const trails = [0xfff7c5, 0x75ffff, 0xff87ea, 0xb9ff70, 0];
export function trioRecord(
  s: Save,
  day: number,
  n: number,
  won: boolean,
): Save {
  if ((s.trioDay || 0) > day) return {};
  const out: Save = {
    trioDay: day,
    trioScore: Math.max(s.trioDay === day ? s.trioScore || 0 : 0, n),
  };
  if (won && s.golfWinDay !== day) {
    out.golfWinDay = day;
    out.golfStreak = s.golfWinDay === day - 1 ? (s.golfStreak || 0) + 1 : 1;
    out.golfLongest = Math.max(out.golfStreak, s.golfLongest || 0);
  }
  return out;
}
