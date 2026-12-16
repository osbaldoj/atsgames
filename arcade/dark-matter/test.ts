import assert from "node:assert/strict";
import { Play } from "./run";
import { tracks, beats, phrase, core, hz } from "./sequence";
import { encode, decode, unlocked, medals, total } from "./progress";
const en = (s: string) => s;
const make = (level = 0, seed = 1701) => new Play(seed, en, "#54eaff", level);
const tick = (p: Play) => {
  p.time += 1 / hz;
  p.step(1 / hz);
};
function solve(p: Play, record?: number[]) {
  p.key("boost");
  for (let frame = 0; !p.over && frame < 4200; frame++) {
    const n = p.current;
    if (n.k !== p.polarity && n.r <= core + 12) {
      p.key("boost");
      record?.push(frame);
    }
    tick(p);
  }
  assert(p.won);
  assert.equal(p.misses, 0);
  assert.equal(p.stars, 3);
}
const save: Record<string, number> = {};
let duration = 0;
for (let level = 1; level <= tracks.length; level++) {
  assert.equal(unlocked(save), level);
  const p = make(level),
    times: number[] = [];
  solve(p, times);
  assert(p.done === beats * tracks[level - 1].bars);
  duration += p.elapsed;
  const result = medals(p, save);
  Object.assign(save, result);
  assert.deepEqual(medals(p, save), result);
  assert.equal(total(save["dmStars" + level]), 3);
  const replay = make(level, 215);
  replay.key("boost");
  for (let f = 0; f < p.elapsed; f++) {
    if (times.includes(f)) replay.key("boost");
    tick(replay);
  }
  assert.deepEqual(replay.snapshot(), p.snapshot());
  console.log("sector", level, p.done, p.perfect, p.score, p.elapsed);
}
const patterns = new Set<string>(),
  raw = new Set<string>();
let minGap = 100,
  minWindow = 100;
for (let seed = 0; seed < 1000; seed++) {
  const seq = Array.from({ length: 16 }, (_, i) => phrase(seed, 0, i)).flat();
  patterns.add(seq.map((n) => n.k).join(""));
  raw.add(seq.map((n) => n.angle.toFixed(3)).join("/"));
  let last = 0,
    changes = 0;
  for (let i = 0; i < seq.length; i++) {
    const note = seq[i];
    minGap = Math.min(minGap, note.gap);
    minWindow = Math.min(minWindow, note.window);
    assert(note.lead > note.gap && note.gap > note.window);
    assert(note.gap >= 28 && note.window >= 9);
    if (note.k !== last) changes++;
    last = note.flip ? 1 - note.k : note.k;
    if (i % beats === beats - 1) {
      assert(changes >= 4);
      assert.equal(last, 0);
      changes = 0;
    }
  }
  const p = make(0, seed);
  p.key("boost");
  for (let f = 0; f < 510 + (seed % 440); f++) {
    if (p.current.k !== p.polarity && p.remaining === 8) p.key("boost");
    tick(p);
  }
  const r = decode(encode(p), 0, en)!;
  assert(r);
  for (let j = 0; j < 140; j++) {
    if (p.over) break;
    tick(p);
    tick(r);
  }
  assert.equal(encode(r), encode(p));
  assert.equal(r.over, p.over);
}
assert.equal(patterns.size, 1000);
assert.equal(raw.size, 1000);
const p = make(1);
p.key("boost");
p.key("boost");
for (let i = 0; i < 88; i++) tick(p);
assert.equal(p.health, 2);
while (!p.over && p.health === 2) {
  if (p.current.k !== p.polarity && p.remaining === 9) p.key("boost");
  tick(p);
}
assert.equal(p.health, 3);
assert.equal(p.last, "repair");
for (const x of [
  null,
  "{}",
  "[]",
  "1",
  encode(p).replace('"health":3', '"health":-1'),
  encode(p).replace('"remaining":', '"remaining":900'),
])
  assert(!decode(x, 1, en));
assert(!decode(encode(p), 0, en));
console.log(
  "12 sectors, 36 stars, 1000 seeds and reloads, repair and corrupt state OK",
  { duration: duration / hz, minGap, minWindow },
);
