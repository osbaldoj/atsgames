import { chromium, webkit, firefox } from "playwright";
import { sample } from "./sample.mjs";
import assert from "node:assert/strict";
import fs from "node:fs";
import sharp from "sharp";
const engine = { chromium, webkit, firefox }[process.env.ENGINE || "chromium"];
const out =
  "arcade-results/classics/v2/" +
  (process.env.LABEL || "candidate") +
  "-" +
  engine.name();
const base = process.env.BASE || "http://127.0.0.1:8891";
const read = (s) =>
  JSON.parse(fs.readFileSync(new URL(s + ".json", import.meta.url)));
const catalog = read("catalog"),
  actions = read("actions");
fs.mkdirSync(out, { recursive: true });
const b = await engine.launch(
  engine === chromium ? { channel: "chromium" } : {},
);
const sizes = [
  [390, 844],
  [375, 667],
  [428, 926],
  [844, 390],
  [926, 428],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
];
const errors = [];
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    locale: "es-MX",
  });
  p.setDefaultTimeout(7000);
  p.on("pageerror", (e) => errors.push(String(e)));
  for (const [id] of catalog) {
    if (process.argv.length > 2 && !process.argv.includes(id)) continue;
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(base + "/games/" + id + "/?lang=es");
    await p.waitForSelector("#play");
    await p.evaluate(
      (id) =>
        localStorage.setItem(
          "ats.classic.1." + id,
          JSON.stringify({ seed: 1324, log: [] }),
        ),
      id,
    );
    await p.tap("#play");
    await p.waitForSelector(".tabletop");
    await p.evaluate(() => document.fonts.ready);
    const seq = await sample(p, id, actions);
    if (id === "fifteen") {
      const i = Number(
        await p.locator(".slider .hole").getAttribute("data-move"),
      );
      seq.push(i < 12 ? i + 4 : i - 4);
    }
    for (const i of seq) await p.tap('[data-move="' + i + '"]');
    const count = () => p.locator(".readout small").innerText();
    const original = await count();
    assert(+original.split(" ").at(-1) > 0, id);
    const key = "ats.classic.1." + id;
    const save = () => p.evaluate((key) => localStorage.getItem(key), key);
    const saved = await save();
    assert(saved, id);
    await p.tap("#undo");
    assert.notEqual(await count(), original, id);
    if (process.env.BASELINE !== "1") {
      await p.tap("#redo");
      assert.equal(await count(), original, id);
      assert.equal(await save(), saved, id + " serialized state");
      if (id === "chess") {
        const edge = p.locator('[data-move="7"]');
        await edge.focus();
        await p.keyboard.press("ArrowRight");
        assert(await edge.evaluate((el) => el === document.activeElement));
        await p.keyboard.press("Control+z");
        await p.keyboard.press("Control+Shift+z");
        assert.equal(await save(), saved);
        await p.tap("#undo");
        for (const move of [6, 21]) await p.tap('[data-move="' + move + '"]');
        assert(await p.isDisabled("#redo"));
        assert.notEqual(await save(), saved);
        await p.tap("#undo");
        for (const move of seq.slice(-2))
          await p.tap('[data-move="' + move + '"]');
        assert.equal(await save(), saved);
      }
    } else {
      await p.evaluate(
        ([key, saved]) => localStorage.setItem(key, saved),
        [key, saved],
      );
      await p.reload();
      await p.tap("#play");
      await p.waitForSelector(".tabletop");
    }
    await p.waitForTimeout(180);
    if (engine === chromium)
      await p.screenshot({ path: out + "/" + id + ".jpg", quality: 90 });
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      const overflow = await p.evaluate(async () => {
        await new Promise((resolve) =>
          requestAnimationFrame(() => requestAnimationFrame(resolve)),
        );
        return [
          ...document.querySelectorAll(
            ".tabletop button:not([hidden]), #tools button",
          ),
        ]
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.top < -1 ||
              r.left < -1 ||
              r.bottom > innerHeight + 1 ||
              r.right > innerWidth + 1
            );
          })
          .map((el) => el.id || el.dataset.move);
      });
      if (overflow.length) errors.push([id, width, height, overflow]);
    }
    console.log(id, original, errors.length);
  }
  if (engine === chromium && process.argv.length === 2) {
    for (let offset = 0; offset < catalog.length; offset += 10) {
      const cells = await Promise.all(
        catalog.slice(offset, offset + 10).map(async ([id], i) => ({
          input: await sharp(out + "/" + id + ".jpg")
            .resize(232)
            .toBuffer(),
          left: (i % 5) * 232,
          top: Math.floor(i / 5) * 503,
        })),
      );
      await sharp({
        create: { width: 1160, height: 1006, channels: 3, background: "#000" },
      })
        .composite(cells)
        .jpeg({ quality: 91 })
        .toFile(out + "/sheet" + offset + ".jpg");
    }
  }
  console.log(JSON.stringify(errors));
  assert.deepEqual(errors, []);
} finally {
  await b.close();
}
