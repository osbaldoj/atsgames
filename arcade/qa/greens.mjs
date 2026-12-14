import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
import fs from "node:fs/promises";
const out = "arcade-results/";
await fs.mkdir(out, { recursive: true });
for (const engine of [chromium, webkit]) {
  const wk = engine === webkit,
    browser = await engine.launch(wk ? {} : { channel: "chromium" });
  try {
    const p = await browser.newPage({
      viewport: { width: 428, height: 926 },
      isMobile: true,
      hasTouch: true,
      locale: "es-MX",
    });
    p.setDefaultTimeout(8500);
    const issues = [];
    p.on("console", (m) => {
      if (m.type() === "error") issues.push(m.text().slice(0, 120));
    });
    p.on("pageerror", (e) => issues.push(e.message));
    p.on("response", (r) => {
      if (r.status() >= 400) issues.push(r.url());
    });
    const shot = async (name) => {
      if (!wk) {
        const image = await p.screenshot({caret:"initial"});
        await sharp(image)
          .webp({ quality: 87 })
          .toFile(out + name + ".webp");
        await sharp(image)
          .resize({ width: Math.min(780, p.viewportSize().width) })
          .jpeg()
          .toFile(out + name + ".jpg");
      }
    };
    await p.goto((process.env.BASE ?? "http://localhost:8792") + "/games/");
    await p.click('#library a[href*="voxel-golf"]');
    await p.waitForSelector("#play");
    await shot("golf-home");
    await p.tap("#play");
    await p.tap("#players");
    await p.waitForTimeout(350);
    await shot("golf-phone");
    await p.tap("#swing");
    await p.tap("#golfNext");
    await p.waitForFunction(() =>
      document.querySelector("#stroke").innerText.includes("P2"),
    );
    await p.setViewportSize({ width: 1280, height: 720 });
    await p.waitForTimeout(180);
    await shot("green-1");
    await p.mouse.move(500, 310);
    await p.mouse.down();
    await p.mouse.move(500, 412, { steps: 8 });
    await p.mouse.up();
    await p.tap("#golfNext");
    await p.waitForFunction(() =>
      document.querySelector("#stroke").innerText.includes("2/"),
    );
    await p.waitForTimeout(150);
    await shot("green-2");
    await p.keyboard.down("ArrowRight");
    await p.waitForTimeout(370);
    await p.keyboard.up("ArrowRight");
    await p.keyboard.press("Space");
    await p.waitForTimeout(420);
    await shot("green-3");
    await p.tap("#pause");
    await p.tap("#restart");
    await p.waitForSelector("#swing");
    assert.match(await p.innerText("#stroke"), /2\/18/);
    await p.tap("#pause");
    await p.tap("#exit");
    await p.waitForSelector(".catalog #library");
    // An older Classic checkpoint must survive map detours, quitting and retries.
    await p.addInitScript(() => {
      const key = "ats.arcade.v1",
        profile = JSON.parse(localStorage[key] || "{}");
      if (sessionStorage.golfFixture) return;
      sessionStorage.golfFixture = "1";
      profile.version = 2;
      profile.games = {
        ...profile.games,
        "voxel-golf": { resume: 7, stars: 8, strokes: 20, hole0: 1 },
      };
      localStorage[key] = JSON.stringify(profile);
    });
    await p.goto(
      (process.env.BASE ?? "http://localhost:8792") + "/games/voxel-golf/",
    );
    await p.tap("#play");
    await p.tap("#launch");
    const checkHole = async () =>
      assert.match(await p.innerText("#stroke"), /8\/18[\s\S]*★ 8/);
    await checkHole();
    await p.tap("#pause");
    await p.tap('[data-golf="reset"]');
    await p.tap(".vgBack");
    await checkHole();
    await p.tap("#pause");
    const menu = p.locator('[data-golf="home"]');
    assert.equal(await menu.count(), 1);
    assert.equal(
      await p.locator("#panel button:visible").nth(1).getAttribute("data-golf"),
      "home",
    );
    await menu.tap();
    await p.tap('[data-go="tours"]');
    await p.tap('[data-go="play:classic"]');
    await checkHole();
    await p.mouse.move(600, 350);
    await p.mouse.down();
    await p.mouse.move(600, 385);
    await p.mouse.up();
    await p.waitForFunction(() => {
      const saved = JSON.parse(localStorage["ats.arcade.v1"]).games[
        "voxel-golf"
      ];
      return saved.classic_strokes === 1 && saved.classic_rolling === 0;
    });
    const state = () =>
      p.evaluate(() => {
        const s = JSON.parse(localStorage["ats.arcade.v1"]).games["voxel-golf"];
        return [s.classic_x, s.classic_z, s.classic_strokes];
      });
    const prior = await state();
    await p.reload();
    await p.tap("#play");
    await p.tap("#launch");
    await checkHole();
    assert.deepEqual(await state(), prior);
    await p.tap("#pause");
    await p.tap("#restart");
    await checkHole();
    assert.equal((await state())[2], 0);
    console.log(engine.name(), issues);
    assert.deepEqual(issues, []);
  } finally {
    await browser.close();
  }
}
