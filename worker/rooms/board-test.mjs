import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
const base = process.env.BASE || "http://127.0.0.1:8819";
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname))
  throw Error("Use local preview only");
const path = base + "/games/board-rooms/";
const keys = Array.from({ length: 3 }, () => randomBytes(24).toString("hex"));
async function send(
  game,
  code,
  who,
  op,
  data = {},
  expected = 200,
  origin = base,
) {
  const res = await fetch(path + game + "/" + code, {
    method: "POST",
    headers: { "Content-Type": "application/json", Origin: origin },
    body: JSON.stringify({ key: keys[who], op, ...data }),
  });
  const raw = await res.text();
  assert.equal(res.status, expected, op + " " + raw.slice(0, 130));
  assert(keys.every((key) => !raw.includes(key)));
  const result = JSON.parse(raw);
  assert(!result.position?.seed && !result.keys);
  return result;
}
assert.equal((await fetch(path + "chess/new")).status, 403);
await send("chess", "new", 0, "create", { long: "abc".repeat(1024) }, 413);
await send("chess", "new", 0, "create", { key: "bad" }, 403);
const create = { side: 1, name: "Host", control: "move-12" };
await send("chess", "new", 0, "create", create, 403, "https://invalid.example");
await send("chess", "new", 0, "create", { ...create, control: "unknown" }, 400);
const { code } = await send("chess", "new", 0, "create", create);
const first = await send("chess", code, 1, "join", { name: "Other" });
assert.deepEqual(first.names, ["Host", "Other"]);
await send("chess", code, 2, "join", {}, 403);
await send("chess", code, 2, "status", {}, 403);
const msg = (who, op, version, fields = {}, status = 200) =>
  send("chess", code, who, op, { version, ...fields }, status);
const hostReady = await msg(0, "ready", first.version);
let room = await msg(1, "ready", hostReady.version);
assert.equal(room.deadline - room.now, 12 * 3600000);
assert.equal(room.phase, "playing");
for (const taps of [
  [],
  [61, 64],
  [53],
  [53, 45, 12, 28],
  [0, 1],
  [2900, 0],
  [0, -3],
  [0.5, 9],
  ["53", 45],
])
  await msg(0, "play", room.version, { taps }, 422);
await msg(1, "play", room.version, { taps: [12, 28] }, 409);
const rev = room.version;
const firstMove = await msg(0, "play", rev, { taps: [53, 45] });
assert.equal(firstMove.log[0].text, "f3");
await msg(0, "play", rev, { taps: [53, 45] }, 409);
room = await send("chess", code, 1, "status");
assert.deepEqual(room.log, firstMove.log);
for (const [who, taps] of [
  [1, [12, 28]],
  [0, [54, 38]],
  [1, [3, 39]],
])
  room = await msg(who, "play", room.version, { taps });
assert.equal(room.phase, "finished");
assert.equal(room.log.at(-1).text, "Qh4#");
assert.equal(room.winner, -1);
room = await msg(1, "ready", room.version);
room = await msg(0, "ready", room.version);
assert.equal(room.phase, "playing");
assert.equal(room.me, -1);
assert.equal(room.round, 2);
assert.equal(room.results.length, 1);
assert.equal(room.log.length, 0);
assert.deepEqual(room.names, ["Other", "Host"]);
room = await msg(1, "draw", room.version);
await msg(1, "accept", room.version, {}, 422);
room = await msg(0, "accept", room.version);
assert.equal(room.winner, 0);
assert.equal(room.results.length, 2);
room = await msg(1, "ready", room.version);
room = await msg(0, "ready", room.version);
room = await msg(0, "resign", room.version);
assert.equal(room.winner, -1);
console.log(
  "Chess lobby, privacy, stale and invalid actions, Fool's mate, reload, rematch, draw and resignation passed",
);
