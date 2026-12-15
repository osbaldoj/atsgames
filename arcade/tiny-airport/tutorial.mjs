import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = process.env.BASE || "http://127.0.0.1:8957";
const output = "arcade-results/airport";
await mkdir(output, { recursive: true });
const steps = [
  "flight:0",
  "next",
  "gate:1",
  "build:0",
  "flight:0",
  "flight:1",
  "next",
  "dismiss",
];
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    for (const [width, height, lang] of [
      [390, 844, "es"],
      [568, 320, "es"],
      [320, 568, "es"],
      [1280, 720, "en"],
    ]) {
      const page = await b.newPage({
        viewport: { width, height },
        hasTouch: true,
        locale: lang,
        reducedMotion: "reduce",
      });
      page.setDefaultTimeout(5500);
      const errors = [];
      page.on("pageerror", (e) => errors.push(e.message));
      const tap = (cmd) =>
        page
          .locator('[data-air="' + cmd + '"]')
          .last()
          .tap();
      const saved = () =>
        page.evaluate(
          () =>
            JSON.parse(localStorage.getItem("ats.arcade.v1")).games[
              "tiny-airport"
            ],
        );
      const play = async () => {
        await page.tap("#play");
        await page.waitForSelector(".at");
        await page.evaluate(() => document.fonts.ready);
      };
      const run = async (replay = false) => {
        for (const [i, command] of steps.entries()) {
          const goal = page.locator(".at-target");
          await goal.waitFor();
          assert.equal(await goal.getAttribute("data-air"), command);
          if (i < 7)
            assert.match(
              await page.innerText(".at-coach b"),
              new RegExp(i + 1 + "/7"),
            );
          if (i === 2 && !replay && width === 390) {
            await page.reload();
            await play();
            await goal.waitFor();
            assert.equal(await goal.getAttribute("data-air"), command);
          }
          if (
            !replay &&
            engine === chromium &&
            (width === 390 || width === 568 || i === 0)
          )
            await page.screenshot({
              path: output + "/tutorial-" + width + "-" + i + ".png",
            });
          const overflow = await page.evaluate(() =>
            [
              ...document.querySelectorAll(
                ".at-target,.at-coach,.at-controls,.at-map,.at-row",
              ),
            ]
              .filter((el) => {
                const r = el.getBoundingClientRect();
                return (
                  r.y < -1 ||
                  r.bottom > innerHeight + 1 ||
                  r.right > innerWidth + 1 ||
                  r.x < -1 ||
                  r.height < 1 ||
                  el.scrollWidth > el.clientWidth + 2
                );
              })
              .map((el) => [el.className, el.getBoundingClientRect().toJSON()]),
          );
          assert.deepEqual(
            overflow,
            [],
            [width, i, JSON.stringify(overflow)].join(" "),
          );
          if (width === 1280) await page.keyboard.press("Enter");
          else await goal.tap();
          await page.waitForFunction(
            (cmd) => document.querySelector(".at-target")?.dataset.air !== cmd,
            command,
          );
        }
      };
      await page.goto(base + "/games/tiny-airport/?lang=" + lang);
      await play();
      await run();
      const current = await saved();
      assert(
        current.taWpassengers >= 60 &&
          current.taWhour === 2 &&
          current.taGuided === 1,
      );
      assert.equal(await page.locator(".at-gate.busy").count(), 1);
      if (width === 390 || width === 1280) {
        await tap("menu");
        await tap("mode:1");
        await tap("flight:1");
        const original = await saved();
        await tap("menu");
        await tap("practice");
        await run(true);
        assert.deepEqual(await saved(), original);
        assert.equal(await page.locator(".at-gate.busy").count(), 1);
        await tap("menu");
        await tap("practice");
        await tap("flight:0");
        await tap("dismiss");
        assert.deepEqual(await saved(), original);
        await tap("menu");
        await tap("mode:0");
        await page.reload();
        await play();
        assert.equal(await page.locator(".at-coach").count(), 0);
        assert.equal((await saved()).taWpassengers, current.taWpassengers);
      }
      assert.deepEqual(errors, []);
      console.log(engine.name(), width, lang, "tutorial OK");
      await page.close();
    }
  } finally {
    await b.close();
  }
}
