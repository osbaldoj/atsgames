import { chromium } from "playwright";
import { resolve } from "node:path";
import { pathToFileURL } from "node:url";
const [video, ...times] = process.argv.slice(2);
const b = await chromium.launch();
try {
  const p = await b.newPage({ viewport: { width: 1280, height: 720 } });
  await p.goto(pathToFileURL(resolve(video)).href);
  await p.waitForSelector("video");
  console.log(await p.evaluate(() => document.querySelector("video").duration));
  for (const t of times) {
    await p.evaluate(async (t) => {
      const v = document.querySelector("video");
      v.pause();
      v.currentTime = +t;
      await new Promise((r) => (v.onseeked = r));
    }, t);
    await p
      .locator("video")
      .screenshot({ path: video.replace(".webm", "-" + t + ".png") });
  }
} finally {
  await b.close();
}
