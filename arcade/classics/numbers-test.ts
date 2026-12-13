import assert from "node:assert/strict";
import { HINT, NOTES, LEVEL } from "./latin";
import * as classic from "./rules/number-grid";
import * as mini from "./rules/mini-grid";
import * as signs from "./rules/inequalities";
import * as binary from "./rules/binary-grid";
import * as sums from "./rules/sum-lines";
import { range } from "./table";
const en = (a: string) => a;
assert.equal(
  classic.build(12345).board.join(""),
  "720000600940650007305217409000705940002940308100008005210000576080070092000000834",
);
assert.equal(classic.solutions(Array(81).fill(1)), 0);
assert.equal(classic.solutions(Array(81).fill(0)), 2);
for (const seed of range(200)) {
  for (const { build, rules, solutions } of [classic, mini, signs]) {
    let previous = 0;
    for (const level of range(3)) {
      const { board, solution, pairs } = build(seed, level);
      const empty = board.filter((v) => !v).length;
      assert(empty > previous);
      previous = empty;
      assert.equal(solutions(board, pairs), 1);
      assert.equal(solutions(solution, pairs), 1);
      const s = rules.init(seed);
      rules.play(s, level + LEVEL, en);
      assert.deepEqual(s.b, board);
      const index = s.pick,
        digit = s.solution[index],
        move = board.length + digit;
      assert.equal(rules.play(s, board.findIndex(Boolean), en), -1);
      rules.play(s, NOTES, en);
      assert.equal(rules.play(s, move, en), 1);
      assert.equal(s.marks[index], 1 << (digit - 1));
      assert.equal(s.b[index], 0);
      rules.play(s, NOTES, en);
      rules.play(s, HINT, en);
      assert.equal(s.b[index], digit);
      assert.equal(s.marks[index], 0);
      for (let j = 1; j < empty; j++) {
        const result = rules.play(s, board.length + solution[s.pick], en);
        assert.equal(result, 1);
      }
      assert.deepEqual(s.b, solution);
      assert(s.end);
    }
  }
  const b = binary.rules.init(seed);
  assert.equal(binary.solutions(b.b), 1);
  for (const [i, v] of b.solution.entries())
    if (b.b[i] < 0) {
      for (let j = 0; j <= v; j++) assert.equal(binary.rules.play(b, i, en), 1);
    }
  assert(b.end);
  const s = sums.rules.init(seed);
  assert.equal(sums.solutions(s.values, s.targets), 1);
  for (const [i, v] of s.solution.entries())
    if (!v) assert.equal(sums.rules.play(s, i, en), 1);
  assert(s.end);
}
console.log(
  "2,200 unique puzzles completed across 200 seeds, notes, hints, levels and legacy 9×9 verified",
);
