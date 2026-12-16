import { chromium, webkit } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";

const base = process.env.BASE || "http://localhost:8918";
const folder =
  "arcade-results/polish/" +
  (base.startsWith("https:") ? "published" : "local");
await mkdir(folder, { recursive: true });
for (const engine of [chromium, webkit]) {
  const mobile = engine === webkit;
  const browser = await engine.launch(mobile ? {} : { channel: "chromium" });
  try {
    const page = await browser.newPage({
      serviceWorkers: "block",
      isMobile: mobile,
      hasTouch: mobile,
      locale: "es-MX",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    // Isolate fixtures, including network writes, even against a deployed build.
    await page.route("**/*", (r) =>
      ["GET", "HEAD"].includes(r.request().method()) ? r.continue() : r.abort(),
    );
    await page.goto(base + "/es/");
    await page.waitForSelector(".poster");
    const sizes = mobile ? [390, 320, 768] : [1366, 1024, 1180];
    for (const count of [0, 1, 2, 3, 4, 7]) {
      await page.evaluate((count) => {
        const ids = [
          "chess",
          "draughts",
          "go",
          "backgammon",
          "mill",
          "oware",
          "alquerque",
        ].slice(0, count);
        localStorage.setItem(
          "ats.arcade.v1",
          JSON.stringify({ version: 2, recent: ids }),
        );
        for (const id of ids)
          localStorage.setItem(
            "ats.board.2." + id,
            JSON.stringify({
              turns: [
                [52, 36],
                [12, 28],
                [62, 45],
                [1, 18],
              ],
            }),
          );
      }, count);
      await page.reload();
      await page.waitForSelector(".poster");
      const section = page.locator("[data-section=saved]");
      assert.equal(await section.locator(".resume").count(), count);
      assert.equal(
        await section.locator(".save-list").count(),
        +(count > 0 && count < 4),
      );
      assert.equal(await section.locator(".strip").count(), +(count >= 4));
      const keys = await page
        .locator(".shelf-row")
        .evaluateAll((nodes) => nodes.map((el) => el.dataset.section));
      assert.deepEqual(
        keys,
        ["saved", "featured", "personal", "updated", "short", "library"].filter(
          (key) => keys.includes(key),
        ),
      );
      assert.equal(
        await page
          .locator(".highlights ~ .toolbar + .chosen + #library")
          .count(),
        1,
      );
      if (!count) continue;
      assert.match(
        await section.locator(".game-link > small").first().innerText(),
        /4 movimientos/,
      );
      const genres = await page.evaluate(() => {
        const games = JSON.parse(document.body.dataset.games);
        return Array.from(
          document.querySelectorAll("[data-section=personal] .poster"),
          (el) => games.find((g) => g.id === el.dataset.id).category,
        );
      });
      assert.equal(genres.length, 6);
      assert(
        new Set(genres).size >= 3 &&
          genres.filter((g) => g === "board").length <= 2,
        genres.join(","),
      );
      for (const width of sizes) {
        await page.setViewportSize({ width, height: mobile ? 844 : 960 });
        await page.waitForTimeout(250);
        const faults = await section.evaluate((root) => {
          const issues = [];
          if (document.documentElement.scrollWidth > innerWidth)
            issues.push("overflow");
          for (const card of root.querySelectorAll(".poster")) {
            const rect = (selector) =>
              card.querySelector(selector).getBoundingClientRect();
            const play = rect(".resume");
            for (const s of [
              ".badges",
              ".game-link>small",
              ".like",
              ".game-link>b",
            ]) {
              const other = rect(s);
              if (
                play.left < other.right &&
                play.right > other.left &&
                play.top < other.bottom &&
                play.bottom > other.top
              )
                issues.push([s, card.dataset.id]);
            }
            if (
              card.scrollWidth > card.clientWidth + 2 ||
              play.right > card.getBoundingClientRect().right + 1
            )
              issues.push(card.dataset.id);
          }
          return issues;
        });
        assert.deepEqual(faults, [], JSON.stringify({ width, count, faults }));
        if (width === sizes[0] && [1, 3, 4].includes(count))
          await page.screenshot({
            path: folder + "/saved-" + count + "-" + engine.name() + ".jpg",
            quality: 88,
          });
      }
      console.log(engine.name(), count, genres.join(","));
    }
    await page.locator(".all-games").click();
    await page.waitForSelector(".highlights", { state: "hidden" });
    assert.equal(
      await page.locator("#library .poster").count(),
      await page.evaluate(() => JSON.parse(document.body.dataset.games).length),
    );
    await page.goto(base + "/games/highway-outlaws/?lang=es");
    await page.waitForSelector("[data-method]");
    const active = page.locator("#bindings button[aria-pressed=true]");
    assert.equal(
      await active.getAttribute("data-method"),
      mobile ? "touch" : "keyboard",
    );
    for (const [name, test] of [
      ["gamepad", /LT/],
      ["keyboard", /Espacio/],
      ["touch", /Desliza/],
    ]) {
      await page.click('[data-method="' + name + '"]');
      assert.equal(await active.getAttribute("data-method"), name);
      assert.match(await page.innerText(".bindings"), test);
    }
    // Verify the actual save format independently of the card-count fixtures.
    await page.evaluate(() => localStorage.clear());
    await page.goto(base + "/games/chess/?lang=es");
    await page.click("#play");
    await page.click("[data-mode-choice=local]");
    await page.click("#launch");
    await page.click('[data-move="52"]');
    await page.click('[data-move="36"]');
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("ats.board.2.chess") ?? "null")?.turns
          .length === 1,
    );
    await page.click("#pause");
    await page.click("#exit");
    await page.goto(base + "/es/");
    await page.waitForSelector("[data-section=saved] [data-id=chess] .resume");
    await page.locator("[data-section=saved] [data-id=chess] .resume").click();
    await page.waitForSelector(".surface");
    assert.match(await page.innerText(".readout small"), /\b1\b/);
    console.log(engine.name(), "Chess e2-e4 resumed from the home card");
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
