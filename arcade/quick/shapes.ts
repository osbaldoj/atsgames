import { tile, box, colors, type Pen } from "./art";
export type Piece = number[][];
export const shapes: Piece[] = [
  [
    [0, 0],
    [1, 0],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
  ],
  [
    [0, 0],
    [1, 0],
    [1, 1],
  ],
  [
    [0, 0],
    [1, 0],
    [0, 1],
    [1, 1],
  ],
  [
    [0, 0],
    [1, 0],
    [2, 0],
    [0, 1],
    [2, 1],
  ],
  [
    [1, 0],
    [0, 1],
    [1, 1],
    [2, 1],
    [1, 2],
  ],
  [
    [0, 0],
    [0, 1],
    [0, 2],
    [1, 2],
    [2, 2],
  ],
  [
    [0, 0],
    [1, 0],
    [1, 1],
    [2, 1],
    [2, 2],
  ],
  [[0, 0]],
];
export const rotate = (p: Piece) => {
  const max = Math.max(...p.map((v) => v[1]));
  return p.map(([x, y]) => [max - y, x]);
};
export const span = (p: Piece, a = 0) => 1 + Math.max(...p.map((v) => v[a]));
export class Grid {
  cells: number[];
  constructor(
    public cols: number,
    public rows: number,
  ) {
    this.cells = Array(cols * rows).fill(0);
  }
  fits(p: Piece, x: number, y: number) {
    return p.every(
      ([i, j]) =>
        x + i >= 0 &&
        x + i < this.cols &&
        y + j >= 0 &&
        y + j < this.rows &&
        !this.cells[(y + j) * this.cols + x + i],
    );
  }
  stamp(p: Piece, x: number, y: number, color: number) {
    for (const [i, j] of p) this.cells[(y + j) * this.cols + x + i] = color;
  }
  clear(collapse: boolean) {
    const { rows, cols, cells } = this;
    const fullRows = Array.from({ length: rows }, (_, j) => j).filter((j) =>
      cells.slice(j * cols, j * cols + cols).every(Boolean),
    );
    const fullCols = collapse
      ? []
      : Array.from({ length: cols }, (_, i) => i).filter((i) =>
          cells.every((v, j) => j % cols !== i || v),
        );
    if (collapse)
      for (const j of fullRows) {
        cells.splice(j * cols, cols);
        cells.unshift(...Array(cols).fill(0));
      }
    else
      cells.forEach((_, i) => {
        if (
          fullRows.includes(Math.floor(i / cols)) ||
          fullCols.includes(i % cols)
        )
          cells[i] = 0;
      });
    return fullCols.length + fullRows.length;
  }
  draw(c: Pen, x: number, y: number, s: number) {
    this.cells.forEach((v, i) => {
      const X = x + (i % this.cols) * s,
        Y = y + Math.floor(i / this.cols) * s;
      if (v) tile(c, X + 1, Y + 1, s - 2, s - 2, colors[v - 1]);
      else box(c, X + 1, Y + 1, s - 2, s - 2, 4, "#1c2a41");
    });
  }
}
export function piece(
  c: Pen,
  p: Piece,
  x: number,
  y: number,
  s: number,
  color: string,
) {
  for (const [i, j] of p)
    tile(c, x + i * s + 1, y + j * s + 1, s - 2, s - 2, color, 4);
}
