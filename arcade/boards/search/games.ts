import { rules as draughts } from "../../classics/rules/draughts";
import { rules as marks } from "../../classics/rules/three-in-row";
import { rules as dots, centers } from "../../classics/rules/dots";
import { rules as go, area } from "../../classics/rules/go";
import { rules as mill } from "../../classics/rules/mill";
import { rules as oware } from "../../classics/rules/oware";
import { rules as halma } from "../../classics/rules/halma";
import { rules as tafl } from "../../classics/rules/tafl";
import { intersections } from "../../classics/rules/intersections";
import type { State } from "../../classics/table";

export const crossing = {
  alquerque: intersections(false),
  fanorona: intersections(true),
};
export const gameRules = {
  draughts,
  "three-in-row": marks,
  dots,
  go,
  mill,
  oware,
  halma,
  tafl,
  alquerque: crossing.alquerque.rules,
  fanorona: crossing.fanorona.rules,
};
export type GameID = keyof typeof gameRules;
export const levelCount = (id: string) =>
  id === "three-in-row" || id === "dots" ? 4 : 5;
export type Position = State & { b: number[]; score?: number[] };
// No string matching against localized text. Dots awards an extra turn, Go
// ends on passes and Oware may allocate the remaining seeds at termination.
export function winner(id: string, s: Position) {
  if (!s.end || s.tie) return 0;
  if (id === "dots")
    return Math.sign(centers.reduce((sum, i) => sum + s.b[i], 0));
  if (id === "go") {
    const [a, b] = area(s.b);
    return Math.sign(a - b);
  }
  if (id === "oware" && s.score) return Math.sign(s.score[0] - s.score[1]);
  return -s.turn;
}
