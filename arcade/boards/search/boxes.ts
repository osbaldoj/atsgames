import { centers, around, rules } from "../../classics/rules/dots";
import { selectCandidate, limited, type Decision, type Budget } from "./engine";
type State = ReturnType<typeof rules.init>;
export const exactEdges = [0, 4, 9, 16];
const bit = (i: number) => 1 << ((i - 1) / 2);
const masks = centers.map((i) =>
  around(i).reduce((mask, j) => mask | bit(j), 0),
);
const touching = Array.from({ length: 24 }, (_, i) =>
  masks.filter((box) => box & (1 << i)),
);
const edge = (bit: number) => 31 - Math.clz32(bit);
function count(mask: number) {
  let n = 0;
  for (; mask; mask &= mask - 1) n++;
  return n;
}
function gain(available: number, b: number) {
  let points = 0;
  for (const box of touching[edge(b)]) if ((available & box) === b) points++;
  return points;
}
// Follow the cascade that would be handed to the next player. Also handles
// loops in which the final edge awards two boxes at once.
function cascade(mask: number) {
  let n = 0;
  while (mask) {
    const box = masks.find((m) => {
      const x = m & mask;
      return x && !(x & (x - 1));
    });
    if (box === undefined) break;
    const b = mask & box;
    n += gain(mask, b);
    mask ^= b;
  }
  return n;
}
export function boxes(
  s: State,
  level: number,
  rand: () => number,
  budget: Budget,
): Decision {
  const mask = freeMask(s.b),
    left = count(mask);
  let depth = 1;
  let choices = s.b.flatMap((v, i) => {
    if (v || !(i % 2)) return [];
    const b = bit(i),
      now = gain(mask, b);
    const risk = touching[edge(b)].filter(
      (box) => count(box & mask) === 2,
    ).length;
    const forced = level >= 2 ? cascade(mask ^ b) : 0;
    const score = now
      ? now + forced
      : level >= 2
        ? -forced
        : -risk * (level === 1 ? 0.8 : 0.15);
    return [{ moves: [i], score }];
  });
  // All nonempty proper subsets occur once. Avoid doing partial work
  // if the deterministic node allowance cannot cover the full search.
  if (left <= exactEdges[level] && (1 << left) - 2 <= budget.limit) {
    try {
      const solved = exactValues(mask, budget);
      choices = choices.map(({ moves }) => ({
        moves,
        score: solved.get(moves[0])!,
      }));
      depth = left;
    } catch (e) {
      limited(e);
    }
  }
  return {
    ...selectCandidate(choices, [2.8, 1.48, 0.75, 0][level], rand),
    depth,
    nodes: budget.nodes + choices.length,
  };
}

export const freeMask = (b: number[]) =>
  b.reduce((n, v, i) => (!v && i % 2 ? n | bit(i) : n), 0);
export const openLines = (mask: number) => count(mask);
export function effects(mask: number, i: number) {
  const b = bit(i);
  return { now: gain(mask, b), chain: cascade(mask ^ b), next: mask ^ b };
}
// The same exact evaluation powers Sage and the short tactics laboratory.
// The laboratory only analyzes small endgames, not the full 24-edge tree.
export function exactValues(mask: number, budget: Pick<Budget, "step">) {
  const cache = new Map<number, number>();
  // Value is the future score difference for the side on move. No owner
  // information is needed to compare the remaining edges of a given board.
  function solve(available: number): number {
    if (!available) return 0;
    const old = cache.get(available);
    if (old !== undefined) return old;
    budget.step();
    let best = -Infinity;
    for (let rest = available; rest; rest &= rest - 1) {
      const b = rest & -rest;
      const points = gain(available, b),
        next = solve(available ^ b);
      best = Math.max(best, points ? points + next : -next);
    }
    cache.set(available, best);
    return best;
  }

  const values = new Map<number, number>();
  for (let rest = mask; rest; rest &= rest - 1) {
    const b = rest & -rest,
      points = gain(mask, b),
      next = solve(mask ^ b);
    values.set(edge(b) * 2 + 1, points ? points + next : -next);
  }
  return values;
}
