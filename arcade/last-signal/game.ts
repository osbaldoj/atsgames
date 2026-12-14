import { dx, dy } from "../quick/model";
import { colors, box, dot, ring, line, jewel, type Pen } from "../quick/art";
import { type Point, pos, path, stars, Board, entry } from "../quick/series";
import listing from "./listing.json";
export class Play extends Board {
  mirrors = new Map<number, number>();
  route: Point[] = [];
  turns = 0;
  constructor(...args: ConstructorParameters<typeof Board>) {
    super(...args);
    this.reset();
  }
  reset() {
    this.turns = 0;
    this.status = this.round + " / " + signals.length;
    const s = signals[this.round - 1];
    this.mirrors.clear();
    s.nodes.forEach(([i, d], k) =>
      this.mirrors.set(i, k % 3 === 1 ? d : 1 - d),
    );
    this.cursor = s.nodes[0][0];
    this.trace();
  }
  choose(i: number) {
    if (!this.mirrors.has(i)) return;
    this.play();
    this.turns++;
    this.sound(410);
    this.mirrors.set(i, 1 - this.mirrors.get(i)!);
    if (this.trace()) {
      this.hit(
        Math.max(80, 450 - 10 * this.turns),
        310,
        this.center(signals[this.round - 1].exit).y,
      );
      if (this.next(signals.length)) this.reset();
    }
  }
  trace() {
    const s = signals[this.round - 1];
    let i = s.start,
      d = 0;
    this.route = [pos(1, this.center(i).y)];
    const seen = new Set<number>();
    while (!seen.has(4 * i + d)) {
      seen.add(4 * i + d);
      const p = this.center(i);
      this.route.push(p);
      if (this.mirrors.has(i)) d = this.mirrors.get(i) ? 3 - d : d ^ 1;
      const n = i + dx[d] + 5 * dy[d];
      if (n < 0 || n > 24 || !this.adjacent(i, n)) {
        this.route.push(pos(p.x + dx[d] * 42, p.y + dy[d] * 42));
        return i === s.exit && d === 0;
      }
      i = n;
    }
    return false;
  }
  paint(c: Pen) {
    stars(c, this.time, colors[4]);
    for (let i = 0; i < 25; i++) {
      const { x, y } = this.center(i);
      box(c, x - 32, y - 32, 64, 64, 9, "#293e5d66");
    }
    path(c, this.route, "#47eadd50", 12);
    path(c, this.route, this.accent, 4);
    for (const [i, d] of this.mirrors) {
      const { x, y } = this.center(i),
        s = d ? -1 : 1;
      dot(c, x, y, 23, "#263559");
      ring(c, x, y, 24, colors[2]);
      line(c, x - 16, y - 16 * s, x + 16, y + 16 * s, "#fff", 5);
    }
    const s = signals[this.round - 1];
    jewel(c, 13, this.center(s.start).y, 10, this.accent);
    jewel(c, 345, this.center(s.exit).y, 12, colors[3]);
    this.focus(c);
  }
}
export const signals = [
  {
    start: 0,
    exit: 19,
    nodes: [
      [1, 0],
      [16, 0],
    ],
  },
  {
    start: 20,
    exit: 14,
    nodes: [
      [20, 1],
      [5, 1],
      [8, 0],
      [13, 0],
    ],
  },
  {
    start: 10,
    exit: 24,
    nodes: [
      [11, 1],
      [1, 1],
      [3, 0],
      [23, 0],
    ],
  },
  {
    start: 0,
    exit: 4,
    nodes: [
      [0, 0],
      [20, 0],
      [22, 1],
      [12, 1],
      [14, 1],
      [4, 1],
    ],
  },
  {
    start: 15,
    exit: 9,
    nodes: [
      [16, 1],
      [1, 1],
      [3, 0],
      [23, 0],
      [24, 1],
      [9, 1],
    ],
  },
];
export const create = entry(Play, 0, listing.controls);
