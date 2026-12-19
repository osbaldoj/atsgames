import { audience } from "../worker/metrics/audience.mjs";
import { DatabaseSync } from "node:sqlite";
import { readFileSync } from "node:fs";
import assert from "node:assert/strict";
import { collect, popular } from "../worker/metrics/collector.mjs";
const db = new DatabaseSync(":memory:");
db.exec(readFileSync("worker/metrics/001.sql", "utf8"));
db.exec(readFileSync("worker/metrics/003.sql", "utf8"));
for (const file of ["002", "004", "004", "005", "005"])
  db.exec(readFileSync("worker/metrics/" + file + ".sql", "utf8"));
const limit = { limit: async () => ({ success: true }) };
const env = {
  METRICS: {
    batch(statements) {
      return statements.map((s) => s.run());
    },
    prepare(sql) {
      return {
        bind(...args) {
          return {
            run() {
              return { meta: db.prepare(sql).run(...args) };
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
  AUDIENCE_LIMIT: limit,
  AUDIENCE_MARKETS: ["SG"],
  ASSETS: {
    fetch: () =>
      Response.json({
        snake: { version: "1" },
        "fruit-merge": { version: "1" },
      }),
  },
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
  const response = await collect(req, env);
  if (response.status === 204) {
    const stored = db
      .prepare("SELECT revision FROM plays WHERE run=?")
      .get(changes.run ?? sample.run);
    if (!stored || stored.revision > (changes.revision ?? sample.revision))
      assert.equal(response.headers.get("X-ATS-Recorded"), "0");
  }
  return response.status;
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

const url = "https://atsgames.com/games/audience";
async function basic(data, country = "SG", extra = {}) {
  const body = JSON.stringify(data);
  const req = new Request(
    url,
    data
      ? {
          method: "POST",
          body,
          headers: {
            "Content-Length": String(body.length),
            "Content-Type": "application/json",
            Origin: new URL(url).origin,
            "User-Agent": "iPhone Mobile",
            ...extra,
          },
        }
      : {},
  );
  req.cf = { country };
  return audience(req, env);
}
const start = { game: "snake", kind: "start", seconds: 0 };
assert.deepEqual(await (await basic()).json(), { automatic: true });
assert.deepEqual(await (await basic(null, "XX")).json(), { automatic: false });
assert.equal((await basic(start, "XX")).status, 403);
for (const headers of [
  { DNT: "1" },
  { "Sec-GPC": "1" },
  { Origin: "https://example.org" },
  { "User-Agent": "bot" },
])
  assert.equal((await basic(start, "SG", headers)).status, 403);
for (const changes of [
  { actor: "x" },
  { run: "y" },
  { kind: "score" },
  { game: "unknown" },
  { seconds: 1 },
  { kind: "exit", seconds: -1 },
  { kind: "time", seconds: 0 },
  { duration: 0 },
  { kind: "time", seconds: 1, duration: 1 },
  { kind: "end", seconds: 5, duration: 4 },
  { kind: "exit", duration: 86401 },
  { kind: "exit", duration: 1.5 },
  { kind: "exit", duration: 1, actor: "x" },
])
  assert.equal((await basic({ ...start, ...changes })).status, 400);
const read = () => db.prepare("SELECT * FROM audience_daily").all();
assert.equal((await basic(start)).headers.get("X-ATS-Recorded"), "0");
assert.deepEqual(read(), []);
db.exec("UPDATE settings SET value='1'");
for (const [kind, seconds] of [
  ["start", 0],
  ["time", 21],
  ["end", 3],
  ["start", 0],
  ["exit", 5],
]) {
  const response = await basic({ ...start, kind, seconds });
  assert.equal(response.status, 204);
  assert.equal(response.headers.get("X-ATS-Recorded"), "1");
}
assert.equal(read().length, 1);
const sh = db.prepare("SELECT * FROM sh_audience_daily").get();
assert.equal(sh.seconds, 29);
assert.equal(sh.starts, 2);
assert.equal(
  db.prepare("SELECT count(*) n FROM sh_plays").get().n,
  db.prepare("SELECT count(*) n FROM plays").get().n,
);
const consent = { "X-ATS-Totals": "opt-in" };
for (const kind of ["effective", "replay", "engaged", "early"]) {
  assert.equal((await basic({ ...start, kind }, "XX", consent)).status, 204);
  assert.equal(
    (await basic({ ...start, kind }, "XX", { ...consent, DNT: "1" })).status,
    403,
  );
  assert.equal(
    (await basic({ ...start, kind }, "XX", { ...consent, "Sec-GPC": "1" }))
      .status,
    403,
  );
}
assert.equal(db.prepare("SELECT sum(hits) n FROM sh_marks").get().n, 4);
const [{ day, ...total }] = read();
assert.deepEqual(total, {
  game: "snake",
  device: "mobile",
  starts: 2,
  ends: 1,
  exits: 1,
  seconds: 29,
});
console.log(
  "Daily aggregate schema, regional policy, privacy preferences, stop switch and totals passed",
);
const fruit = { ...start, game: "fruit-merge" };
assert.equal((await basic(fruit, "CN")).status, 403);
for (const row of [fruit, { ...fruit, kind: "time", seconds: 35 }]) {
  const response = await basic(row, "CN", consent);
  assert.equal(response.headers.get("X-ATS-Recorded"), "1");
}
for (const table of ["audience_daily", "sh_audience_daily"]) {
  const row = db
    .prepare("SELECT * FROM " + table + " WHERE game='fruit-merge'")
    .get();
  assert.equal(row.starts, 1);
  assert.equal(row.seconds, 35);
  assert.equal(row.device, "mobile");
}
const times = () =>
  db.prepare("SELECT * FROM round_times ORDER BY lower_seconds").all();
assert.equal(times().length, 0);
const end = { ...fruit, kind: "end", seconds: 2, duration: 37 };
db.exec("UPDATE settings SET value='0' WHERE key='enabled'");
assert.equal((await basic(end)).headers.get("X-ATS-Recorded"), "0");
assert.equal(times().length, 0);
db.exec("UPDATE settings SET value='1' WHERE key='enabled'");
assert.equal((await basic(end, "CN", consent)).status, 204);
assert.equal(
  db
    .prepare("SELECT seconds FROM audience_daily WHERE game='fruit-merge'")
    .get().seconds,
  37,
);
for (const duration of [
  0, 59, 60, 299, 300, 599, 600, 1799, 1800, 3599, 3600, 43200,
]) {
  assert.equal(
    (await basic({ ...fruit, kind: "exit", duration, seconds: 0 })).status,
    204,
  );
}
assert.deepEqual(
  times()
    .filter((x) => x.outcome === "exit")
    .map((x) => [x.lower_seconds, x.rounds, x.total_seconds]),
  [
    [0, 2, 59],
    [60, 2, 359],
    [300, 2, 899],
    [600, 2, 2399],
    [1800, 2, 5399],
    [3600, 2, 46800],
  ],
);
assert.equal(times().find((x) => x.outcome === "end").total_seconds, 37);
console.log(
  "Confirmed active durations, separate daily deltas, privacy and all boundaries passed",
);
