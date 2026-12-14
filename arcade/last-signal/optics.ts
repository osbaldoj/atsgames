import { dx, dy } from "../quick/model";
import type { Point } from "../quick/series";

export type Kind =
  | "fixed"
  | "split"
  | "prism"
  | "mix"
  | "portal"
  | "filter"
  | "flip"
  | "battery"
  | "amp"
  | "stop"
  | "switch"
  | "gate"
  | "diode"
  | "sync";
export type Part = { cell: number; kind: Kind; value: number };
export type Port = { row: number; color: number; power?: number };
export type BoardData = {
  n: number;
  theme: number;
  sources: Port[];
  targets: Port[];
  parts: Part[];
  nodes: number[][];
  links: number[][];
  initial: number;
};
export type Solution = { bits: number; mask: number };
export type Puzzle = BoardData & {
  solutions: Solution[];
  par: number;
  rating: number;
  seed: number;
};
export type Vertex = Point & { cell: number; distance: number };
type Beam = {
  vertices: Vertex[];
  color: number;
  end: "stop" | "target" | "pass";
  remaining?: number;
};
type Packet = {
  cell: number;
  dir: number;
  color: number;
  power: number;
  distance: number;
  seen: Set<number>;
  boosted?: Set<number>;
  point: Point;
  entry?: Beam;
};
export const grid = { cols: 5, rows: 5, left: 30, top: 54, side: 60, port: 15 };
export const layout = (n: number) => ({
  ...grid,
  cols: n,
  rows: n,
  side: 300 / n,
});
const centers = new Map<number, Point[]>();
export function center(i: number, n = 5) {
  let cells = centers.get(n);
  if (!cells) {
    const { left, top, side } = layout(n);
    cells = Array.from({ length: n * n }, (_, j) => ({
      x: left + ((j % n) + 0.5) * side,
      y: top + (Math.floor(j / n) + 0.5) * side,
    }));
    centers.set(n, cells);
  }
  return cells[i];
}
export function controlsOf(board: BoardData) {
  const groups = new Map<number, number>();
  for (const [i] of board.nodes) {
    if (groups.has(i)) continue;
    const bit = 1 << new Set(groups.values()).size;
    for (const j of board.links.find((pair) => pair.includes(i)) ?? [i])
      groups.set(j, bit);
  }
  return groups;
}
export function compile(board: BoardData) {
  return {
    board,
    bits: controlsOf(board),
    faces: new Map(board.nodes.map(([i, d]) => [i, d])),
    parts: new Map(board.parts.map((p) => [p.cell, p])),
  };
}
export type Circuit = ReturnType<typeof compile>;
export const reflect = (d: number, face: number) => (face ? 3 - d : d ^ 1);
export function simulate(c: Circuit, mask: number, known = -1) {
  const { board, bits, faces, parts } = c,
    { n } = board;
  const beams: Beam[] = [],
    lit = new Map<number, number>(),
    received = new Map<number, number>();
  const gateWait: Packet[] = [],
    mix = new Map<number, Map<number, Packet>>();
  const { side, port } = layout(n);
  const queue: Packet[] = board.sources.map((s) => ({
    cell: s.row * n,
    point: { x: port, y: center(s.row * n, n).y },
    dir: 0,
    distance: 0,
    power: s.power ?? Infinity,
    color: s.color,
    seen: new Set(),
  }));
  let opened = -1,
    length = 0,
    unknown = 0,
    events = 0;
  const render = known === -1;
  function leg(ray: Packet, end: Point, cell: number) {
    const distance =
      ray.distance +
      Math.abs(end.x - ray.point.x) +
      Math.abs(end.y - ray.point.y);
    if (render) {
      beams.push({
        vertices: [
          { ...ray.point, cell: -1, distance: ray.distance },
          { ...end, cell, distance },
        ],
        color: ray.color,
        end: "stop",
        remaining: Number.isFinite(ray.power) ? ray.power : undefined,
      });
      length = Math.max(length, distance);
    }
    ray.distance = distance;
    ray.point = end;
  }
  function pass(ray: Packet) {
    if (ray.entry) ray.entry.end = "pass";
  }
  function next(ray: Packet) {
    const { cell, dir } = ray;
    const x = (cell % n) + dx[dir],
      y = Math.floor(cell / n) + dy[dir];
    if (x >= 0 && x < n && y >= 0 && y < n) {
      ray.cell = y * n + x;
      queue.push(ray);
      return;
    }
    const p = center(cell, n);
    const target = board.targets.find(
      (t) => dir === 0 && t.row === y && (!t.color || t.color === ray.color),
    );
    const reach = side / 2 + (target ? port : 4);
    leg(ray, { x: p.x + dx[dir] * reach, y: p.y + dy[dir] * reach }, -1);
    if (target) {
      received.set(y, Math.min(received.get(y) ?? Infinity, ray.distance));
      if (render) beams[beams.length - 1].end = "target";
    }
  }
  // Monotone switches: a pending gate releases once. Each path consumes a
  // directed colour state at most once, regardless of remaining charge.
  for (let q = 0; q < queue.length; q++) {
    const ray = queue[q],
      { cell, dir, color } = ray;
    const state = (cell * 4 + dir) * 4 + color;
    if (++events > n * n * 32) break;
    if (ray.seen.has(state) || ray.power <= 0) {
      const p = center(cell, n);
      leg(
        ray,
        { x: p.x - dx[dir] * side * 0.43, y: p.y - dy[dir] * side * 0.43 },
        -1,
      );
      continue;
    }
    ray.seen.add(state);
    ray.power--;
    const bit = bits.get(cell),
      part = parts.get(cell);
    if (!bit && !part) {
      next(ray);
      continue;
    }
    if (bit && !(known & bit)) {
      unknown = bit;
      break;
    }
    leg(ray, center(cell, n), cell);
    if (render) ray.entry = beams.at(-1);
    if (bit) ray.dir = reflect(dir, faces.get(cell)! ^ Number(!!(mask & bit)));
    if (part) {
      const v = part.value;
      switch (part.kind) {
        case "fixed":
          ray.dir = reflect(dir, v);
          break;
        case "stop":
          continue;
        case "portal": {
          const other = parts.get(v);
          if (other?.kind !== "portal" || other.value !== cell) continue;
          ray.cell = v;
          ray.point = center(v, n);
          ray.distance += side * 0.45;
          lit.set(v, ray.distance);
          break;
        }
        case "filter":
          if (color !== v) continue;
          break;
        case "flip":
          if (color === 1 || color === 2) ray.color = 3 - color;
          else continue;
          break;
        case "diode":
          if (dir !== v) continue;
          break;
        case "battery":
        case "amp": {
          // A loop cannot harvest a socket again by changing direction or colour.
          const used = (ray.boosted ??= new Set());
          if (!used.has(cell)) {
            used.add(cell);
            ray.power = part.kind === "battery" ? ray.power + v : ray.power * 2;
          }
          break;
        }
        case "prism":
        case "split": {
          if (dir !== 0 || (part.kind === "prism" && color !== 3)) continue;
          const prism = part.kind === "prism";
          if (prism) ray.color = 1;
          const branch = {
            ...ray,
            boosted: ray.boosted && new Set(ray.boosted),
            dir: v,
            color: prism ? 2 : color,
            seen: new Set(ray.seen),
            power: Math.floor(ray.power / 2),
          };
          ray.power = Math.ceil(ray.power / 2);
          next(branch);
          break;
        }
        case "mix":
        case "sync": {
          if (color !== 1 && color !== 2) continue;
          const inputs = mix.get(cell) ?? new Map<number, Packet>();
          if (inputs.has(color)) continue;
          inputs.set(color, ray);
          mix.set(cell, inputs);
          const other = inputs.get(3 - color);
          if (!other) continue;
          if (part.kind === "sync" && other.dir === dir) continue;
          if (other.boosted)
            ray.boosted = new Set([...(ray.boosted ?? []), ...other.boosted]);
          pass(other);
          ray.distance = Math.max(ray.distance, other.distance);
          ray.color = 3;
          ray.dir = 0;
          ray.power = Math.min(ray.power, other.power);
          break;
        }
        case "switch":
          if (opened < 0) {
            opened = ray.distance;
            for (const saved of gateWait) {
              saved.distance = Math.max(opened, saved.distance);
              lit.set(saved.cell, saved.distance);
              pass(saved);
              next(saved);
            }
          }
          break;
        case "gate":
          if (opened < 0) {
            gateWait.push(ray);
            continue;
          }
          ray.distance = Math.max(ray.distance, opened);
          break;
      }
    }
    lit.set(cell, Math.min(lit.get(cell) ?? Infinity, ray.distance));
    pass(ray);
    next(ray);
  }
  return {
    length,
    beams,
    lit,
    received,
    hit:
      !!board.targets.length &&
      received.size === board.targets.length &&
      events <= n * n * 32,
    unknown,
    events,
  };
}
