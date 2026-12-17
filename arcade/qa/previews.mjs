// Local preview build only. Record actual games in isolated guest contexts.
import { chromium } from "playwright";
import { sample } from "../classics/sample.mjs";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { execFileSync } from "node:child_process";
const origin = process.env.BASE || "http://127.0.0.1:8856";
if (!["127.0.0.1", "localhost"].includes(new URL(origin).hostname))
  throw Error("Use a local build");
const actions = JSON.parse(readFileSync("arcade/classics/actions.json"));
const out = "arcade/previews";
mkdirSync(out, { recursive: true });
const b = await chromium.launch({ channel: "chromium" });
const base = origin + "/games/";
const first = await b.newPage();
await first.goto(base);
const games = await first.evaluate(() =>
  JSON.parse(document.body.dataset.games),
);
await first.close();
async function record(g) {
  const id = g.id,
    file = out + "/" + id + ".mp4";
  const size = { width: 960, height: 540 };
  const ctx = await b.newContext({
    viewport: size,
    serviceWorkers: "block",
    recordVideo: { dir: "arcade-results/raw", size },
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(3500);
  const video = p.video();
  try {
    await p.goto(base + id + "/?seed=1324");
    await p.click("#play");
    await p.waitForSelector(g.readySelector);
    if (id === "number-grid") await p.click("#sdk-level-1");
    const go = p
      .locator("#launch:visible,#gs-begin:visible,#sk-start:visible")
      .first();
    if (await go.count()) await go.click();
    await p.evaluate(() => {
      for (const el of document.querySelectorAll(
        "#tools,.table-title,.table-bar",
      ))
        el.hidden = true;
      return document.fonts.ready;
    });
    let seq = g.classic ? await sample(p, id, actions) : [];
    if (id === "eight-ball-pool" && await p.isVisible("#pb-start")) await p.click("#pb-start");
    if (id === "kingdom-defense") {
      await p.click('[data-rune="3"]');
      await p.click('[data-site="23"]');
      await p.click('[data-cmd="close"]');
      await p.click('[data-rune="4"]');
      await p.click('[data-site="25"]');
      await p.click('[data-cmd="start"]');
      await p.click('[data-cmd="speed"]');
    }
    if (id === "fifteen") {
      const j = Number(await p.locator(".hole").getAttribute("data-move"));
      seq = [j < 12 ? j + 4 : j - 4, j, j % 4 ? j - 1 : j + 1, j];
    }
    if (id === "kart-racing" || id === "drift-king") {
      await p.keyboard.down("ArrowUp");
      await p.waitForTimeout(3000);
    }
    if (["space-miner", "island-survivor"].includes(id))
      await p.keyboard.down("ArrowRight");
    await p.waitForTimeout(380);
    const start = Date.now();
    const sleepUntil = (ms) =>
      p.waitForTimeout(Math.max(0, start + ms - Date.now()));
    for (let n = 0; n < Math.max(8, seq.length); n++) {
      await sleepUntil(300 + n * 670);
      if (id === "mahjong-solitaire") {
        if (n % 2 === 0) await p.click(".mj [data-op=hint]");
        await p.locator(".mj .mj-hint:not(.mj-picked)").first().click();
      }
      if (id === "fruit-merge")
        await p.mouse.click(
          size.width * [0.57, 0.5, 0.68, 0.27, 0.75, 0.53, 0.47, 0.53][n],
          size.height * 0.52,
        );
      if (id === "eight-ball-pool" && n === 0) await p.click("#pb-shoot");
      if (seq[n] != null)
        await p
          .locator(`[data-move="${seq[n]}"]`)
          .first()
          .click({ timeout: 800 });
      if (id === "voxel-golf" && (await p.isVisible("#golfNext")))
        await p.click("#golfNext");
      if (id === "voxel-golf" && [0, 5].includes(n))
        await p.locator("#swing").click({ timeout: 800 });
      if (id === "island-tycoon") await p.click("#gather");
      if (id === "highway-outlaws" && [1, 4, 6].includes(n))
        await p.keyboard.press(
          n === 1 ? "ArrowRight" : n === 4 ? "Space" : "ArrowLeft",
        );
      if (["kart-racing", "drift-king"].includes(id) && [2, 5].includes(n)) {
        await p.keyboard.down("ArrowLeft");
        await p.waitForTimeout(180);
        await p.keyboard.up("ArrowLeft");
      }
      if (
        [
          "skate-rush",
          "honey-dash",
          "tiny-kingdom",
          "factory-idle",
          "island-survivor",
          "tower-builder",
        ].includes(id)
      )
        await p.keyboard.press("Space");
    }
    await sleepUntil(5680);
    if (await p.isVisible("#restart")) throw Error("ended early");
    await ctx.close();
    execFileSync(process.env.FFMPEG || "ffmpeg", [
      "-loglevel",
      "error",
      "-y",
      "-sseof",
      "-5.4",
      "-i",
      await video.path(),
      "-an",
      "-vf",
      "scale=640:360,fps=20",
      "-c:v",
      "libx264",
      "-crf",
      "26",
      "-preset",
      "fast",
      "-pix_fmt",
      "yuv420p",
      "-movflags",
      "+faststart",
      file,
    ]);
    console.log("OK", id);
  } catch (e) {
    console.log("REVIEW", id, e.message.slice(0, 130));
  } finally {
    await ctx.close();
    await video.delete();
  }
}
const ids = process.argv.slice(2);
const queue = games.filter((g) =>
  ids.length ? ids.includes(g.id) : !existsSync(out + "/" + g.id + ".mp4"),
);
async function next() {
  while (queue.length) await record(queue.shift());
}
try {
  await Promise.all([next(), next()]);
} finally {
  await b.close();
}
