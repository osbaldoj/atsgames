import type { Play } from "./rules";
import { powers } from "./rules";
import { formation, sectors, tuning } from "./fleet";
export const slot = (rush: boolean) =>
  rush ? "ats.invasion.rush.v2" : "ats.invasion.run.v2";
const numbers = [
  "seed",
  "time",
  "wave",
  "score",
  "x",
  "target",
  "life",
  "safe",
  "elapsed",
  "cool",
  "charge",
  "split",
  "tilt",
  "shift",
  "dir",
  "drop",
  "next",
  "warning",
  "turn",
  "cleared",
  "chain",
  "combo",
  "kills",
  "breaches",
] as const;
export function snapshot(g: Play) {
  return {
    ...Object.fromEntries(numbers.map((k) => [k, g[k]])),
    rush: g.rush,
    shield: g.shield,
    foes: g.foes,
    shots: g.shots,
    incoming: g.incoming,
    drops: g.drops,
  };
}
export function restore(g: Play, raw: string | null) {
  if (!raw) return false;
  try {
    const s = JSON.parse(raw);
    if (
      !numbers.every((k) => Number.isFinite(s[k])) ||
      s.rush !== g.rush ||
      typeof s.shield !== "boolean" ||
      !Number.isSafeInteger(s.seed) ||
      !Number.isSafeInteger(s.score) ||
      s.score < 0 ||
      s.time < 0 ||
      !Number.isInteger(s.wave) ||
      s.wave < 1 ||
      s.wave > (g.rush ? sectors.length : 100000) ||
      !Number.isInteger(s.life) ||
      s.life < 1 ||
      s.life > tuning.life ||
      Math.abs(s.dir) !== 1 ||
      Math.abs(s.shift) > 24 ||
      s.x < 16 ||
      s.x > 344 ||
      s.charge < 0 ||
      s.charge > tuning.charge ||
      s.cleared < 0 ||
      s.cleared > tuning.intermission
    )
      return false;
    const all = formation(s.seed, s.wave, g.rush);
    if (
      !Array.isArray(s.foes) ||
      s.foes.length > all.length ||
      !s.foes.length !== s.cleared > 0
    )
      return false;
    for (const f of s.foes) {
      const index = all.findIndex(
        (a) => a.x === f.x && a.y === f.y && a.kind === f.kind,
      );
      if (
        index < 0 ||
        !Number.isInteger(f.hp) ||
        f.hp < 1 ||
        f.hp > all[index].hp ||
        !Number.isFinite(f.flash)
      )
        return false;
      all.splice(index, 1);
    }
    for (const list of [s.shots, s.incoming, s.drops]) {
      if (!Array.isArray(list) || list.length > 120) return false;
      for (const obj of list) {
        if (!Number.isFinite(obj.x) || !Number.isFinite(obj.y)) return false;
        if (
          list === s.drops
            ? !powers.includes(obj.kind)
            : !Number.isFinite(obj.vx) || !Number.isFinite(obj.vy) || !obj.vy
        )
          return false;
      }
    }
    g.seed = s.seed;
    g.begin(s.wave, g.rush);
    for (const key of numbers) g[key] = s[key];
    g.shield = s.shield;
    g.foes = s.foes;
    g.shots = s.shots;
    g.incoming = s.incoming;
    g.drops = s.drops;
    g.active = true;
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
