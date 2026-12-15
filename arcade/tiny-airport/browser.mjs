import { chromium, webkit } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import sharp from "sharp";
const base = process.env.BASE || "http://127.0.0.1:8957";
const dir = "arcade-results/airport";
const capture = !!process.env.CAPTURE;
await mkdir(dir, { recursive: true });
const engine = process.env.ENGINE === "webkit" ? webkit : chromium;
const b = await engine.launch(
  engine === chromium ? { channel: "chromium" } : {},
);
const errors = [];
try {
  const p = await b.newPage({
    viewport: capture
      ? { width: 1280, height: 720 }
      : { width: 390, height: 844 },
    hasTouch: true,
    locale: capture ? "en-US" : "es-ES",
  });
  p.setDefaultTimeout(6000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text());
  });
  const el = (id) => p.locator('[data-air="' + id + '"]').last();
  const tap = async (id) => (capture ? el(id).click() : el(id).tap());
  const start = async () => {
    await p.tap("#play");
    await p.waitForSelector(".at");
    await p.evaluate(() => document.fonts.ready);
  };
  const shot = async (key, number) => {
    if (engine === webkit) return; // WebKit screenshot injection conflicts with the site style policy.
    await p.waitForTimeout(1250);
    const data = await p.screenshot({
      path: dir + "/" + key + "-" + engine.name() + ".png",
    });
    if (capture && number)
      await sharp(data)
        .webp({ quality: 92 })
        .toFile("arcade/tiny-airport/shot" + number + ".webp");
  };
  const read = () =>
    p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("ats.arcade.v1")).games["tiny-airport"],
    );
  await p.goto(base + "/games/tiny-airport/?lang=" + (capture ? "en" : "es"));
  await start();
  assert(await el("next").isDisabled());
  await shot("opening", 1);
  await p.keyboard.press("Enter");
  await p.waitForSelector(".at-gate.busy");
  await tap("gate:0");
  await tap("cancel:0");
  assert(await el("next").isDisabled());
  await tap("flight:0");
  await tap("next");
  assert.equal((await read()).taWpassengers, 30);
  await tap("gate:1");
  await tap("build:0");
  await tap("dismiss");
  await tap("flight:2");
  await tap("flight:1");
  await shot("pair", 2);
  const before = await read();
  await p.reload();
  await start();
  assert.equal((await read()).taWcash, before.taWcash);
  assert.equal(await p.locator(".at-gate.busy").count(), 2);
  await tap("menu");
  await tap("mode:1");
  await tap("flight:1");
  await tap("gate:0");
  await tap("rush:0");
  await tap("next");
  assert((await read()).taRpassengers >= 70);
  await tap("menu");
  await tap("mode:0");
  assert.equal(await p.locator(".at-gate.busy").count(), 2);
  await tap("next");
  let upgrade = 1;
  const priority = [0, 1, 3, 4, 5, 2];
  for (let d = 0; d < 7; d++) {
    if (d) {
      await tap("continue");
      if (d === 1) await shot("deal");
      await tap("sign:0");
    }
    for (let hour = 0; hour < 18; hour++) {
      const [now, close] = (await p.innerText(".at-time b"))
        .split("→")
        .map((s) => s.trim());
      if (now === close) break;
      if (upgrade < priority.length) {
        await tap("shop");
        const option = "build:" + priority[upgrade];
        if (await el(option).isEnabled()) {
          await tap(option);
          upgrade++;
        } else await tap("close");
      }
      for (const i of [2, 1, 0])
        if (await el("flight:" + i).isEnabled()) await tap("flight:" + i);
      if (d === 2 && hour === 2) await shot("rain");
      if (d === 5 && hour === 8) await shot("night");
      if (d === 6 && hour === 1) await shot("full", 3);
      await tap("next");
    }
    await p.waitForSelector(".at-stars");
    console.log(
      engine.name(),
      d + 1,
      await p.innerText(".at-goal b"),
      await p.innerText(".at-stars"),
    );
    assert(await el(d === 6 ? "end" : "continue").isVisible());
  }
  await tap("end");
  await p.waitForSelector("#restart");
  assert((await read()).careerBest >= 6000);
  assert.equal((await read()).taWhour, 0);
  assert.deepEqual(errors, []);
  console.log(engine.name(), "complete", await p.innerText("#panel p"));
} catch (e) {
  console.error(errors);
  const p = b.contexts()[0].pages()[0];
  console.error(await p.innerText("body"));
  await p.screenshot({ path: dir + "/fail-" + engine.name() + ".png" });
  throw e;
} finally {
  await b.close();
}
