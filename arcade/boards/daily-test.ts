import assert from "node:assert/strict";
import { decide, winner } from "./search";
import { play } from "./search/engine";
import { games } from "./registry";
import { boardTasks } from "../kit/daily";
import { decisionSeed } from "./config";
import { mkdirSync, writeFileSync } from "node:fs";
const output = "arcade-results/boards";
mkdirSync(output, { recursive: true });
for (const task of boardTasks(0)) {
  const id = task.id;
  for (const seed of task.seeds) {
    let line: number[][] | undefined;
    for (let n = 1; n <= 15 && !line; n++) {
      const rules = games[id],
        moves: number[][] = [];
      let s = rules.init(seed);
      const side = s.turn;
      for (let ply = 0; !s.end && ply < 500; ply++) {
        const rival = s.turn !== side;
        const choice = decide(
          id,
          s,
          rival ? 0 : 3,
          rival ? decisionSeed(seed, ply) : n + ply,
          2000,
          rival ? 350 : 3000,
        );
        s = play(s, rules, choice.moves);
        moves.push(choice.moves);
      }
      if (winner(id, s) === side) line = moves;
    }
    assert(line, id + " " + seed);
    console.log(id, seed, line.length);
    writeFileSync(
      output + "/daily-" + id + "-" + seed + ".json",
      JSON.stringify(line),
    );
  }
}
