import { random } from "../quick/model";
import { shapes, span } from "../quick/shapes";

export const size = 8,
  hand = 3;
export type Move = { id: number; at: number };
export type Glass = {
  level: number;
  seed: number;
  cells: number[];
  stars: number[];
  bags: number[][];
  path: Move[];
};
export const workshops = [
  {
    name: ["Atrium", "Atrio"],
    rows: 2,
    cols: 0,
    hands: 1,
    kinds: [0, 1, 2, 3],
  },
  {
    name: ["Fountain", "Fuente"],
    rows: 0,
    cols: 3,
    hands: 1,
    kinds: [2, 3, 4, 6, 7],
  },
  {
    name: ["Arcade", "Galería"],
    rows: 2,
    cols: 1,
    hands: 1,
    kinds: [0, 2, 4, 5, 6, 7],
  },
  {
    name: ["Belfry", "Torre"],
    rows: 4,
    cols: 0,
    hands: 2,
    kinds: [0, 1, 2, 3, 4, 5, 6],
  },
  {
    name: ["Lanterns", "Faroles"],
    rows: 2,
    cols: 2,
    hands: 2,
    kinds: [1, 2, 3, 4, 5, 6, 7],
  },
  {
    name: ["Dome", "Cúpula"],
    rows: 1,
    cols: 3,
    hands: 3,
    kinds: [0, 1, 2, 3, 4, 5, 6, 7],
  },
];
export const perRoom = 10,
  daily = workshops.length * perRoom + 1,
  day = () => Math.floor(Date.now() / 86400000);
export const room = (level: number) =>
  level === daily ? 4 : Math.max(0, Math.floor((level - 1) / perRoom));
export const stageSeed = (level: number) =>
  level === daily ? day() : (Math.imul(level, 2654435761) ^ 0x42052) >>> 0;
const range = (n: number) => Array.from({ length: n }, (_, i) => i);
export const lines = range(size * 2).map((n) =>
  range(size).map((j) => (n < size ? n * size + j : j * size + n - size)),
);
export const origins = range(size * size);
export const placements = shapes.map((p) =>
  origins.map((i) =>
    (i % size) + span(p) > size || Math.floor(i / size) + span(p, 1) > size
      ? []
      : p.map(([x, y]) => i + y * size + x),
  ),
);
export function fits(cells: number[], k: number, at: number) {
  const tiles = placements[k]?.[at];
  return !!tiles?.length && tiles.every((i) => !cells[i]);
}
export const firstFit = (cells: number[], k: number) =>
  k < 0 ? -1 : placements[k].findIndex((_, i) => fits(cells, k, i));
