import { resolve } from "node:path";
import { readFileSync, writeFileSync } from "node:fs";
import { type Rules } from "../../classics/table";
import { gameRules, winner, type GameID, type Position } from "./games";
import { play } from "./engine";

// Replay records against the current production rules. A subsequent tag
// supersedes the previous sample for the same game and level pairing.
// Never combine overlapping seeded cohorts in a single win rate.
const root = resolve("arcade-results/boards/search");
const tags = process.argv.slice(2);
if (!tags.length || tags.some((t) => !/^[A-Za-z0-9-]+$/.test(t)))
  throw Error("Use tournament tag names");
const read = (file: string) =>
  JSON.parse(readFileSync(resolve(root, file), "utf8"));
const records = new Map<string, string>();
for (const tag of tags) {
  for (const name of Object.keys(read(tag + "/summary.json"))) {
    if (!/^[a-z-]+-[0-3]$/.test(name)) throw Error("Bad game or level");
    records.set(name, tag);
  }
}
type Entry = {
  log: number[][];
  base: number;
  winner: number;
  issue: string;
  highSeat: number;
  reason: string;
};
const lines = [
  "# Local AI · replay report",
  "",
  "Each row uses the last selected sample for one level pairing. W / D / L are from the higher level's perspective. Seat wins are split by the sign in the rules. First wins counts wins by the starting player across both seats. Lines counts distinct input histories.",
  "",
  "| Game | Pair | W / D / L | Wilson 95% W | + wins | − wins | First wins | Lines | Mean actions | Mean ms | p95 ms | Match ms | Repeats | Record |",
  "|---|---|---|---|---:|---:|---:|---:|---:|---:|---:|---:|---:|---|",
];
const samples = [];
let decisions = 0,
  rounds = 0;
for (const [name, tag] of [...records.entries()].sort()) {
  const file = tag + "/" + name + ".json";
  const { args, stats, matches } = read(file);
  const id = stats.id as GameID;
  const rules = gameRules[id] as unknown as Rules<Position>;
  if (!rules || stats.errors || stats.capped || stats.rounds !== matches.length)
    throw Error(file);
  const histories = new Set<string>();
  const opening = JSON.parse(args.opening);
  let plus = 0,
    minus = 0,
    wins = 0,
    draws = 0,
    actions = 0;
  for (const [index, match] of (matches as Entry[]).entries()) {
    if (
      match.issue ||
      (index % 2 === 1 &&
        (match.base !== matches[index - 1].base ||
          match.highSeat !== -matches[index - 1].highSeat))
    )
      throw Error(file + " bad pairing " + index);
    let state = rules.init(match.base);
    for (const move of [...opening, ...match.log]) {
      if (state.end) throw Error(file + " action after end " + index);
      state = play(state, rules, move);
    }
    if (
      !state.end ||
      winner(id, state) !== match.winner ||
      state.end !== match.reason
    )
      throw Error(file + " replay mismatch " + index);
    if (match.winner === match.highSeat) {
      wins++;
      match.highSeat === 1 ? plus++ : minus++;
    }
    if (match.winner === 0) draws++;
    actions += match.log.length;
    histories.add(JSON.stringify(match.log));
  }
  if (
    wins !== stats.wins ||
    draws !== stats.draws ||
    stats.losses + draws + wins !== matches.length ||
    actions !== stats.decisions ||
    plus !== stats.highSeatWins[0] ||
    minus !== stats.highSeatWins[1]
  )
    throw Error(file + " summary mismatch");
  samples.push({ ...stats, file, lines: histories.size });
  rounds += stats.rounds;
  decisions += stats.decisions;
  lines.push(
    "| " +
      [
        id,
        stats.pair,
        [wins, draws, stats.losses].join(" / "),
        stats.winWilson95.join("–"),
        plus,
        minus,
        stats.firstSeatWins,
        histories.size,
        stats.meanActions,
        stats.meanMs,
        stats.p95ms,
        stats.meanMatchMs,
        stats.repeats,
        "[" + tag + "](" + file + ")",
      ].join(" | ") +
      " |",
  );
}
const result =
  rounds +
  " complete games, " +
  decisions +
  " committed actions replayed, " +
  records.size +
  " pairings.";
lines.push(
  "",
  result,
  "",
  "Repetition counts compare side and board, so they can include legal passes or positions with different continuation rights. Wilson intervals are descriptive. Shared seeds and repeated lines are correlated.",
);
writeFileSync(resolve(root, "replay.md"), lines.join("\n") + "\n");
writeFileSync(
  resolve(root, "replay.json"),
  JSON.stringify({ tags, rounds, decisions, samples }, null, 2),
);
console.log(result);
