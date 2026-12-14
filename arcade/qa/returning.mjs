import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import config from "../daily.json" with { type: "json" };
import { mkdirSync } from "node:fs";
const base = process.env.BASE ?? "http://127.0.0.1:8891";
const out =
  "arcade-results/v2/" + (base.startsWith("https") ? "public" : "test");
mkdirSync(out, { recursive: true });
for (const engine of [chromium, webkit]) {
  const mobile = engine === webkit;
  const b = await engine.launch(mobile ? {} : { channel: "chromium" });
  const p = await b.newPage({
    locale: "es-MX",
    isMobile: mobile,
    hasTouch: true,
    viewport: mobile
      ? { width: 375, height: 667 }
      : { width: 1366, height: 768 },
  });
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => {
    if (new URL(r.url()).origin !== base || r.method() !== "GET")
      errors.push(r.method() + " " + r.url());
  });
  p.setDefaultTimeout(14500);
  const shot = async (name) => {
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(230);
    assert(
      await p.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth + 1,
      ),
      name,
    );
    await p.screenshot({
      path: out + "/" + name + "-" + engine.name() + ".jpg",
      quality: 90,
    });
  };
  const open = async (path) => {
    await p.goto(base + "/games/" + path);
    await p.waitForSelector("header");
  };
  try {
    await open("?lang=es");
    await shot("home");
    assert(await p.isVisible("#install svg"));
    for (const size of [375, 390, 428, 768, 844, 926, 1024, 1366, 1920, 2560]) {
      await p.setViewportSize({
        width: size,
        height: size === 844 ? 390 : size === 926 ? 428 : 768,
      });
      await p.click('[data-rotate="1"]');
      assert(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth <= innerWidth + 1 &&
            document.querySelector(".lead .row").getBoundingClientRect()
              .bottom <=
              document.querySelector(".lead").getBoundingClientRect().bottom +
                1,
        ),
        "hero " + size,
      );
    }
    await p.setViewportSize(
      mobile ? { width: 375, height: 667 } : { width: 1366, height: 768 },
    );
    await p.click('[data-rotate="1"]');
    assert.equal(await p.locator("[data-rail=resume]").count(), 0);
    for (const [query, id] of [
      ["国际象棋", "chess"],
      ["Xadrez", "chess"],
      ["数独", "number-grid"],
      ["ナンプレ", "number-grid"],
      ["Mühle", "mill"],
      ["Jogo da Velha", "three-in-row"],
    ]) {
      await p.fill("#search", query);
      assert.equal(await p.locator(".tile").count(), 1, query);
      assert.equal(await p.getAttribute(".tile", "href"), "/games/" + id + "/");
    }
    await p.fill("#search", "");
    await p.click(".open-daily");
    await p.waitForSelector(".daily-log");
    await shot("daily");
    assert.equal(await p.locator(".calendar span").count(), 14);
    assert.equal(await p.locator(".daily-main a").count(), 3);
    assert.equal(
      await p.locator(".extra-games a").count(),
      config.extras.length,
    );
    await p.locator(".extra-games").scrollIntoViewIfNeeded();
    await shot("extras");
    await open("mini-grid/");
    await p.waitForSelector('[data-mode="6x6"][aria-pressed="true"]');
    await p.tap("#play");
    await p.waitForSelector('.digits[data-size="6"]');
    for (const i of [110, 102]) await p.tap('[data-move="' + i + '"]');
    await p.tap("#pause");
    await p.tap("#exit");
    const resume = p.locator("[data-rail=resume]");
    await resume.waitFor();
    assert.equal(
      await resume.locator("a").getAttribute("href"),
      "/games/number-grid/?mode=6x6",
    );
    const log = await p.evaluate(() => localStorage["ats.classic.1.mini-grid"]);
    assert(log);
    await p.evaluate(() => {
      const k = "ats.arcade.v1",
        s = JSON.parse(localStorage[k]);
      s.recent = [
        "honey-dash",
        "number-grid",
        "voxel-golf",
        "island-tycoon",
        "chess",
      ];
      s.games["voxel-golf"] = { resume: 5 };
      s.games["island-tycoon"] = { shipments: 9 };
      localStorage[k] = JSON.stringify(s);
      localStorage["ats.classic.1.chess"] = "{malformed";
    });
    await p.reload();
    await resume.waitFor();
    assert.equal(await resume.locator("article").count(), 3);
    assert.match(await resume.innerText(), /Hoyo 6/);
    assert.match(await resume.innerText(), /Envíos · 9/);
    assert.equal(await p.locator("[data-rail=recent] article").count(), 2);
    await resume.scrollIntoViewIfNeeded();
    await shot("returning");
    await resume.locator('[data-quick*="mode=6x6"]').tap();
    await p.waitForSelector('.digits[data-size="6"]');
    assert.equal(
      await p.evaluate(() => localStorage["ats.classic.1.mini-grid"]),
      log,
    );
    await p.tap("#pause");
    await shot("pause");
    await p.tap("#exit");
    await p.tap("#profile");
    await p.getByRole("button", { name: "Luma", exact: true }).tap();
    assert(await p.locator('#avatars [title^="Luma GT"]').isDisabled());
    await shot("profile");
    await p.tap("#profile-done");
    assert(!(await p.isVisible("dialog")));
    await p.reload();
    const eyes = p.locator("#profile .companion-eyes");
    await eyes.waitFor();
    await p.emulateMedia({ reducedMotion: "reduce" });
    assert.equal(
      await eyes.evaluate((el) => getComputedStyle(el).animationName),
      "none",
    );
    await p.emulateMedia({ reducedMotion: "no-preference" });
    assert.equal(
      await eyes.evaluate((el) => getComputedStyle(el).animationName),
      "companion-blink",
    );
    const expected = await p.evaluate(() => {
      const featured = Array.from(
        document.querySelectorAll(".picks a"),
        (a) => a.pathname.split("/")[2],
      );
      return JSON.parse(document.body.dataset.games)
        .filter((g) => g.releaseOrder && !featured.includes(g.id))
        .sort((a, b) => a.releaseOrder - b.releaseOrder)
        .slice(0, 12)
        .map((g) => g.id);
    });
    assert.deepEqual(
      await p
        .locator('[data-rail="new"] .pick-card a')
        .evaluateAll((all) => all.map((a) => a.pathname.split("/")[2])),
      expected,
    );
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "cross-language search, daily calendar, restored Mini from old URL, saved vs recent, invalid save, guest stats OK",
    );
  } finally {
    await b.close();
  }
}
