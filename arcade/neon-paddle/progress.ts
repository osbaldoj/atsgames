import type { Copy } from "../kit/core";
import { rivals, rules } from "./courts";
import { Play } from "./run";

export const slot = (level: number) => "ats.neon-paddle.v2." + level;
const fields = [
  "stationary",
  "wins",
  "ai",
  "rally",
  "longest",
  "returns",
  "elapsed",
  "charge",
  "primed",
  "smashes",
  "powerPoints",
  "delay",
  "missed",
  "score",
  "updateCount",
] as const;
const flags = [
  "active",
  "moved",
  "ricochet",
  "struck",
  "slice",
  "enemyPower",
] as const;
export function encode(p: Play) {
  const state = Object.fromEntries([...fields, ...flags].map((k) => [k, p[k]]));
  return JSON.stringify({
    version: 2,
    level: p.level,
    seed: p.seed,
    x: p.x,
    goal: p.goal,
    cpu: p.cpu,
    chase: p.chase,
    ball: p.p,
    last: p.last,
    ...state,
  });
}
function within(n: number, lo: number, hi: number) {
  return Number.isFinite(n) && n >= lo && n <= hi;
}
export function decode(raw: string | null, level: number, t: Copy) {
  if (!raw || raw.length > 1800) return;
  try {
    const o = JSON.parse(raw);
    if (
      o.version !== 2 ||
      !Number.isInteger(level) ||
      !within(level, 0, rivals.length) ||
      o.level !== level ||
      !Number.isInteger(o.seed) ||
      !within(o.seed, 0, 0xffffffff)
    )
      return;
    if (
      !fields.every(
        (k) => Number.isSafeInteger(o[k]) && within(o[k], 0, 1e9),
      ) ||
      !flags.every((k) => typeof o[k] === "boolean")
    )
      return;
    const p = new Play(o.seed, t, "#47ffe5", level);
    if (
      o.seed !== p.seed ||
      o.wins >= p.target ||
      o.ai >= p.target ||
      o.charge > rules.charge ||
      o.primed > rules.window ||
      o.delay > rules.delay ||
      o.powerPoints > o.wins ||
      o.smashes > o.returns ||
      o.rally > o.longest
    )
      return;
    if (
      ![o.x, o.cpu, o.goal, o.chase].every((v) => within(v, 40, 320)) ||
      !["none", "player", "rival"].includes(o.last)
    )
      return;
    const b = o.ball;
    if (
      !within(b.x, rules.left, rules.right) ||
      !within(b.y, -8, 416) ||
      !within(b.vx, -600, 600) ||
      !within(b.vy, -600, 600)
    )
      return;
    if (
      o.active
        ? Math.abs(b.vy) < 100 || o.delay !== 0
        : b.vy !== 0 || b.vx !== 0 || o.primed || o.rally
    )
      return;
    for (const k of fields) p[k] = o[k];
    for (const k of flags) p[k] = o[k];
    p.x = o.x;
    p.cpu = o.cpu;
    p.goal = o.goal;
    p.chase = o.chase;
    p.last = o.last;
    p.p = b;
    p.time = p.elapsed / rules.hz;
    p.energy = Number(p.struck || p.enemyPower);
    p.layout();
    return p.started ? p : undefined;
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
  const locked = rivals.findIndex((_, i) => !saved["npStars" + (i + 1)]);
  return locked < 0 ? rivals.length : locked + 1;
}
export function medals(p: Play, saved: Record<string, number>) {
  if (!p.won || !p.level) return {};
  const key = "npStars" + p.level;
  return {
    [key]:
      (saved[key] || 0) |
      1 |
      (p.ai <= p.rival.limit ? 2 : 0) |
      (p.powerPoints ? 4 : 0),
  };
}
export const total = (bits = 0) =>
  (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
