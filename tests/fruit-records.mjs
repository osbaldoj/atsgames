// Run against a local preview. All ranking traffic is intercepted before navigation.
import { webkit, chromium } from "playwright";
import assert from "node:assert/strict";
import { readAlias } from "../arcade/fruit/aliases.mjs";
const base = process.env.BASE || "http://127.0.0.1:8866";
for (const engine of [webkit, chromium]) {
  const browser = await engine.launch();
  try {
    const p = await browser.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      serviceWorkers: "block",
      locale: "es-MX",
    });
    p.setDefaultTimeout(6500);
    const game = p.locator("#fruit-merge");
    const get = (s) => game.locator(s);
    let alias,
      high = 0,
      writes = 0;
    await p.route("**/games/fruit-merge/ranking", async (route) => {
      const { runs, alias: key } = route.request().postDataJSON();
      if (key) alias = readAlias(key);
      if (runs?.classic) {
        assert(!runs.weekly && !runs.daily);
        high = Math.max(high, runs.classic.score);
        writes++;
      }
      const own = { name: alias.name, rank: 1, me: true, score: high };
      await route.fulfill({
        json: {
          ok: true,
          alias: alias.key,
          name: alias.name,
          rows: [own],
          own,
          confirmed: { classic: high },
        },
      });
    });
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "canShare", {
        configurable: true,
        value: () => false,
      }),
    );
    await p.goto(base + "/games/fruit-merge/?lang=es", {
      waitUntil: "domcontentloaded",
    });
    await p.locator("#play").first().click();
    await get("#skip").click();
    await p.keyboard.press("Space");
    await p.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("ats.fruit-merge.v1"))?.session.board
          .drops === 1,
    );
    await get("#pause").click();
    async function restore(score) {
      await p.reload();
      await p.evaluate((score) => {
        const key = "ats.fruit-merge.v1";
        const save = JSON.parse(localStorage.getItem(key));
        save.player.best = score;
        save.player.total = 3100;
        delete save.player.bestRun;
        localStorage.setItem(key, JSON.stringify(save));
      }, score);
      await p.locator("#play").first().click();
      await get(".champions").waitFor();
    }
    await restore(190246);
    await get(".shareBest").click();
    const download = p.waitForEvent("download");
    await get(".downloadCard").click();
    assert.equal(
      (await download).suggestedFilename(),
      "Fruit-Merge-190246.png",
    );
    await get("#actions .plain").click();
    assert.equal(writes, 0);
    await get(".champions").click();
    await get(".acceptAlias").click();
    await get(".rankLine.mine").waitFor();
    assert.equal(high, 190246);
    const previous = alias.key;
    await get(".changeAlias").click();
    await get(".acceptAlias").click();
    await get(".rankLine.mine").waitFor();
    assert.notEqual(previous, alias.key);
    await restore(212678);
    await get(".champions").click();
    await get(".rankLine.mine").waitFor();
    assert.equal(high, 212678);
    assert.equal(writes, 2);
    assert((await get(".rankLine.mine").innerText()).includes(alias.name));
    console.log(
      "PASS",
      engine.name(),
      "web old save, downloaded PNG, opt-in, alias, 212k recovery",
    );
  } finally {
    await browser.close();
  }
}
