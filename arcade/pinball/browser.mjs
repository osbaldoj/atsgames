import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
const root = process.env.BASE || "http://127.0.0.1:8953";
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  const page = await browser.newPage({
    serviceWorkers: "block",
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  });
  page.setDefaultTimeout(5500);
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  try {
    await page.addInitScript(() => {
      window.pad = [];
      Object.defineProperty(navigator, "getGamepads", {
        value: () => [
          {
            mapping: "standard",
            index: 0,
            axes: [0, 0],
            buttons: Array.from({ length: 18 }, (_, i) => ({
              pressed: window.pad.includes(i),
              value: Number(window.pad.includes(i)),
            })),
          },
        ],
      });
    });
    const pad = (...buttons) =>
      page.evaluate((list) => {
        window.pad = list;
      }, buttons);
    const pressed = async (n) =>
      page.waitForFunction(
        (n) => document.querySelectorAll(".nova-pressed").length === n,
        n,
      );
    for (const path of ["measure", "discovery"])
      await page.route("**/games/" + path, (r) => r.fulfill({ status: 204 }));
    await page.route("**/games/ratings", (r) => r.fulfill({ json: {} }));
    await page.goto(root + "/games/pinball/?lang=es");
    await page.tap("#play");
    await page.waitForSelector(".nova");
    const center = page.locator('[data-act="boost"]');
    await page.click("#audio");
    await page.keyboard.down("Space");
    await page.waitForSelector(".nova-gold");
    await page.keyboard.press("Escape");
    await page.keyboard.up("Space");
    await page.tap("#resume");
    await page.waitForTimeout(150);
    assert.equal(await center.innerText(), "Lanzar");
    assert.equal(await page.innerText(".nova strong"), "00000");
    await page.tap("canvas", { position: { x: 200, y: 450 } });
    await page.waitForFunction(
      () =>
        document.querySelector('[data-act="boost"]').textContent === "Empujón",
    );
    if (engine === chromium) {
      const session = await page.context().newCDPSession(page);
      const points = [
        { x: 74, y: 567, id: 1 },
        { x: 284, y: 567, id: 2 },
      ];
      const touch = (type, touchPoints) =>
        session.send("Input.dispatchTouchEvent", { type, touchPoints });
      await touch("touchStart", points);
      await pressed(2);
      await page.waitForTimeout(240);
      await pressed(2);
      await touch("touchEnd", []);
      await pressed(0);
    }
    await pad(6, 7);
    await pressed(2);
    await pad(7);
    await pressed(1);
    assert(await page.locator('[data-act="right"].nova-pressed').isVisible());
    await pad();
    await pressed(0);
    await page.keyboard.down("ArrowLeft");
    await pressed(1);
    await page.waitForTimeout(280);
    await pressed(1);
    await page.keyboard.up("ArrowLeft");
    await pressed(0);
    await page.waitForTimeout(500);
    await center.tap();
    await page.waitForFunction(() => document.querySelector(".nova-dim"));
    await page.tap("#pause");
    await page.tap("#restart");
    await page.tap("#restart[data-sure]");
    await page.waitForSelector("#panel #restart", { state: "detached" });
    await page.waitForSelector(".nova");
    await page.keyboard.down("Space");
    await page.waitForSelector(".nova-gold");
    await page.keyboard.up("Space");
    await page.waitForFunction(
      () => Number(document.querySelector(".nova strong").textContent) >= 250,
    );
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "pause while charging, launch, held flippers, controller triggers, nudge, restart, precise launch OK",
    );
  } catch (e) {
    console.error(await page.locator("body").innerText(), errors);
    throw e;
  } finally {
    await browser.close();
  }
}
