import type { GameContext } from "../kit/core";
import { dirs } from "../quick/model";
import {
  Play,
  stages,
  daily,
  shuffle,
  firstEscape,
  lastEscape,
  escapeLevel,
  numberOf,
  hasNext,
} from "./maze";

export const day = () => Math.floor(Date.now() / 86400000);
const actions = [...dirs, "boost"];
const slot = (level: number) => "ats:maze:2:" + level;
export const campaign = (level: number) =>
  (level >= 1 && level <= stages) || escapeLevel(level);
export function journey(ctx: GameContext) {
  const { saved, variant } = ctx;
  const preferred =
    Number.isInteger(saved.mazeChoice) &&
    saved.mazeChoice >= 0 &&
    saved.mazeChoice <= lastEscape
      ? saved.mazeChoice
      : firstEscape;
  const first = variant
    ? ctx.fixedLevel === 2
      ? shuffle
      : ctx.fixedLevel === 0 && campaign(ctx.seed)
        ? ctx.seed
        : 0
    : saved.mazeEdition === 3
      ? preferred
      : firstEscape;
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
      mazeEdition: 3,
      ...(saved.mazeEdition !== 3 && preferred <= stages && preferred > 0
        ? { mazeOriginal: preferred }
        : {}),
      ...(level > 0 && level <= stages ? { mazeOriginal: level } : {}),
      mazeChoice: level,
      mazeResume: campaign(level) ? numberOf(level) : 0,
      ...(level === shuffle ? { mazeSeed: seed } : {}),
    });
    try {
      if (restart) localStorage.removeItem(slot(level));
      else {
        const [id, steps] = localStorage.getItem(slot(level))?.split(":") || [];
        if (id === String(seed) && steps && /^[0-4]{1,8192}$/.test(steps)) {
          for (const n of steps) {
            const kind = run.key(actions[+n]);
            if (
              !kind ||
              kind === "blocked" ||
              kind === "locked" ||
              kind === "broken" ||
              run.over
            )
              return fresh();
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
    if (variant) {
      if (escapeLevel(run.level)) log += actions.indexOf(a);
      return;
    }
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
        ...(hasNext(level)
          ? { mazeChoice: level + 1, mazeResume: numberOf(level) + 1 }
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
  // Rebuild from the same compact action stream used on reload. No parallel
  // snapshots of the switch, bridge or enemy state can drift out of sync.
  function undo(run: Play) {
    if (!escapeLevel(run.level) || !log.length || run.over) return run;
    log = log.slice(0, -1);
    const prev = new Play(run.seed, ctx.t, "", run.level);
    for (const code of log) prev.key(actions[+code]);
    if (!variant)
      try {
        localStorage.setItem(slot(run.level), run.seed + ":" + log);
      } catch {}
    return prev;
  }
  return { first, open, record, undo };
}
