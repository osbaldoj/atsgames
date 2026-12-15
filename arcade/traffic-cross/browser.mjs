import { replay } from "./replay.mjs";
import { chromium, webkit } from "playwright";
import { mkdir } from "node:fs/promises";
import assert from "node:assert/strict";
import { pilot } from "./pilot.ts";
import { routes } from "./city.ts";
const dir = "arcade-results/traffic";
await mkdir(dir, { recursive: true });
const url =
  (process.env.BASE || "http://127.0.0.1:8946") + "/games/traffic-cross/";
for (const engine of [chromium, webkit]) {
  const es = engine === chromium;
  const b = await engine.launch(es ? { channel: "chromium" } : {});
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    serviceWorkers: "block",
    locale: es ? "es" : "en",
    reducedMotion: es ? "no-preference" : "reduce",
  });
  p.setDefaultTimeout(9000);
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  const shot = async (n) => {
    if (!es) return;
    await p.waitForSelector(".reward", { state: "detached" });
    await p.screenshot({ path: dir + "/" + n + ".png" });
  };
  const click = (sel) => p.locator(sel).evaluate((el) => el.click());
  const save = () =>
    p.evaluate(
      () => JSON.parse(localStorage["ats.arcade.v1"]).games["traffic-cross"],
    );
  const start = async (query = "") => {
    await p.goto(url + query);
    await p.tap("#play");
    await p.waitForSelector(".tx");
    await p.evaluate(() => document.fonts.ready);
  };
  const { stopFrames, play } = replay(p);
  const reset = async () => {
    await click(".tx-open");
    await click(".tx-endless");
    await click(".tx-open");
    await click('[data-route="1"]');
  };
  try {
    for (const k of ["measure", "discovery", "ratings"])
      await p.route("**/games/" + k, (r) => r.fulfill({ json: {} }));
    await start();
    await shot("salida");
    await p.tap(".tx-open");
    await shot("mapa");
    assert.equal(await p.locator(".tx-routes button:enabled").count(), 1);
    await p.tap(".tx-close");
    await stopFrames();
    await reset();
    for (const r of routes) {
      // Let the native resize observer finish sizing the canvas before the
      // synthetic clock advances an entire delivery within one browser task.
      await p.locator(".tx .well").evaluate(
        (el) =>
          new Promise((resolve) => {
            const observer = new ResizeObserver(() => {
              observer.disconnect();
              resolve();
            });
            observer.observe(el);
          }),
      );
      const { inputs, g } = pilot(r);
      assert.equal(g.rating, 3);
      const at = [4, 8, 12, 15, 18].includes(r.id)
        ? Math.floor(inputs.length / 6) * 3
        : 0;
      if (at) {
        await play(inputs.slice(0, at));
        await shot("ruta" + r.id);
      }
      // Capture the approach while the next-landing marker is still visible.
      const approach = inputs.lastIndexOf("up");
      assert(approach >= at);
      await play(inputs.slice(at, approach));
      await shot("approach" + r.id);
      await play(inputs.slice(approach));
      await play(Array(42).fill(""));
      await p.waitForSelector("#tx-next", { timeout: 2500 });
      assert.match(await p.innerText("#panel p"), /★★★/);
      assert.equal((await save())["deliveryBest" + r.id], g.score);
      if (r.id === routes.length) await shot("final");
      await click("#tx-next");
      await p.waitForSelector(".tx");
    }
    const state = await save();
    assert.equal(state.crossRoute, 0);
    assert(!state.best);
    await start();
    await p.tap(".tx-open");
    await shot("estrellas");
    assert(
      (await p.innerText(".tx-card h3")).includes(
        [routes.length * 3, routes.length * 3].join("/"),
      ),
    );
    await p.tap('[data-route="1"]');
    await stopFrames();
    await reset();
    const path = pilot(routes[0]).inputs;
    let n = 0;
    for (; n < path.length; n += 3) {
      await play(path.slice(n, n + 3));
      if ((await save()).cross1_mask === 1) break;
    }
    assert.equal((await save()).cross1_row, 3);
    const score = await p.innerText(".tx strong");
    await start();
    await p.tap("#txContinue");
    assert.equal(await p.innerText(".tx strong"), score);
    assert.match(await p.innerText(".tx b"), /1\/2/);
    await p.tap("#pause");
    await p.tap("#restart");
    await p.tap("#restart[data-sure]");
    await p.waitForSelector("#restart", { state: "detached" });
    await p.waitForSelector(".tx");
    assert.equal(await p.innerText(".tx strong"), "00000");
    assert.equal((await save()).deliveryStars1, 3);
    await p.tap(".tx-open");
    await p.tap(".tx-endless");
    await p.tap("canvas");
    await p.waitForSelector("#restart", { timeout: 12000 });
    assert.equal(
      (await save()).best || 0,
      Number((await p.innerText("#panel p")).split(" ")[0]),
    );
    assert.equal((await save()).deliveryStars1, 3);
    await start("#duel=1.1234.120.1");
    assert.equal(await p.locator(".tx-open").isVisible(), false);
    assert.match(await p.innerText(".tx h2"), /Infinito|Endless/i);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "All deliveries, full stars, scores, route map, resume, reset and legacy invitation OK",
    );
  } catch (e) {
    console.log(await p.innerText("body"), errors);
    await p.screenshot({ path: dir + "/failure.png" });
    throw e;
  } finally {
    await b.close();
  }
}