export function complete(cells: number[], placed: number[]) {
  return lines.filter((line) =>
    line.every((i) => cells[i] || placed.includes(i)),
  );
}
export function stamp(cells: number[], tiles: number[], ink: number) {
  const clear = complete(cells, tiles);
  for (const i of tiles) cells[i] = ink;
  for (const line of clear) for (const i of line) cells[i] = 0;
  return clear;
}
function intro(level: number, seed: number): Glass {
  const cells = Array<number>(64).fill(0);
  for (const i of [
    8, 9, 13, 14, 15, 32, 33, 34, 37, 38, 39, 40, 41, 42, 43, 46, 47,
  ])
    cells[i] = [2, 5, 4, 3][Math.floor(i / 2) % 4];
  return {
    level,
    seed,
    cells,
    stars: [14, 33, 46],
    bags: [[1, 0, 2]],
    path: [
      { id: 0, at: 10 },
      { id: 1, at: 35 },
      { id: 2, at: 44 },
    ],
  };
}
// Reserve non-overlapping sockets before laying the coloured glass. Every
// offered piece owns at least one missing tile on a marked line.
export function make(level: number, seed = stageSeed(level)): Glass {
  if (!level)
    return {
      level,
      seed,
      cells: Array(64).fill(0),
      stars: [],
      bags: [],
      path: [],
    };
  if (level === 1) return intro(level, seed);
  const r = random(seed ^ 0x71c31d),
    pick = <T>(a: T[]) => a[Math.floor(r() * a.length)];
  const shuffled = <T>(list: T[]) => {
    const a = list.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const k = Math.floor(r() * (i + 1));
      [a[i], a[k]] = [a[k], a[i]];
    }
    return a;
  };
  const plan =
      workshops[
        level === daily ? workshops.length - 3 + (seed % 3) : room(level)
      ],
    count = plan.hands * hand;
  for (let attempt = 0; attempt < 48; attempt++) {
    // A perpendicular clear removes shared cells. Reserve their intersections
    // for the last piece so that every target can break on the same turn.
    const cross = plan.rows > 0 && plan.cols > 0;
    const key = plan.cols === 3 ? 1 : 3;
    const end = pick(origins.filter((i) => placements[key][i].length));
    const finish = placements[key][end],
      row = Math.floor(end / size),
      col = end % size;
    const band = (start: number, n: number) => lines.slice(start, start + n);
    const targets = cross
      ? [...band(row, plan.rows), ...band(size + col, plan.cols)]
      : shuffled(band(plan.cols ? size : 0, size)).slice(
          0,
          plan.rows + plan.cols,
        );
    const marked = new Set(targets.flat());
    const cells: number[] = origins.map((i) => (marked.has(i) ? 1 : 0));
    const stars = targets.map((l) =>
      pick(
        l.filter(
          (i) =>
            (!cross || !finish.includes(i)) &&
            targets.every((b) => b === l || !b.includes(i)),
        ),
      ),
    );
    const taken = new Set<number>(stars),
      path: Move[] = [],
      bags: number[][] = [];
    if (cross)
      for (const i of finish) {
        taken.add(i);
        cells[i] = 0;
      }
    for (let j = 0; j < count; j++) {
      if (cross && j === count - 1) {
        bags.at(-1)![hand - 1] = key;
        path.push({ id: hand - 1, at: end });
        break;
      }
      if (j % hand === 0) bags.push(shuffled(plan.kinds).slice(0, hand));
      const id = j % hand,
        k = bags.at(-1)![id];
      const valid = placements[k]
        .map((p, at) => ({ p, at }))
        .filter(
          ({ p }) =>
            p.some((i) => marked.has(i)) && !p.some((i) => taken.has(i)),
        );
      if (!valid.length) break;
      const empty = targets.filter((l) => l.every((i) => cells[i]));
      const priority = valid.filter(({ p }) =>
        empty.some((l) => p.some((i) => l.includes(i))),
      );
      const { p, at } = pick(priority.length ? priority : valid);
      path.push({ id, at });
      for (const i of p) {
        taken.add(i);
        cells[i] = 0;
      }
    }
    if (path.length !== count || targets.some((l) => l.every((i) => cells[i])))
      continue;
    const density = 0.09 + ((level - 1) % perRoom) * 0.014;
    for (const i of origins)
      if (cells[i] || (!taken.has(i) && r() < density))
        cells[i] =
          1 +
          ((Math.floor(i / size) * 2 +
            Math.floor((i % size) / 2) +
            room(level)) %
            7);
    if (complete(cells, []).length) continue;
    // Mix the solution order inside each hand, never between hands.
    for (let j = 0; j < count; j += hand) {
      const order = shuffled(range(hand)),
        bag = bags[j / hand].slice();
      for (const [idx, id] of order.entries()) {
        bags[j / hand][id] = bag[idx];
        path[j + idx].id = id;
      }
    }
    const check = cells.slice(),
      lit = new Set(stars);
    for (const [j, m] of path.entries()) {
      const k = bags[Math.floor(j / hand)][m.id];
      const clear = stamp(check, placements[k][m.at], 1);
      for (const i of clear.flat()) lit.delete(i);
      if (!lit.size && j !== count - 1) break;
      if (!lit.size) return { level, seed, cells, stars, bags, path };
    }
  }
  return intro(level, seed);
}
