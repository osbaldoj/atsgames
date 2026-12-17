import { random } from "../quick/model";
const original = [
  [
    0, 1, 2, 3, 4, 9, 8, 7, 6, 5, 10, 15, 20, 21, 16, 11, 12, 13, 14, 19, 24,
    23, 18, 17, 22,
  ],
  [
    4, 3, 2, 1, 0, 5, 10, 15, 20, 21, 22, 23, 24, 19, 14, 9, 8, 7, 6, 11, 16,
    17, 18, 13, 12,
  ],
  [
    20, 15, 10, 5, 0, 1, 6, 11, 16, 21, 22, 17, 12, 7, 2, 3, 4, 9, 8, 13, 14,
    19, 24, 23, 18,
  ],
];
export const rounds = original.length * 2,
  perRoom = 10;
export const zones = [
  { name: ["Springs", "Fuentes"], side: 4, pairs: 3, gates: 0, sky: "#155b69" },
  { name: ["Lagoon", "Laguna"], side: 5, pairs: 4, gates: 0, sky: "#224e96" },
  { name: ["Reef", "Arrecife"], side: 5, pairs: 4, gates: 2, sky: "#77366a" },
  { name: ["Fjord", "Fiordo"], side: 6, pairs: 5, gates: 2, sky: "#196056" },
  { name: ["Aurora", "Aurora"], side: 6, pairs: 6, gates: 4, sky: "#4e3a96" },
  { name: ["Abyss", "Abismo"], side: 7, pairs: 7, gates: 5, sky: "#16396d" },
];
export const daily = zones.length * perRoom + 1,
  day = () => Math.floor(Date.now() / 86400000);
export const room = (n: number) =>
  n === daily ? day() % zones.length : n ? Math.floor((n - 1) / perRoom) : 0;
export const stageSeed = (n: number) =>
  n === daily ? day() : Math.imul(n + 13, 2654435761) >>> 0;
export const distance = (a: number, b: number, w: number) =>
  Math.abs((a % w) - (b % w)) + Math.abs(Math.floor(a / w) - Math.floor(b / w));
function classic(round: number) {
  const walk = original[(round - 1) % original.length].slice();
  if (round > original.length) walk.reverse();
  return (round % 2 ? [4, 6, 7, 8] : [5, 4, 7, 5, 4]).map((size) =>
    walk.splice(0, size),
  );
}
// Reconnect the head of a full walk to an adjacent interior cell, reversing
// the severed prefix. Every edit preserves a single path covering the grid.
function weave(w: number, count: number, next: () => number) {
  const area = w * w,
    walk = Array.from({ length: area }, (_, i) =>
      Math.floor(i / w) % 2 ? i + w - 1 - 2 * (i % w) : i,
    );
  const pick = (limit: number) => Math.floor(next() * limit);
  let best: number[][] = [],
    cost = Infinity;
  for (let pass = 0; pass < 32; pass++) {
    for (let k = 0; k < area * 2; k++) {
      if (next() < 0.5) walk.reverse();
      const a = walk[0],
        b = a + [1, -1, w, -w][pick(4)];
      if (b < 0 || b >= area || distance(a, b, w) !== 1) continue;
      const cut = walk.indexOf(b);
      if (cut > 1) walk.unshift(...walk.splice(0, cut).reverse());
    }
    const sizes = Array<number>(count).fill(3);
    for (let k = count * 3; k < area; k++) sizes[pick(count)]++;
    let offset = 0;
    const paths = sizes.map((size) => walk.slice(offset, (offset += size)));
    let penalty = 0;
    for (const route of paths) {
      const d = distance(route[0], route.at(-1)!, w);
      if (d === 1) penalty += 32;
      if (route.length === 3) penalty += 2;
      if (
        route.length === d + 1 &&
        route.every((x, i) => i < 2 || x - route[i - 1] === route[1] - route[0])
      )
        penalty += 2;
      for (let i = 3; i < route.length; i++)
        for (let j = 0; j < i - 1; j++)
          if (distance(route[i], route[j], w) === 1) penalty += 3;
    }
    if (penalty < cost) {
      cost = penalty;
      best = paths;
    }
    if (!cost) break;
  }
  return best;
}
export function layout(level: number, seed: number, round = 1) {
  if (!level)
    return {
      side: 5,
      solution: classic(round),
      gates: [] as number[],
      zone: (round - 1) % zones.length,
    };
  const zone = level === daily ? 2 + (seed % (zones.length - 2)) : room(level);
  const { side, pairs, gates } = zones[zone],
    next = random(seed);
  const solution = weave(side, pairs, next);
  const marked = solution
    .slice()
    .sort((a, b) => b.length - a.length)
    .slice(0, gates)
    .map((path) => path[1 + Math.floor(next() * (path.length - 2))]);
  return { side, solution, gates: marked, zone };
}
