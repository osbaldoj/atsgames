import { random, W, H } from "../quick/model";
import { rules as r, waves, size, survival, makeWave } from "./balance";
import type { Defense } from "./rules";

export const slot = (endless: boolean) =>
  endless ? "ats.luna.survival.v2" : "ats.luna.run.v2";
const keys = [
  "seed",
  "rngState",
  "round",
  "endless",
  "phase",
  "score",
  "time",
  "elapsed",
  "beat",
  "choice",
  "delay",
  "upgrades",
  "updateCount",
  "combo",
  "comboTime",
  "energy",
  "chill",
  "empty",
  "bestChain",
  "hits",
  "bonus",
  "damage",
  "cities",
  "drops",
  "cursor",
  "keyboard",
  "starTime",
  "repaired",
  "transition",
] as const;
const state = (g: Defense) => Object.fromEntries(keys.map((k) => [k, g[k]]));
export function serialize(g: Defense) {
  // Echoes from a single shield must still share one chain after a reload.
  const chains: Defense["fields"][number]["chain"][] = [];
  const fields = g.fields.map(({ chain, ...field }) => {
    if (!chains.includes(chain)) chains.push(chain);
    return { ...field, link: chains.indexOf(chain) };
  });
  return JSON.stringify({ ...state(g), fields, chains });
}
const valid = (n: number, max = Number.MAX_SAFE_INTEGER, min = 0) =>
  Number.isFinite(n) && n >= min && n <= max;
const count = (n: number, max = Number.MAX_SAFE_INTEGER, min = 0) =>
  valid(n, max, min) && Number.isInteger(n);
const point = (p: { x: number; y: number }) => valid(p.x, W) && valid(p.y, H);
export function restore(g: Defense, raw: string | null) {
  if (!raw) return false;
  try {
    const s = JSON.parse(raw);
    if (
      !s ||
      s.endless !== g.endless ||
      !Number.isSafeInteger(s.seed) ||
      !count(s.rngState, 0xffffffff) ||
      !count(s.round, g.endless ? Number.MAX_SAFE_INTEGER : waves.length, 1) ||
      !(
        s.phase === "playing" ||
        (s.phase === "choice" && !g.endless && s.round < waves.length)
      ) ||
      !count(
        s.beat,
        (g.endless ? makeWave(s.seed, s.round) : waves[s.round - 1]).groups
          .length,
      ) ||
      !point(s.cursor) ||
      typeof s.keyboard !== "boolean" ||
      !count(s.choice, 2) ||
      !count(s.repaired, r.cities - 1, -1) ||
      !valid(s.energy, r.capacity) ||
      !valid(s.chill, r.chill) ||
      !valid(s.delay, r.choiceDelay) ||
      !valid(s.transition, survival.intermission) ||
      !valid(s.starTime, survival.feedback) ||
      !["combo", "hits", "updateCount", "bestChain", "score", "bonus"].every(
        (k) => count(s[k]),
      ) ||
      !["time", "elapsed", "comboTime", "empty"].every((k) => valid(s[k]))
    )
      return false;
    if (
      !Array.isArray(s.cities) ||
      s.cities.length !== r.cities ||
      !s.cities.some(Boolean) ||
      !s.cities.every((v: number) => count(v, r.health)) ||
      !Array.isArray(s.damage) ||
      s.damage.length !== r.cities ||
      !s.damage.every((v: number) => valid(v, 1)) ||
      !["width", "power", "bonus"].every((k) =>
        count(s.upgrades[k], waves.length - 1),
      )
    )
      return false;
    for (const k of ["drops", "chains", "fields"])
      if (!Array.isArray(s[k]) || s[k].length > 128) return false;
    if (s.phase === "choice" && (s.drops.length || s.fields.length))
      return false;
    for (const b of s.drops)
      if (
        !point(b) ||
        !Object.hasOwn(size, b.kind) ||
        !count(b.city, r.cities - 1) ||
        !valid(Math.abs(b.vx), W * 2) ||
        !valid(b.vy, H, 1)
      )
        return false;
    for (const chain of s.chains) if (!count(chain.count)) return false;
    for (const f of s.fields)
      if (
        !point(f) ||
        !valid(f.radius, W, 1) ||
        !valid(f.duration, 2, 0.01) ||
        !valid(f.age, f.duration) ||
        typeof f.echo !== "boolean" ||
        !count(f.link, s.chains.length - 1)
      )
        return false;
    const fields = s.fields.map(({ link, ...field }: { link: number }) => ({
      ...field,
      chain: s.chains[link],
    }));
    Object.assign(g, state(s), { fields, active: s.phase === "playing" });
    g.random = random(g.rngState);
    g.rewards = g.makeRewards();
    g.refresh();
    return true;
  } catch {
    return false;
  }
}
export function save(g: Defense) {
  try {
    if (g.over) localStorage.removeItem(slot(g.endless));
    else if (g.started) localStorage.setItem(slot(g.endless), serialize(g));
    return true;
  } catch {
    return false;
  }
}
export function load(g: Defense, restart = false) {
  try {
    if (restart) localStorage.removeItem(slot(g.endless));
    else restore(g, localStorage.getItem(slot(g.endless)));
  } catch {
    /* Storage is optional. */
  }
}
