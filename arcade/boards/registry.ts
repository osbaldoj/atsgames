import { gameRules, winner as boardWinner } from "./search/games";
import { rules as backgammon, newMatch } from "../classics/rules/backgammon";
import { winner as gammonWinner } from "./backgammon";
import { rules as chess } from "../classics/rules/chess";
import type { Rule, Position } from "./match";
export const games: Record<string, Rule> = { chess, ...gameRules, backgammon };
export function newBoard(
  id: string,
  classic = false,
): (seed: number) => Position {
  return id === "backgammon" && !classic ? newMatch : games[id].init;
}
export function winner(id: string, s: Position) {
  if (s.tie) return 0;
  return id === "backgammon"
    ? gammonWinner(s as ReturnType<typeof newMatch>)
    : boardWinner(id, s);
}
