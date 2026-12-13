import assert from "node:assert/strict";
import { migrate, Session, periods, tier } from "../kit/profile";
const previous = {
  version: 1,
  volume: 0.24,
  language: "es",
  favorites: ["voxel-golf"],
  games: { "island-tycoon": { port: 1, wood: 22 } },
};
const p = migrate(JSON.stringify(previous), "en");
assert.equal(p.version, 2);
assert.deepEqual(p.games, previous.games);
assert.deepEqual(p.favorites, previous.favorites);
assert.equal(p.language, "es");
assert.equal(p.volume, 0.24);
assert.equal(migrate("corrupt", "es").xp, 0);
const events: string[] = [];
const now = Date.UTC(2026, 11, 7);
for (const id of ["a", "a", "b", "c", "d", "d"]) {
  const run = new Session(id, p, (name) => events.push(name));
  for (let i = 0; i < 20; i++) run.advance(1, now);
  run.finish(true, false);
}
assert.deepEqual(events, ["record", "daily", "first", "three", "weekly"]);
assert.equal(tier(p.xp), 2);
const before = p.xp;
const replay = new Session("a", p, (name) => events.push(name));
for (let i = 0; i < 900; i++) replay.advance(1, now);
assert.equal(p.xp - before, 8 * 5 + 65);
periods(p, now + 86400000);
assert.deepEqual(p.daily.ids, []);
assert.equal(p.weekly.ids.length, 4);
periods(p, now + 7 * 86400000);
assert.deepEqual(p.weekly.ids, []);
console.log("Migration, award caps, streaks, records and UTC rollovers passed");
const guest = migrate(
  JSON.stringify({
    version: 2,
    games: { bad: null, good: { best: 32, wrong: "NaN" } },
    options: { bad: "text" },
  }),
  "es",
);
assert.deepEqual(guest.games, { good: { best: 32 } });
assert.deepEqual(guest.options, {});
const idle = new Session("a", guest, () => {});
for (let i = 0; i < 600; i++) idle.advance(1, now, false);
idle.finish(true, true);
assert.equal(guest.xp, 0);
assert.equal(guest.played, 0);

const modes = migrate(null, "es");
for (const id of ["mini-grid", "number-grid"]) {
  const run = new Session(
    id,
    modes,
    () => {},
    () => "number-grid",
  );
  run.advance(21, now);
}
assert.equal(modes.daily.ids.length, 1);
assert.equal(modes.weekly.ids.length, 1);
