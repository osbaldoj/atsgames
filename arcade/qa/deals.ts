// Generate candidate deals offline and prove them by playing the shipped rules.
// The client receives the seed only. A failed search says nothing about solvability.
import assert from "node:assert/strict";
import { patience, rank, suit } from "../classics/rules/patience";
const rules = patience("solitaire");
const stock = 2000,
  waste = 2001,
  base = 2100;
export function solve(seed: number) {
  const s = rules.init(seed);
  const log: number[] = [];
  const seen = new Set<string>();
  function play(...moves: number[]) {
    for (const tap of moves) {
      assert(rules.play(s, tap, (a) => a) >= 0);
      log.push(tap);
    }
  }
  while (!s.end && log.length < 480) {
    const state = JSON.stringify([s.draw, s.piles, s.waste, s.bases]);
    if (seen.has(state)) break;
    seen.add(state);
    const options: { from: number; to: number; priority: number }[] = [];
    function consider(from: number, v: number, top: boolean, expose: boolean) {
      if (top && rank(v) === s.bases[suit(v)].length + 1)
        options.push({
          from,
          to: base + suit(v),
          priority: expose ? 8 : rank(v) <= 2 ? 7 : 3,
        });
      if (!expose && from !== waste) return;
      s.piles.forEach((dst, col) => {
        if (col === Math.floor(from / 100)) return;
        const head = dst.at(-1);
        if (
          head
            ? rank(head) === rank(v) + 1 && suit(head) % 2 !== suit(v) % 2
            : rank(v) === 13
        )
          options.push({
            from,
            to: 100 * col + Math.max(0, dst.length - 1),
            priority: expose ? 6 : 2,
          });
      });
    }
    s.piles.forEach((pile, col) => {
      const i = pile.findIndex((v) => v > 0);
      if (i < 0) return;
      const last = pile.length - 1;
      consider(100 * col + i, pile[i], i === last, i > 0);
      if (i !== last) consider(100 * col + last, pile[last], true, false);
    });
    if (s.waste.length) consider(waste, s.waste.at(-1)!, true, false);
    const best = options.sort((a, b) => b.priority - a.priority)[0];
    if (best) play(best.from, best.to);
    else if (s.draw.length || s.waste.length) play(stock);
    else break;
  }
  if (s.end && s.bases.every((p) => p.length === 13)) return log;
}
