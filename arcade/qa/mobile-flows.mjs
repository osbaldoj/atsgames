import { chromium, webkit } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const root = process.env.BASE || "http://127.0.0.1:8901";
const phase = process.env.PHASE || "after";
const dir = "arcade-results/mobile-flows/" + phase;
await mkdir(dir, { recursive: true });
const games = {
  "number-grid": [".tabletop", "Sudoku"],
  "voxel-golf": ["#swing", "Voxel Golf"],
  "highway-outlaws": ["#garage", "Highway Outlaws"],
};
const sizes = [
  [390, 844],
  [320, 568],
  [568, 320],
  [844, 390],
  [430, 932],
  [932, 430],
  [768, 1024],
  [1366, 768],
];
const engines = process.env.ENGINE
  ? [{ chromium, webkit }[process.env.ENGINE]]
  : [chromium, webkit];
for (const engine of engines) {
  const browser = await engine.launch(
    engine === chromium
      ? {
          channel: "chromium",
          args: ["--enable-unsafe-swiftshader", "--use-angle=swiftshader"],
        }
      : {},
  );
  const results = [];
  try {
    for (const [id, [ready, title]] of Object.entries(games)) {
      if (process.env.ONLY && process.env.ONLY !== id) continue;
      const lang = engine === chromium ? "es" : "en";
      const p = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        locale: lang === "es" ? "es-MX" : "en-US",
        serviceWorkers: "block",
      });
      p.setDefaultTimeout(14000);
      const record = { id, lang, layouts: [], errors: [] };
      results.push(record);
      p.on("pageerror", (e) => record.errors.push(e.message));
      await p.addInitScript(() => {
        Object.defineProperty(document, "fullscreenEnabled", { value: false });
        window.stick = 0;
        Object.defineProperty(navigator, "getGamepads", {
          value: () => [
            {
              mapping: "standard",
              index: 0,
              axes: [window.stick, 0],
              buttons: [],
            },
          ],
        });
      });
      await p.route("**/*", (route) =>
        route.request().method() === "GET"
          ? route.continue()
          : route.fulfill({ status: 204 }),
      );
      try {
        await p.goto(root + "/games/?lang=" + lang, {
          waitUntil: "domcontentloaded",
        });
        if (id === "number-grid") {
          await p.fill("#search", title);
          await p.press("#search", "ArrowDown");
          await p.press("#search", "Enter");
          await p.tap("#play");
        } else {
          await p.tap("#find-games");
          await p.fill("#search", title);
          await p.tap('#library [data-quick*="' + id + '"]');
          if (id === "voxel-golf") await p.tap("#launch");
        }
        await p.waitForSelector(ready);
        if (id === "number-grid") await p.tap("#sdk-level-1");
        await p.evaluate(() => document.fonts.ready);
        for (const [w, h] of sizes) {
          await p.setViewportSize({ width: w, height: h });
          await p.waitForTimeout(210);
          const bad = await p.evaluate(() =>
            Array.from(
              document.querySelectorAll(
                ".tabletop button,.course button,.drive button,#tools button",
              ),
            )
              .filter((b) => {
                const r = b.getBoundingClientRect();
                return (
                  r.width &&
                  r.height &&
                  (r.x < -0.1 ||
                    r.y < -0.1 ||
                    r.right > innerWidth + 0.1 ||
                    r.bottom > innerHeight + 0.1 ||
                    !b.contains(
                      document.elementFromPoint(
                        r.x + r.width / 2,
                        r.y + r.height / 2,
                      ),
                    ))
                );
              })
              .map((b) => b.id || b.dataset.move || b.dataset.act),
          );
          record.layouts.push({ w, h, bad });
          await p.screenshot({
            path:
              dir + "/" + engine.name() + "-" + id + "-" + w + "x" + h + ".jpg",
            quality: 85,
          });
        }
        await p.setViewportSize({ width: 390, height: 844 });
        await p.waitForTimeout(250);
        let filled;
        if (id === "number-grid") {
          await p.tap('.digits [data-value="0"]');
          await p.tap(".helpers button:last-child");
          await p.waitForSelector(".digits .edit:not([data-value='0'])");
          filled = await p.locator(".digits").innerText();
          await p.keyboard.press("n");
          await p.waitForSelector('.helpers [aria-pressed="true"]');
          await p.click(".helpers button:first-child");
        } else if (id === "voxel-golf") {
          await p.keyboard.press("ArrowLeft");
          await p.mouse.move(194, 340);
          await p.mouse.down();
          await p.mouse.move(202, 400, { steps: 6 });
          await p.waitForSelector(".putt.aiming");
          await p.mouse.up();
          await p.waitForFunction(() =>
            document
              .querySelector("#stroke")
              .textContent.match(/1 (golpe|stroke)/),
          );
        } else {
          await p.tap('[data-act="right"]');
          await p.waitForSelector(".lanes i:nth-child(3).active");
          await p.keyboard.press("ArrowLeft");
          await p.waitForSelector(".lanes i:nth-child(2).active");
          await p.evaluate(() => (window.stick = -1));
          await p.waitForSelector(".lanes i:first-child.active");
          await p.evaluate(() => (window.stick = 0));
          await p.click('[data-act="right"]');
          await p.waitForSelector(".lanes i:nth-child(2).active");
        }
        await p.tap("#pause");
        await p.tap("#resume");
        await p.tap("#pause");
        await p.tap("#exit");
        const rail = id === "number-grid" ? "resume" : "recent";
        if (filled) {
          await p.tap("#profile");
          await p.tap('.account [data-act="saved"]');
          await p.tap('[data-id="number-grid"] .game-link');
          await p.tap("#play");
          await p.waitForSelector(".digits .edit:not([data-value='0'])");
          assert.equal(await p.locator(".digits").innerText(), filled);
        } else {
          await p.waitForSelector(
            '[data-rail="' + rail + '"] [data-quick*="' + id + '"]',
          );
        }
        record.rail = rail;
        assert.equal(record.layouts.flatMap((l) => l.bad).length, 0);
        assert.deepEqual(record.errors, []);
        record.pass = true;
      } catch (e) {
        record.error = e.message;
        record.body = (
          await p
            .locator("body")
            .innerText()
            .catch(() => "")
        ).slice(0, 420);
        process.exitCode = 1;
      }
      console.log(engine.name(), JSON.stringify(record));
      await p.close();
    }
  } finally {
    await browser.close();
    await writeFile(
      dir + "/" + engine.name() + ".json",
      JSON.stringify(results, null, 2),
    );
  }
}
