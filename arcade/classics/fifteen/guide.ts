import { neighbours, swap, solved, distance, type Dive } from "./levels";

// Search only the empty cell and one or two numbered pieces. Other
// unlocked tiles are interchangeable. This bounds a 5×5 search to 25³.
function pair(
  board: number[],
  goal: number[],
  cells: number[],
  fixed: Set<number>,
  links: number[][],
) {
  const base = board.length;
  const encode = (space: number, a: number, b: number) =>
    (space * base + a) * base + b;
  const start = encode(
    board.indexOf(0),
    board.indexOf(goal[cells[0]]),
    cells.length === 2 ? board.indexOf(goal[cells[1]]) : 0,
  );
  const parent = new Int32Array(base ** 3).fill(-1);
  parent[start] = start;
  const queue = [start];
  for (let i = 0; i < queue.length; i++) {
    let key = queue[i];
    const pos = Math.floor(key / (base * base)),
      a = Math.floor(key / base) % base,
      b = key % base;
    if (a === cells[0] && (cells.length === 1 || b === cells[1])) {
      const route: number[] = [];
      while (key !== start) {
        route.push(Math.floor(key / (base * base)));
        key = parent[key];
      }
      return route.reverse();
    }
    for (const p of links[pos]) {
      if (fixed.has(p)) continue;
      const id = encode(
        p,
        p === a ? pos : a,
        cells.length === 2 && p === b ? pos : b,
      );
      if (parent[id] !== -1) continue;
      parent[id] = key;
      queue.push(id);
    }
  }
  throw Error("Inconsistent sliding puzzle");
}
function arrange(board: number[], goal: number[], n: number) {
  const links = board.map((_, i) => neighbours(i, n)),
    fixed = new Set<number>(),
    moves: number[] = [];
  const b = board.slice();
  function fit(cells: number[]) {
    if (!cells.every((i) => b[i] === goal[i])) {
      const route = pair(b, goal, cells, fixed, links);
      for (const j of route) {
        swap(b, b.indexOf(0), j);
        moves.push(j);
      }
    }
    cells.forEach((i) => fixed.add(i));
  }
  function line(cells: number[]) {
    while (cells.length > 2) fit([cells.shift()!]);
    fit(cells);
  }
  // Peel complete rows then columns, always leaving the destination
  // of the empty cell inside the last two by two.
  const space = goal.indexOf(0),
    rows = Array.from({ length: n }, (_, i) => i),
    cols = rows.slice();
  while (rows.length > 2) {
    const y = rows[0] === Math.floor(space / n) ? rows.pop()! : rows.shift()!;
    line(cols.map((x) => y * n + x));
  }
  while (cols.length > 2) {
    const x = cols[0] === space % n ? cols.pop()! : cols.shift()!;
    fit(rows.map((y) => y * n + x));
  }
  const end = rows
    .flatMap((y) => cols.map((x) => y * n + x))
    .filter((i) => i !== space);
  const last = end.splice(
    end.findIndex((i) => links[space].includes(i)),
    1,
  );
  fit(end);
  fit(last);
  return moves;
}
export function advice(level: Dive, current: number[]) {
  const { goal, size } = level;
  if (solved(current, goal)) return [];
  // Near the optimal path try a short monotone search first. It can
  // discover a different optimal sequence after a player takes a detour.
  const b = current.slice(),
    track: number[] = [];
  let budget = 2600;
  function descend(hole: number): boolean {
    if (--budget < 0) return false;
    if (solved(b, goal)) return true;
    for (const i of neighbours(hole, size)) {
      const dest = goal.indexOf(b[i]);
      if (distance(hole, dest, size) >= distance(i, dest, size)) continue;
      swap(b, hole, i);
      track.push(i);
      if (descend(i)) return true;
      track.pop();
      swap(b, hole, i);
    }
    return false;
  }
  if (descend(current.indexOf(0))) return track;
  return arrange(current, goal, size);
}
