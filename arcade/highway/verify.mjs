import assert from "node:assert/strict";
import { chromium, webkit, firefox } from "playwright";
import sharp from "sharp";
import fs from "node:fs/promises";
const [game = "highway", pass = "1", engine = "chromium", variant = "0"] =
  process.argv.slice(2);
const root = "arcade/" + game + "/",
  port = { highway: 8811, drift: 8912, kart: 8915 }[game];
const browser = await { chromium, webkit, firefox }[engine].launch(
  engine === "chromium" ? { channel: "chromium" } : {},
);
const screens = [
  [390, 844],
  [428, 926],
  [844, 390],
  [1024, 768],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
];
const folder = root + "test-results/";
await fs.mkdir(folder, { recursive: true });
const errors = [];
try {
  const page = await browser.newPage({
    viewport: { width: 428, height: 926 },
    hasTouch: true,
    isMobile: engine !== "firefox",
    ...(pass === "6" && engine === "chromium"
      ? { recordVideo: { dir: folder, size: { width: 640, height: 640 } } }
      : {}),
  });
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 240));
  });
  page.setDefaultTimeout(6000);
  await page.goto("http://127.0.0.1:" + port + "/games/?seed=1701");
  await page.waitForSelector("#play");
  const snap = () =>
    page.evaluate(() => ({ ...window.atsSnapshot(), actors: undefined }));
  const wait = (ms) => page.waitForTimeout(ms);
  const photo = async (name, hero = false) => {
    if (engine !== "chromium") return;
    const data = await page.screenshot();
    const file = folder + pass + "-" + variant + "-" + name + ".webp";
    await sharp(data)
      .resize({ width: Math.min(700, page.viewportSize().width) })
      .webp({ quality: 86 })
      .toFile(file);
    if (hero)
      await sharp(data)
        .webp({ quality: 90 })
        .toFile(root + name + ".webp");
  };
  await page.tap("#play");
  await page.waitForFunction(() => window.atsSnapshot?.());
  await wait(280);
  const before = await snap();
  if (game === "highway") {
    if (await page.isVisible("#garage")) {
      await page.tap("#garage");
      await page.tap("#respray");
      await page.tap("#goDrive");
    }
    await page.tap("[data-act=right]");
    await wait(455);
    assert((await snap()).x > 2);
    await page.tap("[data-act=boost]");
  } else {
    if (await page.isVisible("#selectTrack")) {
      for (let i = 0; i < Number(variant); i++) await page.tap("#selectTrack");
      await page.tap("#launch");
    }
  }
  await wait(500);
  await photo("mobile");
  await page.keyboard.down("ArrowLeft");
  await wait(320);
  await page.keyboard.up("ArrowLeft");
  await page.tap("#pause");
  await page.waitForSelector("#resume");
  const paused = await snap();
  await wait(100);
  assert.deepEqual(await snap(), paused);
  await page.tap("#resume");
  await page.setViewportSize({ width: 1366, height: 768 });
  await wait(210);
  await photo("wide");
  const frames = await page.evaluate(async () => {
    const arr = [];
    for (let i = 0; i < 42; i++)
      arr.push(await new Promise(requestAnimationFrame));
    return Math.round(41000 / (arr.at(-1) - arr[0]));
  });
  if (pass === "6") {
    for (const [width, height] of screens) {
      await page.setViewportSize({ width, height });
      await wait(140);
      assert(
        await page.evaluate(() =>
          [...document.querySelectorAll("#hud button")]
            .filter((b) => b.offsetWidth)
            .every((b) => {
              const r = b.getBoundingClientRect();
              return (
                r.left >= -1 &&
                r.right <= innerWidth + 1 &&
                r.bottom <= innerHeight + 1
              );
            }),
        ),
      );
    }
  }
  console.log(
    game,
    pass,
    engine,
    variant,
    JSON.stringify({ before, after: await snap(), frames, errors }),
  );
  assert.deepEqual(errors, []);
  await page.tap("#pause");
  await page.tap("#restart");
  if (game === "highway") await page.tap("#restart[data-confirm]");
  await page.waitForFunction(() => window.atsSnapshot?.());
  await wait(200);
  await page.tap("#pause");
  await page.tap("#exit");
  await page.waitForSelector("#play");
  await page.close();
  if (page.video()) {
    await page.video().saveAs(folder + "run.webm");
    await page.video().delete();
  }
} finally {
  console.log("errors", errors);
  await browser.close();
}
