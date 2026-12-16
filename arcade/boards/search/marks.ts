import { lines, rules } from "../../classics/rules/three-in-row";
import type { Decision, Budget } from "./engine";
import { selectCandidate } from "./engine";
type State = ReturnType<typeof rules.init>;
const tables = new Map<number, number>();
// Encode each square in base three. Every non-terminal reachable board has
// its side fixed by parity, so there are fewer than 5,500 distinct states.
export function marks(
  s: State,
  level: number,
  rand: () => number,
  budget: Budget,
): Decision {
  const { values, free } = evaluateMarks(s, budget);
  // Controlled lapses narrow progressively. Perfect only breaks exact ties.
  return {
    ...selectCandidate(values, [44, 25, 16, 0][level], rand),
    depth: free,
    nodes: budget.nodes,
  };
}

export function evaluateMarks(s: State, budget?: Pick<Budget, "nodes">) {
  const cells = s.b.slice();
  const free = cells.filter((n) => !n).length;
  function score(turn: number, remain: number): number {
    if (lines.some((line) => line.every((i) => cells[i] === -turn)))
      return -(10 + remain);
    if (!remain) return 0;
    const key = cells.reduce((n, v) => n * 3 + v + 1, 0);
    const cached = tables.get(key);
    if (cached !== undefined) return cached;
    if (budget) budget.nodes++;
    let best = -Infinity;
    for (let i = 0; i < 9; i++)
      if (!cells[i]) {
        cells[i] = turn;
        best = Math.max(best, -score(-turn, remain - 1));
        cells[i] = 0;
      }
    tables.set(key, best);
    return best;
  }
  const values = cells.flatMap((v, i) => {
    if (v) return [];
    cells[i] = s.turn;
    const outcome = -score(-s.turn, free - 1);
    cells[i] = 0;
    return [{ moves: [i], score: outcome }];
  });
  return { values, free };
}
