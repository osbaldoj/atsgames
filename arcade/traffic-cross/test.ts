import assert from "node:assert/strict";
import { Play } from "./game";
import { pilot } from "./pilot";
import {
  routes,
  tuning as cfg,
  available,
  stars,
  xAt,
  warning,
  offset,
} from "./city";
import { record, restore, selected, serialize, resumeExact } from "./storage";
const run = () => new Play(1701, (s) => s, "#ffce54");
const advance = (g: Play, n = cfg.hop) => {
  for (let i = 0; i < n; i++) g.step(1 / 60);
};
const saved: Record<string, number> = { best: 120 };
assert.equal(selected(saved), routes[0]);
assert.equal(selected({ crossRoute: 12 }), routes[0]);
assert.equal(selected({ crossRoute: 0 }), undefined);
let wins = 0;
for (const [i, r] of routes.entries()) {
  assert(available(saved, i));
  assert(!available(saved, i + 1));
  assert(r.lanes[0].kind === "park" && r.lanes.at(-1)?.kind === "park");
  assert(
    r.blocks.every(
      ([row, c]) => r.lanes[row].kind === "park" && c !== cfg.start,
    ),
  );
  assert(
    r.stamps.every(
      ([row, c]) =>
        c < cfg.columns && c >= 0 && row > 0 && row < r.lanes.length - 1,
    ),
  );
  for (let start = 0; start < 360; start += 30)
    for (const gap of [15, 18, 21]) {
      const { g } = pilot(r, start, gap);
      assert.equal(g.rating, 3);
      assert(g.won);
      assert.equal(g.column, r.goal);
      wins++;
      Object.assign(saved, record(g, saved));
    }
  const { g, inputs } = pilot(r, 0, 18, false);
  assert(inputs.every((a) => !a || a === "up" || a === "boost"));
  assert.equal(g.rating, 2);
  Object.assign(saved, record(g, saved));
  assert.equal(stars(saved, r.id), 3);
}
assert.equal(saved.best, 120);
const g = run();
g.pointer("start", 180, 320);
g.pointer("move", 40, 320);
g.pointer("end", 25, 320);
advance(g, 36);
assert.equal(g.column, cfg.start - 1);
assert.equal(g.row, 0);
g.pointer("start", 12, 13);
g.pointer("cancel", 0, 0);
g.pointer("end", 12, 13);
assert(!g.hop);
g.select(routes[0]);
g.key("up");
g.key("down");
advance(g, 18);
assert.equal(g.score, 20);
assert.equal(g.row, 0);
g.key("up");
advance(g);
assert.equal(g.score, 20);
const p = pilot(routes[0]);
g.select(routes[0]);
for (const a of p.inputs) {
  if (a) g.key(a);
  advance(g, 1);
  if (g.count === 1) break;
}
assert.equal(g.row, 3);
const data = record(g, saved),
  copy = run();
restore(copy, data);
assert.equal(copy.row, 3);
assert.equal(copy.count, 1);
assert.equal(copy.score, g.score);
copy.key("left");
advance(copy);
assert.equal(copy.score, g.score);
const lane = copy.lanes[4];
lane.phase = xAt(copy.column) - lane.speed * (copy.clock + cfg.hop / 60);
copy.key("up");
advance(copy);
assert.equal(copy.lives, 2);
advance(copy, cfg.respawn);
assert.equal(copy.row, 3);
assert.equal(copy.count, 1);
const raft = run();
raft.select(routes[3]);
raft.row = 4;
const water = raft.lanes[4];
water.phase = raft.x;
advance(raft, 30);
assert(Math.abs(raft.x - xAt(cfg.start) - water.speed * 0.5) < 0.001);
advance(raft, 220);
assert.equal(raft.lastFailure, "drift");
const train = run();
train.select(routes[6]);
const rail = train.lanes[3];
rail.phase = rail.spacing - rail.length / 2 - rail.speed;
assert(warning(rail, 0));
assert(!warning(rail, 3));
for (let seed = 0; seed < 32; seed++) {
  const a = run();
  a.seed = seed;
  a.select();
  assert.equal(a.lives, 1);
  const first = a.lanes[1],
    speed = first.speed;
  const before = offset(first, a.clock);
  a.key("up");
  advance(a);
  assert.equal(first.speed, speed);
  assert(
    Math.abs(
      (offset(first, a.clock) - before - (speed * cfg.hop) / 60) /
        first.spacing -
        Math.round(
          (offset(first, a.clock) - before - (speed * cfg.hop) / 60) /
            first.spacing,
        ),
    ) < 1e-6,
  );
  advance(a, 600);
  assert(a.over);
  assert(a.score === 0 || a.score === 20);
}
// A paused hop must preserve the queued action and the moving lane positions.
const paused = run();
paused.key("left");
advance(paused, 3);
paused.key("right");
const resumed = run();
const midHop = serialize(paused);
assert(resumeExact(resumed, midHop));
advance(paused, 18);
advance(resumed, 18);
assert.equal(serialize(paused), serialize(resumed));
for (const invalid of [
  "{",
  JSON.stringify({ ...JSON.parse(midHop), score: 456 }),
  JSON.stringify({ ...JSON.parse(midHop), hop: { ticks: -1 } }),
]) {
  const before = serialize(resumed);
  assert(!resumeExact(resumed, invalid));
  assert.equal(serialize(resumed), before);
}
// Shared challenges must replay the same pool even in late sections.
const challenge = run(),
  guest = run();
for (const legacy of [true, false]) {
  challenge.legacy = guest.legacy = legacy;
  challenge.select();
  guest.select();
  let expanded = false;
  for (let section = 0; section < 100; section++) {
    challenge.section = section;
    challenge.startBlock();
    challenge.score = challenge.meters * cfg.rowPoints;
    expanded ||= challenge.route.id > cfg.originalPool;
    assert(resumeExact(guest, serialize(challenge), true));
    assert.deepEqual(guest.lanes, challenge.lanes);
  }
  assert.equal(expanded, !legacy);
  guest.legacy = !legacy;
  assert(!resumeExact(guest, serialize(challenge), true));
}
console.log({
  wins,
  forwardOnly: routes.length,
  endless: 32,
  checks:
    "input, retreats, stamps, checkpoints, crashes, train warning, raft drift and records",
});
