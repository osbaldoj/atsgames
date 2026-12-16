import { random, range } from "../table";
import { mix } from "./puzzle";
export const revision = 1;
export const seas = [
  {
    name: ["Lagoon", "Laguna"],
    size: 4,
    shape: 0,
    depth: [4, 5, 6, 8, 10, 12],
  },
  {
    name: ["Seagrass", "Pradera"],
    size: 4,
    shape: 1,
    depth: [8, 10, 12, 14, 16, 18],
  },
  {
    name: ["Atoll", "Atolón"],
    size: 4,
    shape: 2,
    depth: [10, 12, 14, 16, 18, 20],
  },
  {
    name: ["Twilight", "Ocaso"],
    size: 4,
    shape: 0,
    depth: [16, 18, 20, 22, 24, 26],
  },
  {
    name: ["Ice shelf", "Glaciar"],
    size: 5,
    shape: 0,
    depth: [16, 20, 23, 26, 29, 32],
  },
  {
    name: ["Abyss", "Abismo"],
    size: 5,
    shape: 2,
    depth: [20, 24, 28, 32, 36, 40],
  },
] as const;
export const chapters = seas.flatMap((sea, zone) =>
  sea.depth.map((par) => ({ zone, par, size: sea.size, shape: sea.shape })),
);
export const tide = chapters.length + 1;
export const dayNumber = () => Math.floor(Date.now() / 86400000);
export const seedFor = (slot: number, day = dayNumber()) =>
  Math.imul(
    (slot === tide ? day + 8000 : slot) + revision * 701,
    0x9e3779b1,
  ) >>> 0;
export function order(n: number, shape: number) {
  const a = range(n * n);
  if (shape === 1)
    for (let y = 1; y < n; y += 2)
      a.splice(y * n, n, ...a.slice(y * n, y * n + n).reverse());
  if (shape === 2) {
    a.length = 0;
    for (let l = 0, r = n - 1; l <= r; l++, r--) {
      for (let x = l; x <= r; x++) a.push(l * n + x);
      for (let y = l + 1; y <= r; y++) a.push(y * n + r);
      for (let x = r - 1; x >= l; x--) a.push(r * n + x);
      for (let y = r - 1; y > l; y--) a.push(y * n + l);
    }
  }
  const goal = Array(n * n).fill(0) as number[];
  a.forEach((p, i) => (goal[p] = (i + 1) % a.length));
  return goal;
}
export const distance = (i: number, j: number, n: number) =>
  Math.abs((i % n) - (j % n)) + Math.abs(Math.floor(i / n) - Math.floor(j / n));
export const neighbours = (i: number, n: number) =>
  [i - 1, i + 1, i - n, i + n].filter(
    (k) => k >= 0 && k < n * n && distance(i, k, n) === 1,
  );
export const swap = (b: number[], i: number, j: number) => {
  const tile = b[i];
  b[i] = b[j];
  b[j] = tile;
};
export const solved = (b: number[], goal: number[]) =>
  b.every((v, i) => v === goal[i]);
// Every outward slide adds exactly one to the sum of tile distances.
// The reverse path therefore attains a lower bound, even on a spiral.
export function walk(n: number, goal: number[], depth: number, seed: number) {
  const rng = random(seed),
    board = goal.slice(),
    path: number[] = [];
  let budget = 900;
  function step(blank: number): boolean {
    if (path.length === depth) return true;
    if (--budget < 0) return false;
    const next = neighbours(blank, n);
    while (next.length && budget > 0) {
      const i = next.splice(Math.floor(rng() * next.length), 1)[0],
        dest = goal.indexOf(board[i]);
      if (distance(i, dest, n) >= distance(blank, dest, n)) continue;
      swap(board, i, blank);
      path.push(blank);
      if (step(i)) return true;
      path.pop();
      swap(board, i, blank);
    }
    return false;
  }
  if (step(board.indexOf(0))) return { b: board, solution: path.reverse() };
}
export function dive(slot: number, seed: number) {
  if (!slot)
    return {
      slot,
      seed,
      zone: 0,
      size: 4,
      shape: 0,
      par: 0,
      goal: order(4, 0),
      ...mix(seed),
    };
  const day = slot === tide;
  const cfg = day
    ? {
        size: 4,
        shape: seed % 3,
        par: 14 + ((seed >>> 8) % 9),
        zone: seed % seas.length,
      }
    : chapters[slot - 1];
  const goal = order(cfg.size, cfg.shape);
  const layout =
    walk(cfg.size, goal, cfg.par, seed) ?? walk(cfg.size, goal, cfg.par, 1)!;
  return { slot, seed, ...cfg, goal, ...layout };
}
export type Dive = ReturnType<typeof dive>;
export function stars(par: number, count: number, assisted: boolean) {
  if (!par) return 0;
  return (
    1 +
    Number(count <= par + Math.max(2, Math.ceil(par / 3))) +
    Number(!assisted && count === par)
  );
}
