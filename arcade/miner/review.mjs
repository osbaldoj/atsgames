import { chromium } from "playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
import fs from "node:fs/promises";
const b = await chromium.launch({ channel: "chromium" });
const pass = process.argv[2] || "core",
  dir = "arcade-results/miner/";
await fs.mkdir(dir, { recursive: true });
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    isMobile: true,
    hasTouch: true,
    locale: "es-MX",
    ...(pass === "final"
      ? { recordVideo: { dir, size: { width: 390, height: 844 } } }
      : {}),
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 180));
  });
  p.setDefaultTimeout(6500);
  await p.goto("http://127.0.0.1:8813/games/");
  await p.tap("#play");
  await p.waitForSelector("#mining");
  const state = () => p.evaluate(() => window.atsSnapshot());
  const capture = async (id) => {
    const img = await p.screenshot();
    await sharp(img)
      .resize({ width: Math.min(p.viewportSize().width, 770) })
      .jpeg()
      .toFile(dir + pass + id + ".jpg");
    if (pass === "final")
      await sharp(img)
        .webp({ quality: 89 })
        .toFile(dir + id + ".webp");
  };
  await p.waitForTimeout(400);
  await capture("phone");
  await p.mouse.move(201, 511);
  await p.mouse.down();
  await p.mouse.move(201, 421, { steps: 4 });
  await p.waitForFunction(() => window.atsSnapshot().z <= -2.73);
  await p.mouse.up();
  await p.waitForFunction(() => window.atsSnapshot().cargo > 0);
  await capture("cut");
  await p.setViewportSize({ width: 1366, height: 768 });
  await p.waitForTimeout(350);
  await capture("shot1");
  await p.waitForTimeout(1600);
  await capture("shot2");
  await p.tap("#return-base");
  await p.waitForFunction(() => window.atsSnapshot().delivered > 0);
  await p.waitForTimeout(350);
  await capture("shot3");
  const result = await state();
  console.log(pass, result, errors);
  assert(result.bank >= 16);
  await p.tap("#part");
  assert((await state()).hold === 1);
  await p.tap("#pause");
  await p.tap("#resume");
  await p.tap("#pause");
  await p.tap("#restart");
  await p.waitForSelector("#mining");
  assert((await state()).hold === 1);
  await p.tap("#pause");
  await p.tap("#exit");
  await p.waitForSelector("#play");
  assert.deepEqual(errors, []);
  await p.close();
  if (pass === "final") {
    await p.video().saveAs(dir + "run.webm");
    await p.video().delete();
  }
} finally {
  await b.close();
}
