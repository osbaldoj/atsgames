import type { Copy } from "../kit/core";
import { zones, rules as R, colors } from "./space";
import { Play } from "./run";
export const slot = (level: number) => "ats.singularity.v2." + level;
const counters = [
  "elapsed",
  "charge",
  "wave",
  "safe",
  "chain",
  "peak",
  "food",
  "suns",
  "fuel",
  "pulses",
  "score",
  "nextStorm",
  "life",
  "lock",
  "hits",
  "giants",
] as const;
const within = (v: number, a: number, b: number) =>
  Number.isFinite(v) && a <= v && v <= b;
const uint = (v: number) => Number.isInteger(v) && within(v, 0, 0xffffffff);
export function encode(p: Play) {
  const state = Object.fromEntries(counters.map((k) => [k, p[k]]));
  return JSON.stringify({
    ...state,
    version: 2,
    level: p.level,
    seed: p.seed,
    state: p.field.state,
    active: p.active,
    x: p.x,
    y: p.y,
    targetX: p.targetX,
    targetY: p.targetY,
    mass: p.mass,
    last: p.last,
    lastHurt: p.lastHurt,
    sun: p.sun,
    bodies: p.bodies,
    flares: p.flares,
  });
}
export function decode(raw: string | null, level: number, t: Copy) {
  if (!raw || raw.length > 9000) return;
  try {
    const o = JSON.parse(raw);
    if (
      o.version !== 2 ||
      o.active !== true ||
      !uint(level) ||
      level > zones.length ||
      level !== o.level ||
      !uint(o.seed) ||
      !uint(o.state)
    )
      return;
    const p = new Play(o.seed, t, "#52ffff", level);
    if (
      p.seed !== o.seed ||
      !counters.every((k) => uint(o[k]) && o[k] < 1e7) ||
      !within(o.elapsed, 0, p.zone.seconds * R.hz - 1)
    )
      return;
    if (
      !within(o.life, 1, R.hearts) ||
      o.charge > R.cost ||
      o.safe > R.grace ||
      o.wave > R.pulse ||
      o.peak > R.combo ||
      o.chain > o.peak ||
      o.fuel > p.zone.fuel ||
      o.lock > p.zone.lock ||
      !within(o.mass, 0, 1e6) ||
      !Number.isInteger(o.last) ||
      !within(o.last, -R.chain, o.elapsed)
    )
      return;
    if (
      !["giant", "none", "storm"].includes(o.lastHurt) ||
      !within(o.x, 0, 360) ||
      !within(o.y, 0, 408) ||
      !within(o.targetX, -24, 384) ||
      !within(o.targetY, -24, 432)
    )
      return;
    if (
      o.sun !== null
        ? !within(o.sun.x, 0, 360) ||
          !within(o.sun.y, 0, 408) ||
          o.fuel !== p.zone.fuel
        : o.lock || o.fuel === p.zone.fuel
    )
      return;
    if (
      (level && o.suns >= p.zone.suns) ||
      !Array.isArray(o.bodies) ||
      o.bodies.length !== p.bodies.length ||
      !Array.isArray(o.flares) ||
      o.flares.length > 2
    )
      return;
    for (const [i, b] of o.bodies.entries())
      if (
        !within(b.x, 0, 360) ||
        !within(b.y, 0, 408) ||
        !within(b.r, 5, 39) ||
        !within(b.vx, -250, 250) ||
        !within(b.vy, -250, 250) ||
        b.giant !== p.bodies[i].giant ||
        !uint(b.skin) ||
        colors[b.skin] !== b.color ||
        !b.color
      )
        return;
    for (const f of o.flares)
      if (
        !within(f.x, 0, 360) ||
        !within(f.y, 0, 408) ||
        !within(f.r, 1, 90) ||
        !uint(f.age) ||
        f.age >= R.warning + R.flare
      )
        return;
    for (const k of counters) p[k] = o[k];
    p.field.state = o.state;
    p.active = true;
    p.x = o.x;
    p.y = o.y;
    p.targetX = o.targetX;
    p.targetY = o.targetY;
    p.mass = o.mass;
    p.last = o.last;
    p.lastHurt = o.lastHurt;
    p.sun = o.sun;
    p.bodies = o.bodies;
    p.flares = o.flares;
    p.time = p.elapsed / R.hz;
    return p;
  } catch {
    return;
  }
}
export function read(level: number, t: Copy) {
  try {
    return decode(localStorage.getItem(slot(level)), level, t);
  } catch {
    return;
  }
}
export function checkpoint(p: Play) {
  try {
    if (p.over) localStorage.removeItem(slot(p.level));
    else if (p.started) localStorage.setItem(slot(p.level), encode(p));
  } catch {}
}
export function discard(level: number) {
  try {
    localStorage.removeItem(slot(level));
  } catch {}
}
export function unlocked(saved: Record<string, number>) {
  const locked = zones.findIndex((_, i) => !saved["sgStars" + (i + 1)]);
  return locked < 0 ? zones.length : locked + 1;
}
export function medals(p: Play, saved: Record<string, number>) {
  if (!p.won || !p.level) return {};
  const key = "sgStars" + p.level;
  return {
    [key]:
      (saved[key] || 0) |
      1 |
      (!p.hits ? 2 : 0) |
      (p.peak >= p.zone.combo ? 4 : 0),
  };
}
export const total = (bits = 0) =>
  (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
