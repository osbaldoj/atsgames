import { Grove, tuning } from "./sim";
import assert from "node:assert/strict";
export function play(seed: number, style: number, cfg = tuning) {
  const g = new Grove(seed, seed % 5, seed % 3, undefined, cfg);
  for (let n = 0; n < 5; n++) g.enemy(0, n * 1.256, 4 + n * 0.55);
  let peak = 0,
    drafts = 0,
    warnings = 0;
  for (let f = 0; f < 60 * 300 && !g.over; f++) {
    if (g.choices.length) {
      drafts++;
      const picked = g.choices.findIndex((k) =>
        [0, 1, 2, 4, 5, 6, 7, 16].includes(k),
      );
      g.choose(Math.max(picked, 0));
    }
    const a = f / 75;
    if (g.warning) warnings++;
    if (style === 2 && g.rune) g.step(g.rune.x - g.x, g.rune.z - g.z);
    else
      g.step(
        Math.cos(a) * Math.min(style, 1),
        Math.sin(a) * Math.min(style, 1),
      );
    peak = Math.max(peak, g.foes.length);
    assert(g.foes.length <= 88 && Number.isFinite(g.hp));
  }
  return {
    seed,
    time: Math.floor(g.time),
    level: g.level,
    ko: g.ko,
    boss: g.bosses,
    hp: Math.floor(g.hp),
    peak,
    drafts,
    warnings,
    runes: g.runes,
  };
}
for (const cfg of [
  tuning,
  { speed: 5.8, friction: 11, grace: 0.65, damage: 12 },
  { speed: 7.5, friction: 25, grace: 1.1, damage: 8 },
])
  console.table(
    [0, 1, 2, 3, 4].flatMap((i) => [play(i, 0, cfg), play(i, 1, cfg)]),
  );
assert([0, 1, 2, 3, 4].some((seed) => play(seed, 1).boss === 3));
assert([0, 1, 2, 3, 4].every((seed) => play(seed, 0).boss < 3));
const hunters = [0, 1, 2, 3, 4].map((seed) => play(seed, 2));
console.table(hunters);
assert(
  hunters.some((h) => h.runes === 9 && h.boss === 3 && h.warnings >= 1437),
);
assert(hunters.every((h) => h.drafts <= 16));
