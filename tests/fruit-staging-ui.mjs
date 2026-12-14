// Run the local website on :8866 and fruit-staging.mjs --serve first.
import { webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
import { route } from "../worker/fruit-rankings.mjs";
const output = "arcade-results/fruit/";
await mkdir(output, { recursive: true });
const browser = await webkit.launch();
const page = await browser.newPage({
  viewport: { width: 390, height: 844 },
  locale: "es-MX",
  hasTouch: true,
  serviceWorkers: "block",
});
page.setDefaultTimeout(20000);
const game = page.locator("#fruit-merge");
const get = (sel) => game.locator(sel);
const shot = (label) =>
  page.screenshot({ path: output + label + ".jpg", quality: 82 });
const base = "http://127.0.0.1:" + (process.env.FRUIT_PORT || 8877);
try {
  await page.goto(base + "/games/fruit-merge/?lang=es", {
    waitUntil: "domcontentloaded",
  });
  await page.locator("#play").first().click();
  await get("#skip").tap();
  await get("#pause").tap();
  await get(".champions").tap();
  await get(".reroll").tap();
  const first = await get(".aliasPreview").innerText();
  await get(".acceptAlias").tap();
  await get("#subtitle").filter({ hasText: first }).waitFor();
  // Submit a staging-only fixture from this browser, bound to its anonymous session.
  const score = 2146;
  assert.equal(new URL(page.url()).origin, base);
  const result = await page.evaluate(
    async ({ route, score }) => {
      const classic = {
        score,
        drops: 30,
        merges: 23,
        day: Math.floor(Date.now() / 86400000),
      };
      return (
        await fetch(route, {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ board: "classic", runs: { classic } }),
        })
      ).json();
    },
    { route, score },
  );
  assert.equal(result.own.name, first);
  await get(".changeAlias").tap();
  await get(".reroll").tap();
  const name = await get(".aliasPreview").innerText();
  assert.notEqual(name, first);
  await shot("staging-choice");
  await get(".acceptAlias").tap();
  const mine = get(".rankLine.mine").filter({ hasText: name });
  await mine.waitFor();
  assert((await mine.innerText()).includes(String(score)));
  await shot("staging-web");
  console.log("PASS Unity staging web", first, "→", name, score);
  await writeFile(
    output + "staging-result.json",
    JSON.stringify({ name, score }),
  );
} catch (err) {
  console.error(
    await get("#subtitle")
      .textContent({ timeout: 1000 })
      .catch(() => ""),
  );
  await shot("staging-failure");
  throw err;
} finally {
  await browser.close();
}
