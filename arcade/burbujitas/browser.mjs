import { chromium, webkit, devices } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = process.env.BASE || "http://127.0.0.1:8961";
const game = "/games/burbujitas/";
const url = base + game + "play/?lang=es";
const out =
  "arcade-results/burbujitas/" + (base.startsWith("https:") ? "live" : "local");
await mkdir(out, { recursive: true });
for (const type of [webkit, chromium]) {
  const browser = await type.launch();
  try {
    const p = await browser.newPage({
      ...devices["iPad (gen 7)"],
      locale: "es-ES",
    });
    p.setDefaultTimeout(15000);
    const errors = [],
      external = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text());
    });
    p.on("request", (r) => {
      const target = new URL(r.url());
      if (
        target.origin !== new URL(base).origin ||
        r.method() !== "GET" ||
        !(
          target.pathname === game + "play/" ||
          target.pathname === "/games/icon-192.png" ||
          /^\/games\/bin\/burbujitas-[a-zA-Z0-9]+\.(css|js)$/.test(
            target.pathname,
          )
        )
      )
        external.push(r.url());
    });
    await p.addInitScript(() => {
      window.notes = 0;
      const start = OscillatorNode.prototype.start;
      OscillatorNode.prototype.start = function (...args) {
        window.notes++;
        window.audioState = this.context.state;
        return start.apply(this, args);
      };
    });
    await p.goto(url);
    const orbs = p.locator(".orb:visible");
    const count = () => orbs.count();
    const boxes = () =>
      orbs.evaluateAll((ns) =>
        ns.map((n) => {
          const { x, y, width } = n.getBoundingClientRect();
          return { x: x + width / 2, y: y + width / 2, r: width / 2 };
        }),
      );
    const tap = ({ x, y }) => p.touchscreen.tap(x, y);
    for (const [width, height] of [
      [810, 1080],
      [1080, 810],
      [768, 1024],
      [1024, 768],
      [834, 1194],
      [1194, 834],
      [1024, 1366],
      [1366, 1024],
      [320, 568],
      [390, 844],
      [844, 390],
      [768, 768],
      [375, 540],
      [1180, 820],
    ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(140);
      assert.equal(await count(), 5);
      const rects = await boxes(),
        lock = await p.locator("#lock").boundingBox();
      for (const [i, a] of rects.entries()) {
        assert(
          a.r > 40 &&
            a.x - a.r >= 0 &&
            a.y - a.r >= 0 &&
            a.x + a.r <= width + 1 &&
            a.y + a.r <= height + 1,
          JSON.stringify({ width, height, a }),
        );
        assert(Math.hypot(a.x - lock.x - 24, a.y - lock.y - 24) > a.r + 24);
        for (const b of rects.slice(i + 1))
          assert(Math.hypot(a.x - b.x, a.y - b.y) > a.r + b.r);
      }
    }
    if (type === chromium)
      await p.screenshot({
        path: out + "/play.png",
        scale: "css",
        caret: "initial",
      });
    await p.tap("#lock");
    assert(await p.locator("#shade").isHidden());
    const [a, b, c] = await boxes();
    await tap({ x: a.x - a.r - 8, y: a.y });
    assert.equal(await count(), 4);
    assert.equal(await p.evaluate(() => window.notes), 1);
    await tap(b);
    await tap(c);
    assert.equal(await count(), 2);
    await p.waitForTimeout(1200);
    assert.equal(await count(), 5);
    if (type === chromium) {
      const session = await p.context().newCDPSession(p);
      const dispatch = (type, pts = []) =>
        session.send("Input.dispatchTouchEvent", {
          type,
          touchPoints: pts.map(({ x, y }, id) => ({ x, y, id })),
        });
      const all = await boxes();
      await dispatch("touchStart", all);
      await dispatch("touchEnd");
      assert.equal(await count(), 0);
      await p.waitForTimeout(1300);
      const [one, two] = await boxes();
      await dispatch("touchStart", [one]);
      await dispatch("touchMove", [two]);
      await dispatch("touchEnd");
      assert((await count()) <= 3);
    }
    const lock = await p.locator("#lock").boundingBox();
    if (type === chromium) {
      const session = await p.context().newCDPSession(p);
      await session.send("Input.dispatchTouchEvent", {
        type: "touchStart",
        touchPoints: [{ x: lock.x + 24, y: lock.y + 24 }],
      });
      await p.waitForTimeout(2110);
      await session.send("Input.dispatchTouchEvent", {
        type: "touchEnd",
        touchPoints: [],
      });
    } else {
      await p.mouse.move(lock.x + 24, lock.y + 24);
      await p.mouse.down();
      await p.waitForTimeout(2110);
      await p.mouse.up();
    }
    await p.waitForSelector("#shade");
    if (type === chromium)
      await p.screenshot({
        path: out + "/settings.png",
        scale: "css",
        caret: "initial",
      });
    for (const button of await p.locator("#options button").all())
      await button.tap();
    await p.tap("#back");
    await p.waitForTimeout(500);
    assert.equal(await count(), 3);
    const snapshot = await boxes();
    await p.waitForTimeout(300);
    assert.deepEqual(await boxes(), snapshot);
    const n = await p.evaluate(() => window.notes);
    await tap(snapshot[2]);
    assert.equal(await count(), 2);
    await p.waitForTimeout(1250);
    assert.equal(await count(), 3);
    assert.equal(await p.evaluate(() => window.notes), n);
    await p.emulateMedia({ reducedMotion: "reduce" });
    await p.reload();
    const A = await boxes();
    await p.waitForTimeout(300);
    assert.deepEqual(await boxes(), A);
    assert.deepEqual(errors, []);
    assert.deepEqual(external, []);
    assert.equal(await p.evaluate(() => localStorage.length), 0);
    const catalog = await browser.newPage({
      ...devices["iPad (gen 7)"],
      locale: "en-US",
    });
    catalog.setDefaultTimeout(15000);
    catalog.on("pageerror", (e) => errors.push(e.message));
    await catalog.goto(base + "/?lang=en");
    const bubbleCard = catalog.locator('.poster[data-id="burbujitas"]');
    const section = catalog.locator('[data-genre="toddlers"]:visible');
    await section.waitFor();
    assert.equal((await section.innerText()).trim(), "Toddlers");
    assert(
      await section.evaluate(
        (e) => e.getBoundingClientRect().right <= innerWidth,
      ),
    );
    assert(
      await bubbleCard.evaluate(
        (e) => e.getBoundingClientRect().top < innerHeight,
      ),
    );
    await section.tap();
    assert.equal(new URL(catalog.url()).searchParams.get("genre"), "toddlers");
    await catalog.reload();
    await bubbleCard.waitFor();
    assert.match(await catalog.innerText(".chosen"), /Ages 2–3/);
    assert.equal(
      await catalog.locator('.poster[data-id="voxel-golf"]').count(),
      0,
    );
    await catalog.tap(".chosen [data-act=home]");
    await catalog.fill("#search", "burbujitas");
    const result = catalog
      .locator('a.game-link[href="/games/burbujitas/"]:visible')
      .first();
    await result.tap();
    await catalog.waitForSelector("#play");
    if (type === chromium)
      await catalog.screenshot({
        path: out + "/" + type.name() + "-listing.png",
        scale: "css",
        caret: "initial",
      });
    if (type === chromium) {
      await catalog.tap("#offline");
      await catalog.waitForFunction(() =>
        document.querySelector("#offline")?.textContent.includes("Remove"),
      );
      await catalog.context().setOffline(true);
    }
    await catalog.tap("#play");
    await catalog.waitForSelector(".orb");
    assert.equal(await catalog.locator(".orb").count(), 5);
    assert.equal(await catalog.getAttribute("html", "lang"), "en");
    await catalog.focus("#lock");
    await catalog.keyboard.press("Enter");
    await catalog.tap("#exit");
    await catalog.waitForSelector("#search");
    if (type === chromium) {
      await catalog.goto(url);
      await catalog.waitForSelector(".orb");
      await catalog.context().setOffline(false);
    }
    assert.deepEqual(errors, []);
    console.log(
      type.name(),
      "search, listing, launch, exit and language OK",
      type === chromium ? "offline download and restart OK" : "",
    );
    console.log(
      type.name(),
      "14 sizes, edge taps, respawn, settings, mute, still, reduced motion and only first-party game assets OK",
      type === chromium ? "including 5-touch and swipe" : "",
    );
  } finally {
    await browser.close();
  }
}
