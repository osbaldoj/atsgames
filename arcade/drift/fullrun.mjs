import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
const [folder = "drift", browser = "chromium"] = process.argv.slice(2);
const kart = folder === "kart";
const agent = await { chromium, webkit }[browser].launch(
  browser === "chromium" ? { channel: "chromium" } : {},
);
const errors = [];
try {
  const page = await agent.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "es-MX",
  });
  page.setDefaultTimeout(45000);
  page.on("pageerror", (e) => errors.push(String(e)));
  await page.addInitScript(() => {
    const raf = requestAnimationFrame.bind(window);
    let frame = 0,
      clock = performance.now();
    window.requestAnimationFrame = (f) =>
      raf((t) => {
        if (frame !== t) {
          clock += 92;
          frame = t;
        }
        f(clock);
      });
    const orig = AudioContext.prototype.createBufferSource;
    window.noises = 0;
    AudioContext.prototype.createBufferSource = function () {
      window.noises++;
      return orig.call(this);
    };
  });
  await page.goto(
    "http://127.0.0.1:" + (kart ? 8915 : 8912) + "/games/?seed=1701",
  );
  await page.tap("#play");
  await page.waitForSelector("#launch");
  for (const [width, height] of [
    [390, 844],
    [844, 390],
    [568, 320],
    [1024, 768],
    [375, 680],
  ]) {
    await page.setViewportSize({ width, height });
    const bounds = await page.locator("#launch").boundingBox();
    assert(bounds && bounds.y + bounds.height <= height && bounds.x >= 0);
  }
  if (!kart) await page.tap("#selectTune");
  await page.tap("#launch");
  await page.waitForSelector("#restart");
  const result = await page.locator("#panel").textContent(),
    noises = await page.evaluate(() => window.noises);
  console.log(result, { noises });
  assert(noises > 20);
  assert.deepEqual(errors, []);
  await page.tap("#restart");
  await page.waitForSelector("#launch");
} finally {
  console.log(errors);
  await agent.close();
}
