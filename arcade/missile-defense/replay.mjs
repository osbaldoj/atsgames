// Play a seeded QA build via the actual controls. No state writes or game timers.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import sharp from "sharp";
import { build } from "esbuild";
import { mkdir, writeFile } from "node:fs/promises";
const dir = "arcade-results/defense";
const base = process.env.BASE || "http://127.0.0.1:8956";
const film = !!process.env.MOVIE,
  capture = !!process.env.CAPTURE;
const engine = process.env.ENGINE === "webkit" ? webkit : chromium;
const browser = await engine.launch(
  engine === chromium ? { channel: "chromium" } : {},
);
try {
  if (capture) {
    const poster = await browser.newPage();
    const bundle = await build({
      entryPoints: ["arcade/missile-defense/poster.ts"],
      bundle: true,
      format: "iife",
      globalName: "art",
      write: false,
    });
    await poster.addScriptTag({ content: bundle.outputFiles[0].text });
    const url = await poster.evaluate(() => art.cover());
    await writeFile(
      "arcade/missile-defense/cover.webp",
      Buffer.from(url.split(",")[1], "base64"),
    );
    await poster.close();
  }
  const p = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
    serviceWorkers: "block",
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await mkdir(dir + "/frames", { recursive: true });
  await p.addInitScript(() => {
    window.pad = [];
    Object.defineProperty(navigator, "getGamepads", {
      value: () => [
        {
          index: 0,
          mapping: "standard",
          axes: [0, 0],
          buttons: Array.from({ length: 18 }, (_, i) => ({
            pressed: window.pad.includes(i),
            value: Number(window.pad.includes(i)),
          })),
        },
      ],
    });
  });
  await p.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await p.goto(
    base + "/games/missile-defense/?seed=1701&lang=" + (capture ? "en" : "es"),
  );
  await p.click("#play");
  await p.waitForSelector(".quick-play");
  await p.evaluate(() => document.fonts.ready);
  await p.clock.pauseAt(new Date("2026-01-01T00:00:12Z"));
  const state = () => p.evaluate(() => window.atsSnapshot());
  const tap = async (s, x, y) => {
    const [ox, oy, k] = s.area;
    await p.touchscreen.tap(ox + x * k, oy + y * k);
  };
  let frame = 0;
  const save = async () => {
    if (film)
      await p.screenshot({
        type: "jpeg",
        quality: 92,
        path: dir + "/frames/" + String(frame++).padStart(4, "0") + ".jpg",
      });
  };
  const shot = async (i) => {
    const img = await p.screenshot();
    await sharp(img)
      .png()
      .toFile(dir + "/shot" + i + ".png");
    if (capture)
      await sharp(img)
        .webp({ quality: 92 })
        .toFile("arcade/missile-defense/shot" + i + ".webp");
  };
  const advance = async (n) => {
    for (let i = 0; i < n; i++) {
      await p.clock.runFor(50);
      await save();
    }
  };
  await advance(film ? 25 : 2);
  const start = await state();
  assert.equal(start.phase, "ready");
  await shot(1);
  const saved = () =>
    p.evaluate(() => JSON.parse(localStorage["ats.luna.run.v2"]));
  await tap(start, 138, 225);
  await advance(9);
  assert.equal((await saved()).phase, "playing");
  assert.equal((await state()).score, 150);
  let last = 0,
    choice = 0,
    seen = false;
  for (let n = 0; n < 2200; n++) {
    const s = await state();
    if (s.over) {
      console.log(
        engine.name(),
        s.status,
        s.score,
        s.bestChain,
        s.time,
        s.cities,
        s.upgrades,
      );
      assert.equal(s.round, 5);
      assert(s.cities.some(Boolean));
      assert.equal(choice, 4);
      assert(seen);
      await advance(20);
      assert.equal(await p.locator("#restart").count(), 1);
      assert((await p.innerText("#panel p")).includes(String(s.score)));
      break;
    }
    if (s.phase === "choice") {
      await advance(film ? 32 : 13);
      if (!choice) await shot(3);
      if (choice === 0) {
        await p.keyboard.press("ArrowDown");
        await p.keyboard.press("Space");
      } else await tap(s, 180, choice === 1 ? 130 : 210);
      choice++;
      await advance(2);
      assert.equal((await state()).round, choice + 1);
      assert.equal((await saved()).round, choice + 1);
      if (choice === 1) assert.equal((await state()).upgrades.power, 1);
      continue;
    }
    if (
      s.round === 2 &&
      s.drops.some((b) => b.kind === "twin") &&
      s.drops.length >= 3 &&
      !seen
    ) {
      await shot(2);
      seen = true;
    }
    const target = s.drops.sort((a, b) => b.y - a.y)[0];
    if (
      s.energy >= 1 &&
      s.time - last > 0.53 &&
      target &&
      target.y >= (s.round <= 2 ? 178 : 127)
    ) {
      await tap(s, target.x, target.y + 10);
      last = s.time;
    }
    await advance(film ? 1 : 3);
  }
  assert((await state())?.over);
  const result = await state();
  await p.evaluate(() => document.querySelector("#restart").click());
  await p.waitForSelector(".quick-play strong");
  await p.clock.runFor(200);
  assert(
    (await p.innerText(".quick-play small")).endsWith(String(result.score)),
  );
  assert.equal((await state()).score, 0);
  await p.evaluate(() => (window.pad = [0]));
  await p.clock.runFor(400);
  await p.evaluate(() => (window.pad = []));
  assert.equal((await state()).score, 150);
  await p.keyboard.press("KeyP");
  await p.clock.runFor(60);
  assert.equal(await p.locator("#resume").count(), 1);
  const frozen = await state();
  await p.clock.runFor(1000);
  assert.equal((await state()).time, frozen.time);
  await p.evaluate(() => document.querySelector("#resume").click());
  await p.clock.runFor(120);
  assert.equal((await state()).time, frozen.time);
  await p.clock.runFor(850);
  assert((await state()).time > frozen.time);
  await p.evaluate(() => document.querySelector("#pause").click());
  await p.clock.runFor(50);
  const paused = await state();
  await p.clock.runFor(300);
  assert.equal((await state()).time, paused.time);
  assert.equal(await p.locator("#resume").count(), 1);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
