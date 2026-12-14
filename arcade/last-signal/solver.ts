import {
  compile,
  simulate,
  type Solution,
  type BoardData,
  type Circuit,
} from "./optics";
export function count(x: number) {
  let n = 0;
  while (x) {
    x &= x - 1;
    n++;
  }
  return n;
}
// Branch only at the first unassigned mirror actually encountered. Unvisited
// groups remain wildcards, so disjoint winning cubes cover every solution.
export function solve(c: Circuit) {
  const out: Solution[] = [];
  function visit(mask: number, bits: number) {
    const r = simulate(c, bits, mask);
    if (r.unknown) {
      visit(mask | r.unknown, bits);
      visit(mask | r.unknown, bits | r.unknown);
    } else if (r.hit) out.push({ mask, bits });
  }
  visit(0, 0);
  return out;
}
export function closest(solutions: Solution[], current: number) {
  let distance = Infinity,
    changes = 0;
  for (const s of solutions) {
    const diff = (s.bits ^ current) & s.mask,
      d = count(diff);
    if (d < distance) {
      distance = d;
      changes = diff;
    }
  }
  return { distance, changes };
}
export function certify(board: BoardData, seed: number) {
  const c = compile(board);
  const solutions = solve(c);
  const { distance: par } = closest(solutions, board.initial);
  if (!Number.isFinite(par) || !par) return;
  const kinds = new Set(board.parts.map((p) => p.kind));
  const rating =
    par * 3 +
    board.n +
    board.nodes.length +
    board.sources.length * 2 +
    board.targets.length * 2 +
    kinds.size * 2 +
    board.links.length * 2 +
    Number(kinds.has("gate") || kinds.has("mix") || kinds.has("sync")) * 4 +
    Number(kinds.has("prism") || kinds.has("split")) * 3 -
    Math.min(4, solutions.length - 1);
  return { ...board, seed, par, solutions, rating };
}
