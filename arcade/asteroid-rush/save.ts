import type { Play } from "./flight";
import { W, H } from "../quick/model";
export const key = "ats.asteroid-rush.flight.v2";
const fields = [
  "seed",
  "time",
  "score",
  "x",
  "y",
  "targetX",
  "targetY",
  "angle",
  "shield",
  "safe",
  "guard",
  "pulse",
  "cool",
  "rapid",
  "combo",
  "chain",
  "wave",
  "breakTime",
  "nextStrike",
  "collected",
  "returns",
  "bestChain",
  "engaged",
] as const;
const flags = ["moved", "usedPulse", "dodged"] as const;
export function encode(p: Play) {
  return JSON.stringify({
    state: Object.fromEntries([...fields, ...flags].map((k) => [k, p[k]])),
    rocks: p.rocks,
    bolts: p.bolts,
    loot: p.loot,
    impact: p.impact,
  });
}
const finite = (n: number, min = 0, max = 1e10) =>
  Number.isFinite(n) && n >= min && n <= max;
type Point = { x: number; y: number };
function position(p: Point) {
  return finite(p.x, 0, W) && finite(p.y, 0, H);
}
export function restore(p: Play, raw: string | null) {
  if (!raw || raw.length > 32768) return false;
  try {
    const { state, rocks, bolts, loot, impact } = JSON.parse(raw);
    if (
      !fields.every((k) =>
        finite(state[k], k === "angle" || k === "seed" ? -1e10 : 0),
      ) ||
      !flags.every((k) => typeof state[k] === "boolean")
    )
      return false;
    if (
      !position(state) ||
      state.targetX > W ||
      state.targetY > H ||
      ![1, 2, 3].includes(state.shield) ||
      !Number.isSafeInteger(state.wave) ||
      state.wave < 1 ||
      !Number.isSafeInteger(state.score)
    )
      return false;
    if (
      !position(impact) ||
      !finite(impact.remaining, 0, 2) ||
      ![rocks, bolts, loot].every((a) => Array.isArray(a) && a.length <= 30)
    )
      return false;
    if (
      ![...rocks, ...bolts].every(
        (b) =>
          position(b) &&
          finite(b.r, 1, 32) &&
          finite(b.vx, -500, 500) &&
          finite(b.vy, -500, 500),
      )
    )
      return false;
    if (
      !rocks.every(
        (r: Play["rocks"][number]) =>
          ["core", "stone", "comet", "chip"].includes(r.kind) &&
          [1, 2].includes(r.hp) &&
          finite(r.flash) &&
          finite(r.id, -1, 65536),
      )
    )
      return false;
    if (
      !loot.every(
        (g: Play["loot"][number]) =>
          position(g) &&
          finite(g.life, 0, 5) &&
          ["gem", "repair", "rapid"].includes(g.kind),
      )
    )
      return false;
    for (const k of fields) p[k] = state[k];
    for (const k of flags) p[k] = state[k];
    Object.assign(p, { rocks, bolts, loot, impact, active: true });
    return true;
  } catch {
    return false;
  }
}
