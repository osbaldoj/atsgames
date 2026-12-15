import assert from "node:assert/strict";
import { cycle, formation, sectors, tuning } from "./fleet";
import { Play, powers } from "./rules";
import { restore, snapshot } from "./storage";
function create(seed = 1701, rush = false, wave = 1) {
  const game = new Play(seed, (en) => en, "#7fe");
  game.begin(wave, rush);
  return game;
}
function tick(game: Play, n = 1) {
  for (let i = 0; i < n && !game.over; i++) {
    if (game.active) game.time += 1 / 60;
    game.step(1 / 60, 0);
  }
}
const layouts = new Set();
for (let seed = 1; seed <= 1000; seed++) {
  const wave = (seed % (cycle * 3)) + 1;
  const foes = formation(seed, wave, false);
  assert.deepEqual(foes, formation(seed, wave, false));
  assert(foes.length && foes.length <= 35);
  assert.equal(foes.length, new Set(foes.map((f) => f.x + ":" + f.y)).size);
  for (const f of foes) {
    assert(f.x >= 50 && f.x <= 310 && f.y < 200);
    assert(f.hp >= 1);
  }
  if (wave <= cycle && foes.length > 1)
    layouts.add(foes.map((f) => [f.x, f.y].join(",")).join("|"));
}
assert(layouts.size >= 12);
for (const rush of [false, true]) {
  for (let wave = 1; wave <= (rush ? sectors.length : cycle); wave++) {
    const g = create(1, rush, wave);
    g.key("boost");
    tick(g, 98);
    const resume = create(5, rush);
    const raw = JSON.stringify(snapshot(g));
    assert(restore(resume, raw));
    assert.equal(restore(create(1, !rush), raw), false);
    tick(g, 127);
    tick(resume, 127);
    assert.deepEqual(snapshot(resume), snapshot(g));
    const invalid = JSON.parse(raw);
    invalid.foes[0].kind = -1;
    assert(!restore(create(1, rush), JSON.stringify(invalid)));
  }
}
const run = create();
tick(run, 240);
assert(!run.active && !run.shots.length);
run.key("boost");
tick(run, 42);
const charge = run.charge;
run.key("boost");
assert.equal(run.charge, charge);
for (const kind of powers) {
  run.drops.push({ kind, x: run.x, y: tuning.playerY });
  tick(run);
}
assert(run.shield && run.split > 0 && run.charge === 0);
function incoming() {
  run.shots.push({ x: run.x, y: tuning.playerY - 2, vx: 0, vy: 110 });
  tick(run);
}
incoming();
assert(!run.shield);
assert.equal(run.life, tuning.life);
incoming();
assert.equal(run.life, tuning.life);
run.safe = 0;
incoming();
assert.equal(run.life, tuning.life - 1);
const breach = create();
breach.key("ok");
breach.drop = 220;
breach.shift = 24 * breach.dir;
tick(breach);
assert.equal(breach.life, 2);
assert(!breach.over);
const last = create(23, true, sectors.length);
last.active = true;
last.foes[0].hp = 1;
last.shots.push({ x: 180, y: 96, vy: -406, vx: 0 });
tick(last);
assert(last.cleared > 0 && !last.over);
const saved = create(0, true);
assert(restore(saved, JSON.stringify(snapshot(last))));
tick(saved, 120);
assert(saved.won && saved.over);
assert.equal(saved.score, last.score);
const defeated = create();
defeated.key("ok");
defeated.life = 1;
defeated.shots.push({ x: 180, y: tuning.playerY - 1, vx: 0, vy: 120 });
tick(defeated);
assert(defeated.over && !defeated.won);
console.log(
  "Space Invasion: 1000 formations, 20 stage restores, powers, breach, loss and boss victory OK",
);
