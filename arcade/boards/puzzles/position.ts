import { init, position } from "../../classics/rules/chess";

// Endgame studies start from a diagram, with no inherited opening privileges.
export function studyPosition(turn: number, pieces: number[]) {
  const s = init();
  s.b.fill(0);
  s.rights = [];
  s.turn = turn;
  for (let i = 0; i < pieces.length; i += 2) s.b[pieces[i]] = pieces[i + 1];
  s.history = [position(s)];
  return s;
}
