import compact from "./squares.json";
import { random, range, shuffle } from "../table";
type Size = 3 | 4;
export type Pair = [number, number];
export const revision = 1;
export const skies = [
  {
    name: ["Dawn", "Alba"],
    size: 3,
    locks: 0,
    seals: false,
    par: [2, 2, 3, 3, 4, 4, 5, 5],
  },
  {
    name: ["Solstice", "Solsticio"],
    size: 3,
    locks: 2,
    seals: false,
    par: [2, 3, 3, 4, 4, 5, 5, 6],
  },
  {
    name: ["Eclipse", "Eclipse"],
    size: 3,
    locks: 1,
    seals: true,
    par: [2, 3, 3, 4, 4, 5, 5, 6],
  },
  {
    name: ["Nebula", "Nebulosa"],
    size: 4,
    locks: 6,
    seals: false,
    par: [3, 4, 4, 5, 5, 6, 7, 8],
  },
  {
    name: ["Zenith", "Cenit"],
    size: 4,
    locks: 3,
    seals: true,
    par: [4, 5, 6, 6, 7, 8, 9, 10],
  },
  {
    name: ["Aurora", "Aurora"],
    size: 4,
    locks: 0,
    finalLocks: 3,
    seals: false,
    par: [6, 7, 8, 9, 9, 10, 11, 12],
  },
] as const;
export const stages = skies.flatMap((s, zone) =>
  s.par.map((target, index) => ({ zone, index, target })),
);
export const daily = stages.length + 1;
export const nowDay = () => Math.floor(Date.now() / 86400000);
export const seedFor = (slot: number, day = nowDay()) =>
  Math.imul(
    (slot === daily ? day + 10000 : slot) + revision * 541,
    0x85ebca6b,
  ) >>> 0;
export function linesOf(n: Size) {
  const all = range(n);
  return [
    ...all.map((i) => all.map((j) => i * n + j)),
    ...all.map((j) => all.map((i) => i * n + j)),
    all.map((i) => i * n + i),
    all.map((i) => i * n + n - 1 - i),
  ];
}
export function sum(b: number[], indices: number[]) {
  return indices.reduce((v, i) => v + b[i], 0);
}
export function swap(b: number[], i: number, j: number) {
  const v = b[i];
  b[i] = b[j];
  b[j] = v;
}
function transforms(b: number[], n: Size) {
  const result: number[][] = [];
  for (let r = 0; r < 4; r++) {
    result.push(
      b,
      b.map((_, i) => b[Math.floor(i / n) * n + n - 1 - (i % n)]),
    );
    b = b.map((_, i) => b[(n - 1 - (i % n)) * n + Math.floor(i / n)]);
  }
  return result;
}
const small = transforms([8, 1, 6, 3, 5, 7, 4, 9, 2], 3);
let large: number[][] | undefined;
export function solutions(n: Size) {
  if (n === 3) return small;
  return (large ??= compact.flatMap((s) =>
    transforms(
      Array.from(s, (v) => parseInt(v, 16) + 1),
      4,
    ),
  ));
}
export const classic = (seed: number) => {
  const b = shuffle(
    range(9).map((i) => i + 1),
    random(seed),
  );
  if (linesOf(3).every((l) => sum(b, l) === 15)) swap(b, 1, 2);
  return b;
};
// Each exchange splits one cycle of the permutation. A cycle of k
// displaced numbers therefore needs exactly k-1 swaps.
export function shortest(b: number[], goals: number[][]) {
  const pos: number[] = [];
  b.forEach((v, i) => (pos[v] = i));
  let min = b.length,
    best = goals[0];
  for (const goal of goals) {
    let seen = 0,
      cost = 0;
    for (let i = 0; i < b.length; i++) {
      if (seen & (1 << i)) continue;
      let j = i;
      while ((j = pos[goal[j]]) !== i) {
        seen |= 1 << j;
        cost++;
      }
      if (cost >= min) break;
    }
    if (cost < min) {
      best = goal;
      min = cost;
    }
  }
  const work = b.slice(),
    moves: Pair[] = [];
  for (let i = 0; i < b.length; i++) {
    if (work[i] === best[i]) continue;
    const j = work.indexOf(best[i]);
    swap(work, i, j);
    moves.push([i, j]);
  }
  return moves;
}
export function make(slot: number, seed: number) {
  const day = slot === daily;
  const rng = random(seed);
  const { zone, target, index } = day
    ? {
        zone: 3 + (seed % 3),
        target: 4 + ((seed >>> 9) % 5),
        index: (seed >>> 16) % 8,
      }
    : (stages[slot - 1] ?? stages[0]);
  const cfg = skies[zone],
    n: Size = cfg.size;
  const atlas = solutions(n);
  const offset = slot && zone ? (day ? Math.floor(rng() * 10) : index % 4) : 0;
  const step = slot && zone && index >= 4 ? 2 : 1;
  const lift = (v: number) => offset + 1 + (v - 1) * step;
  const goal = lift(1) * n + (step * n * (n * n - 1)) / 2;
  const lines = linesOf(n);
  const source = atlas[Math.floor(rng() * atlas.length)];
  const slots = shuffle(range(n * n), rng);
  const locks = "finalLocks" in cfg && index >= 4 ? cfg.finalLocks : cfg.locks;
  const free = slots.slice(locks);
  const groups = Array(n * n).fill(0) as number[];
  free.forEach((i, k) => (groups[i] = cfg.seals ? (k % 2) + 1 : 1));
  const candidates =
    locks || cfg.seals
      ? atlas.filter((square) =>
          square.every(
            (v, i) =>
              v === source[i] ||
              (groups[i] !== 0 && groups[source.indexOf(v)] === groups[i]),
          ),
        )
      : atlas;
  // Generate by rotating disjoint sets within each symbol class. Keep
  // the best feasible distance even if another valid square is closer.
  function mix() {
    const b = source.slice();
    const pools = [1, 2].map((g) =>
      shuffle(
        free.filter((i) => groups[i] === g),
        rng,
      ),
    );
    for (let k = 0; k < target; k++) {
      const pool = pools[cfg.seals ? k % 2 : 0];
      const end = pool.pop()!;
      swap(b, end, pool[0]);
    }
    return b;
  }
  let b = slot ? mix() : classic(seed);
  let route = shortest(b, candidates);
  for (let retry = 0; slot && retry < 12 && route.length < target; retry++) {
    const alt = mix(),
      moves = shortest(alt, candidates);
    if (moves.length > route.length) {
      b = alt;
      route = moves;
    }
  }
  if (!route.length) {
    b = source.slice();
    const j = free.slice(1).find((i) => groups[i] === groups[free[0]])!;
    swap(b, free[0], j);
    route = shortest(b, candidates);
  }
  return {
    slot,
    seed,
    zone,
    n,
    b,
    goal,
    lines,
    groups,
    candidates,
    lift,
    seals: cfg.seals,
    par: route.length,
  };
}
export type Puzzle = ReturnType<typeof make>;
export const grade = (par: number, moves: number, hint: boolean) =>
  1 + Number(moves <= par + 2) + Number(moves === par && !hint);
