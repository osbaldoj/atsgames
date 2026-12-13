// Run after building the arcade. Set BASE for a served build, or SHELL=source
// to exercise current shell modules against the existing local game assets.
import { chromium, webkit } from "playwright";
import { build } from "esbuild";
import assert from "node:assert/strict";
import { mkdirSync, readFileSync, existsSync } from "node:fs";
import { extname } from "node:path";

const out = process.env.AREA_OUT || "arcade-results/boards/mobile-after";
mkdirSync(out, { recursive: true });
const base = process.env.BASE || "https://arcade.invalid";
const js =
  process.env.SHELL === "source"
    ? (
        await build({
          entryPoints: ["arcade/main.ts"],
          bundle: true,
          write: false,
          format: "esm",
          define: { __QA__: "false", __ROOMS__: "false" },
        })
      ).outputFiles[0].text
    : null;
const types = {
  ".css": "text/css",
  ".js": "text/javascript",
  ".html": "text/html",
  ".woff2": "font/woff2",
  ".webp": "image/webp",
  ".mp4": "video/mp4",
  ".png": "image/png",
};
const sizes = [
  [320, 568],
  [390, 844],
  [430, 932],
  [568, 320],
  [844, 390],
  [768, 1024],
  [1024, 768],
  [1366, 768],
];
const reports = [];
for (const engine of [chromium, webkit]) {
  if (process.env.ENGINE && engine.name() !== process.env.ENGINE) continue;
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    async function tab(mode = "real", viewport) {
      const mobile = mode !== "desktop" && mode !== "hybrid";
      const p = await b.newPage({
        viewport:
          viewport ??
          (mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 }),
        locale: engine === chromium ? "en-US" : "es-MX",
        isMobile: mobile,
        hasTouch: mobile || mode === "hybrid",
        serviceWorkers: "block",
      });
      p.setDefaultTimeout(4500);
      p.on("pageerror", (e) =>
        reports.push({ error: e.message, url: p.url() }),
      );
      await p.route("**/*", async (r) => {
        const url = new URL(r.request().url());
        if (
          r.request().method() !== "GET" ||
          url.origin !== new URL(base).origin ||
          !url.pathname.startsWith("/games/")
        )
          return r.abort();
        if (process.env.BASE) return r.continue();
        const path =
          "dist" +
          url.pathname +
          (url.pathname.endsWith("/") ? "index.html" : "");
        if (!existsSync(path)) return r.fulfill({ status: 404 });
        const body =
          js && /\/bin\/main-[^/]+\.js$/.test(path)
            ? js
            : js && url.pathname === "/games/style.css"
              ? readFileSync("arcade/style.css")
              : readFileSync(path);
        return r.fulfill({
          contentType: types[extname(path)] || "application/octet-stream",
          body,
        });
      });
      await p.addInitScript((mode) => {
        window.calls = [];
        if (mode === "hybrid") {
          const media = window.matchMedia.bind(window);
          window.matchMedia = (q) =>
            q === "(pointer: coarse)"
              ? { matches: false }
              : q === "(hover: hover) and (pointer: fine)"
                ? { matches: true }
                : media(q);
        }
        if (mode === "installed")
          Object.defineProperty(navigator, "standalone", { value: true });
        if (mode === "unsupported" || mode === "reject") {
          Object.defineProperty(document, "fullscreenEnabled", {
            value: mode === "reject",
          });
          Object.defineProperty(document, "webkitFullscreenEnabled", {
            value: false,
          });
        }
        const method = Element.prototype.requestFullscreen
          ? "requestFullscreen"
          : "webkitRequestFullscreen";
        const original = Element.prototype[method];
        if (original || mode === "reject")
          Element.prototype[mode === "reject" ? "requestFullscreen" : method] =
            function (...args) {
              window.calls.push({
                tag: this.tagName,
                gesture: navigator.userActivation?.isActive,
              });
              if (mode === "reject")
                return Promise.reject(
                  new DOMException("denied", "NotAllowedError"),
                );
              return original.apply(this, args);
            };
      }, mode);
      return p;
    }
    async function shot(p, name) {
      await p.screenshot({
        path: out + "/" + engine.name() + "-" + name + ".jpg",
        quality: 82,
      });
    }
    if (!process.env.FAST) {
      for (const [width, height] of sizes) {
        const p = await tab(width === 1366 ? "desktop" : "real", {
          width,
          height,
        });
        for (const [name, path] of [
          ["home", ""],
          ["catalog", "classics/"],
          ["daily", "daily/"],
          ["detail", "highway-outlaws/"],
        ]) {
          await p.goto(base + "/games/" + path);
          await p.waitForSelector("header");
          await p.evaluate(() => document.fonts.ready);

          await p.waitForTimeout(90);
          const result = await p.evaluate(() => {
            const rect = (el) => el.getBoundingClientRect();
            const small = [
              ...document.querySelectorAll(
                "main>header :is(a,button),#play,#favorite,.lead button,.day-title+a",
              ),
            ]
              .filter(
                (el) =>
                  rect(el).width &&
                  (rect(el).width < 43.9 || rect(el).height < 43.9),
              )
              .map((el) => el.outerHTML.slice(0, 70));
            const play = document.querySelector("#play,.lead .primary");
            return {
              overflow: document.documentElement.scrollWidth - innerWidth,
              small,
              bottom: play ? Math.round(rect(play).bottom) : 0,
            };
          });
          if ([320, 390, 568, 844, 768, 1366].includes(width))
            await shot(p, name + "-" + width);
          reports.push({ engine: engine.name(), name, width, ...result });
          if (
            result.overflow > 1 ||
            result.small.length ||
            result.bottom > height
          )
            console.log(name, width, result);
        }
        await p.close();
      }
      const p = await tab("real", { width: 320, height: 568 });
      await p.goto(base + "/games/");
      await p.tap("#settings");
      await shot(p, "settings-320");
      await p.tap("#close");
      await p.tap("#find-games");
      await p.fill("#search", "hanoi");
      await p.waitForSelector('#library [data-quick*="hanoi"]');
      await shot(p, "search-320");
      await p.tap('#library [data-quick*="hanoi"]');
      await p.waitForSelector(".posts");
      if (engine === chromium)
        assert.equal(await p.evaluate(() => window.calls.length), 1);
      for (const n of [0, 1]) await p.tap('[data-move="' + n + '"]');
      await p.tap("#pause");
      await p.tap("#exit");
      await p.waitForSelector('[data-rail="resume"] [data-quick*="hanoi"]');
      const before = await p.evaluate(() => window.calls.length);
      await p.tap('[data-rail="resume"] [data-quick*="hanoi"]');
      await p.waitForSelector(".posts");
      assert.equal(await p.locator('[data-move="1"] .ring').count(), 1);
      if (engine === chromium)
        assert.equal(await p.evaluate(() => window.calls.length), before + 1);
      await p.tap("#pause");
      await p.tap("#exit");
      // A standard controller and keyboard can take over from touch without
      // reloading the page or changing the platform being simulated.
      await p.evaluate(() => {
        window.pad = {
          index: 0,
          mapping: "standard",
          buttons: Array.from({ length: 16 }, () => ({
            value: 0,
            pressed: false,
          })),
          axes: [0, 0],
        };
        Object.defineProperty(navigator, "getGamepads", {
          value: () => [window.pad],
        });
        window.pad.buttons[15].pressed = true;
      });
      await p.waitForFunction(
        () => document.documentElement.dataset.input === "pad",
      );
      await p.evaluate(() => {
        window.pad.buttons[15].pressed = false;
      });
      await p.keyboard.press("Tab");
      await p.waitForFunction(
        () => document.documentElement.dataset.input === "keyboard",
      );
      await p.tap("#settings");
      await p.waitForFunction(
        () => document.documentElement.dataset.input === "touch",
      );
      await p.tap("#close");
      await p.close();
    }
    for (const mode of [
      "real",
      "reject",
      "unsupported",
      "installed",
      "desktop",
      "hybrid",
    ]) {
      const p = await tab(mode);
      const tap = (selector) =>
        mode === "desktop" ? p.click(selector) : p.tap(selector);
      await p.goto(base + "/games/hanoi/");
      await p.waitForSelector("#play");
      const calls = () => p.evaluate(() => window.calls);
      assert.equal((await calls()).length, 0);
      await tap("#play");
      await p.waitForSelector(".posts");
      const full = () =>
        p.evaluate(
          () =>
            !!(document.fullscreenElement || document.webkitFullscreenElement),
        );
      const visit = await calls();
      console.log(engine.name(), mode, visit, await full());
      assert(visit.every((x) => x.tag === "MAIN" && x.gesture !== false));
      if (mode === "real" && engine === chromium) {
        assert.equal(visit.length, 1);
        await p.waitForFunction(
          () => document.fullscreenElement === document.querySelector("main"),
        );
      }
      if (["unsupported", "desktop", "installed", "hybrid"].includes(mode))
        assert.equal(visit.length, 0);
      if (mode === "reject") assert.equal(visit.length, 1);
      if (["unsupported", "reject"].includes(mode))
        assert.equal(await p.locator(".home-hint").count(), 1);
      if (mode === "unsupported") await shot(p, "fallback-390");
      if (mode === "installed")
        assert.equal(await p.locator(".home-hint").count(), 0);
      await p.evaluate(() => {
        window.original = document.querySelector("canvas");
      });
      const moves = [];
      function solve(n, a, b, c) {
        if (n) {
          solve(n - 1, a, c, b);
          moves.push(a, b);
          solve(n - 1, c, b, a);
        }
      }
      solve(4, 0, 2, 1);
      for (const i of moves.splice(0, 2)) await tap('[data-move="' + i + '"]');
      if (await full()) {
        await tap("#full");
        await p.waitForFunction(
          () =>
            !document.fullscreenElement && !document.webkitFullscreenElement,
        );
      }
      await tap("#pause");
      await p.waitForSelector("#resume");
      if (mode === "real") {
        await shot(p, "pause-390");
        await p.setViewportSize({ width: 568, height: 320 });
        await shot(p, "pause-568");
      }
      await tap("#resume");
      assert.equal((await calls()).length, visit.length);
      assert(
        await p.evaluate(
          () => window.original === document.querySelector("canvas"),
        ),
      );
      if (mode === "real" && visit.length) {
        await tap("#full");
        assert.equal((await calls()).length, 2);
      }
      if (mode === "real") {
        await p.evaluate((moves) => {
          for (const n of moves)
            document.querySelector('[data-move="' + n + '"]').click();
        }, moves);
        await p.waitForSelector("#exit");
        await shot(p, "result-568");
        await p.setViewportSize({ width: 390, height: 844 });
        await shot(p, "result-390");
      } else await tap("#pause");
      await tap("#exit");
      await p.waitForSelector(".spotlight");
      await p.waitForFunction(
        () => !document.fullscreenElement && !document.webkitFullscreenElement,
      );
      if (mode === "unsupported") {
        await p.goto(base + "/games/hanoi/");
        await tap("#play");
        await p.waitForSelector(".posts");
        assert.equal(await p.locator(".home-hint").count(), 0);
      }
      await p.close();
    }
  } finally {
    await b.close();
  }
}
for (const r of reports) if (r.error) console.log(r);
assert(
  reports.every((r) => !r.error && r.overflow <= 1 && r.small.length === 0),
);
console.log(
  "Layout, play, native exit, pause, resume, results and fallback checks passed",
);
