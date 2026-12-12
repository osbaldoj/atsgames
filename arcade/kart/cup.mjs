import assert from "node:assert/strict";
import { chromium } from "playwright";
import { mkdir } from "node:fs/promises";
import sharp from "sharp";
const browser = await chromium.launch({ channel: "chromium" });
const errors = [];
try {
  await mkdir("arcade/kart/test-results", { recursive: true });
  const page = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    locale: "es-MX",
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.setDefaultTimeout(56000);
  await page.addInitScript(() => {
    const raf = requestAnimationFrame.bind(window);
    let now = performance.now(),
      last = 0;
    window.requestAnimationFrame = (f) =>
      raf((t) => {
        if (t !== last) {
          now += window.atsSnapshot?.()?.lap === 3 ? 17 : 95;
          last = t;
        }
        f(now);
      });
    const buttons = Array.from({ length: 17 }, () => ({
      value: 0,
      pressed: false,
    }));
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        const s = window.atsSnapshot?.();
        if (!s?.active || s.lap >= 3) return [];
        for (const id of [0, 2, 7]) {
          const pressed =
            id === 7 ||
            (id === 2 ? s.items > s.used : Math.sin(s.elapsed * 2) > 0.02);
          buttons[id] = { value: +pressed, pressed };
        }
        return [
          {
            mapping: "standard",
            index: 0,
            axes: [0.81 * Math.sin(s.elapsed * 4), 0],
            buttons,
          },
        ];
      },
    });
  });
  await page.goto("http://127.0.0.1:8915/games/?seed=1701");
  await page.tap("#play");
  await page.tap("#selectCar");
  await page.tap("#selectMode");
  await page.tap("#launch");
  await page.waitForFunction(() => window.atsSnapshot()?.used >= 1);
  await sharp(await page.screenshot())
    .webp()
    .toFile("arcade/kart/test-results/cup-mobile.webp");
  await page.waitForSelector(".krFinish");
  await sharp(await page.screenshot())
    .webp()
    .toFile("arcade/kart/test-results/cup-finish.webp");
  await page.waitForSelector("#restart");
  const s = await page.evaluate(() => window.atsSnapshot());
  assert(s.lap === 3 && s.used > 0 && s.boosts > 0);
  const result = await page.locator("#panel").textContent();
  console.log(s, result);
  assert.match(result, /Copa/);
  assert.match(result, /Uma/);
  await page.tap("#restart");
  await page.waitForSelector("#launch");
  assert.equal((await page.evaluate(() => window.atsSnapshot())).track, 1);
  assert.match(await page.locator("#selectMode").textContent(), /2\/6/);
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await browser.close();
}
