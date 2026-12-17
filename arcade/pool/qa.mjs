import { build } from "esbuild";
import { readFile, mkdir } from "node:fs/promises";
import { createServer } from "node:http";
import { chromium, webkit, firefox } from "playwright";
import assert from "node:assert/strict";
const out = "arcade-results/pool";
await mkdir(out, { recursive: true });
const html = `<!doctype html><html lang="es"><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><link rel="stylesheet" href="/style.css"><body class="playing"><main><canvas></canvas><div id="hud"></div><div id="tools"><button class="icon">♫</button><button class="icon">⛶</button><button class="icon" id="pause">Ⅱ</button></div><div id="panel"></div></main><script type="module" src="/main.js"></script></body></html>`;
const runtime = `
import {create} from "./arcade/pool/game";
import {Input} from "./arcade/kit/input";
import {Sound} from "./arcade/kit/sound";
const audio=new Sound(.3),input=new Input();input.playing=true;
const saved=JSON.parse(localStorage.qa||"{}");
const g=await create({t:(a,b)=>location.search.includes("en")?a:b,seed:103,saved,audio,input,reducedMotion:false,canvas:document.querySelector("canvas"),hud:document.querySelector("#hud"),save:v=>{Object.assign(saved,v);localStorage.qa=JSON.stringify(saved)},finish:(score,details,win)=>{window.result={score,details,win};document.querySelector("#panel").innerHTML="<section><h2>"+details+"</h2><p>"+score+"</p></section>"}});
window.g=g;
window.addEventListener("pointerdown",()=>audio.unlock(),{once:true});
g.resize(1);g.start();
window.addEventListener("resize",()=>g.resize(1));
let paused=false;document.querySelector("#pause").onclick=()=>{paused=!paused;paused?g.pause():g.resume()};
window.advance=n=>{for(let i=0;i<n;i++){g.update(1/60);input.edges.clear()}g.draw(0)};
let last=performance.now();
function frame(now){if(!paused&&!window.stepOnly)window.advance(1);last=now;requestAnimationFrame(frame)}requestAnimationFrame(frame)
`;
const files = {
  "/": ["text/html", html],
  "/style.css": [
    "text/css",
    (await readFile("arcade/style.css", "utf8")) +
      "\n" +
      (await readFile("arcade/pool/style.css", "utf8")),
  ],
  "/sans.woff2": [
    "font/woff2",
    await readFile(
      "node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
    ),
  ],
  "/display.woff2": [
    "font/woff2",
    await readFile(
      "node_modules/@fontsource/barlow-condensed/files/barlow-condensed-latin-900-italic.woff2",
    ),
  ],
  "/main.js": [
    "application/javascript",
    (
      await build({
        stdin: { contents: runtime, resolveDir: process.cwd() },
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
  res.writeHead(files[path] ? 200 : 404, {
    "Content-Type": type,
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self'; object-src 'none'",
  });
  res.end(body);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port + "/";
if (process.argv.includes("--serve")) console.log(base);
else if (process.argv.includes("--art")) {
  try {
    await (await import("./poster.mjs")).art(base, out);
  } finally {
    server.close();
  }
} else
  try {
    for (const engine of process.argv.includes("--firefox")
      ? [firefox]
      : [chromium, webkit]) {
      const browser = await engine.launch(
        engine === chromium ? { channel: "chromium" } : { timeout: 18000 },
      );
      try {
        const p = await browser.newPage({
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: engine !== firefox,
        });
        const errors = [];
        p.on("pageerror", (e) => errors.push(e.message));
        p.on("console", (m) => {
          if (m.text().includes("Content Security Policy"))
            errors.push(m.text());
        });
        p.setDefaultTimeout(5000);
        const state = () => p.evaluate(() => g.snapshot());
        const shot = async (name) => {
          if (engine === chromium)
            await p.screenshot({
              path: out + "/" + name + ".jpg",
              quality: 90,
            });
        };
        const ready = async () => {
          await p.waitForSelector(".pool-game");
          await p.evaluate(() => document.fonts.ready);
          await p.waitForTimeout(100);
        };
        await p.goto(base);
        await p.click("#pb-start");
        await ready();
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
          await p.waitForTimeout(100);
          if ([375, 390, 844, 1366].includes(width))
            await shot("width-" + width);
          const misses = await p.evaluate(() =>
            Array.from(
              document.querySelectorAll(".pool-game button,.pool-game input"),
            )
              .filter((e) => {
                const r = e.getBoundingClientRect();
                if (!r.width) return false;
                return (
                  r.left < 0 ||
                  r.right > innerWidth + 1 ||
                  r.top < 0 ||
                  r.bottom > innerHeight + 1 ||
                  !e.contains(
                    document.elementFromPoint(
                      r.left + r.width / 2,
                      r.top + r.height / 2,
                    ),
                  )
                );
              })
              .map((el) => el.id || el.tagName),
          );
          assert.deepEqual(
            misses,
            [],
            String(width) + "px " + misses.join("/"),
          );
        }
        await p.setViewportSize({ width: 390, height: 844 });
        await ready();
        await p.tap("#pb-options");
        await shot("menu");
        await p.selectOption("#pb-mode", "1");
        await p.selectOption("#pb-theme", "1");
        await p.tap("#pb-start");
        assert.equal((await state()).mode, "local");
        await p.tap("#pb-shoot");
        assert.equal((await state()).rolling, true);
        await p.tap("#pause");
        const paused = await state();
        await p.waitForTimeout(100);
        assert.deepEqual(await state(), paused);
        await p.tap("#pause");
        await p.evaluate(() => advance(700));
        assert.equal((await state()).shots, 1);
        await shot("broken");
        await p.reload();
        await ready();
        assert.equal((await state()).shots, 1);
        await p.tap("#pb-options");
        await p.selectOption("#pb-mode", "2");
        await p.tap("#pb-start");
        await p.tap("#pb-plus");
        assert((await state()).angle > 0);
        await p.touchscreen.tap(220, 271);
        assert(Math.abs((await state()).angle) > 0.01);
        const spin = await p.locator("#pb-spin").boundingBox();
        await p.touchscreen.tap(spin.x + 35, spin.y + 14);
        assert((await state()).side > 0.35);
        await p.keyboard.press("Space");
        await p.waitForTimeout(70);
        assert((await state()).rolling);
        await p.evaluate(() => advance(700));
        await p.tap("#pb-options");
        await p.selectOption("#pb-mode", "0");
        await p.selectOption("#pb-level", "2");
        await p.tap("#pb-start");
        await p.tap("#pb-shoot");
        await p.evaluate(() => advance(1000));
        assert((await state()).shots > 0);
        // Construct a deterministic legal last-shot fixture via the save schema.
        await p.evaluate(() => {
          window.stepOnly = true;
          g.destroy();
          const k = "ats.billiards.1",
            s = JSON.parse(localStorage.getItem(k));
          s.mode = "local";
          delete s.stroke; // Legacy rack did not include the cue setup.
          s.turn = 0;
          s.solids = 0;
          s.shots = 12;
          s.hand = false;
          for (const b of s.balls) {
            b.down = b.id !== 0 && b.id !== 8;
            if (!b.down) Object.assign(b, { x: 480, y: b.id ? 130 : 325 });
          }
          const profile = JSON.parse(localStorage.qa);
          profile.poolMode = 1;
          localStorage.qa = JSON.stringify(profile);
          localStorage.setItem(k, JSON.stringify(s));
        });
        await p.reload();
        await ready();
        assert.equal((await state()).shots, 12);
        await p.tap("#pb-shoot");
        await p.evaluate(() => advance(520));
        assert(
          await p.evaluate(
            () =>
              result.win &&
              result.score > 0 &&
              !localStorage.getItem("ats.billiards.1"),
          ),
        );
        await shot("victory");
        await p.evaluate(() => g.destroy());
        assert.equal(await p.locator(".pool-game").count(), 0);
        assert.deepEqual(errors, []);
        console.log(
          engine.name(),
          "ten viewports, modes, pause, save, spin, aiming, shoot, disposal pass",
        );
      } finally {
        await browser.close();
      }
    }
  } finally {
    server.close();
  }
