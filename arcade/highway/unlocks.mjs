import assert from "node:assert/strict";
import { chromium } from "playwright";
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
import { autopilot } from "./autopilot.mjs";
const b = await chromium.launch({ channel: "chromium" });
const errors = [];
try {
  const page = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "es-MX",
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  const dir = "arcade/highway/test-results/";
  const capture = async (label) =>
    sharp(await page.screenshot())
      .webp()
      .toFile(dir + "garage-" + label + ".webp");
  await mkdir(dir, { recursive: true });
  await page.goto("http://127.0.0.1:8811/games/?seed=1701");
  await page.tap("#play");
  await page.tap("#garage");
  assert.match(await page.textContent("#nextCar"), /Corsa/);
  // Locked cars can be previewed, but cannot enter a run.
  await page.tap("#swap");
  assert(await page.isDisabled("#goDrive"));
  await page.tap("#prevCar");
  await capture("first");
  await page.tap("#goDrive");
  await autopilot(page);
  for (const [threshold, car] of [
    [360, "Corsa"],
    [1000, "Bison"],
  ]) {
    await page.waitForFunction(
      (d) => window.atsSnapshot().distance >= d || !window.atsSnapshot().armor,
      threshold,
    );
    const snapshot = await page.evaluate(() => window.atsSnapshot());
    console.log(threshold, snapshot.distance, snapshot.armor);
    assert(snapshot.distance >= threshold);
    await capture("earned" + threshold);
    await page.tap("#garage");
    assert(await page.isEnabled("#swap"));
    if (threshold === 360) {
      assert.match(await page.textContent("#nextCar"), /Bison/);
      await page.tap("#swap");
      assert.match(await page.textContent("#swap"), /Corsa/);
      await capture("next");
      // Keep the same car for seed reproducibility.
      await page.tap("#prevCar");
      await page.tap("#goDrive");
    } else {
      assert(await page.isVisible("#garageMeter"));
      assert.match(await page.textContent("#nextCar"), /Phantom/);
      await page.tap("#swap");
      await page.tap("#swap");
      assert.match(await page.textContent("#swap"), /Bison/);
      await page.setViewportSize({ width: 844, height: 390 });
      await page.waitForTimeout(170);
      await capture("all");
      await page.tap("#goDrive");
    }
  }
  await page.tap("#garage");
  await page.reload();
  await page.tap("#play");
  await page.waitForSelector("#shop:visible");
  assert.match(await page.textContent("#swap"), /Bison/);
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await b.close();
}
