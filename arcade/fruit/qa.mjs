import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = process.env.BASE || "http://127.0.0.1:8866";
const dir = "arcade-results/fruit/";
await mkdir(dir, { recursive: true });
for (const [engine, width, height] of [
  [chromium, 1280, 800],
  [webkit, 390, 844],
  [webkit, 568, 320],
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
    const initial = await get(".aliasPreview").innerText();
    await get(".reroll").click();
    const chosen = await get(".aliasPreview").innerText();
    assert.notEqual(chosen, initial);
    if (width > height) {
      assert(
        await get("section").evaluate(
          (el) => el.scrollHeight <= el.clientHeight + 1,
        ),
        "Alias controls need scrolling",
      );
    }
    await shot("alias");
    await get(".acceptAlias").click();
    if (!base.startsWith("https:")) {
      await get(".aliasPreview").waitFor();
      assert.equal(await get(".aliasPreview").innerText(), chosen);
      await get("#actions > button").last().click();
    } else {
      await get(".rankList").waitFor();
      await page.waitForFunction(
        () =>
          document
            .querySelector("#fruit-merge")
            .shadowRoot.querySelector("#subtitle").textContent !== "…",
      );
      await shot("ranking");
      {
        const name = (await get("#subtitle").innerText()).split(" · ")[1];
        assert(name.includes(chosen));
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
      }
      await get("#actions > button").first().click();
    }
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
    const state = () =>
      page.evaluate(() =>
        JSON.parse(localStorage.getItem("ats.fruit-merge.v1")),
      );
    // Test through the site controls after restoring a save. Do not submit results.
    for (let i = 0; i < 7; i++) {
      const before = await state();
      assert.equal(before.session.board.drops, 1);
      assert(await get("#undo").isEnabled());
      assert.equal(await get("#undo span").isVisible(), false);
      await get("#undo").click();
      const restored = await state();
      assert.deepEqual(restored.session.board, before.session.beforeDrop);
      assert(restored.session.rewound && !restored.session.beforeDrop);
      assert.equal(restored.session.used, 0);
      assert(await get("#undo").isDisabled());
      if (i < 6) {
        const area = await get("#scene").boundingBox();
        await page.touchscreen.tap(area.width * 0.55, area.height * 0.5);
        await page.waitForTimeout(600);
      }
    }
    await get("#mode").click();
    assert(await get("#undo").isHidden());
    await page.keyboard.press("Space");
    await page.waitForFunction(
      () =>
        JSON.parse(localStorage.getItem("ats.fruit-merge.v1")).session.board
          .drops === 1,
    );
    assert(!(await state()).session.beforeDrop);
    await get("#pause").click();
    assert.equal(await get(".undo-action").count(), 0);
    assert.deepEqual(errors, []);
    console.log(
      "PASS",
      engine.name(),
      width,
      height,
      "tutorial, keyboard, menu, rankings, language, save, seven direct undos, daily isolation",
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
