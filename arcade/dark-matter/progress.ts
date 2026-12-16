import type { Copy } from "../kit/core";
import { Play, tuning } from "./run";
import { edition, hz, tracks } from "./sequence";
export const slot = (level: number) =>
  "ats.dark-matter.v" + edition + "." + level;
const counters = [
  "polarity",
  "health",
  "combo",
  "maxCombo",
  "absorbed",
  "misses",
  "perfect",
  "charge",
  "elapsed",
  "remaining",
  "switches",
  "sinceSwitch",
  "score",
  "updateCount",
  "expected",
] as const;
export function encode(run: Play) {
  const state = Object.fromEntries(counters.map((k) => [k, run[k]]));
  return JSON.stringify({
    edition,
    seed: run.seed,
    level: run.level,
    armor: run.armor,
    ...state,
  });
}
export function decode(raw: string | null, level: number, t: Copy) {
  if (!raw || raw.length > 1024) return;
  try {
    const o = JSON.parse(raw);
    if (
      o.edition !== edition ||
      !Number.isInteger(o.seed) ||
      o.seed < 0 ||
      o.seed > 0xffffffff ||
      typeof o.armor !== "boolean" ||
      o.level !== level ||
      !Number.isInteger(level) ||
      level < 0 ||
      level > tracks.length
    )
      return;
    if (
      !counters.every(
        (k) => Number.isSafeInteger(o[k]) && o[k] >= 0 && o[k] <= 1e9,
      )
    )
      return;
    const p = new Play(o.seed, t, "#51eaff", level);
    for (const k of counters) p[k] = o[k];
    if (
      p.seed !== o.seed ||
      p.health < 1 ||
      p.health > tuning.hull ||
      p.polarity > 1 ||
      p.expected > 1 ||
      p.charge >= tuning.charge ||
      p.perfect > p.absorbed ||
      p.combo > p.maxCombo ||
      p.maxCombo > p.absorbed ||
      p.remaining < 1 ||
      p.remaining > 120 ||
      p.done > p.elapsed ||
      (p.target && p.done >= p.target)
    )
      return;
    p.armor = o.armor;
    p.time = p.elapsed / hz;
    p.active = true;
    p.rebuild();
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
    else if (p.active) localStorage.setItem(slot(p.level), encode(p));
  } catch {}
}
export function discard(level: number) {
  try {
    localStorage.removeItem(slot(level));
  } catch {}
}
export function unlocked(saved: Record<string, number>) {
  const locked = tracks.findIndex((_, i) => !saved["dmStars" + (i + 1)]);
  return locked < 0 ? tracks.length : locked + 1;
}
export function medals(p: Play, saved: Record<string, number>) {
  // Preserve the two optional objectives independently across repeat attempts.
  if (!p.won || !p.level) return {};
  const key = "dmStars" + p.level;
  return {
    [key]:
      (saved[key] || 0) |
      1 |
      (!p.misses ? 2 : 0) |
      (p.perfect >= p.track.precision ? 4 : 0),
  };
}
export const total = (bits = 0) =>
  (bits & 1) + ((bits >> 1) & 1) + ((bits >> 2) & 1);
