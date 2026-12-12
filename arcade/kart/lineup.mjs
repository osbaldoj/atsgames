import { chromium, webkit } from "playwright";
import sharp from "sharp";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const engine = process.argv[2] || "chromium";
const b = await { chromium, webkit }[engine].launch(
  engine === "chromium" ? { channel: "chromium" } : {},
);
const out = "arcade/kart/test-results/";
const errors = [];
try {
  await mkdir(out, { recursive: true });
  for (let track = 0; track < 6; track++) {
    const page = await b.newPage({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
      locale: "es",
    });
    page.on("pageerror", (e) => errors.push(String(e)));
    await page.goto("http://127.0.0.1:8915/games/?seed=1701");
    await page.tap("#play");
    for (let k = 0; k < track; k++) await page.tap("#selectTrack");
    await page.tap("#launch");
    await page.waitForSelector(".krGrid");
    assert.equal(await page.locator(".krGrid b").textContent(), "Pip · Tú");
    await sharp(await page.screenshot())
      .webp({ quality: 86 })
      .toFile(out + "lineup-" + engine + "-" + track + ".webp");
    await page.waitForFunction(() => window.atsSnapshot?.()?.elapsed > 0.69);
    assert(await page.locator(".krGrid").isHidden());
    const right = await page.locator('[data-act="right"]').boundingBox();
    await page.mouse.move(right.x + 11, right.y + 11);
    await page.mouse.down();
    await page.waitForTimeout(230);
    await page.mouse.up();
    await page.setViewportSize({ width: 844, height: 390 });
    await page.waitForTimeout(330);
    assert.equal(await page.evaluate(() => window.atsSnapshot()?.track), track);
    await page.close();
    console.log(engine, track);
  }
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
