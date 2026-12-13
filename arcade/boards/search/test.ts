import assert from "node:assert/strict";
import type { Rules } from "../../classics/table";
import { gameRules, decide, winner } from "./index";
import { type GameID, type Position } from "./games";
import { play } from "./engine";

const next = (id: GameID, s: Position, input: number[]) =>
  play(s, gameRules[id] as unknown as Rules<Position>, input);
const best = (id: GameID, s: Position) =>
  decide(id, s, 4, 123, 2000, 5500).moves;
// Independent minimax traversal through the production rules. It checks all
// legal boards, including ones perfect play would never allow the opponent to reach.
const cache = new Map<string, number>();
let evaluated = 0;
function verify(s: Position): number {
  const id = "three-in-row";
  const key = s.b.join(",");
  const known = cache.get(key);
  if (known !== undefined) return known;
  let result = winner(id, s) * s.turn;
  if (!s.end) {
    const outcomes = s.b.map((v, i) => (v ? -2 : -verify(next(id, s, [i]))));
    result = Math.max(...outcomes);
    const [i] = best(id, s);
    assert.equal(outcomes[i], result, "Perfect failed on " + key);
    evaluated++;
  }
  cache.set(key, result);
  return result;
}
assert.equal(verify(gameRules["three-in-row"].init(0)), 0);
assert.equal(cache.size, 5478);
assert.equal(evaluated, 4520);
console.log(
  "Perfect matches exact minimax at all 4520 continuing positions across 5478 legal boards.",
);

