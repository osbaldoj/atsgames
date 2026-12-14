// Run against the built preview, using real controls and the visible HUD.
import { chromium } from "playwright";
import sharp from "sharp";
const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    locale: "en-US",
    serviceWorkers: "block",
  });
  await page.goto(
    (process.env.BASE ?? "http://127.0.0.1:8810") +
      "/games/voxel-golf/?seed=1701",
  );
  await page.click("#play");
  await page.click("#launch");
  for (const [n, hole] of [0, 28, 35].entries()) {
    if (hole) {
      await page.click("#courses");
      if (await page.locator(".vgHoles").isVisible())
        await page.click(".vgBack");
      await page.click(`[data-go="world:${Math.floor(hole / 6)}"]`);
      await page.click(`#golfClub [data-hole="${hole}"]`);
      await page.click(`[data-go="practice:${hole}"]`);
    }
    await page.waitForTimeout(850);
    await sharp(await page.screenshot())
      .webp({ quality: 89 })
      .toFile(new URL(`../art/green-${n + 1}.webp`, import.meta.url).pathname);
  }
} finally {
  await browser.close();
}
