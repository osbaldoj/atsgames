import assert from "node:assert/strict";
import { rules as chess, perft, legal, result } from "./rules/chess";
import { rules as draughts, moves } from "./rules/draughts";
import { rules as three } from "./rules/three-in-row";
import { rules as hanoi } from "./rules/hanoi";
import { rules as slide, mix } from "./rules/fifteen";
import { patience, deck } from "./rules/patience";
import { range, type Rules, type State } from "./table";
const en = (a: string) => a;
export function run<S extends State>(r: Rules<S>, s: S, seq: number[]) {
  for (const i of seq) {
    assert(!s.end);
    const ok = r.play(s, i, en);
    assert(ok >= 0, "rejected " + i);
    s.steps += ok;
  }
  return s;
}
const open = chess.init(0);
assert.equal(perft(open, 4), 197281);
assert(!legal(open).some((m) => m.a === 60 || (m.a === 52 && m.b === 28)));
assert.match(
  run(chess, chess.init(0), [53, 45, 12, 28, 54, 38, 3, 39]).end!,
  /Checkmate/,
);
const stale = chess.init(0);
stale.b.fill(0);
stale.b[0] = -6;
stale.b[10] = 6;
stale.b[17] = 5;
stale.turn = -1;
result(stale, en);
assert.equal(stale.end, "Stalemate");
const castle = chess.init(0);
castle.b[61] = castle.b[62] = 0;
castle.b[53] = -4;
assert(!legal(castle).some((m) => m.rook === 63));
castle.b[53] = 0;
assert.deepEqual(run(chess, castle, [60, 62]).b.slice(-3), [4, 6, 0]);
const ep = run(chess, chess.init(0), [52, 36, 8, 16, 36, 28, 11, 27, 28, 19]);
assert.equal(ep.b[27], 0);
const promo = chess.init(0);
promo.b[8] = 1;
promo.b[0] = 0;
assert.equal(run(chess, promo, [8, 0, 66]).b[0], 2);
assert(
  run(
    chess,
    chess.init(0),
    [62, 45, 6, 21, 45, 62, 21, 6, 62, 45, 6, 21, 45, 62, 21, 6],
  ).tie,
);
const d = draughts.init(0);
d.b.fill(0);
d.b[40] = d.b[46] = 1;
d.b[33] = d.b[19] = -1;
assert.equal(moves(d).length, 1);
assert.equal(draughts.play(d, 46, en), -1);
assert(run(draughts, d, [40, 26, 12]).end);
assert(run(three, three.init(0), [0, 1, 4, 3, 8]).end);
assert(run(three, three.init(0), [0, 1, 2, 4, 3, 5, 7, 6, 8]).tie);
function solve(n: number, a: number, b: number): number[] {
  return n
    ? [...solve(n - 1, a, 3 - a - b), a, b, ...solve(n - 1, 3 - a - b, b)]
    : [];
}
assert(run(hanoi, hanoi.init(0), solve(4, 0, 2)).end);
for (const seed of range(100)) {
  const cards = deck(seed);
  assert.equal(new Set(cards).size, 52);
  assert.deepEqual(cards, deck(seed));
  const p = slide.init(seed);
  for (const i of mix(seed).solution) {
    if (p.end) break;
    assert.equal(slide.play(p, i, en), 1);
  }
  assert(p.end);
}
const kl = patience("solitaire"),
  k = kl.init(127);
assert.equal(k.draw.length, 24);
assert.deepEqual(
  k.piles.map((c) => c.length),
  [1, 2, 3, 4, 5, 6, 7],
);
run(kl, k, range(25).fill(2000));
assert.deepEqual(k.draw, kl.init(127).draw);
k.piles = [[13], [25], [12], [-6, 26], [], [], []];
run(kl, k, [1 * 100]);
assert.equal(kl.play(k, 200, en), -1);
run(kl, k, [0, 0, 400, 301, 0]);
assert.equal(k.piles[3][0], 6);
k.bases = range(4).map((j) => range(13).map((i) => 13 * j + i + 1));
k.piles[0] = [k.bases[0].pop()!];
assert(run(kl, k, [0, 2100]).end);
console.log(
  "Perft 197281, mate, stalemate, castling through check, en passant, promotion, repetition, forced chain, line/draw, Hanoi, 100 slides and shuffles, Klondike passed",
);