// Closing edge 37 immediately loses. The double-cross at 45 hands the
// other side two boxes but wins the board. Verify all 8! continuations
// independently of the engine's bitmask endgame solver.
{
  const id = "dots";
  let s: Position = gameRules[id].init(0);
  for (const i of [33, 31, 23, 3, 27, 5, 15, 29, 11, 21, 35, 39, 43, 47, 41, 1])
    s = next(id, s, [i]);
  const solve = (position: Position): number => {
    if (position.end) return winner(id, position);
    const results = position.b.flatMap((v, i) =>
      i % 2 && !v ? [solve(next(id, position, [i]))] : [],
    );
    return position.turn > 0 ? Math.max(...results) : Math.min(...results);
  };
  const answers = s.b.flatMap((v, i) =>
    i % 2 && !v && solve(next(id, s, [i])) === s.turn ? [i] : [],
  );
  assert.equal(next(id, s, [37]).turn, s.turn);
  assert(!answers.includes(37));
  assert.deepEqual(answers, [45]);
  assert.deepEqual(best(id, s), answers);
}
// The final double-box closure keeps the current turn. The side that
// received the last move still might not be the winning side.
{
  const s = gameRules.dots.init(0);
  for (const n of [1, 7, 15, 3, 11, 17]) s.b[n] = 1;
  assert.deepEqual(best("dots", s), [9]);
  const after = next("dots", s, [9]);
  assert.equal(after.b[8], 1);
  assert.equal(after.b[10], 1);
  assert.equal(after.turn, 1);
}
{
  const s = gameRules.draughts.init(0);
  s.b.fill(0);
  s.b[40] = s.b[46] = 1;
  s.b[33] = s.b[19] = -1;
  assert.deepEqual(best("draughts", s), [40, 26]);
  const chain = next("draughts", s, [40, 26]);
  assert.deepEqual(best("draughts", chain), [12]);
  assert.equal(winner("draughts", next("draughts", chain, [12])), 1);
  const crown = gameRules.draughts.init(0);
  crown.b.fill(0);
  crown.b[17] = 1;
  crown.b[10] = -1;
  crown.b[12] = -1;
  const king = next("draughts", crown, [17, 3]);
  assert.equal(king.b[3], 2);
  assert.equal(king.turn, -1);
}
{
  const s = gameRules.go.init(0);
  s.turn = -1;
  s.b[0] = 1;
  s.b[1] = -1;
  assert.deepEqual(best("go", s), [9]);
  const captured = next("go", s, [9]);
  assert.equal(captured.b[0], 0);
  const forbidden = s.b.slice();
  forbidden[0] = 0;
  forbidden[9] = -1;
  s.seen.push(forbidden.join(","));
  assert.notDeepEqual(best("go", s), [9]);
  const suicide = gameRules.go.init(0);
  suicide.b[1] = suicide.b[9] = 1;
  assert.equal(
    gameRules.go.play(suicide, 0, (a) => a),
    -1,
  );
  const pass = gameRules.go.init(0);
  pass.passes = 1;
  pass.turn = 1;
  assert.deepEqual(best("go", pass), [81]);
  assert.equal(winner("go", next("go", pass, [81])), 1);
}
{
  const s = gameRules.mill.init(0);
  for (const i of [0, 8, 3, 10]) gameRules.mill.play(s, i, (a) => a);
  assert.deepEqual(best("mill", s), [6]);
  const capture = next("mill", s, [6]);
  assert.equal(capture.turn, 1);
  assert([8, 10].includes(best("mill", capture)[0]));
  const flying = gameRules.mill.init(0);
  flying.remaining = 0;
  for (const i of [0, 8, 16]) flying.b[i] = 1;
  for (const i of [6, 12, 18]) flying.b[i] = -1;
  assert.equal(next("mill", flying, [0, 48]).b[48], 1);
}
{
  const s = gameRules.oware.init(0);
  s.b.fill(0);
  s.b[0] = 3;
  s.b[5] = 1;
  s.score = [22, 22];
  assert.deepEqual(best("oware", s), [5]);
  const nextBoard = next("oware", s, [5]);
  assert.equal(nextBoard.b[6], 1);
  assert.equal(nextBoard.score![0], 22);
}
{
  const s = gameRules.tafl.init(0);
  s.b.fill(0);
  s.turn = 1;
  s.b[1] = 2;
  s.b[48 - 7] = -1;
  const escape = next("tafl", s, best("tafl", s));
  assert.equal(winner("tafl", escape), 1);
  const attack = gameRules.tafl.init(0);
  attack.b.fill(0);
  attack.b[15] = -1;
  attack.b[16] = 2;
  attack.b[10] = -1;
  const taken = next("tafl", attack, best("tafl", attack));
  assert.equal(winner("tafl", taken), -1);
}
{
  const s = gameRules.halma.init(0);
  s.b.fill(0);
  s.b[0] = s.b[1] = s.b[2] = s.b[8] = s.b[16] = s.b[18] = 1;
  s.b[63] = -1;
  const win = next("halma", s, best("halma", s));
  assert.equal(winner("halma", win), 1);
}
{
  const s = gameRules.fanorona.init(0);
  for (const tap of [23, 22])
    assert.equal(
      gameRules.fanorona.play(s, tap, (a) => a),
      0,
    );
  const approach = next("fanorona", s, [101]);
  const withdraw = next("fanorona", s, [102]);
  assert.equal(approach.b[21], 0);
  assert.equal(approach.b[24], -1);
  assert.equal(withdraw.b[21], -1);
  assert.equal(withdraw.b[24], 0);
  const input = best("fanorona", s);
  assert.equal(input.length, 1);
  assert([101, 102].includes(input[0]));
  const after = next("fanorona", s, input);
  assert.equal(after.b[22], 1);
  for (const id of ["fanorona", "alquerque"] as const) {
    const start = gameRules[id].init(0);
    const option = best(id, start);
    assert.equal(option[1], id === "fanorona" ? 22 : 12);
    const second = next(id, start, option);
    // Alquerque opens with a non-capturing step to the central point.
    // Its reply, like Fanorona's opening, must capture.
    const capture =
      id === "alquerque" ? next(id, second, best(id, second)) : second;
    assert(capture.b.filter(Boolean).length < start.b.filter(Boolean).length);
  }
}
// Simulate preselected pieces, interrupted budgets and repeated requests
// without mutating the input or assuming that a committed action ends a turn.
for (const id of Object.keys(gameRules) as GameID[]) {
  const rules = gameRules[id] as unknown as Rules<Position>;
  let state = rules.init(42);
  for (let i = 0; i < 14 && !state.end; i++) {
    const snapshot = structuredClone(state);
    const act = decide(id, state, i % 5, i + 77, 1000, 340);
    assert.deepEqual(state, snapshot);
    assert.deepEqual(
      act.moves,
      decide(id, state, i % 5, i + 77, 1000, 340).moves,
    );
    assert(act.moves.length);
    next(id, state, decide(id, state, 2, 42, 0, 0).moves);
    if (act.moves.length > 1) {
      const selecting = structuredClone(state);
      assert.equal(
        rules.play(selecting, act.moves[0], (a) => a),
        0,
      );
      next(id, selecting, decide(id, selecting, 1, 42, 1000, 300).moves);
    }
    state = next(id, state, act.moves);
  }
}
console.log(
  "Ten game adapters passed tactical, partial turn, input immutability, seed and deadline tests.",
);
