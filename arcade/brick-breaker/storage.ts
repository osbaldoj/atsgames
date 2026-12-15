import type { Play } from "./rules";
import { grid } from "./walls";
import { H, W } from "../quick/model";
export const slot = (rush: boolean) =>
  rush ? "ats.brick.rush.v2" : "ats.brick.run.v2";
const numeric = [
  "seed",
  "score",
  "time",
  "pad",
  "target",
  "level",
  "life",
  "broken",
  "chain",
  "wide",
  "fire",
  "seconds",
  "emptyHits",
] as const;
export function snapshot(g: Play) {
  return {
    ...Object.fromEntries(numeric.map((k) => [k, g[k]])),
    active: g.active,
    shield: g.shield,
    balls: g.balls.map(({ x, y, vx, vy }) => ({ x, y, vx, vy })),
    bricks: g.bricks,
    drops: g.drops,
  };
}
export function restore(g: Play, raw: string | null) {
  if (!raw) return false;
  try {
    const s = JSON.parse(raw),
      range = (v: number, a: number, b: number) =>
        Number.isFinite(v) && v >= a && v <= b;
    if (
      !s ||
      numeric.some(
        (k) =>
          !range(s[k], k === "seed" ? -4294967296 : 0, Number.MAX_SAFE_INTEGER),
      ) ||
      !Number.isSafeInteger(s.level) ||
      !range(s.level, 1, 1000000) ||
      !Number.isInteger(s.life) ||
      !range(s.life, 1, 3) ||
      !range(s.pad, 0, W) ||
      !range(s.target, 0, W) ||
      typeof s.active !== "boolean" ||
      typeof s.shield !== "boolean" ||
      !Array.isArray(s.bricks) ||
      s.bricks.length !== grid.columns * grid.rows ||
      !s.bricks.some(Boolean) ||
      !s.bricks.every((v: number) => Number.isInteger(v) && range(v, 0, 3)) ||
      !Array.isArray(s.balls) ||
      !range(s.balls.length, 1, s.active ? 3 : 1) ||
      !s.balls.every(
        (b: Play["balls"][number]) =>
          range(b.x, 0, W) &&
          range(b.y, 0, H + 6) &&
          Number.isFinite(b.vx) &&
          Number.isFinite(b.vy) &&
          range(Math.hypot(b.vx, b.vy), s.active ? 1 : 0, 410),
      ) ||
      !Array.isArray(s.drops) ||
      s.drops.length > 16 ||
      !s.drops.every(
        (d: Play["drops"][number]) =>
          range(d.x, 0, W) &&
          range(d.y, 0, H + 10) &&
          Number.isInteger(d.kind) &&
          range(d.kind, 0, 3),
      )
    )
      return false;
    for (const k of numeric) g[k] = s[k];
    g.active = s.active;
    g.shield = s.shield;
    g.bricks = s.bricks;
    g.drops = s.drops;
    g.balls = s.balls.map((b: Play["balls"][number]) => ({ ...b, trail: [] }));
    g.started = true;
    return true;
  } catch {
    return false;
  }
}
export function save(g: Play) {
  try {
    if (g.over) localStorage.removeItem(slot(g.rush));
    else if (g.started)
      localStorage.setItem(slot(g.rush), JSON.stringify(snapshot(g)));
    return true;
  } catch {
    return false;
  }
}
