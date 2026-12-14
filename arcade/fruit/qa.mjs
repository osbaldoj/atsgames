import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = process.env.BASE || "http://127.0.0.1:8866";
const dir = "arcade-results/fruit/";
await mkdir(dir, { recursive: true });
for (const [engine, width, height] of [
  [chromium, 1280, 800],
  [webkit, 390, 844],
  [chromium, 844, 390],
]) {
  const browser = await engine.launch();
  const page = await browser.newPage({
    viewport: { width, height },
    locale: "es-MX",
    hasTouch: true,
    serviceWorkers: "block",
  });
  const errors = [];
  page.setDefaultTimeout(9000);
  page.on("pageerror", (e) => errors.push(e.message));
  const game = page.locator("#fruit-merge");
  const get = (s) => game.locator(s);
  const shot = (name) =>
    page.screenshot({ path: dir + name + width + ".jpg", quality: 78 });
  try {
    await page.goto(base + "/games/fruit-merge/?lang=es", {
      waitUntil: "domcontentloaded",
    });
    await page.locator("#play").first().click();
    await get("#skip").waitFor();
    await shot("tutorial");
    await get("#skip").click();
    await page.keyboard.press("Space");
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("ats.fruit-merge.v1") || "null")
          ?.session.board.drops === 1,
    );
    await page.waitForTimeout(800);
    await shot("classic");
    await get("#pause").click();
    await shot("menu");
    assert.match(await get("#actions").innerText(), /Reto diario/i);
    await get(".champions").click();
    await get("#actions button").first().click();
    await get(".rankList").waitFor();
    await page.waitForFunction(
      () =>
        document
          .querySelector("#fruit-merge")
          .shadowRoot.querySelector("#subtitle").textContent !== "…",
    );
    await shot("ranking");
    if (base.startsWith("https:")) {
      const name = (await get("#subtitle").innerText()).split(" · ")[1];
      assert(name);
      for (const id of [1, 2]) {
        await get(".rankTabs button").nth(id).click();
        await page.waitForFunction(
          () =>
            document
              .querySelector("#fruit-merge")
              .shadowRoot.querySelector("#subtitle").textContent !== "…",
        );
        assert((await get("#subtitle").innerText()).includes(name));
      }
    } else assert(await get(".rankList button").count());
    await get("#actions > button").first().click();
    await get("#actions > button").nth(1).click();
    await get("#language").selectOption("ar");
    assert.equal(await game.getAttribute("dir"), "rtl");
    await get("#language").selectOption("es");
    await get("#actions > button").last().click();
    await get("#actions > button").first().click();
    if (engine === webkit) await get("#pause").click();
    else await page.keyboard.press("Escape");
    await get(".champions").waitFor();
    await page.reload();
    await page.locator("#play").first().click();
    await get(".champions").waitFor();
    await get("#actions > button").first().click();
    assert.equal(
      await page.evaluate(
        () =>
          JSON.parse(localStorage.getItem("ats.fruit-merge.v1")).session.board
            .drops,
      ),
      1,
    );
    assert.deepEqual(errors, []);
    console.log(
      "PASS",
      engine.name(),
      width,
      height,
      "tutorial, keyboard, menu, rankings, language, save",
    );
  } catch (e) {
    console.error(
      errors,
      await page
        .locator("body")
        .innerText()
        .then((s) => s.slice(0, 170)),
    );
    await shot("error");
    throw e;
  } finally {
    await browser.close();
  }
}
