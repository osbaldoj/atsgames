import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const root = (process.env.BASE || "http://127.0.0.1:8891") + "/games/";
const out = "arcade-results/board-review";
mkdirSync(out, { recursive: true });
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    const p = await b.newPage({
      locale: "es-MX",
      hasTouch: true,
      isMobile: true,
      viewport: { width: 375, height: 667 },
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    async function open(id) {
      await p.goto(root + id + "/");
      await p.tap("#play");
      await p.waitForSelector(".tabletop");
      if (await p.locator("#launch").count()) {
        await p.tap('[data-mode-choice="local"]');
        await p.tap("#launch");
      }
      await p.evaluate(() => document.fonts.ready);
    }
    async function check(name) {
      for (const [width, height] of [
        [375, 667],
        [844, 390],
        [1366, 768],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(150);
        const outside = await p
          .locator(".line-total, .tabletop [data-move]")
          .evaluateAll((all) =>
            all
              .filter((el) => {
                const r = el.getBoundingClientRect();
                return (
                  r.x < 0 ||
                  r.y < 0 ||
                  r.right > innerWidth + 0.5 ||
                  r.bottom > innerHeight + 0.5 ||
                  el.scrollWidth > el.clientWidth + 1
                );
              })
              .map((el) => el.outerHTML.slice(0, 100)),
          );
        assert.deepEqual(
          outside,
          [],
          name + " " + width + " " + JSON.stringify(outside),
        );
        await p.screenshot({
          path: out + "/" + name + "-" + engine.name() + "-" + width + ".jpg",
          quality: 85,
        });
      }
      await p.setViewportSize({ width: 375, height: 667 });
    }
    const move = (n) => p.tap('[data-move="' + n + '"]');
    await open("magic-square");
    const totals = async () => {
      const values = (await p.locator(".magic button").allTextContents()).map(
        Number,
      );
      const labels = (await p.locator(".line-total").allTextContents()).map(
        (t) => parseInt(t.match(/\d+/)[0]),
      );
      const lines = [
        [0, 1, 2],
        [3, 4, 5],
        [6, 7, 8],
        [0, 3, 6],
        [1, 4, 7],
        [2, 5, 8],
        [0, 4, 8],
        [2, 4, 6],
      ];
      assert.deepEqual(
        labels,
        lines.map((line) => line.reduce((sum, i) => sum + values[i], 0)),
      );
    };
    await totals();
    await move(4);
    assert.equal(await p.locator(".involved").count(), 4);
    await check("magic-square");
    await move(0);
    await totals();
    // A touch on the last tile must not also activate a result button
    // at the same coordinates when the panel replaces the board.
    await p.tap("#undo");
    for (const i of [2, 4, 3, 4]) await move(i);
    await p.waitForSelector("#msNext");
    await p.waitForTimeout(350);
    assert(await p.locator("#msNext").isVisible());
    await open("fanorona");
    await move(23);
    await move(22);
    for (const [selector, n] of [
      [".approach", 101],
      [".withdraw", 102],
    ]) {
      const count = await p.locator(selector).count();
      assert(count > 0);
      assert(
        (await p.locator('[data-move="' + n + '"]').innerText()).endsWith(
          "×" + count,
        ),
      );
    }
    await check("fanorona");
    const removed = await p.locator(".withdraw").count();
    const initial = await p.locator(".stone").count();
    await move(102);
    assert.equal(await p.locator(".stone").count(), initial - removed);
    assert.deepEqual(errors, []);
    console.log(engine.name(), "sums, branch markers and withdrawal OK");
  } finally {
    await b.close();
  }
}
