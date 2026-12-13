// Start node arcade/qa/lab.mjs farm 8839 first. FFMPEG can override the encoder.
import { chromium } from "playwright";
import sharp from "sharp";
import { execFileSync } from "node:child_process";
import { mkdir, unlink } from "node:fs/promises";
const dir = "arcade-results/farm";
await mkdir(dir, { recursive: true });
await mkdir("arcade/previews", { recursive: true });
const browser = await chromium.launch({ channel: "chromium" });
const url = process.env.FARM_URL || "http://127.0.0.1:8839/games/?lang=en";
async function open(page, elapsed = 4, stage = 6) {
  page.setDefaultTimeout(7000);
  page.on("pageerror", (e) => console.error(e.message));
  const data = {
    farmVersion: 1,
    stage,
    coins: 148,
    orders: 12,
    elapsed,
    stock0: 7,
    stock1: 3,
    stock3: 2,
    stock4: 2,
    stock5: 2,
    stock2: 1,
    harvests: 82,
  };
  [1, 1, 1, 2, 3, 2, 4, 3, 4].forEach((crop, i) => {
    data["crop" + i] = Math.min(crop, stage >= 3 ? 4 : 3);
    data["wet" + i] = 1;
    data["growth" + i] = 1;
  });
  await page.goto(url);
  await page.waitForSelector("#play");
  await page.evaluate((data) => {
    const key = "ats.arcade.v1";
    const save = JSON.parse(localStorage[key]);
    save.games["cozy-farm"] = { ...data, last: Date.now() };
    localStorage[key] = JSON.stringify(save);
  }, data);
  await page.reload();
  await page.click("#play");
  await page.waitForSelector("#homestead");
  await page.waitForTimeout(2500);
}
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 720 } });
  const save = async (name) =>
    sharp(await p.screenshot())
      .webp({ quality: 89 })
      .toFile("arcade/farm/" + name + ".webp");
  await open(p);
  await save("shot1");
  await p.evaluate(() => {
    for (const el of document.querySelectorAll("#homestead,#tools"))
      el.hidden = true;
  });
  await p.waitForTimeout(100);
  await save("cover");
  await open(p, 155);
  await p.click("#farm-shop");
  await p.click("#farm-job-1");
  await p.waitForTimeout(250);
  await save("shot2");
  await open(p, 85, 2);
  await p.click("#farm-tend");
  await p.click("#farm-tend");
  await p.click("#farm-tend");
  await p.waitForTimeout(180);
  await save("shot3");
  await p.close();
  const viewport = { width: 960, height: 540 };
  const context = await browser.newContext({
    viewport,
    recordVideo: { dir, size: viewport },
  });
  const v = await context.newPage();
  await open(v);
  await v.evaluate(() => (document.querySelector("#tools").hidden = true));
  const started = Date.now();
  const at = async (ms, id) => {
    await v.waitForTimeout(Math.max(0, ms + started - Date.now()));
    await v.click("#farm-" + id);
  };
  await at(630, "order");
  await at(1310, "tend");
  await at(2080, "seed");
  await at(2490, "seed");
  await at(2970, "tend");
  await at(4250, "order");
  await v.waitForTimeout(Math.max(0, started + 5580 - Date.now()));
  await context.close();
  const path = await v.video().path();
  const ff = (args) =>
    execFileSync(process.env.FFMPEG || "ffmpeg", [
      "-hide_banner",
      "-loglevel",
      "error",
      "-y",
      ...args,
    ]);
  const file = "arcade/previews/cozy-farm.mp4";
  ff([
    "-i",
    path,
    "-vf",
    "fps=20,scale=640:360:flags=lanczos,reverse,trim=start_frame=25:end_frame=133,reverse,setpts=PTS-STARTPTS",
    "-an",
    "-frames:v",
    "108",
    "-c:v",
    "libx264",
    "-crf",
    "23",
    "-pix_fmt",
    "yuv420p",
    "-movflags",
    "+faststart",
    file,
  ]);
  ff([
    "-i",
    file,
    "-vf",
    "fps=20,scale=160:-2,tile=9x12",
    "-frames:v",
    "1",
    dir + "/demo.jpg",
  ]);
  await unlink(path);
} finally {
  await browser.close();
}
