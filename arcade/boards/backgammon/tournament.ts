import assert from "node:assert/strict";
import { mkdirSync, writeFileSync } from "node:fs";
import { newMatch, rules, points } from "../../classics/rules/backgammon";
import { decide, winner } from "./index";

const count = Number(process.env.GAMES ?? 100);
const nodes = Number(process.env.NODES ?? 30000);
const ms = Number(process.env.MS ?? 2000);
const seed = Number(process.env.SEED ?? 1729);
const sample = process.env.SAMPLE || "";
assert(/^[a-zA-Z0-9_-]*$/.test(sample));
assert(
  Number.isSafeInteger(count) && count > 0 && !(count % 2),
  "Use an even number of games",
);
const root = "arcade-results/boards/backgammon" + (sample ? "/" + sample : "");
mkdirSync(root, { recursive: true });
const t = (s: string) => s;
function match(n: number, low: number) {
  const key = (seed + Math.imul(Math.floor(n / 2), 0x7b190223)) >>> 0;
  const side = n % 2 ? -1 : 1;
  const s = newMatch(key);
  const decisions = [];
  const seen = new Set<string>();
  let repeats = 0;
  for (let turn = 0; turn < 1000 && !s.end; turn++) {
    const level = low + Number(s.turn === side);
    const snapshot = [s.b, s.bar, s.off, s.turn, s.dice].join("/");
    if (seen.has(snapshot)) repeats++;
    seen.add(snapshot);
    const begin = performance.now();
    const answer = decide(
      s,
      level,
      (0x527101f9 ^ Math.imul(turn + 1, 0x757df9cd) ^ n) >>> 0,
      ms,
      nodes,
    );
    const elapsed = performance.now() - begin;
    decisions.push({
      level,
      ms: +elapsed.toFixed(3),
      nodes: answer.nodes,
      moves: answer.moves,
    });
    const player = s.turn;
    for (const action of answer.moves)
      if (rules.play(s, action, t) < 0)
        throw Error(JSON.stringify({ key, n, low, decisions }));
    assert(s.end || s.turn === -player);
    for (const sign of [1, -1]) {
      const i = +(sign < 0);
      assert.equal(
        s.off[i] +
          s.bar[i] +
          s.b.reduce((v, c) => v + Math.max(0, c * sign), 0),
        15,
      );
    }
  }
  assert(s.end, JSON.stringify({ key, n, low, decisions }));
  return {
    key,
    n,
    low,
    side,
    first: newMatch(key).turn,
    winner: winner(s),
    points: points(s),
    repeats,
    decisions,
  };
}
const pairs = process.env.LOW ? [Number(process.env.LOW)] : [0, 1, 2, 3];
for (const low of pairs) {
  const results = Array.from({ length: count }, (_, i) => match(i, low));
  const times = results
    .flatMap((r) => r.decisions.map((d) => d.ms))
    .sort((a, b) => a - b);
  const avg = times.reduce((a, b) => a + b) / times.length;
  const wins = results.filter((r) => r.side === r.winner).length;
  const p = wins / count,
    z = 1.96,
    center = (p + (z * z) / (2 * count)) / (1 + (z * z) / count),
    spread =
      (z * Math.sqrt((p * (1 - p)) / count + (z * z) / (4 * count * count))) /
      (1 + (z * z) / count);
  // The two games sharing a dice seed are a single observation.
  const paired = results
    .filter((_, i) => !(i % 2))
    .map((a, k) => {
      const b = results[k * 2 + 1];
      return (Number(a.side === a.winner) + Number(b.side === b.winner)) / 2;
    });
  const se = Math.sqrt(
    paired.reduce((sum, x) => sum + (x - p) ** 2, 0) /
      (paired.length * Math.max(1, paired.length - 1)),
  );
  const summary = {
    pairedMean95:
      paired.length > 1
        ? [Math.max(0, p - z * se), Math.min(1, p + z * se)]
        : null,
    low,
    count,
    wins,
    losses: count - wins,
    approxWilson95: [center - spread, center + spread],
    firstWins: results.filter((r) => r.first === r.winner).length,
    repeats: results.reduce((a, r) => a + r.repeats, 0),
    meanTurns: times.length / count,
    maxTurns: Math.max(...results.map((m) => m.decisions.length)),
    draws: 0,
    points: results.reduce(
      (v, m) => v + (m.winner === m.side ? m.points : -m.points),
      0,
    ),
    meanDecisionMs: avg,
    meanComputeMs: (avg * times.length) / count,
    p95Ms: times[Math.floor(0.95 * times.length)],
    maxMs: times.at(-1),
    illegal: 0,
    unexpected: 0,
  };
  console.log(JSON.stringify(summary));
  writeFileSync(
    root + "/pair-" + low + ".json",
    JSON.stringify({ summary, seed, ms, nodes, results }),
  );
}
