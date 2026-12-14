import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { collect, popular } from "../worker/metrics/collector.mjs";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("worker/metrics/001.sql", "utf8"));
const limit = { limit: async () => ({ success: true }) };
const env = {
  METRICS: {
    prepare(sql) {
      return {
        bind(...args) {
          return {
            run() {
              db.prepare(sql).run(...args);
            },
          };
        },
        all() {
          return { results: db.prepare(sql).all() };
        },
      };
    },
  },
  ARCADE_LIMIT: limit,
  SITE_LIMIT: limit,
  ASSETS: { fetch: () => Response.json({ snake: { version: "1" } }) },
};
const sample = {
  actor: "b".repeat(32),
  game: "snake",
  run: "a".repeat(32),
  state: "start",
  revision: 1,
  device: "desktop",
  seconds: 0,
  load: 241,
  fps: 0,
  stars: 0,
  restart: 0,
};
async function send(changes = {}, headers = {}) {
  const body = JSON.stringify({ ...sample, ...changes });
  const req = new Request("https://atsgames.com/games/measure", {
    method: "POST",
    headers: {
      "Content-Length": String(body.length),
      "Content-Type": "application/json",
      Origin: "https://atsgames.com",
      ...headers,
    },
    body,
  });
  return (await collect(req, env)).status;
}
for (const changes of [
  { game: "missing" },
  { other: "x" },
  { actor: "abc" },
  { stars: 6 },
  { seconds: -1 },
  { device: "raw" },
])
  assert.equal(await send(changes), 400);
for (const headers of [
  { Origin: "https://example.com" },
  { "User-Agent": "HeadlessChrome" },
  { "Sec-GPC": "1" },
])
  assert.equal(await send({}, headers), 403);
assert.equal(await send(), 204);
assert.equal(
  await send({ state: "end", seconds: 60, stars: 4, revision: 3 }),
  204,
);
assert.equal(await send({ state: "start", seconds: 45, revision: 2 }), 204);
const rows = db.prepare("SELECT * FROM plays").all();
assert.equal(rows.length, 1);
assert.equal(rows[0].ended, 1);
assert.equal(rows[0].stars, 4);
assert.notEqual(rows[0].actor, sample.actor);
assert.deepEqual(await (await popular(env)).json(), []);
for (let i = 1; i < 10; i++)
  await send({
    run: i.toString().repeat(32),
    actor: i.toString().repeat(32),
    seconds: 6,
  });
assert.deepEqual(await (await popular(env)).json(), ["snake"]);
db.exec("UPDATE settings SET value='0'");
await send({ run: "f".repeat(32) });
assert.equal(db.prepare("SELECT count(*) n FROM plays").get().n, 10);
console.log(
  "Verified validation, privacy signals, deduplication, trend threshold and stop switch",
);
