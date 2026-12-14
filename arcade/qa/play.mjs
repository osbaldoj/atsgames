import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import fs from "node:fs/promises";
const base = process.env.BASE ?? "http://localhost:8792",
  out = "arcade-results/";
await fs.mkdir(out, { recursive: true });
const sizes = [
  [375, 667],
  [390, 844],
  [428, 926],
  [430, 932],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1920, 1080],
  [844, 390],
];
async function run(engine) {
  const wk = engine === webkit;
  const browser = await engine.launch(wk ? {} : { channel: "chromium" });
  try {
    const context = await browser.newContext({
      viewport: { width: 428, height: 926 },
      isMobile: true,
      hasTouch: true,
      locale: "es-MX",
      ...(process.env.RECORD && !wk
        ? { recordVideo: { dir: out, size: { width: 428, height: 926 } } }
        : {}),
    });
    const p = await context.newPage();
    p.setDefaultTimeout(12000);
    const errors = [],
      loaded = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 200));
    });
    p.on("response", (r) => {
      loaded.push(r.url());
      if (r.status() >= 400) errors.push(r.status() + " " + r.url());
    });
    const shot = async (file) => {
      if (!wk) await p.screenshot({ path: out + file + ".jpg", quality: 90 });
    };
    const check = async (selector) => {
      assert(
        await p.evaluate(
          (sel) =>
            document.documentElement.scrollWidth <= innerWidth + 1 &&
            [...document.querySelectorAll(sel)].every((b) => {
              const r = b.getBoundingClientRect();
              return (
                r.left >= -1 &&
                r.right <= innerWidth + 1 &&
                r.height >= 43 &&
                (!document.body.classList.contains("playing") ||
                  r.bottom <= innerHeight + 1)
              );
            }),
          selector,
        ),
        selector + " " + JSON.stringify(p.viewportSize()),
      );
    };
    for (const route of ["/", "/es/"]) {
      const home = await p.goto(base + route);
      assert(
        home.headers()["content-security-policy"].includes("worker-src 'self'"),
      );
      await p.waitForSelector("#explore");
      assert.equal(await p.locator("script[type=module]").count(), 1);
      const res = await p.goto(base + route + "studio/");
      assert(
        res.headers()["content-security-policy"].includes("script-src 'none'"),
      );
      await p.locator(`a[href^="${route}?lang="]`).first().waitFor();
      assert.equal(await p.locator("script").count(), 0);
      await shot(route === "/" ? "ats" : "ats-es");
    }
    await p.goto(base + "/games");
    await p.waitForSelector("#explore");
    assert.equal(await p.locator("#play,.hero,#offline").count(), 0);
    await p.click('#library a[href*="highway-outlaws"]');
    await p.waitForSelector("#play");
    await p.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    assert.equal(
      await p.evaluate(() => typeof window.atsSnapshot),
      "undefined",
    );
    await p.tap("#favorite");
    await p.tap("#settings");
    await p.selectOption("#quality", "medium");
    await p.tap("#close");
    await p.reload();
    await p.waitForSelector("#play");
    assert.equal(await p.getAttribute("#favorite", "aria-pressed"), "true");
    assert(!loaded.some((x) => x.includes("/bin/highway-")));
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await check("#play,#settings,#favorite");
      if (width === 428 || width === 1366) await shot("catalog-" + width);
    }
    await p.setViewportSize({ width: 428, height: 926 });
    const start = Date.now();
    await p.tap("#play");
    await p.waitForFunction(
      () => Number(document.querySelector("#score")?.textContent) > 0,
    );
    const elapsed = Date.now() - start;
    await p.tap("[data-act=right]");
    await p.waitForTimeout(550);
    await p.tap("[data-act=boost]");
    await p.waitForSelector(".turbo");
    await shot("race");
    await p.keyboard.press("ArrowLeft");
    const perf = await p.evaluate(async () => {
      let ts = [];
      for (let j = 0; j < 100; j++)
        ts.push(await new Promise(requestAnimationFrame));
      const ms = ts
        .slice(1)
        .map((v, i) => v - ts[i])
        .sort((a, b) => a - b);
      return { fps: 99000 / (ts.at(-1) - ts[0]), p95: ms[94] };
    });
    await p.tap("#pause");
    const score = await p.textContent("#score");
    await p.waitForTimeout(260);
    assert.equal(await p.textContent("#score"), score);
    await p.tap("#resume");
    await p.waitForFunction(
      (s) => document.querySelector("#score").textContent !== s,
      score,
    );
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(80);
      await check(".controls button,#tools button");
      if (width === 1366 || width === 844 || width === 375)
        await shot("drive-" + width);
    }
    await p.setViewportSize({ width: 428, height: 926 });
    await p.keyboard.press("Escape");
    await p.waitForSelector("#resume");
    await p.tap("#restart");
    await p.tap("#restart[data-confirm]");
    await p.waitForSelector("#score");
    if (!wk) {
      await p.evaluate(() => {
        const buttons = Array.from({ length: 17 }, () => ({
          pressed: false,
          value: 0,
        }));
        Object.defineProperty(navigator, "getGamepads", {
          value: () => [
            { index: 0, axes: [0.9, 0], buttons, mapping: "standard" },
          ],
        });
      });
      await p.waitForTimeout(290);
      await p.evaluate(() => {
        window.dispatchEvent(new Event("gamepaddisconnected"));
      });
      await p.waitForSelector("#resume");
      await p.tap("#resume");
    }
    await p.tap("#pause");
    await p.tap("#exit");
    await p.click('#library a[href*="highway-outlaws"]');
    await p.waitForSelector("#offline");
    await p.tap("#offline");
    await p.waitForFunction(() =>
      document.querySelector("#offline")?.textContent.includes("Quitar"),
    );
    if (!wk) {
      await context.setOffline(true);
      await p.reload();
      await p.tap("#play");
      await p.waitForSelector("#score");
      await p.tap("#pause");
      await p.tap("#exit");
      await context.setOffline(false);
      await p.click('#library a[href*="highway-outlaws"]');
    }
    await p.tap("#offline");
    await p.waitForFunction(() =>
      document.querySelector("#offline")?.textContent.includes("Guardar"),
    );
    await p.goto(base + "/es/");
    assert(await p.evaluate(() => !navigator.serviceWorker.controller));
    console.log({
      engine: engine.name(),
      elapsed,
      perf,
      errors,
      sizes: sizes.length,
    });
    assert.deepEqual(errors, []);
    await context.close();
  } finally {
    await browser.close();
  }
}
await Promise.all([run(chromium), run(webkit)]);
