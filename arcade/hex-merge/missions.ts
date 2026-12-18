import { random } from "../quick/model";
import { slots, neighbors, rock, center, group, place } from "./forge";
export const perRoom = 10;
export const zones = [
  {
    name: ["Quartz", "Cuarzo"],
    hue: 206,
    target: 4,
    depth: 1,
    rocks: 0,
    setup: 0,
  },
  { name: ["Jade", "Jade"], hue: 161, target: 8, depth: 2, rocks: 0, setup: 0 },
  {
    name: ["Amber", "Ámbar"],
    hue: 32,
    target: 16,
    depth: 2,
    rocks: 2,
    setup: 1,
  },
  {
    name: ["Ruby", "Rubí"],
    hue: 338,
    target: 16,
    depth: 3,
    rocks: 2,
    setup: 1,
  },
  {
    name: ["Opal", "Ópalo"],
    hue: 269,
    target: 32,
    depth: 3,
    rocks: 3,
    setup: 2,
  },
  {
    name: ["Eclipse", "Eclipse"],
    hue: 226,
    target: 64,
    depth: 4,
    rocks: 3,
    setup: 2,
  },
];
export const daily = zones.length * perRoom + 1,
  day = () => Math.floor(Date.now() / 86400000);
export const room = (n: number) =>
  n === daily ? day() % zones.length : n ? Math.floor((n - 1) / perRoom) : 0;
export const stageSeed = (n: number) =>
  n === daily ? day() : Math.imul(n + 19, 2654435761) >>> 0;
export type Puzzle = {
  zone: number;
  target: number;
  socket: number;
  cells: number[];
  queue: number[];
  path: number[];
};
function stable(board: number[]) {
  return board.every((v, i) => v <= 0 || group(board, i).length < 3);
}
// A cascade needs one connected pair of each rank touching its socket.
// Grow outward, then expand selected gems into lower pairs to require setup.
const pairs = slots.map((_, i) =>
  neighbors[i].flatMap((j) =>
    [...new Set([...neighbors[j], ...neighbors[i]])]
      .filter((k) => k !== i && k !== j)
      .map((k) => [j, k]),
  ),
);
export function verified(p: Puzzle) {
  let board = p.cells;
  if (!stable(board) || board[p.socket] !== 0) return false;
  for (const [j, i] of p.path.entries()) {
    if (board[i] !== 0) return false;
    board = place(board, i, p.queue[j]).cells;
  }
  return board[p.socket] === p.target;
}
export function mission(n: number, seed = stageSeed(n)): Puzzle {
  const zone = n === daily ? 1 + (seed % (zones.length - 1)) : room(n);
  const next = random(seed);
  const pick = <T>(a: T[]) => a[Math.floor(next() * a.length)];
  const rank = n === daily ? seed % perRoom : (n - 1) % perRoom;
  const { target, depth, rocks, setup } =
    zones[zone === 0 && rank >= 5 ? 1 : zone];
  const low = target >> depth;
  const occupied = (cells: number[]) =>
    cells.flatMap((v, i) => (v > 0 ? [i] : []));
  const blanks = (cells: number[], avoid: number[]) =>
    cells.flatMap((v, i) => (v === 0 && !avoid.includes(i) ? [i] : []));
  for (let attempt = 0; attempt < 72; attempt++) {
    const cells = slots.map(() => 0),
      socket =
        n === 1
          ? center
          : pick(
              slots.flatMap((_, i) =>
                neighbors[i].length >= depth ? [i] : [],
              ),
            );
    const path = [socket],
      queue = [low];
    const pairAt = (i: number) =>
      pick(
        pairs[i].filter((pair) =>
          pair.every((j) => !cells[j] && !path.includes(j)),
        ),
      );
    for (let value = low; value < target; value *= 2) {
      const pair = pairAt(socket);
      if (!pair) break;
      for (const i of pair) cells[i] = value;
    }
    if (occupied(cells).length !== depth * 2) continue;
    for (let k = 0; k < setup; k++) {
      const i = pick(occupied(cells).filter((j) => cells[j] >= 4));
      if (i === undefined) break;
      const pair = pairAt(i);
      if (!pair) break;
      const half = cells[i] / 2;
      for (const j of pair) cells[j] = half;
      cells[i] = 0;
      path.unshift(i);
      queue.unshift(half);
    }
    if (path.length <= setup && attempt < 60) continue;
    // Remove gems in reverse construction order. Their values form the hand.
    const count = Math.min(
      occupied(cells).length - 1,
      1 + Math.floor(rank / 4) + Math.floor(zone / 2),
    );
    for (let j = 0; j < count; j++) {
      const i = pick(occupied(cells));
      path.unshift(i);
      queue.unshift(cells[i]);
      cells[i] = 0;
    }
    for (let j = 0; j < rocks; j++) {
      const i = pick(blanks(cells, path));
      if (i !== undefined) cells[i] = rock;
    }
    const puzzle = { zone, target, socket, cells, queue, path };
    if (!verified(puzzle)) continue;
    // Add distractors only if the original winning line remains valid.
    const extra = zone + (rank % 4);
    for (let j = 0; j < extra; j++) {
      const i = pick(blanks(cells, path));
      if (i === undefined) break;
      cells[i] = 2 << Math.floor(next() * Math.min(4, zone + 1));
      if (!verified(puzzle)) cells[i] = 0;
    }
    return puzzle;
  }
  // Known four-direction fan, also usable at lower ranks.
  const cells = slots.map(() => 0),
    path = [center],
    queue = [low];
  for (const [j, pair] of [
    [0, 4],
    [5, 2],
    [8, 7],
    [10, 11],
  ]
    .slice(0, depth)
    .entries()) {
    cells[pair[0]] = low << j;
    path.unshift(pair[1]);
    queue.unshift(low << j);
  }
  return { zone, target, socket: center, cells, path, queue };
}
