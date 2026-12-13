import {
  apply,
  legal,
  points,
  type Position,
} from "../../classics/rules/backgammon";
import { random } from "../../classics/table";

export const winner = (s: Position) =>
  s.off[0] === 15 ? 1 : s.off[1] === 15 ? -1 : 0;

const levels = [
  { risk: 0.32, structure: 0.55, noise: 11, odds: 0, beam: 0, reply: 0 },
  { risk: 0.48, structure: 0.72, noise: 8.2, odds: 0, beam: 0, reply: 0 },
  { risk: 0.7, structure: 0.84, noise: 6.0, odds: 0, beam: 0, reply: 0 },
  { risk: 1, structure: 1, noise: 2.2, odds: 6, beam: 3, reply: 0.28 },
  {
    risk: 1,
    structure: 1,
    noise: 0,
    odds: 21,
    beam: 6,
    reply: 0.58,
    positional: true,
  },
];
type Params = (typeof levels)[number];
const rolls = Array.from({ length: 6 }, (_, i) =>
  Array.from({ length: i + 1 }, (_, j) => ({
    dice: i === j ? [i + 1, i + 1, i + 1, i + 1] : [i + 1, j + 1],
    weight: i === j ? 1 : 2,
  })),
).flat();
// An approximate threat score. At the top level consider both orders of
// two-die shots when no checker must enter from the bar.
function indirect(s: Position, at: number, turn: number) {
  let covered = 0;
  for (let a = 1; a <= 6; a++) {
    const first = s.b[at + turn * a] * turn;
    if (first < 0) continue;
    for (let b = 1; b <= a; b++) {
      const second = s.b[at + turn * b] * turn;
      if (second < 0 || (first >= 2 && second >= 2)) continue;
      if (s.b[at + turn * (a + b)] * turn < 0) covered += a === b ? 1 : 2;
    }
  }
  return covered / 36;
}
function exposure(s: Position, at: number, turn: number) {
  let hits = 0;
  for (let d = 1; d <= 6; d++) {
    const src = at + turn * d;
    if (s.bar[+(turn > 0)] ? src === (turn > 0 ? 24 : -1) : s.b[src] * turn < 0)
      hits++;
  }
  return 1 - (1 - hits / 6) ** 2;
}
function value(s: Position, turn: number, p: Params, contact: boolean) {
  const i = +(turn < 0);
  let score = -25 * s.bar[i] + 1.5 * s.off[i],
    blocks = 0,
    home = 0,
    trapped = s.bar[1 - i];
  for (let d = 1; d <= 24; d++) {
    const at = turn > 0 ? 24 - d : d - 1;
    const n = s.b[at] * turn;
    if (n < 0) trapped -= n;
    if (n < 2) blocks = 0;
    if (n <= 0) continue;
    score -= d * n;
    if (!contact) {
      score -= Math.max(0, n - 2) * 0.6;
      if (p.positional && d <= 6) score -= Math.max(0, n - 2) * (7 - d) * 0.24;
      continue;
    }
    if (n === 1) {
      const risk =
        exposure(s, at, turn) +
        (p.positional && !s.bar[1 - i] ? indirect(s, at, turn) : 0);
      score -= p.risk * risk * (28 - d) * 0.91;
      continue;
    }
    if (d <= 6) home++;
    blocks++;
    if (p.positional && trapped && d < 19)
      score += Math.min(3, trapped) * Math.min(4, blocks) * 0.65;
    const anchor = d >= 19 && d <= 21;
    score +=
      p.structure *
      (2.3 +
        (anchor ? 4 : 0) +
        Math.min(blocks - 1, 5) * 2.1 -
        Math.max(0, n - 3) * 0.8);
  }
  if (p.positional) score += home * (home * 0.35 + s.bar[1 - i] * 0.9);
  return score + p.structure * home * (2 + s.bar[1 - i] * 3);
}
function evaluate(s: Position, turn: number, p: Params) {
  const sign = winner(s);
  if (sign) return sign * turn * (600 + 20 * points(s));
  const first = s.b.findIndex((v) => v > 0);
  const contact =
    s.bar[0] + s.bar[1] > 0 || s.b.some((v, i) => i > first && v < 0);
  return value(s, turn, p, contact) - value(s, -turn, p, contact);
}

