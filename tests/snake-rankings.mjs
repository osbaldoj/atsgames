import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { snakeRankings, snakeRoute } from "../worker/snake-rankings.mjs";
import { Play, pack, version } from "../arcade/snake/rules.ts";
const db = new DatabaseSync(":memory:");
const schema = readFileSync("worker/snake-scores.sql", "utf8");
db.exec(schema);
db.exec(schema);
const env = {
  METRICS: {
    prepare(sql) {
      const s = db.prepare(sql);
      return {
        bind:
          (...args) =>
          () => ({ results: s.all(...args) }),
      };
    },
    batch: (tasks) => tasks.map((t) => t()),
  },
};
const origin = "https://test.invalid";
const post = (data, cookie = "", from = origin) =>
  snakeRankings(
    new Request(origin + snakeRoute, {
      method: "POST",
      headers: { origin: from, cookie, "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }),
    env,
  );
const ask = { mode: 0, version, consent: true };
const g = new Play(123);
while (!g.over) g.move(0);
const run = pack(g);
assert.equal((await post({ ...ask, consent: false, run })).status, 400);
assert.equal((await post(ask, "", "https://other.invalid")).status, 403);
for (const change of [
  { mode: 1 },
  { score: 9999 },
  { moves: "02" },
  { moves: run.moves.slice(1) },
  { v: 0 },
  { seed: -1 },
]) {
  assert.equal(
    (await post({ ...ask, run: { ...run, ...change } })).status,
    422,
  );
}
const get = await post(ask);
const cookie = get.headers.get("set-cookie").split(";")[0];
const player = await get.json();
assert.deepEqual(player.rows, []);
assert.equal(player.own, null);
const one = await (await post({ ...ask, run }, cookie)).json();
assert.equal(one.name, player.name);
assert.equal(one.rows[0].me, true);
assert.deepEqual(one.own, { score: 10, rank: 1 });
const equal = await (await post({ ...ask, run })).json();
assert.deepEqual(
  equal.rows.map((r) => r.rank),
  [1, 1],
);
assert.deepEqual(
  (await (await post({ ...ask, mode: 1 }, cookie)).json()).rows,
  [],
);
for (const mode of [5, 6]) {
  const h = new Play(1, mode);
  for (const d of h.board.route) h.move(d);
  const result = await (
    await post({ ...ask, mode, run: pack(h) }, cookie)
  ).json();
  assert.equal(result.own.score, h.score);
  assert.equal(result.rows.length, 1);
}
assert.equal(db.prepare("SELECT COUNT(*) n FROM snake_scores").get().n, 4);
db.close();
console.log(
  "Snake ranking consent, replay validation, tied positions and isolated boards OK",
);
