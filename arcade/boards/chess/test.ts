import assert from "node:assert/strict";
import {
  init,
  apply,
  rules,
  position,
  legal,
  result,
  claimable,
  dead,
  canMate,
  perft,
  check,
  type S,
} from "../../classics/rules/chess";
import { fromFen, fen, parsePgn, pgn, replay, san } from "./notation";
import { decide, levels, MATE } from "./engine";
import { lessons } from "./openings";
assert.equal(new Set(lessons.map((l) => l.id)).size, lessons.length);
for (const lesson of lessons) {
  const { start, moves } = parsePgn(lesson.line);
  assert.equal(moves.length, lesson.steps.length * 2 - Number(!lesson.black));
  const states = replay(start, moves);
  for (let i = Number(!!lesson.black); i < moves.length; i += 2) {
    assert.equal(states[i].turn, lesson.black ? -1 : 1);
    assert.equal(moves[i].length, 2, "Opening lessons use two-square moves");
  }
}
const en = (a: string) => a;
const move = (s: S, ...taps: number[]) => {
  for (const [n, v] of taps.entries())
    assert.equal(
      rules.play(s, v, en),
      +(n === taps.length - 1),
      taps.join(" "),
    );
  return s;
};
const after = (line: string) => {
  const p = parsePgn(line);
  return replay(p.start, p.moves).at(-1)!;
};
// Established perft fixtures. Promotions count as four legal moves.
for (const [source, expected] of [
  [fen(init()), [20, 400, 8902, 197281]],
  [
    "r3k2r/p1ppqpb1/bn2pnp1/3PN3/1p2P3/2N2Q1p/PPPBBPPP/R3K2R w KQkq - 0 1",
    [48, 2039, 97862],
  ],
  ["8/2p5/3p4/KP5r/1R3p1k/8/4P1P1/8 w - - 0 1", [14, 191, 2812, 43238]],
  [
    "r3k2r/Pppp1ppp/1b3nbN/nP6/BBP1P3/q4N2/Pp1P2PP/R2Q1RK1 w kq - 0 1",
    [6, 264, 9467],
  ],
  [
    "rnbq1k1r/pp1Pbppp/2p5/8/2B5/8/PPP1NnPP/RNBQK2R w KQ - 1 8",
    [44, 1486, 62379],
  ],
] as const) {
  const s = fromFen(source);
  assert.equal(fen(s), source);
  assert.deepEqual(
    expected.map((_, d) => perft(s, d + 1)),
    expected,
  );
  console.log("perft", expected);
}
const ep = after("1. e4 e5 2. d4 exd4 3. c4");
assert(legal(ep).some((m) => m.take !== undefined));
const expired = after("e4 e5 d4 exd4 c4 Nf6 Nf3");
assert(!legal(expired).some((m) => m.take !== undefined));
const pin = fromFen("k3r3/8/8/3pP3/8/8/8/4K3 w - d6 0 2");
assert(!legal(pin).some((m) => m.take !== undefined));
assert.equal(position(pin), position({ ...pin, ep: -1 }));
const cross = fromFen("k4r2/8/8/8/8/8/8/4K2R w K - 0 1");
assert(!legal(cross).some((m) => m.rook !== undefined));
const castle = fromFen("r3k2r/8/8/8/8/8/8/R3K2R w KQkq - 0 1");
assert.equal(san(castle, [60, 58]), "O-O-O");
move(castle, 60, 58);
assert.deepEqual(castle.rights, [0, 7]);
const dbl = fromFen("4k3/8/8/8/8/8/4B3/K3R3 w - - 0 1");
assert.equal(san(dbl, [52, 25]), "Bb5+");
move(dbl, 52, 25);
assert(check(dbl));
assert(legal(dbl).every((m) => m.a === 4));
for (const p of [66, 67, 68, 69]) {
  const start = fromFen("7k/P7/8/8/8/8/8/K7 w - - 0 1");
  const line = pgn(start, [[8, 0, p]]);
  assert.deepEqual(parsePgn(line).moves, [[8, 0, p]]);
  assert.equal(move(start, 8, 0, p).b[0], p - 64);
}
for (const [board, white, black] of [
  ["k7/8/8/8/8/8/8/5K2", false, false],
  ["k7/8/8/8/8/8/8/2N2K2", false, false],
  ["k7/8/8/8/8/8/8/2NN1K2", true, false],
  ["k7/8/8/8/8/8/3b4/2B2K2", false, false],
  ["k7/8/8/8/8/8/4b3/2B2K2", true, true],
  ["k7/8/8/8/8/8/3r4/2N2K2", true, true],
  ["k7/8/8/8/8/8/3q4/2N2K2", false, true],
] as const) {
  const s = fromFen(board + " w - - 0 1");
  assert.equal(canMate(s, 1), white);
  assert.equal(canMate(s, -1), black);
  assert.equal(dead(s), !white && !black);
}
const repeated = init();
for (let cycle = 1; cycle <= 4; cycle++) {
  for (const taps of [
    [62, 45],
    [6, 21],
    [45, 62],
    [21, 6],
  ])
    move(repeated, ...taps);
  assert.equal(claimable(repeated), cycle >= 2 && cycle < 4);
  assert.equal(!!repeated.tie, cycle === 4);
}
for (const half of [99, 149]) {
  const s = fromFen("k7/8/8/8/8/8/2R5/5K2 w - - " + half + " 90");
  move(s, 50, 51);
  assert.equal(claimable(s), half === 99);
  assert.equal(!!s.tie, half === 149);
}
const mate = fromFen("7k/5K2/6Q1/8/8/8/8/8 w - - 149 90");
assert.equal(san(mate, [22, 14]), "Qg7#");
move(mate, 22, 14);
assert(!mate.tie && mate.end?.includes("Checkmate"));
assert.equal(fromFen("7k/5K2/6Q1/8/8/8/8/8 b - - 0 1").end, "Stalemate");
const ambiguous = fromFen("7k/8/8/8/8/8/8/1N2KN2 w - - 0 1");
assert.equal(san(ambiguous, [57, 51]), "Nbd2");
assert.equal(san(ambiguous, [61, 51]), "Nfd2");
for (const text of [
  "",
  "1. e5",
  "1. e4 (e5",
  "1. e4 e5 2. Qh5#",
  "1. f3 e5 2.g4 Qh4# 1-0",
  '[Result "1-0"] 0-1',
])
  assert.throws(() => parsePgn(text));
