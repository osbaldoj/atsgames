import { random } from "../../classics/table";
import { levelCount, type GameID, type Position } from "./games";
import { Budget, search, type Decision, type Policy } from "./engine";
import { strategies } from "./strategy";
import { marks } from "./marks";
import { boxes, exactEdges } from "./boxes";
import { territory } from "./territory";
export { gameRules, winner } from "./games";

export function decide(
  id: string,
  s: Position,
  level: number,
  seed: number,
  ms: number,
  nodes?: number,
): Decision {
  if (s.end) return { moves: [], depth: 0, nodes: 0, score: 0 };
  const cap = levelCount(id) - 1;
  level = Math.min(cap, Math.max(0, level | 0));
  const rand = random(seed);
  const budget = new Budget(
    ms,
    nodes ??
      (id === "dots"
        ? 1 << exactEdges[level]
        : [350, 1800, 6000, 20000, 70000][level]),
  );
  switch (id as GameID) {
    case "three-in-row":
      return marks(s, level, rand, budget);
    case "dots":
      return boxes(s, level, rand, budget);
    case "go":
      return territory(
        s as Parameters<typeof territory>[0],
        level,
        rand,
        budget,
      );
    default: {
      const strategy = strategies[
        id as keyof typeof strategies
      ] as unknown as Policy<Position>;
      if (!strategy) throw Error("Unknown board: " + id);
      return search(strategy, s, level, rand, budget);
    }
  }
}
