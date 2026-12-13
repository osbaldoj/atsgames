import { button, mark, square, token, side, type State } from "./table";
import type { Copy } from "../kit/core";
export type Edge = [number, number];
export const dirs = [1, -1];
export function offset(i: number, x: number, y: number, w: number, h = w) {
  const a = (i % w) + x,
    b = Math.floor(i / w) + y;
  return a < 0 || b < 0 || a >= w || b >= h ? -1 : b * w + a;
}
export const neighbors = (i: number, edges: Edge[]) =>
  edges.flatMap(([a, b]) => (a === i ? [b] : b === i ? [a] : []));
export function lattice(w: number, h: number, diagonal = false) {
  const edges: Edge[] = [];
  for (let a = 0; a < w * h; a++) {
    for (const [x, y] of [
      [1, 0],
      [0, 1],
      ...(a % 2 === 0 && diagonal
        ? [
            [1, 1],
            [-1, 1],
          ]
        : []),
    ]) {
      const b = offset(a, x, y, w, h);
      if (b >= 0) edges.push([a, b]);
    }
  }
  return edges;
}
export function board(
  s: State & { b: number[] },
  t: Copy,
  w: number,
  h: number,
  edges: Edge[],
  targets: number[],
  extra: (i: number) => string = () => "",
) {
  const point = (i: number) =>
    [(i % w) + 0.5, Math.floor(i / w) + 0.5].join(" ");
  const links = edges.map(([a, b]) => "M" + point(a) + "L" + point(b)).join("");
  return `<div class="web web${w}x${h}"><svg aria-hidden="true" viewBox="0 0 ${w} ${h}"><path d="${links}"/></svg>${s.b.map((v, i) => (Number.isNaN(v) ? "<span></span>" : button(i, token(v), extra(i) + mark(i, s.pick, targets), square(i, w,h) + (v ? " " + side(Math.sign(v), t) : "")))).join("")}</div>`;
}
export const other = (s: State) => {
  s.pick = -1;
  s.turn *= -1;
};
export const action = (i: number, label: string) => button(i, label, "action");
export const tie = (s: State, t: Copy) => {
  s.tie = true;
  s.end = t("Draw", "Empate");
};
