// Run against the QA preview build. The clock only schedules inputs and frames.
// The actual game calculates every collision, transition and reward.
import { chromium } from "playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
import { mkdir } from "node:fs/promises";
const dir = "arcade-results/pinball",
  movie = !!process.env.MOVIE;
const root = process.env.BASE || "http://127.0.0.1:8954";
const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 720 },
    serviceWorkers: "block",
  });
  const lang = movie ? "es" : "en";
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  await mkdir(dir + "/frames", { recursive: true });
  await page.clock.install({ time: new Date("2026-01-01T00:00:00Z") });
  await page.goto(root + "/games/pinball/?seed=14&lang=" + lang);
  await page.click("#play");
  await page.waitForSelector(".nova");
  await page.evaluate(() => document.fonts.ready);
  await page.clock.pauseAt(new Date("2026-01-01T00:00:08Z"));
  const snapshot = () => page.evaluate(() => window.atsSnapshot());
  const grab = async (n) =>
    sharp(await page.screenshot())
      .webp({ quality: 92 })
      .toFile("arcade/pinball/shot" + n + ".webp");
  let frame = 0;
  const saveFrame = async () => {
    if (movie)
      await page.screenshot({
        type: "jpeg",
        quality: 93,
        path: dir + "/frames/" + String(frame++).padStart(4, "0") + ".jpg",
      });
  };
  // Run to an exact simulation tick, sampling one video frame per three ticks.
  let tick = 0;
  async function until(n) {
    while (tick < n) {
      await page.clock.runFor(
        Math.min(48, Math.ceil(((n - tick) * 1000) / 60)),
      );
      const state = await snapshot();
      assert(state?.active, "Round interrupted at " + tick);
      const next = Math.round(state.time * 60);
      if (movie && Math.floor(next / 3) > Math.floor(tick / 3))
        await saveFrame();
      tick = next;
    }
    assert.equal(tick, n);
  }
  await page.clock.runFor(200);
  assert(
    await page.evaluate(() => {
      const c = document.querySelector("canvas");
      const [x, y, s] = window.atsSnapshot().area,
        d = c.width / c.clientWidth;
      return (
        c
          .getContext("2d")
          .getImageData((x + s * 160) * d, (y + s * 237) * d, 1, 1).data[3] > 0
      );
    }),
    "Missing playfield",
  );
  if (!movie) await grab(1);
  await page.keyboard.press("Space");
  await until(156);

  await until(269);
  await page.keyboard.press("ArrowLeft");
  await until(425);
  assert.equal((await snapshot()).live.length, 2);
  await page.keyboard.press("ArrowLeft");
  await until(437);
  const armed = await snapshot();
  assert(armed.armed);
  if (!movie) {
    await grab(3);
    // A tilted detail of the current table. Keep the playfield central for tile crops.
    const cover = await page.evaluate(({ area: [x, y, s] }) => {
      const source = document.querySelector("canvas"),
        d = source.width / source.clientWidth;
      const poster = document.createElement("canvas");
      poster.width = 1440;
      poster.height = 600;
      const c = poster.getContext("2d");
      const sky = c.createLinearGradient(0, 0, 1440, 600);
      sky.addColorStop(0, "#070e25");
      sky.addColorStop(0.55, "#633279");
      sky.addColorStop(1, "#331536");
      c.fillStyle = sky;
      c.fillRect(0, 0, 1440, 600);
      for (let i = 0; i < 115; i++) {
        c.fillStyle = i % 3 ? "#ffffff70" : "#fd85be66";
        c.beginPath();
        c.ellipse(
          (i * 503) % 1440,
          (i * 289) % 600,
          i % 4 ? 2 : 44,
          1.6,
          -0.28,
          0,
          Math.PI * 2,
        );
        c.fill();
      }
      c.save();
      c.translate(829, 280);
      c.rotate(-0.18);
      c.scale(2.18, 2.18);
      c.shadowColor = "#080522";
      c.shadowBlur = 34;
      c.drawImage(
        source,
        x * d,
        y * d,
        360 * s * d,
        536 * s * d,
        -160,
        -251,
        360,
        536,
      );
      c.restore();
      return poster.toDataURL();
    }, armed);
    await sharp(Buffer.from(cover.split(",")[1], "base64"))
      .webp({ quality: 92 })
      .toFile("arcade/pinball/cover.webp");
  }
  await until(447);
  const result = await snapshot();
  assert.equal(result.jackpots, 1);
  assert.equal(result.balls, 4);
  await until(500);
  if (!movie) {
    await page.click("#novaOpen");
    await page.click("#novaMode");
    await page.click("#novaContinue");
    await page.keyboard.press("Space");
    tick = 0;
    await until(156);
    assert((await snapshot()).rush);
    await grab(2);
  }
  assert.deepEqual(errors, []);
  console.log("Pinball capture", lang, frame, JSON.stringify(result));
} finally {
  await browser.close();
}
