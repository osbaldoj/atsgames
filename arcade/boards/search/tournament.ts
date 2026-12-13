import { parseArgs } from "node:util";
import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { random, type Rules } from "../../classics/table";
import { gameRules, winner, decide } from "./index";
import { levelCount, type GameID, type Position } from "./games";
import { play } from "./engine";

const args = parseArgs({
  options: {
    games: { type: "string" },
    matches: { type: "string" },
    level: { type: "string" },
    seed: { type: "string", default: "53409" },
    ms: { type: "string", default: "2000" },
    nodes: { type: "string", default: "180,650,1700,4500,9000" },
    opening: { type: "string", default: "[]" },
    tag: { type: "string", default: "series" },
  },
}).values;
const schedule = (args.games?.split(",") ?? Object.keys(gameRules)) as GameID[];
const opening = JSON.parse(args.opening) as number[][];
const limits = args.nodes.split(",").map(Number);
const maxMs = Number(args.ms),
  seed = Number(args.seed);

if (
  !/^[A-Za-z0-9-]+$/.test(args.tag) ||
  !limits.every((n) => Number.isSafeInteger(n) && n > 0) ||
  !(maxMs > 0) ||
  !Number.isFinite(maxMs) ||
  !Number.isSafeInteger(seed) ||
  !Array.isArray(opening) ||
  opening.some(
    (a) =>
      !Array.isArray(a) ||
      !a.length ||
      !a.every((i) => Number.isSafeInteger(i) && i >= 0),
  ) ||
  schedule.some((id) => !Object.hasOwn(gameRules, id)) ||
  (args.level !== undefined &&
    (!Number.isInteger(Number(args.level)) ||
      Number(args.level) < 0 ||
      schedule.some((id) => Number(args.level) >= levelCount(id) - 1)))
)
  throw Error("Invalid tournament options");
const dir = resolve("arcade-results/boards/search/" + args.tag);
mkdirSync(dir, { recursive: true });
const sum = (a: number, b: number) => a + b;
const round = (n: number) => Number(n.toFixed(3));
const percentile = (values: number[], p: number) =>
  values[Math.min(values.length - 1, Math.floor(p * values.length))];
