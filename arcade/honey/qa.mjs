import { chromium, webkit } from "playwright";
import sharp from "sharp";
import assert from "node:assert/strict";
const browser = await (process.env.WK ? webkit : chromium).launch(
  process.env.WK ? {} : { channel: "chromium" },
);
const run = process.argv[2] || "test";
try {
  const p = await browser.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  const errors = [];
  p.setDefaultTimeout(5200);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 120));
  });
  await p.goto("http://127.0.0.1:8812/games/?seed=1701");
  await p.tap("#play");
  await p.waitForSelector("#honey");
  const snap = () => p.evaluate(() => window.atsSnapshot());
  const shot = async (file) => {
    if (!process.env.WK) {
      let raw = await p.screenshot();
      await sharp(raw)
        .resize({ width: Math.min(800, p.viewportSize().width) })
        .jpeg()
        .toFile("/tmp/ats-honey-" + run + file + ".jpg");
      if (process.env.CAP && file)
        await sharp(raw)
          .webp({ quality: 91 })
          .toFile("arcade/honey/" + file + ".webp");
    }
  };
  await p.waitForTimeout(180);
  await shot("");
  await p.touchscreen.tap(170, 360);
  await p.waitForTimeout(300);
  const before = await snap();
  assert(before.x > 0);
  await p.keyboard.down("Space");
  await p.waitForTimeout(305);
  await p.keyboard.up("Space");
  await shot("shot1");
  await p.tap("#pause");
  const stopped = await snap();
  await p.waitForTimeout(160);
  assert.deepEqual(await snap(), stopped);
  await p.tap("#resume");
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.waitForTimeout(370);
  await shot("cover");
  console.log(await snap());
  await p.keyboard.press("Space");
  await p.waitForTimeout(430);
  await shot("shot2");
  await p.setViewportSize({ width: 844, height: 390 });
  await p.waitForTimeout(260);
  await shot("shot3");
  await p.tap("#pause");
  await p.tap("#restart");
  await p.tap("#restart[data-sure]");
  await p.waitForSelector("#honey");
  assert.equal((await snap()).x, 0);
  if (process.env.END) {
    await p.tap("canvas");
    await p.waitForSelector("#restart", { timeout: 13000 });
    await p.tap("#restart");
    await p.waitForSelector("#honey");
  }
  await p.tap("#pause");
  await p.tap("#exit");
  await p.waitForSelector("#play");
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
