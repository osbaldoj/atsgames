/** Offline composer. The client only receives verified positions and a main line. */
import {
  legal,
  check,
  apply,
  position,
  rules,
  type S,
} from "../../classics/rules/chess";
import { studyPosition } from "./position";
import { random } from "../../classics/table";
import { tacticPosition, tacticCount, matingMoves } from "../../kit/tactics";
import { writeFileSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";

type Ply = number[];
type Puzzle = { kind: string; pieces: number[]; turn: number; line: Ply[] };
const file = "arcade/boards/puzzles/studies.json";
const randomFloat = random(18074);
const next = (n: number) => Math.floor(randomFloat() * n);
function choices(s: S) {
  return legal(s).flatMap((m) => {
    const promote = Math.abs(s.b[m.a]) === 1 && (m.b < 8 || m.b >= 56);
    return (promote ? [2, 3, 4, 5] : [5]).map((k) => ({
      move: m,
      next: apply(s, m, k),
      taps: promote ? [m.a, m.b, 64 + k] : [m.a, m.b],
    }));
  });
}
function attacks(from: number, to: number, b: number[]) {
  const dx = (to % 8) - (from % 8),
    dy = Math.floor(to / 8) - Math.floor(from / 8);
  const v = Math.abs(b[from]);
  if (!v || to === from) return false;
  if (v === 2) return Math.abs(dx * dy) === 2;
  if (v === 3 ? Math.abs(dx) !== Math.abs(dy) : v === 4 ? !!dx && !!dy : true)
    return false;
  const stride = Math.sign(dx) + Math.sign(dy) * 8;
  for (let i = from + stride; i !== to; i += stride) if (b[i]) return false;
  return true;
}
const won = (s: S) => check(s) && !legal(s).length;
function qualifies(start: S, kind: string) {
  const side = start.turn;
  return choices(start)
    .filter(({ next: s, move: m }) => {
      const man = Math.abs(s.b[m.b]);
      const king = s.b.indexOf(-6 * side);
      const queen = s.b.indexOf(-5 * side);
      if (kind === "promotion") return Math.abs(start.b[m.a]) === 1 && won(s);
      if (kind === "defense") return true;
      if (check(s, side, m.b)) return false;
      switch (kind) {
        case "fork":
          return (
            man === 2 &&
            queen >= 0 &&
            attacks(m.b, king, s.b) &&
            attacks(m.b, queen, s.b)
          );
        case "pin": {
          const knight = s.b.indexOf(-2 * side);
          const open = s.b.slice();
          open[knight] = 0;
          return (
            man === 4 &&
            knight >= 0 &&
            !check(s) &&
            attacks(m.b, knight, s.b) &&
            attacks(m.b, king, open)
          );
        }
        case "skewer": {
          const open = s.b.slice();
          open[king] = 0;
          return (
            man === 4 &&
            queen >= 0 &&
            attacks(m.b, king, s.b) &&
            attacks(m.b, queen, open) &&
            !attacks(m.b, queen, s.b) &&
            !won(s)
          );
        }
        case "loose":
          return start.b[m.b] === -5 * side;
        case "discovery":
          return (
            man === 3 &&
            start.b[m.b] === -2 * side &&
            check(s) &&
            attacks(s.b.indexOf(4 * side), king, s.b)
          );
        case "double":
          return (
            man === 3 &&
            s.b.filter((v, i) => v === -4 * side && attacks(m.b, i, s.b))
              .length === 2
          );
      }
    })
    .map((m) => m.taps);
}
// Exhaust all defences. Only return lines with a unique move at every
// learner decision on the chosen longest variation.
const memo = new Map<string, Ply[][]>();
function mates(s: S, n: number): Ply[][] {
  const k = s.turn + "/" + s.b.join(",") + "/" + n;
  const hit = memo.get(k);
  if (hit) return hit;
  const lines: Ply[][] = [];
  for (const { taps, next } of choices(s)) {
    if (n === 1 && !check(next)) continue;
    const replies = choices(next);
    if (!replies.length) {
      if (check(next)) lines.push([taps]);
      continue;
    }
    if (n === 1) continue;
    let longest: Ply[] = [];
    let force = true,
      unique = false;
    for (const reply of replies) {
      const all = mates(reply.next, n - 1);
      if (!all.length) {
        force = false;
        break;
      }
      const best = all[0];
      if (best.length + 1 > longest.length) {
        longest = [reply.taps, ...best];
        unique = all.length === 1 || all[1].length > best.length;
      }
    }
    if (force)
      lines.push([taps, ...(unique ? longest : [[], ...longest.slice(1)])]);
  }
  lines.sort((a, b) => a.length - b.length);
  if (memo.size > 30000) memo.clear();
  memo.set(k, lines);
  return lines;
}
function solve(s: S, kind: string) {
  if (check(s, -s.turn) || check(s) !== (kind === "defense")) return;
  if (kind === "mate2" || kind === "mate3") {
    const n = kind === "mate2" ? 2 : 3;
    const results = mates(s, n);
    if (
      results.length !== 1 ||
      results[0].length !== 2 * n - 1 ||
      results[0].some((m) => !m.length)
    )
      return;
    return results[0];
  }
  const solutions = qualifies(s, kind);
  if (solutions.length === 1) return solutions;
}
const patterns: Record<string, number[]> = {
  loose: [3, -5],
  fork: [2, -5],
  pin: [4, -2],
  skewer: [4, -5],
  double: [3, -4, -4],
  discovery: [4, 3, -2],
  promotion: [1, 4],
  defense: [4, -4, -5],
  mate2: [5],
  mate3: [4],
};
function compose(kind: string, turn: number) {
  const pieces: number[] = [];
  const used = new Set<number>();
  for (const unit of [6, -6, ...patterns[kind]]) {
    let i = next(64);
    if (unit === 1) i = 8 + next(8);
    if (kind.startsWith("mate") || kind === "promotion") {
      if (unit === -6) i = next(8);
      if (unit === 6) i = 16 + next(kind === "mate3" ? 24 : 8);
    }
    if (kind === "discovery") {
      if (unit === -6) i = 0;
      if (unit === 4) i = 7;
      if (unit === 3) i = 1 + next(6);
    }
    if (turn < 0) i = 63 - i;
    if (used.has(i)) return;
    used.add(i);
    pieces.push(i, turn * unit);
  }
  const s = studyPosition(turn, pieces);
  const line = solve(s, kind);
  if (line) return { turn, pieces, kind, line };
}
const studies: Puzzle[] = [];
if (process.argv.includes("--compose")) {
  for (const kind of Object.keys(patterns)) {
    const count = kind === "mate3" ? 4 : kind === "mate2" ? 10 : 6;
    for (let i = 0; i < count; i++) {
      let made = false;
      for (let n = 0; n < 4800; n++) {
        const item = compose(kind, i % 2 ? -1 : 1);
        if (
          !item ||
          studies.some((other) => other.pieces.join() === item.pieces.join())
        )
          continue;
        studies.push(item);
        made = true;
        break;
      }
      assert(made, kind);
    }
    console.log(kind, studies.length);
  }
} else studies.push(...JSON.parse(readFileSync(file, "utf8")));

const visited = new Set<string>();
function replay(s: S, line: Ply[]) {
  const key = position(s);
  assert(!visited.has(key), "duplicate puzzle");
  visited.add(key);
  for (const move of line) {
    move.forEach((tap, i) =>
      assert.equal(
        rules.play(s, tap, (a) => a),
        i === move.length - 1 ? 1 : 0,
      ),
    );
  }
}
for (let i = 0; i < tacticCount; i++) {
  const s = tacticPosition(i);
  const list = matingMoves(s);
  assert.equal(list.length, 1);
  replay(s, [[list[0].a, list[0].b]]);
  assert(won(s));
}
for (const item of studies) {
  assert(item.turn === 1 || item.turn === -1);
  assert.equal(item.pieces.length % 2, 0);
  const squares = new Set<number>();
  for (let i = 0; i < item.pieces.length; i += 2) {
    const sq = item.pieces[i],
      unit = item.pieces[i + 1];
    assert(Number.isInteger(sq) && sq >= 0 && sq < 64 && !squares.has(sq));
    squares.add(sq);
    assert(
      Number.isInteger(unit) && Math.abs(unit) >= 1 && Math.abs(unit) <= 6,
    );
    assert(Math.abs(unit) !== 1 || (sq >= 8 && sq < 56));
  }
  const s = studyPosition(item.turn, item.pieces);
  for (const k of [-6, 6]) assert.equal(s.b.filter((v) => v === k).length, 1);
  assert.deepEqual(solve(s, item.kind), item.line);
  replay(s, item.line);
  if (item.kind.startsWith("mate") || item.kind === "promotion") assert(won(s));
}
assert(visited.size >= 100);
console.log(
  "Verified",
  visited.size,
  "distinct legal starts and solution paths",
);
if (process.argv.includes("--compose"))
  writeFileSync(
    file,
    "[\n" + studies.map((p) => JSON.stringify(p)).join(",\n") + "\n]\n",
  );
