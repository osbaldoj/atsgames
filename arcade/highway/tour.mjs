import { chromium } from "playwright";
import sharp from "sharp";
import fs from "node:fs/promises";
const browser = await chromium.launch({ channel: "chromium" });
const id = process.argv[2] || "zones";
try {
  const page = await browser.newPage({
    viewport: { width: 1366, height: 768 },
  });
  const out = "arcade/highway/test-results/";
  await fs.mkdir(out, { recursive: true });
  await page.goto("http://127.0.0.1:8811/games/?seed=1701");
  await page.click("#play");
  await page.waitForFunction(() => window.atsSnapshot?.());
  await page.evaluate(() => {
    let active = true;
    const drive = () => {
      const snap = window.atsSnapshot?.();
      if (!snap || !snap.armor) return;
      const { actors, distance, alert, speed, lane, copLane } = snap;
      const dangerous = actors.filter(
        (a) =>
          !a.hit &&
          a.kind !== "coin" &&
          a.gap >= -4 &&
          a.gap < (speed - a.speed) * 1.07,
      );
      const police = actors.some((a) => a.kind === "cop" && !a.hit);
      const safe = [0, -1, 1].filter(
        (l) =>
          !((alert || police) && l === copLane) &&
          !dangerous.some((a) => a.lane === l),
      );
      if (!safe.includes(lane) && safe.length) {
        const code = safe[0] > lane ? "ArrowRight" : "ArrowLeft";
        window.dispatchEvent(new KeyboardEvent("keydown", { code }));
        window.dispatchEvent(new KeyboardEvent("keyup", { code }));
      }
      setTimeout(drive, 192);
    };
    drive();
  });
  for (let i = 0; i < 5; i++) {
    await page.waitForFunction(
      (goal) =>
        window.atsSnapshot().distance >= goal || !window.atsSnapshot().armor,
      66 + i * 240,
      { timeout: 12000 },
    );
    const image = await page.screenshot();
    await sharp(image)
      .resize(520)
      .webp()
      .toFile(out + id + "-" + i + ".webp");
    const s = await page.evaluate(() => window.atsSnapshot());
    console.log(i, s.armor, s.distance, s.calls, s.geometries);
    if (!s.armor) break;
  }
} finally {
  await browser.close();
}
