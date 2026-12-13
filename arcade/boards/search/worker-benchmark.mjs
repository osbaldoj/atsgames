import { build } from "esbuild";
import { createServer } from "node:http";
import { chromium, webkit, firefox } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { gameRules, levelCount } from "./games.ts";
import { play } from "./engine.ts";
import { profiles, catalog } from "../config.ts";

// Cold-start the same search implementation in an isolated dedicated worker.
// This isolates structured cloning and calculation from the match UI, site
// routing, cache, Stockfish, artificial presentation delays and network.
const source = await build({
  stdin: {
    contents: `import {decide} from './arcade/boards/search/index.ts';
 self.onmessage = ({data})=>{
 const start=performance.now();
 const answer=decide(data.id,data.s,data.level,data.seed,data.ms);
 self.postMessage({...answer,elapsed:performance.now()-start});
 };`,
    resolveDir: process.cwd(),
  },
  bundle: true,
  format: "esm",
  minify: true,
  write: false,
});
const dir = "arcade-results/boards/search/benchmark";
mkdirSync(dir, { recursive: true });
const server = createServer((req, res) => {
  const js = req.url === "/search.js";
  res.setHeader("Content-Type", js ? "text/javascript" : "text/html");
  res.end(
    js
      ? source.outputFiles[0].text
      : "<!doctype html><title>Search test</title>",
  );
});
await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
const origin = "http://127.0.0.1:" + server.address().port + "/";
const url = origin + "search.js";
try {
  for (const engine of [chromium, webkit, firefox]) {
    if (process.env.ENGINE && engine.name() !== process.env.ENGINE) continue;
    console.log("Starting", engine.name());
    const browser = await engine.launch({ headless: true, timeout: 12000 });
    try {
      const page = await browser.newPage();
      const problems = [];
      page.on("pageerror", (e) => problems.push(e.message));
      page.on("console", (m) => {
        if (m.type() === "error") problems.push(m.text());
      });
      await page.goto(origin);
      const samples = [];
      for (const [id, rules] of Object.entries(gameRules)) {
        const levels =
          catalog[id]?.levels ??
          Array.from({ length: levelCount(id) }, (_, i) => i);
        if (levels.length !== levelCount(id))
          throw Error("Profile mismatch for " + id);
        let s = rules.init(45);
        for (let round = 0; round < 2; round++)
          for (const level of [0, levels.length - 1]) {
            const input = {
              s,
              id,
              level,
              seed: 1414 + samples.length,
              ms: profiles[levels[level]].ms,
            };
            const result = await page.evaluate(
              ({ url, input }) =>
                new Promise((resolve, reject) => {
                  const start = performance.now();
                  const worker = new Worker(url, { type: "module" });
                  const timer = setTimeout(() => {
                    worker.terminate();
                    reject(Error("Deadline"));
                  }, 5000);
                  worker.onerror = (e) => {
                    clearTimeout(timer);
                    worker.terminate();
                    reject(
                      Error(
                        [e.message, e.filename, e.lineno, input.id].join(" "),
                      ),
                    );
                  };
                  worker.onmessage = ({ data }) => {
                    clearTimeout(timer);
                    worker.terminate();
                    resolve({ ...data, wall: performance.now() - start });
                  };
                  worker.postMessage(input);
                }),
              { url, input },
            );
            samples.push({ id, level, round, ...result });
            s = play(s, rules, result.moves);
          }
      }

      const deadline = Date.now() + 2000;
      while (page.workers().length && Date.now() < deadline)
        await new Promise((resolve) => setTimeout(resolve, 25));
      const workers = page.workers().length;
      const rows = samples.map((s) => s.wall).sort((a, b) => a - b);
      const report = {
        browser: engine.name(),
        version: browser.version(),
        workers,
        problems,
        median: rows[Math.floor(rows.length / 2)],
        p95: rows[Math.floor(rows.length * 0.95)],
        max: rows.at(-1),
        samples,
      };
      writeFileSync(
        dir + "/" + engine.name() + ".json",
        JSON.stringify(report, null, 2),
      );
      console.log(
        engine.name(),
        report.version,
        samples.length,
        "legal moves, workers left",
        workers,
        "errors",
        problems.length,
        "median/p95/max ms",
        report.median,
        report.p95,
        report.max,
      );
      if (workers || problems.length) process.exitCode = 1;
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}
