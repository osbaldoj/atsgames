import { random, range, shuffle } from "../table";
export const revision = 1;
export const shapes = ["◆", "●", "▲", "★", "✦", "■", "✚", "♥"];
export function classic(seed: number) {
  return shuffle(
    [...range(shapes.length), ...range(shapes.length)],
    random(seed),
  );
}
export const forests = [
  {
    name: ["Meadow", "Prado"],
    sizes: [3, 3, 4, 4, 4, 6, 6, 6, 8, 8],
    size: 2,
    shade: false,
    wind: false,
  },
  {
    name: ["River", "Río"],
    sizes: [6, 6, 8, 8, 8, 10, 10, 10, 12, 12],
    size: 2,
    shade: false,
    wind: false,
  },
  {
    name: ["Mist", "Bruma"],
    sizes: [3, 4, 4, 6, 6, 8, 8, 10, 10, 12],
    size: 2,
    shade: true,
    wind: false,
  },
  {
    name: ["Pines", "Pinar"],
    sizes: [3, 3, 4, 4, 5, 5, 6, 6, 8, 8],
    size: 3,
    shade: false,
    wind: false,
  },
  {
    name: ["Breeze", "Viento"],
    sizes: [3, 4, 4, 6, 6, 8, 8, 10, 10, 12],
    size: 2,
    shade: false,
    wind: true,
  },
  {
    name: ["Aurora", "Aurora"],
    sizes: [3, 3, 4, 4, 5, 5, 6, 6, 8, 8],
    size: 3,
    shade: true,
    wind: true,
  },
];
export const stages = forests.flatMap(({ sizes }, zone) =>
  sizes.map((groups) => ({ zone, groups })),
);
export const daily = stages.length + 1;
export const nowDay = () => Math.floor(Date.now() / 86400000);
export const seedFor = (slot: number, day = nowDay()) =>
  Math.imul(
    (slot === daily ? 10000 + day : slot) + revision * 773,
    0x85ebca6b,
  ) >>> 0;
const columns: Record<number, number> = {
  6: 3,
  8: 4,
  9: 3,
  12: 4,
  15: 5,
  16: 4,
  18: 6,
  20: 5,
  24: 6,
};
export function make(slot: number, seed: number) {
  const rnd = random(seed);
  const { zone, groups } = !slot
    ? { zone: 0, groups: shapes.length }
    : stages[slot === daily ? Math.floor(rnd() * stages.length) : slot - 1];
  const { size, shade, wind } = forests[zone];
  const animals = shuffle(range(12), rnd).slice(0, groups);
  // Keep a distinct card id for each copy, including the silhouette.
  const cards =
    slot === 1
      ? [0, 1, 2, 5, 3, 4]
      : slot
        ? shuffle(range(groups * size), rnd)
        : classic(seed);
  const par = !slot ? 0 : Math.ceil(groups * (size === 3 ? 2 : 1.5));
  return {
    slot,
    seed,
    zone,
    groups,
    size,
    shade,
    wind,
    animals,
    cards,
    par,
    n: columns[cards.length],
  };
}
export type Puzzle = ReturnType<typeof make>;
export function grade(
  par: number,
  steps: number,
  helped: boolean,
  undone: boolean,
) {
  return helped ? 1 : steps <= par && !undone ? 3 : steps <= par * 1.6 ? 2 : 1;
}
type Table = { b: number[]; cleared: number[]; open: number[] };
export function reveal(s: Table, i: number, size: number, groups: number) {
  if (!Number.isInteger(i) || s.b[i] === undefined || s.cleared.includes(i))
    return -1;
  if (s.open.length === size) s.open = [];
  if (s.open.includes(i)) return -1;
  s.open.push(i);
  if (s.open.length < size) return 0;
  if (s.open.every((k) => s.b[k] % groups === s.b[i] % groups)) {
    s.cleared.push(...s.open);
    s.open = [];
  }
  return 1;
}
