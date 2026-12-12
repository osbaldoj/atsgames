import assert from "node:assert/strict";
import { chromium } from "playwright";
import sharp from "sharp";
import fs from "node:fs/promises";
const [game = "drift", label = "before"] = process.argv.slice(2);
const kart = game === "kart";
const dir = "arcade/" + game + "/";
const b = await chromium.launch({ channel: "chromium" });
const errors = [];
try {
  await fs.mkdir(dir + "test-results/", { recursive: true });
  for (let track = 0; track < (kart ? 6 : 5); track++) {
    const page = await b.newPage({
      viewport: { width: 1366, height: 768 },
      hasTouch: true,
    });
    page.on("pageerror", (e) => errors.push(String(e)));
    page.setDefaultTimeout(6000);
    await page.goto(
      "http://127.0.0.1:" + (kart ? 8915 : 8912) + "/games/?seed=1701",
    );
    await page.click("#play");
    await page.waitForSelector("#selectTrack");
    for (let i = 0; i < track; i++) await page.click("#selectTrack");
    await page.click("#launch");
    await page.keyboard.down("ArrowUp");
    await page.waitForFunction(
      (n) => window.atsSnapshot()?.pos > n,
      track === 2 ? 60 : 32,
      { timeout: 13000 },
    );
    const key = track % 2 ? "ArrowRight" : "ArrowLeft";
    await page.keyboard.down(key);
    await page.keyboard.down("Space");
    await page.waitForTimeout(545);
    const snap = await page.evaluate(() => window.atsSnapshot());
    assert.equal(snap.track, track);
    console.log(track, JSON.stringify(snap).slice(0, 220));
    const data = await page.screenshot();
    await sharp(data)
      .resize(630)
      .webp({ quality: 85 })
      .toFile(dir + "test-results/" + label + "-" + track + ".webp");
    if (label === "final") {
      await page
        .locator("#hud, #tools")
        .evaluateAll((els) => els.forEach((el) => (el.hidden = true)));
      assert(
        (await page.locator("#hud").isHidden()) &&
          (await page.locator("#tools").isHidden()),
      );
      const cover = await page.locator("canvas").screenshot();
      if (track === (kart ? 0 : 2))
        await sharp(cover)
          .webp({ quality: 90 })
          .toFile(dir + "cover.webp");
      if (track !== 2 && track !== 0 && track < 5)
        await sharp(data)
          .webp({ quality: 89 })
          .toFile(dir + "shot" + { 1: 1, 3: 2, 4: 3 }[track] + ".webp");
    }
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await b.close();
}
