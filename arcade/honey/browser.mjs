import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
import { fly } from "./pilot.ts";
import { routes, outfits } from "./routes.ts";
import { schedule } from "../kit/daily.ts";
const url =
  (process.env.BASE || "http://127.0.0.1:8944") + "/games/honey-dash/";
const dir = "arcade-results/honey";
await mkdir(dir, { recursive: true });
for (const engine of [chromium, webkit]) {
  const es = engine === chromium;
  const b = await engine.launch(es ? { channel: "chromium" } : {});
  const p = await b.newPage({
    serviceWorkers: "block",
    locale: es ? "es" : "en",
    hasTouch: true,
    viewport: { width: 390, height: 844 },
    reducedMotion: es ? "no-preference" : "reduce",
  });
  p.setDefaultTimeout(6000);
  for (const path of ["measure", "discovery", "ratings"])
    await p.route("**/games/" + path, (r) => r.fulfill({ json: {} }));
  const errors = [];
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  // Step browser animation frames on demand for repeatable keyboard replays.
  // Game state, simulation and rendering run unmodified in the built site.
  await p.addInitScript(() => {
    const native = requestAnimationFrame.bind(window);
    let pending = [],
      now = 0;
    window.requestAnimationFrame = (fn) =>
      window.stepping ? pending.push(fn) : native(fn);
    window.tick = (ms) => {
      now = (now || performance.now()) + ms;
      const q = pending;
      pending = [];
      q.forEach((fn) => fn(now));
    };
    window.key = (down) =>
      window.dispatchEvent(
        new KeyboardEvent(down ? "keydown" : "keyup", {
          code: "Space",
          key: " ",
          bubbles: true,
        }),
      );
  });
  const shot = async (name) => {
    if (["orchard", "strawberry", "night"].includes(name)) {
      await p.locator(".reward").first().waitFor({ state: "detached" });
      const visible = await p.evaluate(() => {
        const canvas = document.querySelector("canvas");
        const c = canvas.getContext("2d");
        return (
          c.getImageData(canvas.width / 2, canvas.height / 2, 1, 1).data[3] ===
            255 &&
          [...document.fonts].some(
            (f) => f.family.includes("Honey Jersey") && f.status === "loaded",
          )
        );
      });
      assert(
        visible,
        name + " needs an opaque canvas and the local pixel font",
      );
    }
    if (es)
      await p.screenshot({
        path: dir + "/" + name + ".png",
        animations: "disabled",
      });
  };
  const start = async (query = "") => {
    await p.goto(url + query);
    await p.tap("#play");
    await p.waitForSelector("#honey");
    await p.evaluate(() => document.fonts.ready);
  };
  const save = () =>
    p.evaluate(
      () => JSON.parse(localStorage["ats.arcade.v1"]).games["honey-dash"],
    );
  const click = (s) => p.locator(s).evaluate((el) => el.click());
  const step = async () => {
    await p.evaluate(() => (window.stepping = true));
    await p.waitForTimeout(100);
    await p.evaluate(() => tick(100));
  };
  const replay = async (keys, from = 0) => {
    await p.evaluate(
      ({ keys, from }) => {
        if (!from) {
          key(true);
          key(false);
        }
        for (let i = 0; i < keys.length; i += 3) {
          if (!i || keys[i] !== keys[i - 1]) key(keys[i]);
          tick(50);
        }
      },
      { keys, from },
    );
  };
  try {
    await start();
    await shot("inicio");
    await p.tap(".bee-map");
    await shot("mapa");
    assert.equal(
      await p.locator(".bee-grid button:disabled").count(),
      routes.filter((r, i) => i !== 0 && !r.entry).length,
    );
    await p.tap(".bee-close");
    await p.tap(".bee-skin");
    await shot("trajes");
    assert.equal(
      await p.locator(".bee-grid button:disabled").count(),
      outfits.length - 1,
    );
    await p.tap(".bee-close");
    await p.tap(".bee-mode");
    assert.match(
      await p.locator(".bee-launch strong").innerText(),
      /infinito|Endless/,
    );
    await p.tap("canvas");
    await p.waitForSelector(".bee-flight:visible");
    await p.tap("#pause");
    await p.tap("#resume");
    await p.tap("#pause");
    await p.tap("#restart");
    await p.tap("#restart[data-sure]");
    await p.waitForSelector(".bee-launch:visible");
    await p.tap(".bee-mode");
    await p.waitForTimeout(90);
    await step();
    for (const r of routes) {
      const { keys } = fly(r);
      assert.match(
        await p.locator(".bee-launch strong").innerText(),
        new RegExp("^" + r.id + "/"),
      );
      const splits =
        r.id === 6
          ? [[306, "strawberry"]]
          : r.id === 1
            ? [[213, "orchard"]]
            : r.id === 2
              ? [
                  [357, "bifurcacion"],
                  [492, "escudo"],
                ]
              : r.id === 11
                ? [[304, "night"]]
                : r.id === 4
                  ? [[396, "cometa"]]
                  : r.id === 10
                    ? [[keys.length - 48, "colmena"]]
                    : [];
      let index = 0;
      for (const [at, name] of splits) {
        const n = at - (at % 3);
        await replay(keys.slice(index, n), index);
        await shot(name);
        index = n;
      }
      await replay(keys.slice(index), index);
      await p.evaluate(() => {
        key(false);
        tick(100);
        tick(100);
      });
      assert.match(await p.locator("#panel p").innerText(), /★★★/);
      if (r.id === 1 || r.id === 10 || r.id === routes.length)
        await shot("victoria" + r.id);
      assert.equal((await save())["flightStars" + r.id], 3);
      if (r.id < routes.length) {
        await click("#bee-next");
        await p.waitForSelector(".bee-launch:visible");
        await p.evaluate(() => tick(100));
      }
    }
    assert.equal((await save()).best, undefined);
    await start();
    await p.tap(".bee-map");
    await shot("completado");
    assert.match(await p.locator(".bee-drawer strong").innerText(), /45\/45/);
    // With sound muted, earn a real shield at the first fork and climb
    // into consecutive upper stems. The comet expires before the shield. No edits to snapshots or saves.
    await p.tap('[data-route="2"]');
    await p.tap("#audio");
    await step();
    await replay(fly(routes[1]).keys.slice(0, 468));
    const notice = p.locator(".bee-tip"),
      lost = p.locator(".bee-lives .lost");
    const climb = async (frames) => replay(Array(frames).fill(true), 1);
    assert.equal(await notice.getAttribute("data-cue"), "shield");
    await climb(105);
    assert.equal(await notice.getAttribute("data-cue"), "phase");
    assert.equal(await lost.count(), 0);
    await shot("phase");
    await climb(108);
    assert.equal(await notice.getAttribute("data-cue"), "block");
    assert.equal(await lost.count(), 0);
    await shot("block");
    await climb(84);
    assert(await notice.evaluate((el) => el.classList.contains("bee-danger")));
    await shot("danger");
    await climb(24);
    assert.equal(await notice.getAttribute("data-cue"), "hit");
    assert.equal(await lost.count(), 1);
    await shot("hit");
    await climb(108);
    assert.equal(await lost.count(), 2);
    assert.equal(await p.locator(".bee-points[data-last]").count(), 1);
    await shot("last");
    await climb(114);
    assert.match(await p.locator(".bee-cause").innerText(), /espinas|thorns/);
    await shot("thorns");
    console.log(
      engine.name(),
      "shield, warning, damage, last heart and defeat OK",
    );
    await start();
    await p.tap(".bee-map");
    await p.tap(".bee-grid button:first-of-type");
    await p.tap(".bee-skin");
    assert.equal(await p.locator(".bee-grid button:disabled").count(), 0);
    await p.tap(".bee-grid button:last-child");
    assert.equal((await save()).skin, outfits.length - 1);
    await p.tap(".bee-mode");
    await step();
    await replay(Array(520).fill(true));
    assert((await save()).best > 0);
    assert.equal((await save()).flightStars1, 3);
    await start("#duel=1.12.100.1");
    assert.equal(await p.locator(".bee-map").isVisible(), false);
    const day = Array.from({ length: 90 }, (_, i) => 22000 + i).find((d) =>
      schedule(d).some((t) => t.id === "honey-dash"),
    );
    assert(day);
    await p.clock.setFixedTime(new Date(day * 86400000 + 3600000));
    await start("?daily=" + day);
    assert.equal(await p.locator(".bee-mode").isVisible(), false);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "15 wins, 45 stars, keyboard, touch, pause, reload, outfits, endless loss, separate records, friend and daily OK",
    );
  } catch (e) {
    console.log(errors, await p.locator("body").innerText());
    await p.screenshot({ path: dir + "/failure.png" });
    throw e;
  } finally {
    await b.close();
  }
}

