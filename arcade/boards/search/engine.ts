import type { Rules } from "../../classics/table";
import type { Position } from "./games";

export type Decision = {
  moves: number[];
  score: number;
  depth: number;
  nodes: number;
};
export type Policy<S extends Position> = {
  rules: Rules<S>;
  legal: (s: S) => number[][];
  // Signed evaluation, always from Ivory's point of view.
  evaluate: (s: S, level: number) => number;
  winner: (s: S) => number;
  depth: number[];
  noise: number[];
  key?: (s: S) => string;
  tactical?: (s: S) => boolean;
};
export const en = (a: string) => a;
export const select = (s: Position, from: number, to: number) =>
  s.pick === from ? [to] : [from, to];
export class Budget {
  nodes = 0;
  readonly until: number;
  constructor(
    ms: number,
    readonly limit: number,
  ) {
    this.until = performance.now() + Math.max(ms, 0);
  }
  step() {
    if (
      this.nodes >= this.limit ||
      (!(this.nodes % 16) && performance.now() >= this.until)
    )
      throw exhausted;
    this.nodes++;
  }
}
const exhausted = Symbol("limit");
export function limited(e: unknown) {
  if (e !== exhausted) throw e;
}
export const mate = 100000;
// All mutable game fields are scalars or flat primitive arrays. Preserve
// NaN holes on the mill board and never mutate the worker payload.
export function fork<S extends Position>(s: S): S {
  const next = { ...s };
  for (const k in next)
    if (Array.isArray(next[k])) next[k] = next[k].slice() as S[typeof k];
  return next;
}
export function play<S extends Position>(
  s: S,
  rules: Rules<S>,
  taps: number[],
) {
  const next = fork(s);
  for (let i = 0; i < taps.length; i++) {
    if (rules.play(next, taps[i], en) !== +(i === taps.length - 1))
      throw Error("Invalid search action " + taps);
  }
  return next;
}

type Choice = { moves: number[]; score: number };
export function selectCandidate(
  options: Choice[],
  noise: number,
  rand: () => number,
) {
  let best = -Infinity,
    choice = options[0];
  for (const item of options) {
    const varied = item.score + (noise || 0.001) * rand();
    if (varied > best) {
      best = varied;
      choice = item;
    }
  }
  return choice;
}

export function search<S extends Position>(
  p: Policy<S>,
  start: S,
  level: number,
  rand: () => number,
  budget: Budget,
): Decision {
  const cache = new Map<
    string,
    { depth: number; score: number; ply: number }
  >();
  const evaluate = (s: S, ply: number) =>
    (s.end ? p.winner(s) * (mate - ply) : p.evaluate(s, level)) * s.turn;
  function step(
    s: S,
    depth: number,
    ply: number,
    a: number,
    b: number,
  ): number {
    if (s.end) return evaluate(s, ply);
    // Cycles returning to the same side and board are drawish. This is
    // only an evaluation, never a change to the game's actual draw rules.
    if (
      ply >= 4 &&
      s.turn === start.turn &&
      p.key &&
      s.b.every((v, i) => Object.is(v, start.b[i]))
    )
      return 0;
    // Search two more capture plies when the horizon would otherwise
    // evaluate a forced exchange halfway through.
    if (depth < 1 && (depth < -1 || level < 2 || !p.tactical?.(s)))
      return evaluate(s, ply);
    const key = p.key?.(s);
    const hit = key && cache.get(key);
    if (hit && hit.depth === depth && hit.ply === ply) return hit.score;
    const low = a;
    let best = -Infinity;
    for (const move of p.legal(s)) {
      budget.step();
      const next = play(s, p.rules, move);
      // Continuation selections (capture chains, mill removals) are
      // searched as the same side, without consuming an opponent ply.
      const value =
        next.turn === s.turn
          ? step(next, depth, ply + 1, a, b)
          : -step(next, depth - 1, ply + 1, -b, -a);
      best = Math.max(value, best);
      a = Math.max(a, best);
      if (a >= b) break;
    }
    if (!Number.isFinite(best)) throw Error("No legal action in live position");
    if (key && best > low && best < b)
      cache.set(key, { depth, score: best, ply });
    return best;
  }
  const actions = p.legal(start);
  if (!actions.length) throw Error("Position has no legal actions");
  let depth = 0;
  let options: Choice[] = [];
  try {
    // Always retain a legal move even when a deadline precedes the first node.
    for (const moves of actions) {
      budget.step();
      const next = play(start, p.rules, moves);
      options.push({
        moves,
        score: evaluate(next, 1) * start.turn * next.turn,
      });
    }
    for (let d = 1; d <= p.depth[level]; d++) {
      const nextChoices: Choice[] = [];
      // A candidate outside the entire controlled-error window cannot
      // displace the principal move. Keep ties exact for seeded selection.
      let floor = -Infinity;
      options.sort((a, b) => b.score - a.score);
      for (const { moves } of options) {
        budget.step();
        const next = play(start, p.rules, moves);
        const score =
          next.turn === start.turn
            ? step(next, d, 1, floor, Infinity)
            : -step(next, d - 1, 1, -Infinity, -floor);
        floor = Math.max(floor, score - p.noise[level] - 1);
        nextChoices.push({ moves, score });
      }
      options = nextChoices;
      depth = d;
      if (options.some((m) => m.score > mate - 100)) break;
    }
  } catch (e) {
    limited(e);
  }
  const choice = options.length
    ? selectCandidate(options, p.noise[level], rand)
    : { moves: actions[0], score: 0 };
  return { ...choice, depth, nodes: budget.nodes };
}
