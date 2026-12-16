import { random, range, shuffle } from "../table";
import { bit, lines, arrangements } from "../line-patterns";
import { build } from "./classic";

export const revision = 1;
export const gardens = [
  { name: ["Lotus", "Loto"], size: 3, signed: false, count: false, max: 9 },
  { name: ["Bamboo", "Bambú"], size: 4, signed: false, count: false, max: 7 },
  {
    name: ["Orchids", "Orquídeas"],
    size: 5,
    signed: false,
    count: true,
    max: 6,
  },
  { name: ["Maples", "Arces"], size: 4, signed: true, count: false, max: 8 },
  { name: ["Lanterns", "Faroles"], size: 5, signed: true, count: true, max: 6 },
  { name: ["Moon", "Luna"], size: 6, signed: true, count: false, max: 9 },
] as const;
const perGarden = 8;
export const stages = gardens.flatMap((g, zone) =>
  range(perGarden).map((index) => ({ zone, index })),
);
export const daily = stages.length + 1;
export const nowDay = () => Math.floor(Date.now() / 86400000);
export const seedFor = (slot: number, day = nowDay()) =>
  Math.imul(
    (slot === daily ? day + 10000 : slot) + revision * 773,
    0x85ebca6b,
  ) >>> 0;
export const grade = (par: number, moves: number, hint: boolean) =>
  1 + Number(moves <= par + 2) + Number(moves === par && !hint);
export function total(values: number[], active: boolean[], line: number[]) {
  return line.reduce((s, i) => s + (active[i] ? values[i] : 0), 0);
}
function describe(
  slot: number,
  seed: number,
  zone: number,
  values: number[],
  solution: boolean[],
  counted: boolean,
) {
  const n = Math.sqrt(values.length),
    groups = lines(n);
  const targets = groups.map((g) => total(values, solution, g));
  const counts = groups.map((g) =>
    counted ? g.filter((i) => solution[i]).length : 0,
  );
  // Keep all possible subsets for each clue. They serve both the solver
  // and the pencil-and-paper reasoning available to a player.
  const masks = range(1 << n);
  const choices = groups.map((g, k) =>
    masks.filter((mask) => {
      let sum = 0,
        count = 0;
      for (let j = 0; j < n; j++)
        if (bit(mask, j)) {
          sum += values[g[j]];
          count++;
        }
      return sum === targets[k] && (!counted || counts[k] === count);
    }),
  );
  const par = solution.filter((v) => !v).length;
  const complexity =
    choices.reduce((s, c) => s + Math.log2(c.length), 0) + par * 0.35;
  return {
    slot,
    seed,
    n,
    zone,
    values,
    solution,
    groups,
    targets,
    counts,
    choices,
    par,
    complexity,
  };
}
export type Puzzle = ReturnType<typeof describe>;
export function unique(p: Puzzle) {
  return (
    arrangements(p.choices.slice(0, p.n), p.choices.slice(p.n)).length === 1
  );
}
const cache = new Map<number, Puzzle>();
export function make(slot: number, seed = seedFor(slot)) {
  if (!slot) {
    const { values, solution } = build(seed);
    return describe(slot, seed, 0, values, solution, false);
  }
  const known = cache.get(slot);
  if (known?.seed === seed) return known;
  const rand = random(seed);
  const { zone, index } =
    slot === daily
      ? { zone: 1 + (seed % (gardens.length - 1)), index: (seed >>> 9) & 7 }
      : stages[slot - 1];
  const { size: n, signed, count, max } = gardens[zone];
  const positions = range(n * n),
    axis = range(n);
  const sample = (k: number) => Math.floor(rand() * k);
  const results: Puzzle[] = [];
  for (let attempt = 0; attempt < 72 && results.length < 8; attempt++) {
    // Rotate a band of kept numbers, then vary the length by row.
    const order = shuffle(axis.slice(), rand),
      offsets = shuffle(axis.slice(), rand);
    const lengths = axis.map(
      () => Math.floor(n / 2) + sample(n % 2 ? 2 : 3) - (n % 2 ? 0 : 1),
    );
    const solution = positions.map((i) => {
      const r = Math.floor(i / n);
      return (order[i % n] + offsets[r]) % n < lengths[r];
    });
    if (
      axis.some((c) => axis.every((r) => solution[r * n + c] === solution[c]))
    )
      continue;
    const values = positions.map(
      () => (signed && rand() < 0.33 ? -1 : 1) * (1 + sample(max)),
    );
    if (
      signed &&
      ![true, false].every((kept) =>
        values.some((v, i) => solution[i] === kept && v < 0),
      )
    )
      continue;
    const candidate = describe(slot, seed, zone, values, solution, count);
    if (unique(candidate)) results.push(candidate);
  }
  // If a progression seed has too few good draws, any off-band value
  // exceeds the largest possible total of the unit entries, even signed.
  if (!results.length) {
    const order = shuffle(axis.slice(), rand);
    const solution = positions.map(
      (i) => (order[i % n] + Math.floor(i / n)) % n < Math.floor(n / 2),
    );
    const values = solution.map((on) => (on ? 1 : signed ? -n - 1 : n + 1));
    results.push(describe(slot, seed, zone, values, solution, count));
  }
  results.sort((a, b) => a.complexity - b.complexity);
  const result =
    results[Math.round((index * (results.length - 1)) / (perGarden - 1))];
  cache.set(slot, result);
  return result;
}