// Reproduce a visit with a prior shell's cached CSS and a fresh module.
// A stale CSS response is valid and fires onload, but buttons inherit
// pointer-events:none from the HUD and touches reach the canvas instead.
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    const p = await b.newPage({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(12000);
    const legacy = "/games/bin/honey-dash-0000000000.css";
    await p.route(url, async (route) => {
      const response = await route.fetch();
      const html = (await response.text()).replaceAll(
        /\/games\/bin\/honey-dash-[0-9a-f]{10}\.css/g,
        legacy,
      );
      await route.fulfill({ response, body: html });
    });
    let stale = 0,
      index = 0;
    await p.route("**" + legacy, (route) => {
      stale++;
      return route.fulfill({
        contentType: "text/css",
        body: "#honey{position:absolute;inset:0;pointer-events:none}.bee-actions,.bee-start,#honey button{pointer-events:auto}",
      });
    });
    p.on("request", (req) => {
      if (req.url().endsWith("/games/bin/entries.json")) index++;
    });
    await p.goto(url);
    await p.tap("#play");
    await p.tap(".bee-mode");
    assert.equal(stale, 1);
    assert.equal(index, 1);
    await p.tap(".bee-skin");
    await p.tap(".bee-close");
    await p.tap(".bee-map");
    await p.tap(".bee-grid button:first-of-type");
    await p.tap("canvas");
    await p.waitForSelector(".bee-flight:visible");
    console.log(
      engine.name(),
      "legacy stylesheet recovered before first touch",
    );
  } finally {
    await b.close();
  }
}
