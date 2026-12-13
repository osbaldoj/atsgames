import assert from "node:assert/strict";
import { chromium } from "playwright";
import { build } from "./rules/number-grid.ts";
import { mkdirSync } from "node:fs";
import { LEVEL } from "./latin.ts";
mkdirSync("arcade-results/classics", { recursive: true });
const b = await chromium.launch({ channel: "chromium" });
try {
  const base = process.env.BASE || "http://localhost:8792";
  const ctx = await b.newContext({
    viewport: { width: 390, height: 844 },
    locale: "en-US",
    hasTouch: true,
    isMobile: true,
  });
  const p = await ctx.newPage();
  p.setDefaultTimeout(12000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  await p.goto(base + "/games/number-grid/?lang=en");
  await p.click("#offline");
  await p.waitForFunction(() =>
    document.querySelector("#offline").textContent.includes("Remove"),
  );
  await ctx.setOffline(true);
  await p.goto(base + "/games/numbers/");
  await p.waitForSelector('.picks a[href="/games/number-grid/"]');
  await p.tap(".picks a");
  await p.tap("#play");
  const move = (i) => p.tap('[data-move="' + i + '"]');
  await move(LEVEL + 2);
  const saved = () =>
    p.evaluate(() =>
      JSON.parse(localStorage.getItem("ats.classic.1.number-grid")),
    );
  const { seed } = await saved();
  const { board, solution } = build(seed, 2);
  const cells = board.map((v, i) => (!v ? i : -1)).filter((i) => i >= 0);
  for (const [n, i] of cells.entries()) {
    if (n === Math.floor(cells.length / 2)) {
      await p.reload();
      await p.tap("#play");
      await p.waitForSelector(".level-meter");
      assert.equal(await p.textContent(".level-meter"), "Hard");
      assert.equal(await p.textContent(".readout small"), "Moves " + n);
    }
    assert.equal(
      await p.locator(".digits .chosen").getAttribute("data-move"),
      String(i),
    );
    await move(board.length + solution[i]);
  }
  await p.waitForSelector("#restart");
  assert.match(await p.innerText("#panel"), /Grid solved/i);
  assert.equal(await saved(), null);
  await p.screenshot({
    path:
      "arcade-results/classics/" +
      (base.startsWith("https") ? "live-" : "local-") +
      "complete.jpg",
    quality: 90,
  });
  await p.tap("#restart");
  await p.waitForSelector(".levels");
  assert.equal(await p.textContent(".readout small"), "Moves 0");
  console.log(
    base,
    "Full offline Hard 9×9",
    cells.length,
    "entries, midgame reload, completion, saved run cleared and restart passed",
    errors,
  );
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
