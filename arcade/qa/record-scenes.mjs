// Capture real input sequences from a local ATS_QA preview only.
import { chromium } from "playwright";
import { existsSync, readFileSync, mkdirSync } from "node:fs";
import { execFileSync } from "node:child_process";
const origin = new URL(process.env.BASE ?? "http://127.0.0.1:8927");
if (!["127.0.0.1", "localhost"].includes(origin.hostname))
  throw Error("Local preview required");
const recipes = Object.assign(
  {},
  ...["quick/scenes", "studio/scenes", "qa/extra-scenes"].map((name) =>
    JSON.parse(readFileSync("arcade/" + name + ".json")),
  ),
);
const browser = await chromium.launch({ channel: "chromium" });
const output = "arcade/previews/";
const dir = "arcade-results/experience/clips";
mkdirSync(dir, { recursive: true });
const ids = process.argv.slice(2);
const queue = Object.keys(recipes).filter((id) =>
  ids.length ? ids.includes(id) : !existsSync(output + id + ".mp4"),
);
async function capture(id) {
  const size = { width: 960, height: 540 };
  const ctx = await browser.newContext({
    viewport: size,
    serviceWorkers: "block",
    recordVideo: { dir, size },
  });
  const page = await ctx.newPage(),
    video = page.video();
  page.setDefaultTimeout(4000);
  try {
    await page.goto(origin.origin + "/games/" + id + "/?seed=1701");
    await page.click("#play");
    await page.waitForSelector(".quick-play");
    await page.evaluate(() => document.fonts.ready);
    const [x, y, s] = await page.evaluate(
      () => window.atsSnapshot()?.area || [0, 0, 1],
    );
    const { actions = recipes[id], speed = 1 } = recipes[id];
    const delay = Math.min(
      700 * speed,
      Math.max(
        65,
        (3450 * speed -
          actions.reduce((n, a) => n + (typeof a === "number" ? a : 0), 0)) /
          actions.filter((a) => typeof a !== "number").length,
      ),
    );
    const start = Date.now();
    for (const a of actions) {
      if (typeof a === "number") {
        await page.waitForTimeout(a);
        continue;
      }
      if (a.tap) await page.locator(a.tap).first().click({ timeout: 1500 });
      else if (typeof a === "string") await page.keyboard.press(a);
      else {
        await page.mouse.move(x + s * a[0], y + s * a[1]);
        await page.mouse.down();
        if (a.length === 4)
          await page.mouse.move(x + s * a[2], y + s * a[3], { steps: 7 });
        await page.mouse.up();
      }
      await page.waitForTimeout(delay);
    }
    await page.waitForTimeout(Math.max(180, start + 4100 * speed - Date.now()));
    const elapsed = (Date.now() - start) / 1000;
    if (await page.isVisible("#restart")) throw Error("ended early");
    await ctx.close();
    execFileSync(process.env.FFMPEG || "ffmpeg", [
      "-loglevel",
      "error",
      "-y",
      "-sseof",
      String(-Math.min(4 * speed, elapsed - 0.06)),
      "-i",
      await video.path(),
      "-an",
      "-vf",
      `setpts=(PTS-STARTPTS)/${speed},scale=640:360,fps=20`,
      "-c:v",
      "libx264",
      "-crf",
      "25",
      "-preset",
      "fast",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      output + id + ".mp4",
    ]);
    console.log("OK", id);
  } catch (e) {
    console.error("REVIEW", id, e.message.slice(0, 105));
    process.exitCode = 1;
  } finally {
    await ctx.close();
    await video.delete();
  }
}
async function run() {
  while (queue.length) await capture(queue.shift());
}
try {
  await Promise.all([run(), run()]);
} finally {
  await browser.close();
}
