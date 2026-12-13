// Local Durable Object semantics with a controlled monotonic wall clock.
import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { BoardRoom } from "./boards.mjs";
import { fromFen } from "../../arcade/boards/chess/notation.ts";
import {
  controls,
  day,
  inviteCode,
} from "../../arcade/boards/online/protocol.ts";

const wall = Date.now;
let now = wall();
Date.now = () => now;
const keys = [randomBytes(24).toString("hex"), randomBytes(24).toString("hex")];
async function create(control, id = "chess") {
  let data, deadline;
  const storage = {
    get: () => structuredClone(data),
    put: (_, m) => {
      data = structuredClone(m);
    },
    getAlarm: () => deadline,
    setAlarm: (t) => {
      deadline = t;
    },
    deleteAll: () => {
      data = undefined;
    },
  };
  const ctx = { storage, blockConcurrencyWhile: (fn) => fn() };
  const room = () => new BoardRoom(ctx); // Re-enter from persisted state after every request.
  const url = "https://private/" + id + "/" + inviteCode();
  async function post(who, op, extra = {}, status = 200) {
    const payload = { op, version: data?.version, key: keys[who], ...extra };
    const res = await room().fetch(
      new Request(url + (op === "create" ? "?new=1" : ""), {
        method: "POST",
        body: JSON.stringify(payload),
      }),
    );
    assert.equal(res.status, status, op);
    return res.json();
  }
  await post(0, "create", { side: 1, control });
  assert.equal(deadline - now, 30 * 60000);
  return {
    post,
    fixture: (fen) => {
      data.position = fromFen(fen);
    },
    alarm: () => room().alarm(),
    deadline: () => deadline,
  };
}
try {
  const abandoned = await create("open");
  now = abandoned.deadline();
  await abandoned.alarm();
  await abandoned.post(0, "status", {}, 410);
  for (const mode of ["resign", "time"]) {
    const { post, alarm, deadline, fixture } = await create("blitz");
    await post(1, "join");
    await post(0, "ready");
    await post(1, "ready");
    fixture("7k/8/6Q1/8/8/8/8/K7 w - - 0 1");
    if (mode === "time") {
      now = deadline();
      await alarm();
    } else await post(0, "resign");
    const result = await post(1, "status");
    assert.equal(result.reason, mode);
    assert.equal(result.winner, 0);
  }
  for (const c of controls) {
    const { post, alarm, deadline } = await create(c.id);
    await post(1, "join");
    await post(0, "ready");
    const match = await post(1, "ready");
    const expires = c.perMove || c.bank;
    assert.equal(deadline() - now, expires || day * 30);
    assert.equal(match.deadline, expires ? deadline() : 0);
    now += 18000;
    const moved = await post(0, "play", { taps: [52, 36] });
    assert.equal(moved.banks[0], c.bank ? c.bank - 18000 + c.increment : 0);
    assert.equal(deadline() - now, expires || day * 30);
    now += 17000;
    const reply = await post(1, "play", { taps: [12, 28] });
    assert.equal(deadline() - now, c.perMove || reply.banks[0] || day * 30);
    now = deadline();
    if (expires) {
      if (c.perMove) await alarm();
      else await post(0, "play", { taps: [51, 35] }, 409);
      const finished = await post(0, "status");
      assert.equal(finished.reason, "time");
      assert.equal(finished.winner, -1);
      assert.equal(deadline() - now, day * 7);
      now = deadline();
    }
    await alarm();
    await post(1, "status", {}, 410);
  }
  console.log(
    "All seven clocks, increments, deadline enforcement after reload, no-clock inactivity, abandoned lobby and finished room expiry passed.",
  );
} finally {
  Date.now = wall;
}
