import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import {
  check,
  claimable,
  init,
  rules,
  type S,
} from "../../classics/rules/chess";
import { decide, levels } from "./engine";
import { fen, fromFen, parsePgn, replay, san } from "./notation";

// Board AI qualification is isolated from player telemetry and storage.
const openings = [
  "",
  "1. e4 e5",
  "1. d4 d5",
  "1. c4 e5",
  "1. e4 c5",
  "1. Nf3 d5",
  "1. d4 Nf6",
  "1. e4 e6",
  "1. b3 d5",
  "1. e4 c6",
  "1. g3 d5",
  "1. Nc3 e5",
];
const starts = process.env.FEN
  ? [fromFen(process.env.FEN)]
  : openings.map((line) => {
      if (!line) return init();
      const { start, moves } = parsePgn(line);
      return replay(start, moves).at(-1)!;
    });
function positive(v: string | undefined, defaultValue: number) {
  if (!v) return defaultValue;
  const n = Number(v);
  assert(Number.isInteger(n) && n > 0);
  return n;
}
const seed = positive(process.env.SEED, 479381),
  cap = positive(process.env.PLIES, 320),
  budget = positive(process.env.MS, 10000),
  limit = positive(process.env.NODES, Infinity),
  count = positive(process.env.GAMES, 12);
const pairs = process.env.PAIRS?.split(",").map(Number) ?? [0, 1, 2, 3, 4, 5];
const out = process.env.OUT || "arcade-results/boards/chess";
mkdirSync(out, { recursive: true });
function play(initial: S, white: number, black: number, key: number) {
  const s = structuredClone(initial),
    moves: string[] = [];
  const timers: number[] = [],
    depths: number[] = [],
    nodes: number[] = [];
  let repeats = 0,
    claim = false;
  const started = performance.now();
  while (!s.end && moves.length < cap) {
    const level = s.turn > 0 ? white : black;
    const ts = performance.now();
    const r = decide(
      s,
      level,
      (key ^ Math.imul(moves.length + 1, 2654435761)) >>> 0,
      budget,
      Math.min(limit, levels[level].nodes),
    );
    timers.push(performance.now() - ts);
    depths.push(r.depth);
    nodes.push(r.nodes);
    if (claimable(s) && r.score <= 0) {
      claim = true;
      break;
    }
    assert(r.moves.length >= 2);
    const text = san(s, r.moves);
    const old = s.turn;
    for (const [i, v] of r.moves.entries())
      assert.equal(
        rules.play(s, v, (a) => a),
        +(i === r.moves.length - 1),
      );
    assert.equal(-old, s.turn);
    assert(!check(s, old));
    assert.equal(s.b.length, 64);
    assert(s.b.includes(6) && s.b.includes(-6));
    s.steps++;
    if (s.history.indexOf(s.history.at(-1)!) !== s.history.length - 1)
      repeats++;
    moves.push(text);
  }
  return {
    key,
    white,
    black,
    start: fen(initial),
    moves,
    duration: performance.now() - started,
    winner:
      claim || s.tie
        ? 0
        : s.end
          ? s.turn === -1
            ? white + 1
            : black + 1
          : null,
    reason: claim ? "Draw claimed" : s.end || "Unfinished at ply limit",
    repeats,
    depths,
    nodes,
    timers,
  };
}
function rounded(n: number) {
  return +n.toFixed(3);
}
for (const level of pairs) {
  assert(Number.isInteger(level) && level >= 0 && level < 6);
  const games: ReturnType<typeof play>[] = [];
  const batch = out + "/pair-" + level;
  for (let n = 0; n < count; n++) {
    const pair = Math.floor(n / 2);
    const key = (seed + Math.imul(pair + 1, 741103597)) >>> 0;
    const initial = starts[pair % starts.length];
    try {
      games.push(play(initial, level + (n % 2), level + 1 - (n % 2), key));
    } catch (e) {
      writeFileSync(
        batch + "-failure.json",
        JSON.stringify({
          key,
          n,
          level,
          fen: fen(initial),
          message: String(e),
        }),
      );
      throw e;
    }
  }
  const won = games.filter((g) => g.winner === level + 2).length,
    lost = games.filter((g) => g.winner === level + 1).length;
  const draws = games.filter((g) => g.winner === 0).length,
    completed = won + lost + draws;
  const timers = games.flatMap((g) => g.timers).sort((a, b) => a - b);
  const mean = (v: number[]) =>
    rounded(v.reduce((a, b) => a + b, 0) / v.length);
  const summary = {
    level,
    count,
    completed,
    higherWins: won,
    higherLosses: lost,
    draws,
    unfinished: count - completed,
    illegal: 0,
    invalid: 0,
    whiteWins: games.filter((g) => g.winner === g.white + 1).length,
    blackWins: games.filter((g) => g.winner === g.black + 1).length,
    meanPlies: mean(games.map((g) => g.moves.length)),
    meanGameMs: mean(games.map((g) => g.duration)),
    meanMoveMs: mean(timers),
    p95MoveMs: rounded(timers[Math.floor(0.95 * timers.length)]),
    repeats: games.reduce((sum, g) => sum + g.repeats, 0),
  };
  const config = {
    seed,
    cap,
    ms: budget,
    nodes: limit === Infinity ? "level" : limit,
    pair: levels.slice(level, level + 2),
  };
  writeFileSync(batch + ".json", JSON.stringify({ config, summary, games }));
  writeFileSync(
    batch + ".md",
    [
      "# " + levels[level + 1].name + " vs " + levels[level].name,
      "",
      won +
        " wins, " +
        lost +
        " losses, " +
        draws +
        " draws, " +
        (count - completed) +
        " unfinished. " +
        (completed < 100 ? "Small sample. " : "") +
        "Paired openings and repeated starting positions are correlated. No rating estimate.",
      "",
      summary.meanPlies +
        " plies/game · " +
        summary.meanMoveMs +
        " ms/decision on average · p95 " +
        summary.p95MoveMs +
        " ms.",
      "",
    ].join("\n"),
  );
  console.log(summary);
}
