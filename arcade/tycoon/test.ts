import assert from "node:assert/strict";
import { voyages, trade, unpack, legs, sail, bestKey, logKey } from "./voyages";
for (const v of voyages) {
  const wins: number[] = [],
    losses: number[] = [];
  function play(code: number, stock: number[], used: number[]) {
    const r = unpack(v, code);
    assert.deepEqual(r.cargo, stock);
    assert.deepEqual(r.path, used);
    let valid = 0;
    v.stops.forEach((s, i) => {
      const cargo = s.map((a, k) => a + stock[k]);
      const move = sail(v, { [logKey(v)]: code }, i);
      if (used.includes(i) || used.length === legs || Math.min(...cargo) < 0) {
        assert(!move);
        return;
      }
      valid++;
      assert(move);
      assert.equal(
        sail(v, { [logKey(v)]: code, [bestKey(v)]: v.goal }, i)?.prize,
        0,
      );
      assert.equal(move.prize, move.won ? v.prize : 0);
      play(move.code, cargo, [...used, i]);
    });
    assert.equal(r.done, valid === 0);
    if (r.done) (r.won ? wins : losses).push(code);
  }
  play(0, v.cargo, []);
  console.log(v.name[0], wins, losses.length);
  assert(wins.length && losses.length);
  assert.deepEqual(unpack(v, 99999), unpack(v));
  assert(!trade(v.cargo, undefined));
}
