import { chromium, webkit, firefox } from "playwright";
import assert from "node:assert/strict";
const base = process.env.BASE || "http://localhost:8792";
for (const engine of process.env.FIREFOX ? [firefox] : [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium
      ? { channel: "chromium" }
      : engine === firefox
        ? { timeout: 25000, headless: false }
        : {},
  );
  try {
    const p = await b.newPage({
      locale: "es-MX",
      viewport: { width: 390, height: 844 },
      hasTouch: true,
    });
    p.setDefaultTimeout(8000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    await p.goto(base + "/games/");
    await p.waitForSelector("#profile");
    await p.evaluate(() =>
      localStorage.setItem(
        "ats.arcade.v1",
        JSON.stringify({
          version: 1,
          language: "es",
          games: { "voxel-golf": { best: 256 } },
          favorites: ["voxel-golf"],
        }),
      ),
    );
    await p.reload();
    await p.waitForSelector("#explore");
    assert.match(await p.textContent("h1"), /ATS Arcade/);
    assert.equal(await p.locator(".picks a").count(), 3);
    await p.click("#explore");
    await p.click("#profile");
    await p.fill("#nick", "J");
    await p.click('[data-face="1"]');
    await p.click("#close");
    await p.fill("#search", "voxel");
    assert.equal(await p.locator(".tile").count(), 1);
    assert.match(await p.innerText(".tile"), /256/);
    await p.selectOption("#genre", "racing");
    assert.equal(await p.locator(".tile").count(), 0);
    await p.click("#library nav button:first-child");
    const tiles = await p.locator(".tile").count();
    assert(tiles >= 4);
    await p.setViewportSize({ width: 2560, height: 1440 });
    await p.click('a.tile[href*="honey-dash"]');
    await p.click("#game-options");
    await p.press("#sense", "ArrowRight");
    await p.click("#close");
    await p.click("#play");
    await p.waitForSelector("#honey");
    await p.keyboard.down("Space");
    await p.waitForTimeout(300);
    await p.keyboard.up("Space");
    await p.click("#pause");
    await p.click("#exit");
    await p.reload();
    await p.waitForSelector("#profile");
    const data = await p.evaluate(() =>
      JSON.parse(localStorage.getItem("ats.arcade.v1")),
    );
    assert.equal(data.avatar, 1);
    assert.equal(data.nickname, "J");
    assert.equal(data.recent[0], "honey-dash");
    assert.equal(data.options["honey-dash"].sensitivity, 1.01);
    console.log(engine.name(), tiles, "titles", errors);
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
