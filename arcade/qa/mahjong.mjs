import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    locale: "es-MX",
    isMobile: true,
    hasTouch: true,
  });
  const errors = [];
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 180));
  });
  p.on("pageerror", (e) => errors.push(e.message));
  p.setDefaultTimeout(14000);
  const base = process.env.BASE || "http://127.0.0.1:8891";
  try {
    await p.goto(base + "/games/mahjong-solitaire/?lang=es");
    await p.tap("#favorite");
    if (engine === chromium) {
      await p.click("#offline");
      await p.waitForFunction(() =>
        document.querySelector("#offline").innerText.includes("Quitar"),
      );
      await p.context().setOffline(true);
      await p.reload();
    }
    await p.tap("#play");
    await p.waitForSelector(".mj-face");
    const tiles = () => p.locator("[data-tile]").count();
    const pair = async () => {
      await p.tap("[data-op=hint]");
      const ids = await p
        .locator(".mj-hint")
        .evaluateAll((all) => all.map((e) => e.dataset.tile));
      assert.equal(ids.length, 2);
      for (const i of ids) await p.tap('[data-tile="' + i + '"]');
    };
    const initial = await tiles();
    assert(
      await p.evaluate(
        () =>
          new Set(
            [...document.querySelectorAll("[data-tile]")].map(
              (x) => x.getBoundingClientRect().x,
            ),
          ).size > 3,
      ),
    );
    await pair();
    await p.tap("[data-op=undo]");
    assert.equal(await tiles(), initial);
    await pair();
    await pair();
    const left = await tiles();
    await p.tap("#pause");
    await p.tap("#exit");
    await p.tap('[data-rail=resume] [data-quick*="mahjong-solitaire"]');
    await p.waitForSelector(".mj-face");
    assert.equal(await tiles(), left);
    for (let n = 0; n < initial && !(await p.isVisible("#restart")); n++)
      await pair();
    await p.waitForSelector("#restart");
    assert.match(await p.innerText("#panel"), /Victoria/);
    await p.tap("#exit");
    await p.waitForSelector("#search");
    assert.equal(
      await p
        .locator('[data-rail=resume] [data-quick*="mahjong-solitaire"]')
        .count(),
      0,
    );
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "Mahjong real tile positions, win, undo, save, exit, resume, no CSP errors. Offline",
      engine === chromium,
    );
  } finally {
    await b.close();
  }
}
