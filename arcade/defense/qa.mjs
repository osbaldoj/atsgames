import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdirSync } from "node:fs";
const out = "arcade-results/defense";
mkdirSync(out, { recursive: true });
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
  p.setDefaultTimeout(9500);
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 120));
  });
  p.on("pageerror", (e) => errors.push(e.message));
  try {
    const tap = (id) => p.tap('[data-cmd="' + id + '"]');
    await p.goto(
      (process.env.BASE ?? "http://127.0.0.1:8891") +
        "/games/kingdom-defense/?lang=es",
    );
    await p.tap("#play");
    await p.waitForSelector(".kd-grid");
    await p.tap('[data-rune="3"]');
    await p.tap('[data-site="23"]');
    await p.tap('[data-path="2"]');
    await tap("close");
    await p.tap('[data-rune="0"]');
    await p.tap('[data-site="25"]');
    await tap("start");
    await tap("speed");
    await p.waitForTimeout(1550);
    await tap("freeze");
    const widths = [
      [390, 844],
      [844, 390],
      [375, 667],
      [428, 926],
      [926, 428],
      [768, 1024],
      [1024, 768],
      [1366, 768],
      [1920, 1080],
      [2560, 1440],
    ];
    for (const [width, height] of widths) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(130);
      if ([390, 844, 1366, 375].includes(width) && engine === chromium)
        await p.screenshot({ path: out + "/game" + width + ".jpg" });
      const clipped = await p.locator(".kd button:visible").evaluateAll((els) =>
        els
          .filter((el) => {
            const r = el.getBoundingClientRect();
            return (
              r.top < 0 ||
              r.left < 0 ||
              r.bottom > innerHeight + 1 ||
              r.right > innerWidth + 1 ||
              el.scrollWidth > el.clientWidth + 1
            );
          })
          .map((b) => b.textContent || b.dataset.site),
      );
      assert.deepEqual(clipped, [], String(width));
    }
    await p.tap("#pause");
    await p.tap("#exit");
    await p.tap('[data-rail=resume] [data-quick*="kingdom-defense"]');
    await p.waitForSelector(".kd-grid");
    assert.equal(await p.locator("[data-cmd=start]").isEnabled(), true);
    await tap("map");
    assert.equal(await p.locator("[data-map]:disabled").count(), 7);
    await tap("loop");
    await p.tap('[data-site="23"]');
    await tap("sell");
    await p.tap("#pause");
    await p.tap("#restart");
    await p.waitForSelector(".kd-grid");
    assert.equal(await p.locator(".kd-grid").count(), 1);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "upgrade, wave, freeze, 10 sizes, endless, restart OK",
    );
  } finally {
    await b.close();
  }
}
