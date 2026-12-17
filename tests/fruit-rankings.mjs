import assert from "node:assert/strict";
import { rankings, route } from "../worker/fruit-rankings.mjs";
const origin = "https://atsgames.com";
let submissions = 0;
let stored,
  updates = 0,
  retry = false,
  lost = false;
const fake = async (url, options) => {
  if (url.includes("authentication/"))
    return Response.json({
      idToken: "internal",
      sessionToken: "private",
      userId: "player",
    });
  if (url.includes("social.services.api.unity.com")) {
    if (options.method === "POST") {
      stored = JSON.parse(options.body).name;
      updates++;
      if (lost) throw Error("Interrupted after commit");
    } else assert(url.endsWith("?autoGenerate=false"));
    return stored
      ? Response.json({ name: stored + "#12345" })
      : Response.json({ code: 33000 }, { status: 404 });
  }
  if (retry && url.includes("?limit=")) {
    retry = false;
    throw Error("Temporary failure");
  }
  const row = {
    score: options.method === "POST" ? 380 : 360,
    playerId: "player",
    rank: 0,
  };
  if (options.method === "POST") {
    assert.equal(JSON.parse(options.body).score, 380);
    submissions++;
  }
  const guests = stored
    ? [
        { ...row, rank: 1, playerId: "guest", playerName: "F1_ar_0_0#1234" },
        { ...row, rank: 2, playerId: "other", playerName: "unapproved#12345" },
      ]
    : [];
  return Response.json(
    url.includes("/players/") ? row : { results: [row, ...guests] },
  );
};
async function send(data, source = origin) {
  return rankings(
    new Request(origin + route, {
      headers: { "Content-Type": "application/json", Origin: source },
      method: "POST",
      body: JSON.stringify(data),
    }),
    {},
    fake,
  );
}
const day = Math.floor(Date.now() / 86400000),
  run = { day, drops: 23, score: 380, merges: 10 };
assert.equal(
  (await send({ board: "classic" }, "https://example.org")).status,
  403,
);
assert.equal((await send({ board: "wrong" })).status, 400);
let r = await send({
  board: "classic",
  runs: { classic: run, weekly: run, daily: { ...run, day: day - 1 } },
});
assert.equal(submissions, 2);
assert.match(r.headers.get("Set-Cookie"), /HttpOnly; Secure; SameSite=Strict/);
const body = await r.json();
assert.deepEqual(body.confirmed, { classic: 380, weekly: 380 });
assert.equal(body.own.rank, 1);
assert.deepEqual(body.rows, [body.own]);
assert(!JSON.stringify(body).match(/internal|private|player/));
await send({
  board: null,
  runs: {
    classic: { ...run, score: 1e8 },
    daily: { ...run, drops: 31 },
    weekly: { ...run, day: day - 7 },
  },
});
assert.equal(submissions, 2);
console.log(
  "PASS rankings relay · origin, limits, UTC, alias, numeric rank and cookie",
);

for (const alias of [
  null,
  "my name",
  "F1_fr_1_0#12345",
  "F1_es_0_16",
  "F1_zz_1_1",
  [],
  {},
]) {
  assert.equal((await send({ board: null, alias })).status, 400);
}
assert.equal(
  (await send({ board: null, alias: "F1_es_0_0", runs: { classic: run } }))
    .status,
  400,
);
assert.equal(updates, 0);
lost = true;
const verified = await (await send({ board: null, alias: "F1_es_0_0" })).json();
assert.equal(verified.name, "Fresa Lunar");
assert.equal(updates, 1);
retry = true;
const board = await (await send({ board: "classic" })).json();
assert.equal(retry, false);
assert.equal(board.name, verified.name);
assert.equal(board.own.name, verified.name);
assert.equal(board.rows[1].name, "تفاحة ذهبية");
assert(!JSON.stringify(board).match(/unapproved|#1234|guest|private|player/));
assert.equal(board.own.score, body.own.score);
assert.equal(submissions, 2);
console.log(
  "PASS allowlist, suffix isolation, interrupted update readback, retry and unchanged scores",
);

const historical = { score: 190246, lifetimeMerges: 3000 };
for (const runs of [
  { weekly: historical, daily: historical },
  { classic: { ...historical, day } },
  { classic: { ...historical, score: -10 } },
  { classic: { ...historical, score: 1e10 } },
  { classic: { ...historical, lifetimeMerges: 1 } },
]) {
  assert.deepEqual(
    (await (await send({ board: null, runs })).json()).confirmed,
    {},
  );
}
let maximum = 0,
  mutations = 0;
const simulator = async (url, opts) => {
  if (!url.includes("/leaderboards/")) return fake(url, opts);
  if (opts.method === "POST") {
    maximum = JSON.parse(opts.body).score;
    mutations++;
  }
  if (!maximum) return Response.json({ code: 27009 }, { status: 404 });
  const row = { score: maximum, playerId: "player", rank: 0 };
  return Response.json(url.includes("/players/") ? row : { results: [row] });
};
async function restore(classic) {
  const result = await rankings(
    new Request(origin + route, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ board: "classic", runs: { classic } }),
    }),
    {},
    simulator,
  );
  assert.equal(result.status, 200);
  const board = await result.json();
  assert.equal(board.own.score, board.confirmed.classic);
  return board;
}
assert.equal((await restore(historical)).own.score, 190246);
const rename = await (await send({ board: null, alias: "F1_es_1_0" })).json();
const updated = await restore({
  score: 212678,
  drops: 1700,
  merges: 1680,
  day,
});
assert.equal(updated.own.score, 212678);
assert.equal(updated.own.name, rename.name);
assert.equal((await restore(historical)).own.score, 212678);
assert.equal(mutations, 2);
console.log(
  "PASS historical-only restoration, stale backup protection, alias + higher record",
);
