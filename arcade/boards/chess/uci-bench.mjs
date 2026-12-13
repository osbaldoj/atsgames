// Local-only tournament using the real UI controllers. Serve JS and WASM
// from disk with browser MIME types and without cross-origin isolation.
import { createServer } from "node:http";
import { once } from "node:events";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { createHash } from "node:crypto";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { chromium, webkit } from "playwright";
const browserName = process.env.ENGINE || "chromium";
const rounds = Number(process.env.GAMES || 4),
  cap = Number(process.env.PLIES || 260);
const lower = (process.env.PAIRS || "4,5").split(",").map(Number);
const workers = Number(process.env.CONCURRENCY || 4);
const seed = Number(process.env.SEED || 479381);
const out = process.env.OUT || "arcade-results/boards/chess";
assert(["chromium", "webkit"].includes(browserName));
assert(Number.isInteger(rounds) && rounds >= 2 && !(rounds % 2));
assert(Number.isInteger(workers) && workers >= 1 && workers <= 8);
assert(Number.isInteger(cap) && cap >= 1 && cap <= 1000);
assert(lower.every((n) => [4, 5].includes(n)));
mkdirSync(out, { recursive: true });
const games = [];
const openings = [
  "",
  "1. e4 e5 2. Nf3 Nc6 3. Bb5",
  "1. d4 d5 2. c4 e6",
  "1. c4 e5",
  "1. e4 c5 2. Nf3 d6",
  "1. d4 Nf6 2. c4 g6 3. Nc3 Bg7",
  "1. Nf3 d5",
  "1. e4 c6 2. d4 d5",
  "1. d4 d5 2. Bf4",
  "1. e4 e6 2. d4 d5 3. e5",
  "1. g3 d5 2. Bg2 e5",
  "1. c4 c5 2. Nc3 Nc6",
  "1. e4 e5 2. Nf3 Nc6 3. Bc4 Bc5",
  "1. e4 d5 2. exd5 Qxd5",
  "1. d4 Nf6 2. c4 e6 3. Nc3 Bb4",
  "1. b3 e5 2. Bb2 Nc6",
  "1. e4 c5 2. Nc3 d6",
  "1. d4 f5",
  "1. c4 Nf6 2. Nc3 e6 3. e4",
  "1. e4 e5 2. Nf3 Nf6 3. Nxe5 d6",
];
for (let n = 0; n < rounds; n++)
  for (const first of lower) {
    const pair = Math.floor(n / 2);
    games.push({
      first,
      white: first + (n % 2),
      black: first + 1 - (n % 2),
      opening: openings[pair % openings.length],
      seed: (seed + pair) >>> 0,
      cap,
    });
  }
const opts = {
  bundle: true,
  minify: true,
  write: false,
  platform: "browser",
  format: "esm",
  define: { __QA__: "false" },
};
const entry = await build({
  ...opts,
  stdin: {
    resolveDir: process.cwd(),
    contents: `
import {Uci} from './arcade/boards/uci';
import {Brain} from './arcade/boards/brain';
import {profiles} from './arcade/boards/config';
import {rules,init,claimable} from './arcade/classics/rules/chess';
import {parsePgn,replay,san,fen} from './arcade/boards/chess/notation';
Object.assign(window,{Uci,Brain,profiles,rules,init,claimable,parsePgn,replay,san,fen});
`,
  },
});
const worker = await build({
  ...opts,
  entryPoints: ["arcade/boards/worker.ts"],
});
const files = new Map([
  [
    "/",
    ["text/html", "<!doctype html><script type=module src=/test.js></script>"],
  ],
  ["/test.js", ["text/javascript", entry.outputFiles[0].contents]],
  ["/brain.js", ["text/javascript", worker.outputFiles[0].contents]],
  ["/favicon.ico", ["image/x-icon", ""]],
]);
// The shipped module declares a single wasm32 linear memory. This is a
// logical size, independent of how many pages the OS actually commits.
function linearMemory(bytes) {
  let i = 8;
  const number = () => {
    let v = 0,
      shift = 0;
    while (i < bytes.length && shift <= 28) {
      const b = bytes[i++];
      v |= (b & 127) << shift;
      if (!(b & 128)) return v >>> 0;
      shift += 7;
    }
    throw Error("Malformed WebAssembly length");
  };
  while (i < bytes.length) {
    const id = number(),
      size = number(),
      end = i + size;
    if (id === 5) {
      assert.equal(number(), 1);
      assert.equal(number(), 1); // one plain memory with maximum
      return { initialPages: number(), maximumPages: number() };
    }
    i = end;
  }
  throw Error("Missing memory section");
}
let memory, checks;
const hashes = {};
for (const ext of ["js", "wasm"]) {
  const path = "engines/sf19/stockfish-19-lite-single." + ext;
  const body = readFileSync("arcade/" + path);
  files.set("/games/" + path, [
    ext === "js" ? "text/javascript" : "application/wasm",
    body,
  ]);
  if (ext === "wasm") memory = linearMemory(body);
  hashes[path] = createHash("sha256").update(body).digest("hex");
}
const bad = [];
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  if (!files.has(path)) {
    bad.push(path);
    res.writeHead(404);
    return res.end();
  }
  const [type, data] = files.get(path);
  res.writeHead(200, { "Content-Type": type });
  res.end(data);
});
server.listen(0, "127.0.0.1");
await once(server, "listening");
const browser =
  browserName === "webkit"
    ? await webkit.launch()
    : await chromium.launch({ channel: "chromium" });
const results = [];
const name = out + "/uci-" + browserName;
const save = (summary) =>
  writeFileSync(
    name + ".json",
    JSON.stringify({
      browserName,
      browserVersion: browser.version(),
      hashes,
      memory,
      checks,
      seed,
      workers,
      results,
      summary,
      bad,
    }),
  );
