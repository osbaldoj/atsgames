import assert from "node:assert/strict";
import { rankings, route } from "../worker/fruit-rankings.mjs";
const origin = "https://atsgames.com";
let submissions = 0;
const fake = async (url, options) => {
  if (url.includes("authentication/"))
    return Response.json({
      idToken: "internal",
      sessionToken: "private",
      userId: "player",
    });
  const row = { score: 380, playerId: "player", rank: 0 };
  if (options.method === "POST") {
    assert.equal(JSON.parse(options.body).score, 380);
    submissions++;
  }
  return Response.json(url.includes("/players/") ? row : { results: [row] });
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
