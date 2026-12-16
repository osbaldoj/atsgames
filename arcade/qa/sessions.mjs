import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chromium" });
try {
  const page = await b.newPage({
    viewport: { width: 390, height: 844 },
    locale: "en-US",
    isMobile: true,
    hasTouch: true,
  });
  page.setDefaultTimeout(9000);
  const errors = [];
  page.on("console", (m) => {
    if (m.type() === "error" || m.text().includes("Too many active"))
      errors.push(m.text().slice(0, 150));
  });
  page.on("pageerror", (e) => errors.push(e.message));
  const base = process.env.BASE ?? "http://localhost:8792";
  await page.goto(base + "/games/");
  const games = await page.evaluate(() =>
    JSON.parse(document.body.dataset.games),
  );

  const results = [];
  const shard = Number(process.env.SHARD || 0),
    total = Number(process.env.SHARDS || 1);
  for (const [i, g] of games.entries()) {
    if (i % total !== shard) continue;
    await page.goto(base + "/games/" + g.id + "/");
    await page.waitForSelector("#offline");
    await page.click("#offline");
    await page.waitForFunction(() =>
      document.querySelector("#offline").textContent.includes("Remove"),
    );
    await page.context().setOffline(true);
    await page.reload();
    await page.tap("#play");
    await page.waitForSelector(g.readySelector);
    const launch = page
      .locator("#launch:visible, #gs-begin:visible,#sk-start:visible")
      .first();
    if (await launch.count()) await launch.tap();
    const sample = await page.evaluate(async () => {
      let frames = [];
      for (let i = 0; i < 90; i++)
        frames.push(await new Promise(requestAnimationFrame));
      return Math.round((89000 / (frames.at(-1) - frames[0])) * 10) / 10;
    });
    for (let pass = 0; pass < 6; pass++) {
      await page.tap("#pause");
      await page.tap("#restart");
      if (await page.locator("#restart[data-confirm]:visible").count())
        await page.tap("#restart[data-confirm]");
      await page.waitForSelector(g.readySelector);
      await page.waitForTimeout(150);
      assert.equal(await page.locator("canvas").count(), 1);
    }
    const renderer = await page.evaluate((engine) => {
      if (engine === "board") {
        window.dispatchEvent(new Event("blur"));
        return "board";
      }
      const gl = document.querySelector("canvas").getContext("webgl2");
      if (!gl) {
        if (!document.querySelector("canvas").getContext("2d"))
          throw Error("No active renderer");
        window.dispatchEvent(new Event("blur"));
        return "2d";
      }
      const ext = gl.getExtension("WEBGL_lose_context");
      ext.loseContext();
      setTimeout(() => ext.restoreContext(), 280);
      return "webgl2";
    }, g.engine);
    await page.waitForSelector("#resume");
    await page.waitForTimeout(500);
    await page.click("#resume");
    await page.waitForTimeout(300);
    await page.tap("#pause");
    await page.tap("#exit");
    if (await page.locator("#exit[data-confirm]:visible").count())
      await page.tap("#exit[data-confirm]");
    await page.context().setOffline(false);
    results.push({
      id: g.id,
      renderer,
      fps: sample,
      offline: true,
      restarts: 6,
    });
  }
  console.log(results, errors);
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
