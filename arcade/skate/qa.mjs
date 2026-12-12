import { chromium, webkit } from "playwright";
import sharp from "sharp";
import assert from "node:assert/strict";
const b = await (process.env.WK ? webkit : chromium).launch(
  process.env.WK ? {} : { channel: "chromium" },
);
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
  });
  p.setDefaultTimeout(5500);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 150));
  });
  const shot = async (n) => {
    if (!process.env.WK) {
      const image = await p.screenshot();
      await sharp(image)
        .resize({ width: Math.min(760, p.viewportSize().width) })
        .jpeg()
        .toFile("/tmp/ats-skate-" + process.argv[2] + n + ".jpg");
    }
  };
  const snap = () => p.evaluate(() => window.atsSnapshot());
  await p.goto("http://127.0.0.1:8817/games/");
  await p.tap("#play");
  await p.waitForSelector("#skate");
  await p.waitForTimeout(235);
  await shot("start");
  await p.tap("#sk-shirt");
  await p.tap("#sk-start");
  await p.keyboard.down("Space");
  await p.tap('[data-act="secondary"]');
  await p.waitForTimeout(650);
  await p.keyboard.up("Space");
  assert((await snap()).x > 1);
  await p.waitForTimeout(700);
  assert((await snap()).score >= 125);
  await shot("play");
  await p.tap("#pause");
  const stop = await snap();
  await p.waitForTimeout(100);
  assert.deepEqual(await snap(), stop);
  await p.tap("#resume");
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.waitForTimeout(900);
  await shot("wide");
  await p.tap("#pause");
  await p.tap("#restart");
  await p.waitForSelector("#sk-track");
  await p.tap("#sk-track");
  await p.tap("#sk-start");
  await p.setViewportSize({ width: 844, height: 390 });
  await p.tap('[data-act="boost"]');
  await p.waitForTimeout(250);
  await shot("landscape");
  const repeat = await snap();
  assert(repeat.y > 0 && repeat.route === 1 && repeat.skin === 1);
  console.log(repeat);
  await p.tap("#pause");
  await p.tap("#exit");
  await p.waitForSelector("#play");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
