import assert from "node:assert/strict";
import { Play as Castle } from "../castle-siege/game";
import { Play as Golf } from "../golf-resort/game";
import { Play as Ping } from "../table-tennis/game";
import { Play as Mahjong } from "../traditional-mahjong/game";
import {
  claims,
  counts,
  deck,
  discard,
  group,
  kong,
  pung,
  seats,
  wins,
} from "../traditional-mahjong/rules";
const setup = [1701, (a: string) => a, "#eeeeee"] as const;
const siege = new Castle(...setup);
siege.init();
for (const i of [
  17, 12, 16, 18, 11, 10, 21, 20, 23, 24, 25, 21, 16, 11, 12, 15, 13, 8, 18, 19,
  20, 23, 24, 25, 17, 12, 16, 15, 10, 5, 0, 20, 21,
]) {
  assert(!siege.over);
  siege.act(i);
}
assert(siege.won);
for (let i = 1; i <= 100; i++) {
  const a = new Golf(i, setup[1], setup[2]);
  a.init();
  for (let j = 0; j < 15 && !a.over; j++) {
    if (a.s.green < 80) a.act(2);
    if (a.s.holes < 18) a.act(0);
    if (a.s.team < 5) a.act(1);
    a.act(4);
  }
  assert(a.won);
}
const tennis = new Ping(...setup);
for (let frame = 0; frame < 60 * 600 && !tennis.over; frame++) {
  if (!tennis.shot) tennis.serve();
  // Return the ball on the edge of the paddle toward the open side.
  if (!tennis.outbound)
    tennis.touchX = tennis.to + (tennis.ai > 0 ? 0.235 : -0.235);
  tennis.step(1 / 60);
}
assert(tennis.won && tennis.round === 3);
assert.deepEqual(claims([0, 2, 3, 4], 1, false, true), []);
assert.deepEqual(claims([0, 2, 3, 4], 1, true, true), [0, 1]);
assert.deepEqual(claims([8, 10], 9, true, true), []);
assert.deepEqual(claims([33, 33, 33], 33, true, true), [kong + 33, pung + 33]);
assert.deepEqual(claims([33, 33, 33], 33, false, false), [pung + 33]);
assert(wins([0, 1, 2, 4, 5, 6, 9, 9, 9, 29, 29, 29, 31, 31]));
assert(!wins([7, 8, 9, 4, 5, 6, 9, 9, 9, 29, 29, 29, 31, 31]));
assert(wins([1, 1, 3, 3, 9, 9, 17, 17, 21, 21, 26, 26, 32, 32]));
assert(wins([1, 1], 4));
let playerWins = 0,
  calls = 0;
for (let seed = 1; seed <= 200; seed++) {
  assert(counts(deck(seed)).every((n) => n === 4));
  const g = new Mahjong(seed, setup[1], setup[2]);
  g.init();
  for (let t = 0; !g.over && t < 150; t++) {
    const visible = seats
      .flatMap((i) => g.hand(i).concat(g.meld(i).flatMap(group)))
      .concat(g.cards.slice(g.s.draw));
    if (g.waiting()) visible.push(g.s.last);
    assert(counts(visible).every((n) => n <= 4));
    if (g.waiting()) {
      assert(g.options(0).length > 0);
      calls++;
      g.act(seed % 2 ? 20 : 24);
    } else {
      const hand = g.hand(0);
      assert.equal(hand.length, 14 - 3 * g.meld(0).length);
      const index = hand.indexOf(discard(hand));
      g.act(index);
      g.act(index);
    }
  }
  assert(g.over);
  const result = g.s.done;
  if (result === 0) playerWins++;
  if (result < 4) assert(wins(g.hand(result), g.meld(result).length));
}
assert(playerWins > 0 && playerWins < 200 && calls > 0);
console.log(
  "Three valleys, 100 resort wins, full tennis tournament and 200 mahjong hands",
  { playerWins, calls },
);
