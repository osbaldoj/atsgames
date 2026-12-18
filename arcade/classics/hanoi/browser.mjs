import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { stages, minimum } from "./puzzle.ts";
import { schedule } from "../../kit/daily.ts";
const base = (process.env.BASE || "http://localhost:8792") + "/games/hanoi/";
const dir = "arcade-results/hanoi";
await mkdir(dir, { recursive: true });
for (const engine of [chromium, webkit]) {
  const es = engine === chromium;
  const browser = await engine.launch(es ? { channel: "chromium" } : {});
  const page = await browser.newPage({
    hasTouch: true,
    serviceWorkers: "block",
    locale: es ? "es" : "en",
    viewport: { width: 390, height: 844 },
    reducedMotion: es ? "no-preference" : "reduce",
  });
  page.setDefaultTimeout(15000);
  for (const name of ["measure", "discovery"])
    await page.route("**/games/" + name, (r) => r.fulfill({ status: 204 }));
  await page.route("**/games/ratings", (r) => r.fulfill({ json: {} }));
  const errors = [];
  page.on("pageerror", (e) => errors.push(e.message));
  page.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const tap = async (...items) => {
    for (const item of items)
      await page.tap(
        typeof item === "number" ? '[data-move="' + item + '"]' : item,
      );
  };
  const shot = async (name) => {
    if (!es) return;
    await page.waitForTimeout(330);
    await page.screenshot({ path: dir + "/" + name + ".png" });
  };
  const start = async (query = "") => {
    await page.goto(base + query);
    await tap("#play");
    await page.waitForSelector(".posts");
  };
  const moves = async () =>
    Number(
      (await page.locator(".readout small").textContent()).split(" ").at(-1),
    );
  const count = () => page.locator(".ring").count();
  const choose = async (id) => {
    await tap("#hn-stages");
    const option = '[data-stage="' + id + '"]';
    if (id >= 200) {
      await tap(
        '[data-tab="2"]',
        '[data-chapter="' + stages.find((s) => s.id === id).mode.id + '"]',
      );
    } else if (!(await page.locator(option).count()))
      await tap('[data-tab="' + Number(id > 100) + '"]');
    await tap(option);
    await page.waitForSelector(".posts");
  };
  const layout = async (width, height) => {
    await page.setViewportSize({ width, height });
    await page.waitForTimeout(90);
    const out = await page.evaluate(() =>
      [
        ...document.querySelectorAll(
          ".tabletop button,.hn-heading,.hn-goal,.readout,#tools button",
        ),
      ]
        .filter((el) => {
          const r = el.getBoundingClientRect();
          return (
            r.width &&
            (r.left < -1 ||
              r.top < -1 ||
              r.bottom > innerHeight + 1 ||
              r.right > innerWidth + 1)
          );
        })
        .map((el) => el.id || el.className),
    );
    assert.deepEqual(
      out,
      [],
      engine.name() + " " + width + "x" + height + " " + out,
    );
  };
  const solve = async (stage) => {
    // Follow only what the player can see, without reading simulation state.
    const total = await page.evaluate(() => {
      let moves = 0;
      while (!document.querySelector("#exit") && moves < 300) {
        document.querySelector("#hn-hint").click();
        const dest = document.querySelector(".hn-tip.legal");
        if (!dest) throw Error("No visible legal hint");
        dest.click();
        moves++;
      }
      return moves;
    });
    assert.equal(total, minimum(stage));
    assert.match(
      await page.locator("#panel p").innerText(),
      es ? /Perfecto/ : /Perfect/,
    );
  };
  try {
    await start();
    await shot("inicio");
    await tap(1);
    assert.equal(await moves(), 0);
    assert.match(
      await page.locator(".readout strong").innerText(),
      es ? /vacío/ : /Empty/,
    );
    await tap("#hn-hint");
    assert.equal(await moves(), 0);
    await shot("pista");
    await tap(1, 0, 1);
    assert.equal(await moves(), 1);
    assert.match(
      await page.locator(".readout strong").innerText(),
      es ? /mayor/ : /big/,
    );
    await shot("error");
    await tap("#undo", "#undo");
    assert.equal(await moves(), 0);
    await tap("#redo");
    assert.equal(await moves(), 1);
    await tap("#hn-stages");
    await shot("retos");
    await tap('[data-stage="33"]', 0, 2);
    assert.equal(await moves(), 0);
    assert.match(await page.locator(".readout strong").innerText(), /B/);
    await tap(1);
    await page.reload();
    await tap("#play");
    await page.waitForSelector(".posts");
    assert.equal(await count(), 3);
    assert.equal(await moves(), 1);
    await tap("#pause", "#exit");
    await page.waitForSelector("#search");
    await page.goto(new URL("/games/?other=saved", base).href);
    await tap('#library [data-id="hanoi"] .game-link');
    await page.waitForSelector("#play");
    assert.match(
      await page.locator("#play").innerText(),
      es ? /Continuar/ : /Continue/,
    );
    await tap("#play");
    await page.waitForSelector(".posts");
    assert.equal(await count(), 3);
    assert.equal(await moves(), 1);
    await choose(14);
    assert.equal(await moves(), 1);
    await page.keyboard.press("1");
    await page.keyboard.press("3");
    assert.equal(await moves(), 2);
    await tap("#pause", "#hn-home", "#hn-continue");
    assert.equal(await moves(), 2);
    await tap("#pause");
    await page.focus("#restart");
    await page.keyboard.down("Enter");
    await page.keyboard.down("Enter");
    await page.keyboard.up("Enter");
    assert.equal(await moves(), 2);
    await tap("#restart[data-sure]");
    await page.waitForSelector(".posts");
    assert.equal(await moves(), 0);
    await page
      .locator('[data-move="0"]')
      .dragTo(page.locator('[data-move="1"]'));
    assert.equal(await moves(), 1);
    if (engine === chromium) {
      // A mouse drag cannot exercise the touch target's implicit capture.
      const session = await page.context().newCDPSession(page);
      const center = async (selector) => {
        const r = await page.locator(selector).boundingBox();
        return { x: r.x + r.width / 2, y: r.y + r.height / 2 };
      };
      const touch = (type, point) =>
        session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: point ? [point] : [],
        });
      await tap("#undo");
      const source = await center(".ring:last-child");
      const dest = await center('[data-move="1"]');
      for (const cancel of [true, false]) {
        await touch("touchStart", source);
        await touch("touchMove", { x: (source.x + dest.x) / 2, y: source.y });
        await touch("touchMove", dest);
        await touch(cancel ? "touchCancel" : "touchEnd");
        await page.waitForSelector(".hn-drag", { state: "detached" });
        assert.equal(await moves(), cancel ? 0 : 1);
      }
      await session.detach();
    }
    await choose(17);
    for (const size of [
      [320, 568],
      [375, 667],
      [390, 844],
      [568, 320],
      [667, 375],
      [844, 390],
      [1024, 768],
      [1366, 768],
    ]) {
      await layout(...size);
      await tap("#hn-hint");
      await layout(...size);
      await tap("#undo");
    }
    await layout(390, 844);
    await choose(22);
    await tap(0, 2);
    assert.equal(await moves(), 0);
    await tap(0);
    await solve(stages.find((s) => s.id === 22));
    await shot("victoria");
    await tap("#panel .primary");
    await page.waitForSelector(".posts");
    assert.equal(await count(), 3);
    for (const stage of stages) {
      await choose(stage.id);
      const resumed = (await moves()) > 0;
      await tap("#pause", "#restart");
      if (resumed) await tap("#restart[data-sure]");
      await page.waitForSelector(".posts");
      assert.equal(await count(), stage.count);
      await solve(stage);
      await tap("#restart");
      await page.waitForSelector(".posts");
    }
    await tap("#hn-stages");
    assert.ok(
      (await page.locator("#hn-title").innerText()).endsWith(
        stages.length + "/" + stages.length,
      ),
    );
    await shot("completados");
    await tap("[data-close]");
    await start("#duel=1.33.979.2");
    assert.equal(await count(), 3);
    assert.equal(await page.locator("#hn-hint").isVisible(), false);
    assert.equal(await page.locator("#hn-stages").count(), 0);
    await tap(0, 2);
    assert.equal(await moves(), 0);
    await start("#duel=1.1713.985.1");
    assert.equal(await count(), 4);
    const day = Array.from({ length: 30 }, (_, i) => 22000 + i).find((d) =>
      schedule(d).some((t) => t.id === "hanoi"),
    );
    assert(day);
    await page.clock.setFixedTime(new Date(day * 86400000 + 3600000));
    await start("?daily=" + day);
    assert.equal(await count(), 4);
    assert.equal(await page.locator("#hn-stages").count(), 0);
    await tap(0, 1, "#pause", "#hn-home", "#hn-leave", "#hn-leave[data-sure]");
    await page.waitForSelector(".hn-menu [data-tab]");
    await tap("#hn-continue");
    assert.equal(await page.locator("#hn-stages").count(), 1);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "OK · all " +
        stages.length +
        " boards, shortest hints, errors, touch, drag, keyboard, undo, redo, independent saves, layouts, daily and friend invitations",
    );
  } catch (error) {
    console.error(
      engine.name(),
      errors,
      await page.locator("body").innerText(),
    );
    if (es) await shot("failure");
    throw error;
  } finally {
    await browser.close();
  }
}
