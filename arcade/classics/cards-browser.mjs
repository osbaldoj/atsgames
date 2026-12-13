import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
// Committed moves from a legal, seeded Klondike deal with 26 cards remaining.
const saved = JSON.parse(
  readFileSync(new URL("./klondike-replay.json", import.meta.url)),
);
const root = (process.env.BASE || "http://127.0.0.1:8848") + "/games/";
const out =
  "arcade-results/classics/" +
  (root.startsWith("https") ? "production" : "preview");
mkdirSync(out, { recursive: true });
for (const engine of [chromium, webkit]) {
  const touch = engine === webkit;
  const browser = await engine.launch(touch ? {} : { channel: "chromium" });
  try {
    const p = await browser.newPage({
      locale: "es-MX",
      viewport: touch
        ? { width: 390, height: 844 }
        : { width: 1366, height: 768 },
      hasTouch: touch,
      isMobile: touch,
    });
    p.setDefaultTimeout(10000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const move = (i) => p.locator(`[data-move="${i}"]`);
    const shot = async (name) => {
      if (!touch)
        await p.screenshot({ path: out + "/" + name + ".jpg", quality: 91 });
    };
    const key = "ats.classic.1.solitaire";
    async function load(log) {
      await p.goto(root + "solitaire/?lang=es");
      await p.evaluate(
        ({ key, log, seed }) =>
          localStorage.setItem(key, JSON.stringify({ log, seed })),
        { key, log, seed: saved.seed },
      );
      await p.click("#play");
      await p.waitForSelector(".cards");
    }
    const read = () =>
      p.evaluate((key) => JSON.parse(localStorage.getItem(key)), key);
    await load([]);
    assert(await p.isHidden("#finish-cards"));
    const ace = move(505);
    if (touch) {
      await ace.tap();
      await ace.tap();
    } else await ace.dblclick();
    assert.deepEqual((await read()).log, [505, 2101]);
    await p.click("#undo");
    assert.equal(await read(), null);
    await ace.dragTo(move(2101));
    assert.deepEqual((await read()).log, [505, 2101]);
    await p.reload();
    await p.click("#play");
    await p.waitForSelector(".cards");
    assert.match(await p.textContent(".readout small"), /1$/);
    await load(saved.log);
    await p.waitForSelector("#finish-cards");
    for (const [width, height] of [
      [320, 568],
      [844, 390],
      [390, 844],
      [1366, 768],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(100);
      assert(
        await p.locator("#finish-cards").evaluate((el) => {
          const r = el.getBoundingClientRect();
          return (
            document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2) ===
              el &&
            r.bottom <= innerHeight &&
            r.right <= innerWidth
          );
        }),
        String(width),
      );
      if (width === 390) await shot("terminar-mobile");
    }
    await shot("terminar");
    const initial = Number(
      (await p.textContent(".readout small")).split(" ").at(-1),
    );
    const begin = Date.now();
    await p.click("#finish-cards");
    await p.waitForSelector(".flight");
    await shot("cards-flight");
    await p.click("#pause");
    const midway = await read();
    assert(midway.log.length > saved.log.length);
    await p.waitForTimeout(260);
    assert.deepEqual(await read(), midway);
    await p.click("#resume");
    await p.waitForSelector("#restart");
    assert.match(await p.textContent("#panel h2"), /Victoria/);
    assert.equal(await read(), null);
    assert.equal(
      await p.textContent(".readout small"),
      "Jugadas " + (initial + saved.remaining),
    );
    await shot("victoria");
    console.log(
      engine.name(),
      saved.remaining,
      "cards completed, double activation, drag, undo, reload, finish, pause and victory",
      Date.now() - begin,
      "ms including pause",
      errors,
    );
    // Stable openings. Confirm the actual saved taps, not just a visual highlight.
    for (const [id, seed, from, to] of [
      ["spider", 1, 5, 904],
      ["cells", 1, 605, 2101],
      ["yukon", 7, 610, 2103],
      ["forty", 1, 203, 2103],
      ["pyramid", 1, 23, 26],
      ["card-run", 1, 6, null],
    ]) {
      if (touch) await p.setViewportSize({ width: 390, height: 844 });
      const slot = "ats.classic.1." + id;
      await p.goto(root + id + "/");
      await p.evaluate(
        ({ slot, seed }) =>
          localStorage.setItem(slot, JSON.stringify({ seed, log: [] })),
        { slot, seed },
      );
      await p.click("#play");
      await p.waitForSelector(".cards");
      if (to === null) await move(from).click();
      else if (touch) {
        await move(from).tap();
        await move(from).tap();
      } else await move(from).dblclick();
      const loadRun = () =>
        p.evaluate((slot) => JSON.parse(localStorage.getItem(slot)), slot);
      assert.deepEqual(
        (await loadRun())?.log,
        to === null ? [from] : [from, to],
        id,
      );
      await p.click("#undo");
      assert.equal(await loadRun(), null);
      console.log(engine.name(), id, "quick move and undo passed");
    }
    assert.deepEqual(errors, []);
  } finally {
    await browser.close();
  }
}
