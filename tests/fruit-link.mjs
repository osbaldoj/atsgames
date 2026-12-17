import assert from "node:assert/strict";
import { client } from "./fruit-test-host.mjs";
const phone = client("phone"),
  web = client("web"),
  other = client("other");
const { code } = await phone({ pair: "open" });
assert.match(code, /^[A-Z2-9]{12}$/);
assert((await phone({ pair: "review", code })).wait);
await phone({ pair: "join", code }, 409);
const { match } = await web({ pair: "join", code });
await other({ pair: "review", code }, 409);
await other({ pair: "join", code }, 409);
await other({ pair: "confirm", code, match }, 409);
await phone({ pair: "confirm", code, match: "invalid" }, 409);
assert((await web({ pair: "finish", code })).wait);
const check = await phone({ pair: "review", code });
assert.equal(check.match, match);
assert.equal(check.best, 190246);
assert((await phone({ pair: "confirm", code, match })).linked);
await other({ pair: "finish", code }, 409);
assert.equal((await web({ pair: "join", code })).match, match);
assert((await web({ pair: "finish", code })).linked);
await other({ pair: "join", code }, 409);
const [a, b] = await Promise.all([
  phone({ board: "classic" }),
  web({ board: "classic" }),
]);
assert.deepEqual(a, b);
assert.equal(a.alias, "F1_es_0_0");
assert.equal(a.own.score, 212678);
assert.equal(a.rows.length, 2);
assert.deepEqual(
  a.rows.map((r) => r.rank),
  [1, 2],
);
assert.equal((await phone({ board: "weekly" })).own.score, 6700);
assert.equal((await web({ board: "daily" })).own.score, 310);
await web({ alias: "F1_fr_1_0" });
await web({
  board: "classic",
  runs: { classic: { score: 220012, lifetimeMerges: 3333 } },
});
const next = await phone({ board: "classic" });
assert.equal(next.alias, "F1_fr_1_0");
assert.equal(next.own.score, 220012);
console.log(
  "PASS two-device link, reject third party/replay, one-use sessions, max per board, iPhone alias, shared updates",
);