import { rules as numeric, build, solutions } from "./rules/number-grid";
import { rules as pegs, options } from "./rules/pegs";
import { rules as pairs } from "./rules/pairs";
import { rules as magic } from "./rules/magic-square";
import { rules as boxes } from "./rules/dots";
import { rules as pyramid } from "./rules/pyramid";
import { rules as golf } from "./rules/card-run";
for (const seed of range(40)) {
  const { board, solution } = build(seed);
  assert.equal(solutions(board), 1);
  const test = numeric.init(seed);
  for (const [i, v] of board.entries())
    if (!v) run(numeric, test, [i, 81 + solution[i]]);
  assert(test.end);
  const p = pairs.init(seed);
  for (const v of range(8)) run(pairs, p, [p.b.indexOf(v), p.b.lastIndexOf(v)]);
  assert(p.end);
  const m = magic.init(seed);
  for (const [i, v] of [8, 1, 6, 3, 5, 7, 4, 9, 2].entries())
    if (!m.end && m.b[i] !== v) run(magic, m, [i, m.b.indexOf(v)]);
  assert(m.end);
}
const edges = run(boxes, boxes.init(1), [1, 7, 9, 15]);
assert.equal(edges.turn, -1);
for (let i = 1; i < 49; i += 2) if (!edges.b[i]) run(boxes, edges, [i]);
assert(edges.end);
const seen = new Set<number>();
function search(b: number[], n: number): number[] | null {
  if (n === 1) return [];
  const bits = b.reduce((a, v) => a * 2 + v, 0);
  if (seen.has(bits)) return null;
  seen.add(bits);
  for (const [a, m, c] of options(b)) {
    b[a] = b[m] = 0;
    b[c] = 1;
    const result = search(b, n - 1);
    b[a] = b[m] = 1;
    b[c] = 0;
    if (result) return [a, c, ...result];
  }
  return null;
}
const solution = search(pegs.init(0).b, 32);
assert(solution && solution.length === 62);
const done = run(pegs, pegs.init(0), solution);
assert(done.end && !done.lost);
const py = pyramid.init(3);
py.p[21] = 8;
py.p[22] = 5;
py.p[23] = 13;
assert.equal(pyramid.play(py, 0, en), -1);
run(pyramid, py, [21, 22, 23]);
assert.equal(py.p.filter(Boolean).length, 25);
const table = golf.init(4);
table.top = 13;
table.piles = [[1], [12]];
assert.equal(golf.play(table, 0, en), -1);
run(golf, table, [1]);
assert.equal(table.top, 12);
const sp = patience("spider"),
  spider = sp.init(1);
run(sp, spider, [2000]);
assert.equal(spider.draw.length, 40);
spider.piles[0] = range(12).map((i) => 13 - i);
spider.piles[1] = [1];
run(sp, spider, [100, 11]);
assert.equal(spider.complete, 1);
assert.equal(sp.play(spider, 2000, en), -1);
const reserve = patience("cells");
assert(run(reserve, reserve.init(7), [6, 2200]).free[0].length);
const forty = patience("forty");
assert.equal(forty.play(forty.init(8), 0, en), -1);
const yu = patience("yukon"),
  ys = yu.init(10);
ys.piles[0] = [5, 10];
ys.piles[1] = [19];
assert.deepEqual(run(yu, ys, [0, 100]).piles[1], [19, 5, 10]);
console.log(
  "40 unique number puzzles, magic squares and pairs, 31 peg jumps, nine boxes and six additional card variants passed",
);