for (const text of [
  "8/8/8/8/8/8/8/8 w - - 0 1",
  "7k/8/8/8/8/8/8/K7 w Q - 0 1",
  "7k/8/8/8/8/8/8/K7 w - d6 0 1",
  "7k/6K1/8/8/8/8/8/8 w - - 0 1",
])
  assert.throws(() => fromFen(text));
assert.deepEqual(
  parsePgn("1.e4 {a; b} e5 ; ignore this variation\n2. Nf3").moves,
  parsePgn("e4 e5 Nf3").moves,
);
const original = parsePgn(
  "1.e4 {plan} e5 2. Qh5 (2. Nf3 Nc6 (2...d6)) Nc6 3. Bc4 Nf6?! 4.Qxf7# 1-0",
);
assert.deepEqual(
  parsePgn(pgn(original.start, original.moves, original.result)),
  original,
);
const before = fromFen("7k/5K2/6Q1/8/8/8/8/8 w - - 0 1");
for (let level = 0; level < levels.length; level++) {
  const snapshot = structuredClone(before);
  const d = decide(before, level, 12, 1000);
  assert.deepEqual(before, snapshot);
  assert(d.score >= MATE - 1 && san(before, d.moves).endsWith("#"));
  const first = decide(init(), level, 1982, 5000, 512);
  assert.deepEqual(first, decide(init(), level, 1982, 5000, 512));
  assert(first.nodes <= 512);
}
const scholar = after("1. e4 e5 2. Qh5 Nc6 3. Bc4");
const guard = decide(scholar, 5, 3, 1000);
const guarded = move(scholar, ...guard.moves);
assert(
  !legal(guarded).some((m) => {
    const after = apply(guarded, m);
    result(after, en);
    return after.end && !after.tie;
  }),
);
console.log(
  "Legal transitions, claim thresholds, dead material, FEN, PGN, SAN, budget and tactical checks passed",
);
