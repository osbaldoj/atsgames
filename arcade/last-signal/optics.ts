import { dx, dy } from "../quick/model";
import { pos, type Point } from "../quick/series";
import type { signals } from "./levels";

export const grid = { cols: 5, rows: 5, left: 30, top: 54, side: 60, port: 15 };
const centers = Array.from({ length: grid.rows * grid.cols }, (_, i) =>
  pos(
    grid.left + ((i % grid.cols) + 0.5) * grid.side,
    grid.top + (Math.floor(i / grid.cols) + 0.5) * grid.side,
  ),
);
export const center = (i: number) => centers[i];
type Vertex = Point & { cell: number; distance: number };
export function trace(
  level: (typeof signals)[number],
  mirrors: ReadonlyMap<number, number>,
) {
  const { cols, rows, port, side } = grid;
  let i = level.start,
    d = 0,
    length = 0;
  const vertices: Vertex[] = [
    { x: port, y: center(i).y, cell: -1, distance: 0 },
  ];
  const add = (x: number, y: number, cell = -1) => {
    const last = vertices[vertices.length - 1];
    length += Math.abs(x - last.x) + Math.abs(y - last.y);
    vertices.push({ x, y, cell, distance: length });
  };
  const seen = new Set<number>();
  while (!seen.has(4 * i + d)) {
    seen.add(4 * i + d);
    const { x, y } = center(i);
    if (mirrors.has(i)) {
      add(x, y, i);
      d = mirrors.get(i) ? 3 - d : d ^ 1;
    }
    const col = (i % cols) + dx[d],
      row = Math.floor(i / cols) + dy[d];
    if (col < 0 || col >= cols || row < 0 || row >= rows) {
      const hit = i === level.exit && d === 0;
      const reach = side / 2 + (hit ? port : 4);
      add(x + dx[d] * reach, y + dy[d] * reach);
      return { vertices, length, hit };
    }
    i = col + row * cols;
  }
  return { vertices, length, hit: false };
}
