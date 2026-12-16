import { chromium } from "playwright";
import sharp from "sharp";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chromium" });
try {
  const path = "arcade-results/";
  const p = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    recordVideo: { dir: path, size: { width: 1280, height: 720 } },
  });
  p.on("pageerror", console.error);
  await p.goto(
    (process.env.BASE ?? "http://localhost:8792") + "/games/highway-outlaws/",
  );
  await p.click("#play");
  await p.waitForSelector("#score");
  for (let i = 1; i <= 8; i++) {
    await p.waitForTimeout(1470);
    if (await p.isVisible("#restart")) break;
    if (i === 2) await p.keyboard.press("ArrowRight");
    if (i === 3) await p.keyboard.press("Space");
    if (i === 5) await p.keyboard.press("ArrowLeft");
    const image = await p.screenshot();
    await sharp(image)
      .webp({ quality: 88 })
      .toFile(path + "shot" + i + ".webp");
    await sharp(image)
      .resize(430)
      .jpeg()
      .toFile(path + "shot" + i + ".jpg");
  }
  await p.waitForSelector("#restart", { timeout: 100000 });
  await p.screenshot({ path: path + "over.jpg" });
  const data = await p.evaluate(() =>
    JSON.parse(localStorage.getItem("ats.arcade.v1")),
  );
  assert(data.games["highway-outlaws"].best > 0);
  await p.reload();
  await p.waitForSelector("#play");
  assert(
    (await p.textContent(".progress-line")).includes(
      String(data.games["highway-outlaws"].best),
    ),
  );
  await p.close();
  await p.video().saveAs(path + "highway.webm");
  await p.video().delete();
  console.log("End and best persisted", data.games);
} finally {
  await browser.close();
}
