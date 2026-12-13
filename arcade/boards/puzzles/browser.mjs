import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { build } from "esbuild";
import { readFileSync, mkdirSync } from "node:fs";
const out = "arcade-results/boards/puzzles";
mkdirSync(out, { recursive: true });
const js = (
  await build({
    stdin: {
      contents: `import {mountPuzzles,puzzleAt,puzzleCount} from "./arcade/boards/puzzles";
const t=(en,es)=>navigator.language.startsWith("es")?es:en;
window.total=puzzleCount;
window.item=puzzleAt;
window.solved=[];
const host=document.getElementById("practice");
const clean=mountPuzzles(host,t,()=>clean(),(count,ok)=>window.solved.push([count,ok]));`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
    format: "iife",
  })
).outputFiles[0].text;
const css = [
  "arcade/style.css",
  "arcade/classics/style.css",
  "arcade/boards/puzzles/style.css",
]
  .map((name) => readFileSync(name, "utf8"))
  .join("\n");
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    const p = await b.newPage({
      viewport: { width: 375, height: 667 },
      hasTouch: true,
      isMobile: true,
      locale: engine === webkit ? "es-MX" : "en-US",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(4000);
    await p.route("**/*", async (route) => {
      const name = new URL(route.request().url()).pathname.slice(1);
      if (name === "sans.woff2" || name === "display.woff2")
        return route.fulfill({
          contentType: "font/woff2",
          body: readFileSync("dist/games/" + name),
        });
      if (name === "script.js")
        return route.fulfill({ contentType: "text/javascript", body: js });
      if (name === "style.css")
        return route.fulfill({ contentType: "text/css", body: css });
      return route.fulfill({
        contentType: "text/html",
        body: '<!doctype html><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"><div id="practice" class="tabletop chess"></div><script src="/script.js"></script>',
      });
    });
    await p.goto("https://local.invalid/");
    await p.waitForSelector(".study-lab");
    await p.evaluate(() => document.fonts.ready);
    for (const [width, height] of [
      [375, 667],
      [390, 844],
      [428, 926],
      [844, 390],
      [768, 1024],
      [1366, 768],
      [1920, 1080],
      [2560, 1440],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(100);
      const sizes = await p.evaluate(() => {
        const box = document.querySelector(".study-lab");
        const board = document
          .querySelector(".study-board")
          .getBoundingClientRect();
        const actions = document
          .querySelector(".study-actions")
          .getBoundingClientRect();
        return [
          box.scrollWidth - box.clientWidth,
          Math.round(board.width),
          Math.round(board.bottom),
          Math.round(actions.bottom),
        ];
      });
      console.log(engine.name(), width, sizes);
      assert(sizes[0] <= 1 && sizes[2] <= height && sizes[3] <= height);
      if ([375, 1366, 844].includes(width))
        await p.screenshot({
          path: out + "/" + engine.name() + "-" + width + ".jpg",
        });
    }
    await p.setViewportSize({ width: 390, height: 844 });
    const total = await p.evaluate(() => window.total);
    assert(total >= 100);
    const tap = (n) => p.tap('[data-do="' + n + '"]');
    await tap("today");
    await tap("hint");
    assert.equal(await p.locator(".study-hint").count(), 1);
    await tap("retry");
    await tap("show");
    assert.equal(await p.locator(".study-success").count(), 0);
    await tap("show");
    await p.selectOption(".study-picker select", String(total - 1));
    const plies = await p.evaluate(
      () => window.item(window.total - 1).line.length,
    );
    for (let i = 0; i < plies; i++) await tap("show");
    assert.deepEqual(await p.evaluate(() => window.solved), []);
    await tap("retry");
    await p.screenshot({ path: out + "/" + engine.name() + "-endgame.jpg" });
    await p.evaluate(() => {
      const select = document.querySelector(".study-picker select");
      for (let n = 0; n < window.total; n++) {
        select.value = String(n);
        select.dispatchEvent(new Event("change"));
        const { line } = window.item(n);
        for (let j = 0; j < line.length; j += 2)
          for (const i of line[j])
            document.querySelector('[data-move="' + i + '"]').click();
        if (!document.querySelector(".study-success"))
          throw Error("Failed " + n);
      }
    });
    assert.equal(await p.evaluate(() => window.solved.length), total);
    assert.equal(
      await p.evaluate(
        () => window.solved.filter(([_, clean]) => !clean).length,
      ),
      2,
    );
    await p.reload();
    assert(
      (await p.innerText(".study-lab summary")).includes(total + "/" + total),
    );
    await p.tap(".study-lab summary");
    assert.equal(await p.locator(".study-recent button").count(), 10);
    await p.tap(".study-recent button:nth-child(2)");
    assert.equal(await p.inputValue(".study-picker select"), String(total - 2));
    await tap("exit");
    assert.equal(await p.locator(".study-lab").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      total +
        " solved in UI. Hints, retry, demo, stats, history, reload, exit OK",
    );
  } finally {
    await b.close();
  }
}