try {
  const page = await browser.newPage();
  page.on("pageerror", (e) => bad.push(String(e)));
  page.on("console", (m) => {
    if (["warning", "error"].includes(m.type()))
      console.log(m.text().slice(0, 200));
  });
  await page.goto("http://127.0.0.1:" + server.address().port);
  await page.waitForFunction(() => !!window.Uci);
  if (process.argv.includes("--checks")) {
    checks = await page.evaluate(async () => {
      const bot = new Uci(),
        s = init();
      let stale = 0;
      bot.search(s, 6, profiles[6].ms, () => stale++);
      bot.cancel();
      const result = await new Promise((resolve) =>
        bot.search(s, 5, profiles[5].ms, resolve),
      );
      bot.cancel();
      return {
        stale,
        first: san(s, result.moves),
        isolated: crossOriginIsolated,
      };
    });
    assert(!checks.stale && !checks.isolated);
    // Simulate a missing optional script. Exercise the two controllers
    // explicitly. The menu-level fallback is covered by the UI tests.
    const pattern = "**/stockfish-19-lite-single.js";
    await page.route(pattern, (r) => r.abort());
    checks.recovery = await page.evaluate(async () => {
      const s = init(),
        bot = new Uci(),
        native = new Brain("/brain.js");
      const blocked = await new Promise((resolve) =>
        bot.search(s, 5, profiles[5].ms, resolve),
      );
      bot.cancel();
      if (blocked !== null)
        throw Error("Unavailable script unexpectedly resolved");
      const answer = await new Promise((resolve) =>
        native.request("chess", s, 5, 1, profiles[5].ms, resolve, true),
      );
      native.close();
      return san(s, answer.moves);
    });
    await page.unroute(pattern);
    console.log({ memory, checks });
  }
  await page.exposeFunction("report", (r) => {
    results.push(r);
    if (r.failure || results.length % 10 === 0) save();
    console.log(
      r.white,
      r.black,
      r.reason,
      r.winner,
      r.log.length,
      r.failure || "",
    );
  });
  await page.evaluate(
    async ({ games, workers }) => {
      async function play(game) {
        const { white, black, opening, seed, cap } = game;
        const bots = [white, black].map((level) =>
          level === 4 ? new Brain("/brain.js") : new Uci(),
        );
        let state = init();
        if (opening) {
          const p = parsePgn(opening);
          state = replay(p.start, p.moves).at(-1);
        }
        const log = [],
          start = fen(state),
          begin = performance.now();
        let failure = "";
        try {
          while (!state.end && !claimable(state) && log.length < cap) {
            const index = +(state.turn < 0),
              level = index ? black : white;
            const ms = profiles[level].ms;
            const before = performance.now();
            const choice = await new Promise((resolve) => {
              if (level === 4)
                bots[index].request(
                  "chess",
                  state,
                  level,
                  seed + log.length,
                  ms,
                  resolve,
                  true,
                );
              else bots[index].search(state, level, ms, resolve);
            });
            const wall = performance.now() - before;
            if (!choice?.moves?.length)
              throw Error("No move at level " + level);
            const { moves, score, nodes, depth, elapsed, engine } = choice;
            if (level >= 5 && engine !== "Stockfish 19 Lite")
              throw Error("Unexpected engine");
            const notation = san(state, moves);
            for (const [i, tap] of moves.entries())
              if (
                rules.play(state, tap, (a) => a) !==
                Number(i === moves.length - 1)
              )
                throw Error("Illegal move " + notation);
            log.push({
              level,
              notation,
              moves,
              score,
              nodes,
              depth,
              elapsed,
              wall: Math.round(wall),
              ms,
              engine: engine || "ATS",
            });
          }
        } catch (e) {
          failure = String(e);
        } finally {
          for (const bot of bots) bot.cancel();
        }
        const winner =
          state.tie || claimable(state)
            ? 0
            : state.end
              ? state.turn < 0
                ? white
                : black
              : null;
        const reason = failure
          ? "Error"
          : state.end || (claimable(state) ? "Draw claimed" : "Ply cap");
        await report({
          ...game,
          start,
          log,
          reason,
          winner,
          end: fen(state),
          failure,
          duration: Math.round(performance.now() - begin),
        });
      }
      async function queue() {
        while (games.length) await play(games.shift());
      }
      await Promise.all(Array.from({ length: workers }, queue));
    },
    { games, workers },
  );
  const summary = lower.map((first) => {
    const sample = results.filter((v) => v.first === first);
    const metrics = [first, first + 1].map((level) => {
      const actions = sample
        .flatMap((g) => g.log)
        .filter((v) => v.level === level);
      const avg = (k) =>
        +(actions.reduce((a, v) => a + v[k], 0) / actions.length).toFixed(1);
      const times = actions.map((v) => v.wall).sort((a, b) => a - b);
      return {
        level,
        actions: actions.length,
        meanWallMs: avg("wall"),
        p95WallMs: times[Math.floor(0.95 * times.length)],
        depth: avg("depth"),
        meanNodes: avg("nodes"),
      };
    });
    const count = (x) => sample.filter((v) => v.winner === x).length;
    return {
      first,
      wins: count(first + 1),
      losses: count(first),
      draws: count(0),
      unfinished: count(null),
      metrics,
    };
  });
  save(summary);
  console.log(JSON.stringify(summary));
  assert.deepEqual(bad, []);
  assert.equal(results.length, games.length);
  assert(
    !results.some((r) => r.failure),
    "Controller or legality failure. See " + name + ".json",
  );
} finally {
  await browser.close();
  server.closeAllConnections();
  server.close();
}
