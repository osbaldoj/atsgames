import assert from "node:assert/strict";
import * as classic from "../rules/number-grid";
import * as mini from "../rules/mini-grid";
import { course, geometry } from "./logic";
import { clips, renderClip, sampleRate } from "./audio";
import { session } from "./session";
import { LEVEL, NOTES, HINT } from "../latin";

const en = (a: string) => a;
const storage = new Map<string, string>();
Object.defineProperty(globalThis, "localStorage", {
  value: {
    getItem: (key: string) => storage.get(key),
    setItem: (key: string, value: string) => storage.set(key, value),
    removeItem: (key: string) => storage.delete(key),
  },
  configurable: true,
});
for (const { rules, build } of [classic, mini]) {
  const length = rules.init(1).b.length,
    n = Math.sqrt(length);
  const g = geometry(n, n / 3);
  const seeds = new Set();
  for (const { seed, level } of course) {
    const s = rules.init(seed);
    rules.play(s, LEVEL + level, en);
    assert(!seeds.has(s.b.join("")));
    seeds.add(s.b.join(""));
    while (!s.end) {
      const step = g.explain(s, en);
      assert(!step.message.startsWith("Compare"));
      assert.match(
        step.message,
        new RegExp("\\b" + s.solution[step.at] + "\\b"),
      );
      rules.play(s, step.at, en);
      assert.equal(rules.play(s, length + s.solution[step.at], en), 1);
      s.steps++;
    }
    assert.deepEqual(s.b, s.solution);
  }
  const seed = 12345,
    key = "slot" + n;
  const { board, solution } = build(seed, 2),
    at = board.indexOf(0);
  // Pencil accepts even a digit already used in the same group. The user
  // decides when to check. A full board with a duplicate remains editable.
  const draft = session(rules, en, key, seed, 2);
  const conflict = g.peers[at].find((i) => board[i])!;
  const repeated = board[conflict];
  assert(repeated);
  draft.execute(NOTES);
  for (const digit of new Set([1, 4, repeated]))
    assert.equal(draft.execute(length + digit), 1);
  assert.equal(draft.state.b[at], 0);
  const marks = draft.state.marks[at];
  assert(marks & 1 && marks & 8);
  draft.execute(NOTES);
  assert.equal(draft.execute(length + repeated), 1);
  assert.equal(draft.state.pick, at);
  assert.equal(draft.state.marks[at], 0);
  assert(g.duplicates(draft.state.b).includes(conflict));
  assert(g.duplicates(draft.state.b).includes(at));
  draft.history(false);
  assert.equal(draft.state.marks[at], marks);
  assert.equal(draft.state.pick, at);
  draft.history(true);
  assert.equal(draft.state.pick, at);
  draft.save();
  assert.equal(JSON.parse(storage.get(key)!).committedMoves, draft.state.steps);
  assert.equal(session(rules, en, key, 0).state.pick, at);
  const old = board.findIndex((d, i) => i > at && !d);
  storage.set(
    key,
    JSON.stringify({ seed, log: [LEVEL + 2, length + 1, length + 2] }),
  );
  const legacy = session(rules, en, key, 0);
  assert.equal(legacy.state.b[at], 1);
  assert.equal(legacy.state.b[old], 2);
  legacy.save();
  assert.deepEqual(session(rules, en, key, 0).state.b, legacy.state.b);
  for (const i of g.cells)
    if (!draft.state.b[i]) {
      draft.execute(i);
      draft.execute(length + solution[i]);
    }
  assert(!draft.state.b.includes(0));
  assert(!draft.state.end);
  draft.save();
  const full = session(rules, en, key, 0);
  assert.deepEqual(full.state.b, draft.state.b);
  assert(!full.state.end);
  full.execute(at);
  assert.equal(full.execute(length + solution[at]), 1);
  assert(full.state.end);
  assert.equal(g.duplicates(full.state.b).length, 0);
  const log = [LEVEL + 2, at, NOTES, length + solution[at]];
  storage.set(key, JSON.stringify({ seed, log }));
  const run = session(rules, en, key, 0);
  assert.equal(run.state.marks[at], 1 << (solution[at] - 1));
  run.execute(NOTES);
  run.execute(HINT);
  run.history(false);
  run.save();
  const restored = session(rules, en, key, 0);
  assert.deepEqual(restored.state, run.state);
  assert(restored.assisted);
  run.history(true);
  run.save();
  assert.deepEqual(session(rules, en, key, 0).state, run.state);
  assert.equal(run.state.b[at], solution[at]);
  assert.equal(session(rules, en, key, 34, 1, true).state.seed, 34);
  storage.set(key, '{"seed":5,"log":[9999]}');
  assert.equal(session(rules, en, key, 18).state.seed, 18);
}
console.log(
  "24 distinct stages solved by single deductions, legacy notes, undo/redo, corrupt data and locked seeds OK",
);

// Keep tactile cues short, click-free at both ends and safe even at the voice cap.
for (const cue of Object.keys(clips) as (keyof typeof clips)[]) {
  const spec = clips[cue];
  const samples = renderClip(cue);
  assert.equal(samples.length, Math.ceil(spec.length * sampleRate));
  assert(samples[0] === 0 && samples.at(-1) === 0);
  let peak = 0;
  for (const v of samples) peak = Math.max(peak, Math.abs(v));
  assert(peak > 0 && peak < 0.05 && Math.abs(peak - spec.peak) < 1e-6, cue);
  if (spec.strokes) assert.notDeepEqual(samples, renderClip(cue, 1));
}
console.log("Sudoku audio clips, envelopes, peak limits and variations OK");
