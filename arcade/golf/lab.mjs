import { chromium, webkit, firefox } from "playwright";
import sharp from "sharp";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
export async function lab(folder, port, fn) {
  const engine = process.env.ENGINE ?? "chromium",
    driver = { chromium, webkit, firefox }[engine];
  const b = await driver.launch(
    engine === "chromium" ? { channel: "chromium" } : {},
  );
  try {
    const dir = "arcade/" + folder + "/";
    const out = dir + "evidence/";
    await fs.mkdir(out, { recursive: true });
    const opts = {
      viewport: { width: 428, height: 926 },
      locale: "en-US",
      hasTouch: true,
      isMobile: engine !== "firefox",
    };
    const p = await b.newPage({
      ...opts,
      ...(process.env.VIDEO
        ? { recordVideo: { dir: out, size: opts.viewport } }
        : {}),
    });
    const issues = [];
    p.setDefaultTimeout(6500);
    p.on("console", (m) => {
      if (m.type() === "error") issues.push(m.text().slice(0, 200));
    });
    p.on("pageerror", (e) => issues.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) issues.push(r.url());
    });
    const wait = (ms) => p.waitForTimeout(ms);
    const snap = async () => p.evaluate(() => window.atsSnapshot?.());
    const shot = async (name, width, height, asset = false) => {
      if (width) await p.setViewportSize({ width, height });
      await wait(190);
      if (engine === "webkit") return;
      const noHUD = asset && name === "cover";
      if (noHUD)
        await p.evaluate(() => {
          for (const el of document.querySelectorAll("#hud,#tools"))
            el.style.visibility = "hidden";
        });
      const src = await p.screenshot();
      if (noHUD)
        await p.evaluate(() => {
          for (const el of document.querySelectorAll("#hud,#tools"))
            el.style.removeProperty("visibility");
        });
      if (asset)
        await sharp(src)
          .webp({ quality: 89 })
          .toFile(dir + name + ".webp");
      await sharp(src)
        .resize({ width: Math.min(720, p.viewportSize().width) })
        .jpeg({ quality: 84 })
        .toFile(out + name + ".jpg");
    };
    const open = async () => {
      await p.goto("http://127.0.0.1:" + port + "/games/?seed=1701");
      await p.click("#play");
      await p.waitForFunction(() => !!window.atsSnapshot?.());
    };
    const perf = () =>
      p.evaluate(async () => {
        const frames = [];
        for (let i = 0; i < 76; i++)
          frames.push(await new Promise(requestAnimationFrame));
        return [
          75000 / (frames.at(-1) - frames[0]),
          frames
            .slice(1)
            .map((n, i) => n - frames[i])
            .sort((a, b) => a - b)[71],
        ];
      });
    await fn({ p, open, wait, snap, shot, perf, assert, engine });
    console.log({ engine, issues });
    assert.deepEqual(issues, []);
    await p.close();
    if (process.env.VIDEO) {
      await p.video().saveAs(out + "play.webm");
      await p.video().delete();
    }
  } finally {
    await b.close();
  }
}
