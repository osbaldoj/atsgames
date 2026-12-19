import assert from "node:assert/strict";
import { anonymousRound } from "../arcade/kit/audience.ts";

const output = [];
Object.defineProperty(globalThis, "navigator", {
  value: { onLine: true },
  configurable: true,
});
globalThis.fetch = async (url, options) => {
  assert.equal(url, "/games/audience");
  assert.equal(options.credentials, "omit");
  assert.equal(options.referrerPolicy, "no-referrer");
  const row = JSON.parse(options.body);
  assert.deepEqual(
    Object.keys(row).sort(),
    ["end", "exit"].includes(row.kind)
      ? ["duration", "game", "kind", "seconds"]
      : ["game", "kind", "seconds"],
  );
  output.push(row);
  return new Response(null, { status: 204 });
};
let active = 0;
const report = anonymousRound("fruit-merge", () => active);
report("game_start", false);
assert.equal(output.length, 0);
report("game_resume", true);
report("game_start", true);
for (active = 1; active <= 43200; active++) {
  navigator.onLine = active < 100 || active > 500;
  if (active % 5 === 0) report("fps", true);
  if (active % 121 === 0) {
    report("game_pause", true);
    report("game_pause", true);
    report("game_resume", true);
  }
}
active = 43200;
report("game_end", true);
report("game_abandoned", true);
report("game_exit", true);
assert.equal(output.filter((x) => x.kind === "start").length, 1);
assert.equal(output.filter((x) => x.kind === "end").length, 1);
assert.equal(output.at(-1).duration, 43200);
assert(output.at(-1).seconds < 20);
assert.equal(output.filter((x) => x.kind === "exit").length, 0);
assert.equal(
  output.reduce((n, row) => n + row.seconds, 0),
  43200,
);
for (const kind of ["effective", "engaged"])
  assert.equal(output.filter((x) => x.kind === kind).length, 1);
output.length = 0;
active = 0;
const repeat = anonymousRound("snake", () => active, true);
repeat("game_start", true);
active = 10;
repeat("fps", true);
navigator.onLine = false;
active = 12;
repeat("game_abandoned", true);
active = 1000;
navigator.onLine = true;
repeat("game_resume", true);
repeat("game_exit", true);
assert.deepEqual(
  output.map((x) => x.kind),
  ["start", "replay", "effective", "early", "exit"],
);
assert.equal(output.at(-1).seconds, 12);
assert.equal(output.at(-1).duration, 12);
console.log(
  "12 simulated hours, late policy, pauses, offline gap and terminal deduplication passed",
);

// A lost response can already represent a committed increment. Retry only
// a definite rejection, and only while the same permission is in force.
const drain = () => new Promise((resolve) => setImmediate(resolve));
for (const scenario of ["rate", "withdraw", "ambiguous", "blocked", "noop"]) {
  const timers = [];
  globalThis.window = { setTimeout: (fn) => timers.push(fn) };
  let attempts = 0,
    allowed = true;
  const receipts = [];
  globalThis.fetch = async () => {
    attempts++;
    if (scenario === "ambiguous") throw Error("connection lost");
    if (scenario === "blocked") return new Response(null, { status: 403 });
    if (scenario !== "noop" && attempts === 1)
      return new Response(null, { status: 429 });
    return new Response(null, {
      status: 204,
      headers: { "X-ATS-Recorded": scenario === "noop" ? "0" : "1" },
    });
  };
  const start = anonymousRound(
    "fruit-merge",
    () => 0,
    false,
    true,
    (s) => receipts.push(s),
    () => allowed,
  );
  start("game_start", true);
  await drain();
  if (scenario === "withdraw") allowed = false;
  timers.splice(0).forEach((fn) => fn());
  await drain();
  assert.equal(attempts, scenario === "rate" ? 2 : 1, scenario);
  assert.deepEqual(
    receipts,
    [
      scenario === "rate"
        ? "confirmed"
        : scenario === "blocked"
          ? "blocked"
          : "unknown",
    ],
    scenario,
  );
}
console.log(
  "Anonymous write receipt, bounded retry, withdrawal and ambiguous POST checks passed",
);
