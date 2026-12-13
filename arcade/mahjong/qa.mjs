import { build } from "esbuild";
import { readFile, mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const dir = "arcade-results/mj";
await mkdir(dir, { recursive: true });
const files = {
  "/": [
    "text/html",
    `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><body class="playing"><main><canvas></canvas><div id="hud"></div><div id="tools"><button class="icon">♫</button><button class="icon">⛶</button><button class="icon" id="pause">Ⅱ</button></div><div id="panel"></div></main><script type="module" src="/main.js"></script></body></html>`,
  ],
  "/style.css": [
    "text/css",
    (await readFile("arcade/style.css", "utf8")) +
      "\n" +
      (await readFile("arcade/mahjong/style.css", "utf8")),
  ],
  "/sans.woff2": [
    "font/woff2",
    await readFile(
      "node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
    ),
  ],
  "/main.js": [
    "application/javascript",
    (
      await build({
        stdin: {
          contents: `
 import {create} from './arcade/mahjong/game';
 import {Input} from './arcade/kit/input';import {Sound} from './arcade/kit/sound';
 const audio=new Sound(.3),input=new Input(); input.playing=true;
 const saved=JSON.parse(localStorage.getItem("qa")||"{}");
 let paused=false; window.g=await create({t:(a,b)=>location.search.includes("en")?a:b,seed:655,saved,audio,input,reducedMotion:false,canvas:document.querySelector('canvas'),hud:document.querySelector('#hud'),save:v=>{Object.assign(saved,v);localStorage.qa=JSON.stringify(saved)},finish:(score,details,win)=>{window.result={score,details,win};document.querySelector("#panel").innerHTML='<section><h2>'+details+'</h2><p>'+score+'</p></section>'}});
 addEventListener("pointerdown",()=>audio.unlock(),{once:true});
 window.g.start();
 document.querySelector("#pause").onclick=()=>{paused=!paused;paused?g.pause():g.resume()};
 addEventListener("resize",()=>g.resize(1));
 let now=performance.now();function frame(t){if(!paused){g.update(Math.min((t-now)/1000,.2));g.draw(0)}now=t;requestAnimationFrame(frame)}requestAnimationFrame(frame);
`,
          resolveDir: process.cwd(),
        },
        bundle: true,
        format: "esm",
        write: false,
      })
    ).outputFiles[0].contents,
  ],
};
const server = createServer((req, res) => {
  const path = new URL(req.url, "http://localhost").pathname;
  const [type, body] = files[path] || ["text/plain", ""];
  res.writeHead(files[path] ? 200 : 404, { "Content-Type": type });
  res.end(body);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port + "/";
if (process.argv.includes("--serve")) console.log(base);
else if (process.argv.includes("--art")) {
  try {
    const { poster } = await import("./poster.mjs");
    await poster(base);
  } finally {
    server.close();
  }
} else
  try {
    for (const engine of [chromium, webkit]) {
      const b = await engine.launch(
        engine === chromium ? { channel: "chromium" } : {},
      );
      try {
        const p = await b.newPage({
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: true,
        });
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        p.setDefaultTimeout(5500);
        const action = (name) => p.tap('[data-op="' + name + '"]');
        const pick = (name, v) =>
          p.selectOption('[data-choice="' + name + '"]', String(v));
        const state = () => p.evaluate(() => g.snapshot());
        const shot = async (name) => {
          await p.evaluate(() => document.fonts.ready);
          if (engine === chromium)
            await p.screenshot({
              path: dir + "/" + name + ".jpg",
              quality: 92,
            });
        };
        const turn = async () => {
          await action("hint");
          const indices = await p
            .locator(".mj-hint")
            .evaluateAll((a) => a.map((b) => b.dataset.tile));
          assert.equal(indices.length, 2);
          for (const i of indices) await p.tap('[data-tile="' + i + '"]');
        };
        await p.goto(base);
        await p.waitForSelector(".mj-face");
        await shot("mobile");
        const n = (await state()).remaining;
        const progress = () =>
          p.evaluate(() => JSON.parse(localStorage.qa).mjRemaining);
        assert.equal(await progress(), 0);
        await p.locator(".mj-locked").first().dispatchEvent("click");
        assert.match(await p.textContent(".mj-foot output"), /Bloqueada/);
        assert.equal((await state()).selected, -1);
        await turn();
        assert.equal((await state()).remaining, n - 2);
        assert.equal(await progress(), n - 2);
        await p.reload();
        await p.waitForSelector(".mj-face");
        assert.equal((await state()).remaining, n - 2);
        await action("undo");
        assert.equal((await state()).remaining, n);
        assert.equal(await progress(), 0);
        await action("mix");
        await action("undo");
        await action("menu");
        await pick("theme", 1);
        await pick("layout", 29);
        await shot("menu");
        await action("apply");
        await shot("palace");
        for (const [width, height] of [
          [375, 667],
          [390, 844],
          [428, 926],
          [844, 390],
          [926, 428],
          [768, 1024],
          [1024, 768],
          [1366, 768],
          [1920, 1080],
          [2560, 1440],
        ]) {
          await p.setViewportSize({ width, height });
          await p.evaluate(() => g.resize(1));
          await p.waitForTimeout(80);
          assert(
            await p.evaluate(() =>
              Array.from(
                document.querySelectorAll(".mj-face,.mj-actions button"),
              ).every((c) => {
                const r = c.getBoundingClientRect();
                return (
                  r.left >= 0 &&
                  r.right <= innerWidth + 1 &&
                  r.top >= 0 &&
                  r.bottom <= innerHeight + 1
                );
              }),
            ),
            String(width),
          );
          if ([844, 1366].includes(width)) await shot("wide-" + width);
        }
        await p.setViewportSize({ width: 390, height: 844 });
        await action("menu");
        await pick("theme", 2);
        await pick("mode", 2);
        await action("apply");
        assert.equal((await state()).mode, "daily");
        await shot("daily");
        await turn();
        await p.click("#pause");
        const paused = await state();
        await p.waitForTimeout(150);
        assert.deepEqual(await state(), paused);
        await p.click("#pause");
        await action("menu");
        await pick("mode", 1);
        await action("apply");
        await p.evaluate(() => g.update(600));
        assert.equal(await p.evaluate(() => result.win), false);
        await p.reload();
        await p.waitForSelector(".mj-face");
        await action("menu");
        await pick("mode", 0);
        await pick("layout", 0);
        await action("apply");
        await p.keyboard.press("ArrowRight");
        await p.waitForSelector(".mj-cursor");
        await p.keyboard.press("Enter");
        await p.waitForSelector(".mj-picked");
        const count = (await state()).remaining / 2;
        for (let i = 0; i < count; i++) await turn();
        assert.equal(await p.evaluate(() => result.win), true);
        assert.equal(await progress(), 0);
        assert(await p.evaluate(() => JSON.parse(localStorage.qa).mjWon === 1));
        await p.evaluate(() => g.destroy());
        assert.equal(await p.locator(".mj").count(), 0);
        assert.deepEqual(errors, []);
        console.log(
          engine.name(),
          "ten viewports, win, loss, save, reload, pause, hints, shuffle, undo, themes, keyboard, disposal OK",
        );
      } finally {
        await b.close();
      }
    }
  } finally {
    server.close();
  }
