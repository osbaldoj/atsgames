import type { GameContext } from "../kit/core";
import { dirs } from "../quick/model";
import { Play, stages, daily, shuffle } from "./maze";

export const day = () => Math.floor(Date.now() / 86400000);
const actions = [...dirs, "boost"];
const slot = (level: number) => "ats:maze:2:" + level;
export const campaign = (level: number) => level >= 1 && level <= stages;
export function journey(ctx: GameContext) {
  const { saved, variant } = ctx;
  const preferred =
    Number.isInteger(saved.mazeChoice) &&
    saved.mazeChoice >= 0 &&
    saved.mazeChoice <= shuffle
      ? saved.mazeChoice
      : 1;
  const first = variant
    ? ctx.fixedLevel === 2
      ? shuffle
      : ctx.fixedLevel === 0 && campaign(ctx.seed)
        ? ctx.seed
        : 0
    : preferred;
  let log = "";
  function open(level: number, restart = false) {
    const seed = variant
      ? ctx.seed
      : level === daily
        ? day()
        : level === shuffle
          ? (saved.mazeSeed ?? ctx.seed)
          : level;
    const fresh = () => new Play(seed, ctx.t, "", level);
    const run = fresh();
    log = "";
    if (variant) return run;
    ctx.save({
      mazeChoice: level,
      mazeResume: campaign(level) ? level : 0,
      ...(level === shuffle ? { mazeSeed: seed } : {}),
    });
    try {
      if (restart) localStorage.removeItem(slot(level));
      else {
        const [id, steps] = localStorage.getItem(slot(level))?.split(":") || [];
        if (id === String(seed) && steps && /^[0-4]{1,8192}$/.test(steps)) {
          for (const n of steps) {
            const kind = run.key(actions[+n]);
            if (!kind || kind === "blocked" || run.over) return fresh();
          }
          log = steps;
        }
      }
    } catch {
      return fresh();
    }
    return run;
  }
  function record(run: Play, a: string) {
    if (variant) return;
    const { level, seed, won, stars, pos } = run;
    if (won) {
      const key = "mazeStars" + level,
        best = "mazeBest" + level;
      const prior = campaign(level);
      const retain =
        prior || level === 0 || (level === daily && saved.mazeDay === seed);
      ctx.save({
        [key]: Math.max(retain ? saved[key] || 0 : 0, stars),
        [best]: Math.min(
          retain ? saved[best] || Infinity : Infinity,
          pos.turns,
        ),
        ...(level === daily ? { mazeDay: seed } : {}),
        ...(prior && level < stages
          ? { mazeChoice: level + 1, mazeResume: level + 1 }
          : {}),
      });
    }
    try {
      if (run.over || log.length >= 8192) localStorage.removeItem(slot(level));
      else {
        log += actions.indexOf(a);
        localStorage.setItem(slot(level), seed + ":" + log);
      }
    } catch {
      /* Storage may be disabled. The current round remains playable. */
    }
  }
  return { first, open, record };
}
