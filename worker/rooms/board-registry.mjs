// Ensure the browser and the local authoritative Worker share legal actions.
// Run with 'node --import tsx worker/rooms/board-registry.mjs' and rooms:dev.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { games } from "../../arcade/boards/registry.ts";
import { endpoint } from "../../arcade/boards/online/protocol.ts";
const base = process.env.BASE || "http://127.0.0.1:8819";
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname))
  throw Error("Local preview only");
const en = (a) => a;
// Walk a maximum of three taps, trying commitments before selections.
function legal(rules, s, steps = [], depth = 2) {
  const options = [];
  for (const match of rules.view(s, en).matchAll(/data-move="(\d+)"/g)) {
    const n = Number(match[1]),
      next = structuredClone(s);
    const result = rules.play(next, n, en);
    if (result === 1) return [...steps, n];
    if (!result && steps.length + 1 < depth) options.push([next, n]);
  }
  for (const [child, n] of options) {
    const move = legal(rules, child, [...steps, n], depth);
    if (move) return move;
  }
}
for (const [id, rules] of Object.entries(games)) {
  const keys = Array.from({ length: 2 }, () => randomBytes(24).toString("hex"));
  let m;
  const post = async (who, op, fields = {}, expected = 200) => {
    const payload = { op, key: keys[who], version: m?.version, ...fields };
    const response = await fetch(
      base + endpoint + id + "/" + (m?.code ?? "new"),
      {
        method: "POST",
        headers: { "Content-Type": "application/json", Origin: base },
        body: JSON.stringify(payload),
      },
    );
    const result = await response.json();
    assert.equal(
      response.status,
      expected,
      id + " " + op + " " + JSON.stringify([result.error, fields]),
    );
    assert(!result.keys && !Object.hasOwn(result.position ?? {}, "seed"));
    return result;
  };
  m = await post(0, "create", { side: 1, control: "move-72" });
  m = await post(1, "join");
  m = await post(0, "ready");
  m = await post(1, "ready");
  assert.equal(m.phase, "playing");
  for (let n = 0; n < 12 && !m.position.end; n++) {
    const who = +(m.position.turn < 0);
    const state = structuredClone(m.position);
    if (Array.isArray(state.b))
      state.b = state.b.map((v) => (v === null ? NaN : v));
    const taps = legal(rules, state) ?? legal(rules, state, [], 3);
    assert(taps, id + " missing legal moves");
    await post(1 - who, "play", { taps }, 409);
    await post(who, "play", { taps: [9999] }, 422);
    const deadline = m.deadline;
    m = await post(who, "play", { taps });
    assert.deepEqual(m.log.at(-1).taps, taps, id);
    assert.equal(m.position.steps, n + 1, id);
    if (m.position.turn === state.turn && !m.position.end)
      assert.equal(m.deadline, deadline);
    const opponent = await post(1 - who, "status");
    assert.deepEqual(opponent.position, m.position);
    const tiny = await post(who, "status", { since: m.version });
    assert(tiny.unchanged && !tiny.position);
  }
  if (m.phase === "playing") m = await post(0, "resign");
  assert.equal(m.phase, "finished");
  console.log(id, m.log.length, "moves", m.reason);
}