type Line = { board: Position; moves: number[]; score: number };
type Budget = { used: number; limit: number; deadline: number };
const spent = (b: Budget) =>
  b.used >= b.limit || (b.used % 32 === 0 && performance.now() >= b.deadline);

// Search complete turns, coalescing equivalent orders. We never play action 26
// here. A roll belongs to the match controller, not the decision algorithm.
function enumerate(root: Position, p: Params, budget: Budget) {
  const seen = new Set<string>();
  const lines: Line[] = [];
  const prefix: number[] = [];
  let stopped = false;
  function visit(s: Position) {
    if (lines.length && spent(budget)) {
      stopped = true;
      return;
    }
    const key = s.b.join(",") + "/" + s.dice.join("");
    if (seen.has(key)) return;
    seen.add(key);
    budget.used++;
    const over = winner(s);
    const options = over || !s.dice.length ? [] : legal(s);
    if (!options.length) {
      lines.push({
        board: s,
        moves: over ? prefix.slice() : prefix.concat(26),
        score: evaluate(s, root.turn, p),
      });
      return;
    }
    const exits = new Set<number>();
    for (const m of options) {
      // A bear-off ambiguity uses the first matching die, just as rules.play does.
      if (m.b === 25) {
        if (exits.has(m.a)) continue;
        exits.add(m.a);
      }
      prefix.push(m.a, m.b);
      visit(apply(s, m));
      prefix.length -= 2;
      if (stopped) break;
    }
  }
  visit(root);
  return { lines, stopped };
}
export function decide(
  state: Position,
  level: number,
  seed: number,
  ms: number,
  nodes = 30000,
) {
  const p = levels[Math.max(0, Math.min(4, Math.trunc(level)))];
  const rand = random(seed ^ 0x742e192);
  const budget = { used: 0, limit: nodes, deadline: performance.now() + ms };
  const { b, bar, off, dice, pick, turn } = state;
  const root = { b, bar, off, dice, pick: -1, turn };
  const { lines } = enumerate(root, p, budget);
  for (const line of lines)
    if (!winner(line.board)) line.score += p.noise * (rand() + rand() - 1);
  lines.sort((a, b) => b.score - a.score);
  const best = lines.slice(0, Math.max(1, p.beam));
  let depth = 1;
  if (best.length > 1 && !winner(best[0].board) && p.odds) {
    const totals = best.map(() => 0);
    const start = Math.floor(rand() * rolls.length);
    let weight = 0;
    // Compare candidates using the same rolls. Only fully evaluated chance
    // rounds count. A timeout never grants one candidate extra replies.
    chance: for (let n = 0; n < p.odds; n++) {
      const roll = rolls[(start + n * 8) % rolls.length];
      const costs: number[] = [];
      for (const line of best) {
        if (spent(budget)) break chance;
        const reply = enumerate(
          { ...line.board, turn: -turn, dice: roll.dice },
          p,
          budget,
        );
        if (reply.stopped) break chance;
        costs.push(
          reply.lines.reduce((v, x) => Math.max(v, x.score), -Infinity),
        );
      }
      for (let i = 0; i < best.length; i++) totals[i] += costs[i] * roll.weight;
      weight += roll.weight;
    }
    if (weight) {
      depth = 2;
      best.forEach(
        (line, i) =>
          (line.score =
            (1 - p.reply) * line.score - (p.reply * totals[i]) / weight),
      );
      best.sort((a, b) => b.score - a.score);
    }
  }
  const line = best[0];
  return {
    moves: pick >= 0 ? [pick, ...line.moves] : line.moves,
    score: Math.round(line.score),
    depth,
    nodes: budget.used,
  };
}
