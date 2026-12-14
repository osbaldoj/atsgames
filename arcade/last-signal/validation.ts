import assert from "node:assert/strict";
import { campaign } from "./campaign";
import { createHash } from "node:crypto";
import { procedural } from "./generator";
import { compile, simulate, type Puzzle, type BoardData } from "./optics";
import { closest, count, solve } from "./solver";
import { chapters, total, span } from "./chapters";
import { Journey, parseCustom, link } from "./session";
// Pin v1 content and route certificates independently of the running generator.
const fingerprint = (boards: Puzzle[]) =>
  createHash("sha256").update(JSON.stringify(boards)).digest("hex");
assert.equal(
  fingerprint(Array.from({ length: total }, (_, i) => campaign(i))),
  "7975b7518fbd9966e778ff6963590576afee8a1f937a27bbbfad20ac2f404dbd",
);
assert.equal(
  fingerprint(chapters.map((_, i) => procedural(12345, i % 6, (i % 3) + 5, i))),
  "e55a609f8fec9a3eacd71a838e490b4c2349f67bf4e6f55f97baa0b2a34c82c5",
);
let states = 0,
  turns = 0;
const shapes = new Set<string>(),
  times: number[] = [];
function check(p: Puzzle) {
  const c = compile(p),
    pairs = new Set(c.bits.values()),
    initial = p.initial;
  const ids = [...p.nodes.map(([i]) => i), ...p.parts.map((a) => a.cell)];
  assert.equal(new Set(ids).size, ids.length);
  assert(ids.every((i) => i >= 0 && i < p.n * p.n));
  assert(!simulate(c, initial).hit);
  assert(pairs.size <= 10);
  let best = Infinity;
  for (let i = 0; i < 2 ** pairs.size; i++) {
    const res = simulate(c, i);
    assert(res.events <= p.n * p.n * 32);
    assert(res.length > 0);
    for (const beam of res.beams) {
      const [a, b] = beam.vertices;
      assert(b.distance > a.distance && (beam.remaining ?? 0) >= 0);
      assert(a.x === b.x || a.y === b.y);
    }
    assert.equal(
      res.hit,
      p.solutions.some((s) => (i & s.mask) === s.bits),
    );
    if (res.hit) best = Math.min(best, count(i ^ initial));
    states++;
  }
  assert.equal(best, p.par);
  let mask = initial;
  for (let i = best; i > 0; i--) {
    const { changes, distance } = closest(p.solutions, mask);
    assert.equal(distance, i);
    mask ^= changes & -changes;
  }
  assert(simulate(c, mask).hit);
}
for (let i = 0; i < total; i++) {
  const p = campaign(i);
  check(p);
  shapes.add(JSON.stringify([p.sources, p.targets, p.nodes, p.parts]));
  turns += p.par;
  assert.deepEqual(p, campaign(i));
  if (i % span === span - 1) {
    const set = Array.from({ length: span }, (_, j) =>
      campaign(i - span + 1 + j),
    );
    console.log(
      chapters[p.theme][0],
      set.map((a) => a.par).join(" "),
      Math.min(...set.map((a) => a.rating)),
      Math.max(...set.map((a) => a.rating)),
    );
  }
}
assert.equal(shapes.size, total);
console.log({ turns, states });
const draws = 1080;
for (let i = 0; i < draws; i++) {
  const theme = i % 12,
    difficulty = Math.floor(i / 12) % 6,
    size = 5 + (Math.floor(i / 72) % 3),
    seed = Math.imul(213791, i + 1) >>> 0;
  const start = performance.now();
  const p = procedural(seed, difficulty, size, theme);
  times.push(performance.now() - start);
  assert.equal(p.n, size);
  assert.equal(p.seed, seed);
  assert.equal(p.theme, theme);
  const params = { seed, difficulty, size, theme };
  assert.deepEqual(parseCustom(link(params)), params);
  assert.deepEqual(p, procedural(seed, difficulty, size, theme));
  check(p);
}
times.sort((a, b) => a - b);
console.log({
  draws,
  states,
  p95: times[Math.floor(0.95 * draws)],
  max: times.at(-1),
});
const fixture: BoardData = {
  theme: 0,
  n: 5,
  initial: 0,
  sources: [{ row: 0, color: 1 }],
  targets: [{ row: 0, color: 1 }],
  links: [],
  parts: [],
  nodes: [],
};
function run(parts: BoardData["parts"], power = Infinity) {
  return simulate(
    compile({ ...fixture, parts, sources: [{ row: 0, color: 1, power }] }),
    0,
  );
}
assert(!run([{ kind: "gate", value: 0, cell: 1 }]).hit);
assert(!run([{ kind: "filter", value: 2, cell: 2 }]).hit);
assert(!run([{ kind: "diode", value: 2, cell: 2 }]).hit);
assert(!run([{ kind: "flip", value: 0, cell: 2 }]).hit);
assert(!run([{ kind: "sync", value: 0, cell: 2 }]).hit);
assert(!run([{ kind: "mix", value: 0, cell: 2 }]).hit);
assert(!run([{ kind: "prism", value: 1, cell: 2 }]).hit);
assert(!run([{ kind: "stop", value: 0, cell: 2 }]).hit);
assert(run([{ kind: "amp", cell: 1, value: 0 }], 4).hit);
assert(!run([{ kind: "amp", cell: 1, value: 0 }], 3).hit);
assert(run([{ kind: "battery", cell: 1, value: 3 }], 2).hit);
assert(!run([{ kind: "battery", cell: 1, value: 3 }], 1).hit);
const loop = [
  { kind: "portal" as const, value: 3, cell: 0 },
  { kind: "portal" as const, value: 0, cell: 3 },
  { kind: "amp" as const, value: 0, cell: 2 },
];
const circuit = compile({
  ...fixture,
  parts: loop,
  sources: [
    { row: 0, color: 1 },
    { row: 1, color: 1 },
  ],
  targets: [{ row: 2, color: 1 }],
});
assert.equal(solve(circuit).length, 0);
assert(
  !run([
    { kind: "gate", cell: 1, value: 0 },
    { kind: "switch", cell: 2, value: 0 },
  ]).hit,
);
const journey = new Journey(1);
journey.begin("infinite");
const p = journey.puzzle();
journey.checkpoint(p, p.initial ^ 1, 1, 2, 1);
const fresh = new Journey(2, { ...journey.data });
fresh.begin("infinite");
assert.deepEqual(fresh.puzzle(), p);
assert.equal(fresh.restore(p)?.mask, p.initial ^ 1);
