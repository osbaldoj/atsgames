import { mkdirSync, writeFileSync } from "node:fs";
import { catalog, profiles } from "../config";
import { type Rules } from "../../classics/table";
import { gameRules, decide } from "./index";
import { levelCount, type GameID, type Position } from "./games";
import { play } from "./engine";

// Recreate early, middle and later positions by playing out a cheap,
// deterministic practice game. Measure each policy with live CPU limits.
const output = "arcade-results/boards/search/benchmark";
mkdirSync(output, { recursive: true });
const header = [
  "# Decision benchmark",
  "",
  "Node runtime " +
    process.version +
    " on " +
    process.platform +
    " " +
    process.arch +
    ". Local search only. Positions come from one seeded line of legal play per game. Depth is measured in turns for alpha-beta and in placements or edges for the other policies.",
  "",
  "| Game | Level | Budget ms | Samples | Median ms | p95 ms | Max ms | Mean nodes | Depth range |",
  "|---|---:|---:|---:|---:|---:|---:|---:|---|",
];
const rows = [];
const round = (n: number) => Math.round(n * 1000) / 1000;
for (const id of Object.keys(gameRules) as GameID[]) {
  const rules = gameRules[id] as unknown as Rules<Position>;
  const path: Position[] = [];
  let s = rules.init(721562);
  while (!s.end && path.length < 400) {
    path.push(s);
    s = play(s, rules, decide(id, s, 1, 13 + path.length, 2000, 350).moves);
  }
  if (!s.end) throw Error("Did not finish benchmark line for " + id);
  const levels =
    catalog[id]?.levels ?? Array.from({ length: levelCount(id) }, (_, i) => i);
  if (levels.length !== levelCount(id))
    throw Error("Profile mismatch for " + id);
  for (const [level, profile] of levels.entries()) {
    const ms = profiles[profile].ms;
    const samples = [0, 0.2, 0.4, 0.65, 0.85].map((pct, i) => {
      const index = Math.floor(pct * path.length);
      const position = path[index];
      const start = performance.now();
      const decision = decide(id, position, level, 100 + i, ms);
      const elapsed = round(performance.now() - start);
      play(position, rules, decision.moves);
      return { index, elapsed, ...decision };
    });
    const times = samples.map((s) => s.elapsed).sort((a, b) => a - b);
    const depths = samples.map((s) => s.depth);
    const meanNodes = Math.round(
      samples.reduce((n, s) => n + s.nodes, 0) / samples.length,
    );
    const row = [
      id,
      level,
      ms,
      samples.length,
      times[Math.floor(times.length / 2)],
      times[Math.floor(times.length * 0.95)],
      times.at(-1),
      meanNodes,
      Math.min(...depths) + "–" + Math.max(...depths),
    ];
    header.push("| " + row.join(" | ") + " |");
    rows.push({ id, level, ms, samples });
    console.log(...row);
  }
}
writeFileSync(output + "/samples.json", JSON.stringify(rows, null, 2));
writeFileSync(output + "/summary.md", header.join("\n") + "\n");
