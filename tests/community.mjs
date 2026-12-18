import { community } from "../worker/metrics/community.mjs";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
const db = new DatabaseSync(":memory:");
for (const file of ["001", "002", "002", "003", "004"])
  db.exec(readFileSync("worker/metrics/" + file + ".sql", "utf8"));
let allow = true;
const limiter = { limit: () => ({ success: allow }) };
const env = {
  DISCOVERY_LIMIT: limiter,
  VOTE_LIMIT: limiter,
  ASSETS: { fetch: () => Response.json({ snake: { version: "1.0" } }) },
  METRICS: {
    prepare(sql) {
      let args = [];
      const query = db.prepare(sql);
      return {
        bind(...p) {
          args = p;
          return this;
        },
        run: () => query.run(...args),
        first: () => query.get(...args),
        all: () => ({ results: query.all(...args) }),
      };
    },
  },
};
const url = "https://atsgames.com/games/";
function send(data, route = "ratings", headers = {}) {
  const body = JSON.stringify(data);
  return community(
    new Request(url + route, {
      method: "POST",
      body,
      headers: {
        "content-type": "application/json",
        "content-length": String(body.length),
        origin: "https://atsgames.com",
        ...headers,
      },
    }),
    env,
  );
}
const vote = {
  actor: "a".repeat(32),
  game: "snake",
  device: "mobile",
  stars: 2,
};
for (const change of [
  { game: "unknown" },
  { stars: 6 },
  { stars: 2.5 },
  { stars: 0 },
  { actor: "a" },
  { device: "raw" },
  { ip: "test" },
])
  assert.equal((await send({ ...vote, ...change })).status, 400);
assert.equal(
  (await send(vote, "ratings", { origin: "https://other.test" })).status,
  403,
);
assert.equal(
  (await send(vote, "ratings", { "user-agent": "playwright" })).status,
  403,
);
for (const stars of [2, 2, 5]) {
  const result = await (await send({ ...vote, stars })).json();
  assert.equal(result.count, 1);
  assert.equal(result.avg, stars);
}
await send({ ...vote, actor: "b".repeat(32) });
const scores = await (
  await community(new Request(url + "ratings"), env)
).json();
assert.deepEqual(scores.snake.bins, [0, 1, 0, 0, 1]);
assert.equal(scores.snake.avg, 3.5);
assert(!JSON.stringify(scores).includes(vote.actor));
const event = {
  game: "snake",
  device: "desktop",
  name: "click",
  n: 0,
  filtered: true,
  returning: false,
  source: "search",
};
for (let i = 0; i < 2; i++)
  assert.equal((await send(event, "discovery")).status, 204);
assert.equal(
  (await send({ ...event, q: "personal" }, "discovery")).status,
  400,
);
assert.equal((await send(event, "discovery", { "Sec-GPC": "1" })).status, 403);
assert.equal(db.prepare("select hits from discovery").get().hits, 2);
assert.equal(db.prepare("select hits from sh_discovery").get().hits, 2);
assert.equal(db.prepare("select count(*) n from sh_ratings").get().n, 2);
assert.equal(
  (await send({ ...event, name: "detail" }, "discovery")).status,
  204,
);
const fromX = { ...event, name: "referral_start", source: "x" };
for (const name of [
  "referral_start",
  "referral_surprise",
  "referral_landing",
]) {
  const game = name === "referral_landing" ? "" : event.game;
  assert.equal((await send({ ...fromX, name, game }, "discovery")).status, 204);
}
for (const invalid of [
  { source: "https://x.com/user" },
  { name: "start" },
  { game: "" },
])
  assert.equal((await send({ ...fromX, ...invalid }, "discovery")).status, 400);
assert.equal((await send(fromX, "discovery", { "Sec-GPC": "1" })).status, 403);
allow = false;
assert.equal((await send(vote)).status, 429);
console.log(
  "Community ratings, replacement, aggregates, discovery, privacy and rate limits passed",
);
