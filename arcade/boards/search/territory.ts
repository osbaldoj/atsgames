import { area, placement, links, rules } from "../../classics/rules/go";
import { limited, selectCandidate, type Budget, type Decision } from "./engine";

type State = ReturnType<typeof rules.init>;
type Chain = { stones: Set<number>; liberties: Set<number> };
function chainAt(b: number[], i: number): Chain {
  const stones = new Set([i]),
    liberties = new Set<number>();
  for (const p of stones)
    for (const n of links[p]) {
      if (!b[n]) liberties.add(n);
      else if (b[n] === b[i]) stones.add(n);
    }
  return { stones, liberties };
}
type Option = { moves: number[]; score: number; state?: State };
function candidates(s: State, budget: Budget, level: number) {
  const { b, turn } = s;
  const info: Chain[] = [];
  for (let i = 0; i < 81; i++)
    if (b[i] && !info[i]) {
      const chain = chainAt(b, i);
      for (const n of chain.stones) info[n] = chain;
    }
  const [white, black] = area(b);
  const lead = (white - black) * turn;
  const endgame = s.seen.length >= 45;
  // A full territory need not be invaded endlessly. Settle contested groups
  // before passing. Komi, scoring and the superko list come from the game.
  const options: Option[] = [
    {
      moves: [81],
      score:
        s.passes && lead > 0
          ? 10000
          : endgame
            ? Math.min(3, -3 + (s.seen.length - 45) / 8) - (lead < 0 ? 8 : 0)
            : -80,
    },
  ];
  for (let i = 0; i < 81; i++) {
    if (b[i]) continue;
    budget.step();
    const next = placement(b, i, turn);
    if (!next) continue;
    const key = next.join(",");
    if (s.seen.includes(key)) continue;
    const adj = links[i];
    const before = new Set(adj.filter((n) => b[n]).map((n) => info[n]));
    const own = chainAt(next, i);
    let relieved = 0,
      saved = 0,
      taken = 0,
      attack = 0,
      friendly = 0,
      rivals = 0;
    for (const chain of before) {
      const n = chain.stones.values().next().value!;
      if (b[n] === turn) {
        friendly++;
        if (chain.liberties.size === 2 && own.liberties.size >= 3)
          relieved += Math.min(3, chain.stones.size);
        if (chain.liberties.size === 1 && own.liberties.size > 1)
          saved += chain.stones.size;
      } else {
        rivals++;
        if (!next[n]) taken += chain.stones.size;
        else if (chain.liberties.size === 2)
          attack += Math.min(4, chain.stones.size);
      }
    }
    const x = i % 9,
      y = Math.floor(i / 9);
    const line = Math.min(x, y, 8 - x, 8 - y);
    // Interior eyes tolerate one opposing diagonal. Border and corner
    // eyes need every on-board diagonal clear of opponents.
    const surrounded = adj.every((n) => b[n] === turn);
    let hostile = 0;
    if (surrounded && level >= 3)
      for (const dx of [-1, 1])
        for (const dy of [-1, 1]) {
          if (x + dx >= 0 && x + dx < 9 && b[i + dx + 9 * dy] === -turn)
            hostile++;
        }
    const eye = surrounded && hostile <= (line ? 1 : 0);
    const risk = own.liberties.size === 1 && !taken;
    let local = 0;
    for (let dx = -2; dx <= 2; dx++)
      for (let dy = -2; dy <= 2; dy++) {
        if (
          x + dx < 0 ||
          x + dx > 8 ||
          y + dy < 0 ||
          y + dy > 8 ||
          (!dx && !dy)
        )
          continue;
        local += b[i + dx + dy * 9] * turn;
      }
    const opening = s.seen.length < 12;
    const influence = opening
      ? 7 - Math.min(7, Math.abs(local)) * 1.6
      : Math.max(-6, 2 - Math.abs(local));
    let value =
      taken * 40 +
      saved * [8, 17, 21, 32, 36][level] +
      relieved * [0, 0, 2, 3, 4][level] +
      attack * [2, 5, 6, 6, 5][level] +
      Math.min(5, own.liberties.size) * [1, 1.2, 1.8, 2, 2.1][level] +
      (friendly > 1 ? 3 + level : 0) +
      (rivals > 1 ? 5 : 0) +
      (line === 2 ? 5 : line === 0 ? -4 : 2) +
      influence -
      (risk ? Math.min(240, (level === 0 ? 9 : 26) * own.stones.size) : 0);
    if (eye) value -= 95;
    if (endgame) {
      const [a, b] = area(next);
      value += (turn * (a - b) - lead) * 4;
      if (!rivals && !taken && !saved) value -= 10;
    }
    options.push({
      moves: [i],
      score: value,
      state: { ...s, b: next, passes: 0, seen: [...s.seen, key], turn: -turn },
    });
  }
  return options;
}
// Selective adversarial search. Score the strongest tactical reply to a
// shortlist of promising points. Avoid expensive full-board playouts.
export function territory(
  s: State,
  level: number,
  rand: () => number,
  budget: Budget,
): Decision {
  let choices: Option[] = [];
  let depth = 0;
  try {
    choices = candidates(s, budget, level);
    depth = 1;
    if (level >= 3) {
      const shortlist = choices
        .filter((o) => o.state)
        .sort((a, b) => b.score - a.score)
        .slice(0, [0, 0, 0, 5, 12][level]);
      const pass = choices[0];
      const deeper = shortlist.map((o) => {
        const reply = candidates(o.state!, budget, level).reduce(
          (n, m) => Math.max(n, m.score),
          0,
        );
        return {
          ...o,
          score:
            o.score - Math.max(0, reply - 16) * [0, 0, 0, 0.25, 0.6][level],
        };
      });
      // A pass only makes sense when local exchanges have been resolved.
      const urgent = Math.max(...shortlist.map((o) => o.score), 0);
      if (urgent < 1 || pass.score > 1000 || !deeper.length) deeper.push(pass);
      choices = deeper;
      depth = 2;
    }
  } catch (e) {
    limited(e);
  }
  if (!choices.length) {
    // Tiny deterministic budgets can expire during root generation.
    for (let i = 0; i < 81; i++) {
      const next = placement(s.b, i, s.turn);
      if (next && !s.seen.includes(next.join(",")))
        return { moves: [i], score: 0, depth, nodes: budget.nodes };
    }
    return { moves: [81], score: 0, depth, nodes: budget.nodes };
  }
  const { moves, score } = selectCandidate(
    choices,
    [72, 43, 30, 14, 5][level],
    rand,
  );
  return { moves, score, depth, nodes: budget.nodes };
}
