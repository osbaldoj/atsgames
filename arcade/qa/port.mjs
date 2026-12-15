import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
import fs from "node:fs/promises";
const dir = process.env.OUTPUT || "arcade-results/";
await fs.mkdir(dir, { recursive: true });
for (const engine of [chromium, webkit]) {
  const wk = engine === webkit,
    browser = await engine.launch(wk ? {} : { channel: "chromium" });
  try {
    const p = await browser.newPage({
      viewport: { width: 428, height: 926 },
      serviceWorkers: "block",
      isMobile: true,
      hasTouch: true,
      locale: "es-MX",
    });
    const issues = [];
    for (const name of ["ratings", "discovery", "measure"])
      await p.route("**/games/" + name, (r) => r.fulfill({ json: {} }));
    p.on("console", (m) => {
      if (m.type() === "error") issues.push(m.text().slice(0, 140));
    });
    p.on("pageerror", (e) => issues.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) issues.push(r.url());
    });
    p.setDefaultTimeout(7000);
    await p.addInitScript(() => {
      const clock = Date.now;
      Date.now = () => clock() + Number(sessionStorage.offset || 0);
    });
    const advance = async (seconds) => {
      await p.evaluate(
        (s) =>
          (sessionStorage.offset =
            Number(sessionStorage.offset || 0) + s * 1000),
        seconds,
      );
      await p.waitForTimeout(210);
    };
    const state = () =>
      p.evaluate(
        () =>
          JSON.parse(localStorage.getItem("ats.arcade.v1")).games[
            "island-tycoon"
          ],
      );
    const snap = async (name, width, height) => {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(240);
      assert(
        await p.evaluate(() =>
          [...document.querySelectorAll("button")].every(
            (b) => b.getBoundingClientRect().bottom <= innerHeight + 1,
          ),
        ),
      );
      if (!wk) {
        const image = await p.screenshot();
        await sharp(image)
          .webp({ quality: 89 })
          .toFile(dir + name + ".webp");
        await sharp(image)
          .resize({ width: Math.min(840, width) })
          .jpeg()
          .toFile(dir + name + ".jpg");
      }
    };
    await p.goto(
      (process.env.BASE ?? "http://localhost:8792") + "/games/island-tycoon/",
    );
    await p.tap("#play");
    await p.waitForSelector("#gather");
    await snap("bay", 428, 926);
    await snap("bay-1", 1280, 720);
    for (let i = 0; i < 4; i++) await p.tap("#gather");
    await p.tap("#build");
    assert.equal((await state()).crew, 1);
    await advance(15);
    await p.tap("#build");
    await advance(14);
    await p.tap("#build");
    assert.equal((await state()).port, 1);
    await advance(48);
    await p.tap("#build");
    await snap("bay-2", 1280, 720);
    await p.reload();
    await advance(3600);
    await p.tap("#play");
    await p.waitForSelector("#build");
    assert((await state()).shells > 100);
    await p.tap("#build");
    for (const id of ["Expandir", "Faro"]) {
      for (
        let i = 0;
        i < 7 && !(await p.textContent("#plan")).includes(id);
        i++
      )
        await p.tap("#next");
      assert((await p.textContent("#plan")).includes(id));
      await p.tap("#build");
    }
    assert.equal((await state()).beacon, 1);
    await snap("bay-3", 1280, 720);
    await snap("bay-full", 375, 667);
    await snap("bay-wide", 844, 390);
    await p.tap("#pause");
    await p.tap("#itHome");
    await p.tap("#itContinue");
    assert.equal((await state()).beacon, 1);
    await p.tap("#itTrips");
    await p.tap("#itRoute5");
    await p.tap("#itTrade2");
    const partial = await state();
    assert.equal(partial.itLog6, 3);
    await p.tap("#pause");
    assert(
      await p
        .locator("#itHome")
        .evaluate((b) => b.getBoundingClientRect().bottom <= innerHeight),
    );
    await p.tap("#itHome");
    await p.tap("#itContinue");
    for (const key of [
      "itVoyage",
      "itLog6",
      "itProject",
      "itSailing",
      "beacon",
    ])
      assert.equal((await state())[key], partial[key]);
    await p.tap("#itTrade4");
    await p.tap("#itTrade0");
    await p.waitForSelector(".won");
    assert.equal((await state()).itHigh6, 36);
    await p.tap("#itIsland");
    await p.tap("#pause");
    await p.tap("#exit");
    await p.waitForSelector("#library");
    console.log(engine.name(), await state(), issues);
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
  }
}
