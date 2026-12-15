import { chargeGoal, count, cols, pearl, stages, maxAngle } from "./board";
import { Play } from "./rules";
export const slot = (level: number) =>
  level ? "ats.bubble.run.v2." + level : "ats.bubble.classic.v2";
export function snapshot(g: Play) {
  const {
    level,
    seed,
    grid,
    offset,
    angle,
    current,
    next,
    misses,
    failures,
    shots,
    charge,
    combo,
    score,
    flight,
    time,
  } = g;
  return {
    level,
    seed,
    grid: grid.slice(),
    offset,
    angle,
    current,
    next,
    misses,
    failures,
    shots,
    charge,
    combo,
    score,
    flight,
    time,
  };
}
export function save(g: Play) {
  try {
    if (g.over) localStorage.removeItem(slot(g.level));
    else if (g.active)
      localStorage.setItem(slot(g.level), JSON.stringify(snapshot(g)));
    return true;
  } catch {
    return false;
  }
}
export function restore(g: Play, raw: string | null) {
  if (!raw) return false;
  try {
    const data = JSON.parse(raw);
    const valid = (n: number, min = 0, max = Number.MAX_SAFE_INTEGER) =>
      Number.isSafeInteger(n) && n >= min && n <= max;
    if (
      !data ||
      data.level !== g.level ||
      !valid(data.level, 0, stages.length) ||
      !valid(data.seed, -2147483648) ||
      !Array.isArray(data.grid) ||
      data.grid.length !== count ||
      !data.grid.every((v: number) => valid(v, 0, pearl)) ||
      !data.grid.slice(0, cols).some(Boolean) ||
      data.grid.slice(-cols).some(Boolean) ||
      !!g.goal !== data.grid.includes(pearl) ||
      !valid(data.offset, 0, 1) ||
      !valid(data.current, 1, 5) ||
      !valid(data.next, 1, 5) ||
      !valid(data.misses, 0, g.limit - 1) ||
      !valid(data.charge, 0, chargeGoal) ||
      ![data.shots, data.failures, data.combo, data.score].every((n) =>
        valid(n),
      ) ||
      ![data.angle, data.time, data.flight].every(Number.isFinite) ||
      data.flight < 0 ||
      data.flight > 1200 ||
      Math.abs(data.angle) > maxAngle ||
      data.time < 0
    )
      return false;
    // Only read the fields in our schema, never arbitrary method names.
    Object.assign(g, snapshot(data), { active: true });
    return true;
  } catch {
    return false;
  }
}