const output = Object.create(null);
const header = [
  "# Board CPU · " + args.tag,
  "",
  "1 is the second level, 0 the beginner. Each row compares adjacent levels. W / D / L from the stronger setting's perspective. Equal seed pairs exchange sides.",
  "Times include decision generation in the Node process, without presentation delays. Same-turn captures can require multiple decisions. CPU results and timeouts only, no player data or Elo inference.",
  "",
  "| Game | Pair | W / D / L | + seat W | − seat W | Actions | Mean ms | p95 ms | Capped | Errors |",
  "|---|---|---|---:|---:|---:|---:|---:|---:|---:|",
];
let failure = false;
for (const id of schedule) {
  const rules = gameRules[id] as unknown as Rules<Position>;
  const rounds = Number(
    args.matches ?? (id === "three-in-row" || id === "dots" ? 100 : 4),
  );
  if (!rules || !Number.isInteger(rounds) || rounds < 2 || rounds % 2)
    throw Error("Specify an even match count and valid game");
  for (let lower = 0; lower < levelCount(id) - 1; lower++) {
    if (args.level !== undefined && lower !== Number(args.level)) continue;
    const pair = lower + "–" + (lower + 1);
    const label = id + "-" + lower;
    const matches = [];
    const times: number[] = [];
    const nodeCounts: number[] = [];
    let repeats = 0,
      errors = 0,
      capped = 0;
    for (let i = 0; i < rounds; i++) {
      const first = i % 2 === 0,
        base = (seed + Math.floor(i / 2) * 2654435761) >>> 0;
      const rng = random(base);
      const highSeat = first ? 1 : -1;
      const log: number[][] = [];
      const seen = new Set<string>();
      let repeat = 0,
        issue = "";
      let state = rules.init(base);
      for (const seq of opening) {
        state = play(state, rules, seq);
        if (state.end) throw Error("Opening must end at a playable position");
      }
      const start = performance.now();
      try {
        while (!state.end && log.length < 640) {
          const level = lower + Number(state.turn === highSeat);
          const now = performance.now();
          const decision = decide(
            id,
            state,
            level,
            Math.floor(rng() * 4294967296),
            maxMs,
            limits[level] ?? limits.at(-1),
          );
          times.push(performance.now() - now);
          nodeCounts.push(decision.nodes);
          if (!decision.moves.length || !Number.isFinite(decision.score))
            throw Error("Invalid decision");
          log.push(decision.moves);
          const previous = state;
          state = play(state, rules, decision.moves);
          if (
            Math.abs(state.turn) !== 1 ||
            state.b.length !== previous.b.length ||
            state.b.some((v) => id !== "mill" && !Number.isFinite(v))
          )
            throw Error("Invalid state");
          if (
            id === "oware" &&
            state.b.reduce(sum, 0) + state.score!.reduce(sum, 0) !== 48
          )
            throw Error("Missing seeds");
          const key = state.turn + ":" + state.b.join(",");
          if (seen.has(key)) repeat++;
          seen.add(key);
        }
      } catch (e) {
        issue = String(e);
        errors++;
      }
      if (!issue && !state.end) capped++;
      repeats += repeat;
      matches.push({
        base,
        highSeat,
        log,
        issue,
        repeat,
        elapsed: round(performance.now() - start),
        winner: state.end ? winner(id, state) : null,
        reason: state.end,
      });
    }
    const wins = matches.filter((m) => m.winner === m.highSeat);
    const draws = matches.filter((m) => m.winner === 0).length;
    const losses = matches.filter((m) => m.winner === -m.highSeat).length;
    const n = wins.length + draws + losses;
    const rate = wins.length / n;
    const z = 1.96;
    const wilson = (sign: number) =>
      round(
        (rate +
          (z * z) / (2 * n) +
          sign *
            z *
            Math.sqrt((rate * (1 - rate)) / n + (z * z) / (4 * n * n))) /
          (1 + (z * z) / n),
      );
    times.sort((a, b) => a - b);
    const stats = {
      id,
      pair,
      rounds,
      wins: wins.length,
      draws,
      losses,
      highSeatWins: [1, -1].map(
        (team) => wins.filter((m) => m.highSeat === team).length,
      ),
      firstSeatWins: matches.filter((m) => m.winner === rules.init(m.base).turn)
        .length,
      winFraction: round(rate),
      winWilson95: [wilson(-1), wilson(1)],
      meanActions: round(times.length / rounds),
      decisions: times.length,
      meanMs: round(times.reduce(sum, 0) / times.length),
      p95ms: round(percentile(times, 0.95)),
      maxMs: round(times.at(-1) ?? 0),
      meanMatchMs: round(matches.reduce((s, m) => s + m.elapsed, 0) / rounds),
      nodes: nodeCounts.reduce(sum, 0),
      errors,
      capped,
      repeats,
    };
    console.log(
      id,
      pair,
      [wins.length, draws, losses].join("/"),
      "avg ms",
      stats.meanMs,
      "max",
      stats.maxMs,
      "capped",
      capped,
      "errors",
      errors,
      "loops",
      repeats,
    );
    output[label] = stats;
    header.push(
      "| " +
        [
          id,
          pair,
          [wins.length, draws, losses].join(" / "),
          ...stats.highSeatWins,
          stats.meanActions,
          stats.meanMs,
          stats.p95ms,
          capped,
          errors,
        ].join(" | ") +
        " |",
    );
    writeFileSync(
      dir + "/" + label + ".json",
      JSON.stringify({ args, stats, matches }),
    );
    writeFileSync(dir + "/summary.json", JSON.stringify(output, null, 2));
    writeFileSync(dir + "/summary.md", header.join("\n") + "\n");
    if (errors || capped) failure = true;
  }
}
if (failure) process.exitCode = 1;
