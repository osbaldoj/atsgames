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
        .toFile("/tmp/ats-survivor-" + process.argv[2] + n + ".jpg");
    }
  };
  const snap = () => p.evaluate(() => window.atsSnapshot());
  await p.goto("http://127.0.0.1:8816/games/");
  await p.tap("#play");
  await p.waitForSelector("#castaway");
  await p.waitForTimeout(235);
  assert(!/\bX\b/.test(await p.locator(".cs-say").textContent()));
  assert(/stone|roca/i.test(await p.locator("#cs-use").textContent()));
  await shot("start");
  await p.tap("#cs-use");
  await p.keyboard.down("d");
  await p.waitForTimeout(650);
  await p.keyboard.up("d");
  assert((await snap()).x > 1);
  await p.waitForTimeout(700);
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
  await p.waitForSelector("#cs-use");
  await p.waitForTimeout(240);
  const saved = await snap();
  assert(saved.mat1 === 2);
  await p.tap(".cs-task");
  await p.waitForTimeout(1800);
  assert(/palm/i.test(await p.locator("#cs-use").textContent()));
  await p.tap("#cs-use");
  await p.waitForTimeout(600);
  assert((await snap()).mat0 >= 2);
  await p.keyboard.press("x");
  await p.waitForTimeout(1200);
  await p.keyboard.press("Space");
  await p.waitForTimeout(750);
  assert((await snap()).stage === 1);
  await p.setViewportSize({ width: 844, height: 390 });
  await shot("camp");
  console.log("Camp built after loading saved resource");
  await p.tap("#pause");
  await p.tap("#exit");
  await p.waitForSelector("#play");
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
