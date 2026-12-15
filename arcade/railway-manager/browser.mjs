import { chromium, webkit } from "playwright";
import { mkdir, readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const base = process.env.BASE ?? "http://127.0.0.1:8962";
const dir = "arcade-results/rail";
await mkdir(dir, { recursive: true });
const legacy = process.env.LEGACY
  ? JSON.parse(await readFile(process.env.LEGACY, "utf8"))
  : {
      campaign: 1,
      day: 1,
      points: 215,
      trains: 1,
      cash: 4,
      turn: 4,
      decisions: 4,
      seed: 12,
      ...Object.fromEntries(
        Array.from({ length: 36 }, (_, i) => ["t" + i, Number(i < 5)]),
      ),
    };
const plan = [
  "wewewwce",
  "lwecew",
  "eewwclw",
  "elwecwwe",
  "ewlwecwl",
  "elwweewcl",
];
const buttons = { w: "west", e: "east", l: "loop", c: "cargo" };
for (const engine of [chromium, webkit]) {
  if (process.env.ENGINE && process.env.ENGINE !== engine.name()) continue;
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    for (const [width, height, lang, mode] of [
      [390, 844, "es", "full"],
      [320, 568, "es", "skip"],
      [568, 320, "en", "full"],
      [1280, 720, "en", "keyboard"],
      [375, 667, "es", "legacy"],
    ]) {
      const mobile = width < 800;
      const p = await b.newPage({
        viewport: { width, height },
        locale: lang,
        isMobile: mobile,
        hasTouch: mobile,
        serviceWorkers: "block",
        reducedMotion: width === 390 ? "no-preference" : "reduce",
      });
      for (const k of ["measure", "discovery", "ratings"])
        await p.route("**/games/" + k, (r) => r.fulfill({ json: {} }));
      const errors = [];
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(base.startsWith("https:") ? 30000 : 8000);
      const read = () =>
        p.evaluate(() => {
          const game = JSON.parse(localStorage.getItem("ats.arcade.v1")).games[
            "railway-manager"
          ];
          return Object.fromEntries(
            Object.entries(game).filter(([k]) =>
              /^(rm|t\d|turn|campaign|points|decisions|trains|cash|day|seed|dispatchBest)/.test(
                k,
              ),
            ),
          );
        });
      const use = async (s) => {
        const el = p.locator(s).last();
        if (mobile) await el.tap();
        else await el.click();
      };
      const tap = async (cmd) => {
        await use('[data-rail="' + cmd + '"]');
        await p.waitForSelector(".rm-moving", { state: "detached" });
      };
      const start = async () => {
        await use("#play");
        await p.waitForSelector(".rm");
        await p.evaluate(() => document.fonts.ready);
      };
      const shot = async (k) => {
        if (engine === chromium) {
          await p.waitForTimeout(1140);
          await p.screenshot({ path: dir + "/" + width + "-" + k + ".png" });
        }
      };
      const check = async (k) => {
        const outside = await p.evaluate(() => {
          const list = Array.from(
            document.querySelectorAll(
              ".rm:not([inert]) button,.rm:not([inert]) .rm-map,.rm:not([inert]) .rm-queue,.rm:not([inert]) .rm-mission",
            ),
          );
          return list
            .filter((e) => {
              const r = e.getBoundingClientRect();
              return (
                r.width > 0 &&
                (r.bottom > innerHeight + 1 ||
                  r.y < 0 ||
                  r.x < 0 ||
                  r.right > innerWidth + 1 ||
                  r.height < 1 ||
                  e.scrollWidth > e.clientWidth + 2 ||
                  (e.tagName === "BUTTON" && r.height < 44))
              );
            })
            .map(
              (e) =>
                e.className + " " + JSON.stringify(e.getBoundingClientRect()),
            );
        });
        assert.deepEqual(
          outside,
          [],
          width + " " + k + " " + JSON.stringify(outside),
        );
      };
      if (mode === "legacy")
        await p.addInitScript((old) => {
          if (!localStorage.getItem("ats.arcade.v1"))
            localStorage.setItem(
              "ats.arcade.v1",
              JSON.stringify({
                version: 2,
                language: "es",
                games: { "railway-manager": old },
              }),
            );
        }, legacy);
      await p.goto(base + "/games/?lang=" + lang);
      if (await p.locator("#explore").isVisible()) await use("#explore");
      await p.fill("#search", "railway");
      await use('a.game-link[role=option][href*="railway-manager"]');
      await start();
      if (mode === "legacy") {
        await tap("classic");
        await check("classic");
        await shot("legacy");
        const old = await read();
        for (const [k, v] of Object.entries(legacy))
          if (/^t\d|^points$|^cash$|^trains$|^day$|^turn$/.test(k))
            assert.equal(old[k], v, k);
        const r = await p.locator(".rm-map").boundingBox();
        await p.touchscreen.tap(
          r.x + (r.width * 260) / 360,
          r.y + (r.height * 381) / 408,
        );
        assert.equal((await read()).day, 2);
        assert.equal((await read()).cash, 17);
        await tap("return");
        await tap("close");
        await tap("west");
        await p.reload();
        await start();
        await tap("menu");
        await tap("classic");
        assert.equal((await read()).day, 2);
        await tap("return");
        await tap("close");
        assert.equal(
          await p.locator(".rm-target").getAttribute("data-rail"),
          "east",
        );
      } else if (mode === "skip") {
        await tap("dismiss");
        await tap("west");
        await tap("west");
        await tap("east");
        assert.match(await p.innerText(".rm-stats"), /\$85/);
        await tap("undo");
        await tap("undo");
        await tap("east");
        await tap("west");
        assert.match(await p.innerText(".rm-stats"), /\$150/);
        await tap("offer");
        await tap("cargo");
        await tap("east");
        assert.match(await p.innerText(".rm-stats"), /\$280/);
        await p.reload();
        await start();
        assert.equal(await p.locator(".rm-guide").count(), 0);
        await tap("east");
        await tap("west");
        await tap("offer");
        await tap("cargo");
        await tap("west");
        await p.waitForSelector(".rm-stars");
        assert.equal(await p.innerText(".rm-stars"), "☆☆☆");
        await tap("retry");
        assert.equal((await read()).rmTurn, 0);
      } else {
        await check("start");
        const act = async (cmd) => {
          if (mode === "keyboard" && (await p.locator(".rm-target").count())) {
            await p.keyboard.press("Enter");
            await p.waitForFunction(
              (prev) =>
                document.querySelector(".rm-target")?.dataset.rail !== prev,
              cmd,
            );
          } else await tap(cmd);
        };
        await act("west");
        await check("crossing");
        await shot("crossing");
        await p.reload();
        await start();
        assert.equal(
          await p.locator(".rm-target").getAttribute("data-rail"),
          "east",
        );
        await act("east");
        await act("west");
        await act("dismiss");
        await check("offer");
        await shot("offer");
        const before = await read();
        await tap("menu");
        await tap("practice");
        await tap("west");
        await tap("dismiss");
        assert.deepEqual(await read(), before);
        await tap("menu");
        await tap("practice");
        for (const k of ["west", "east", "west", "dismiss"]) await tap(k);
        assert.deepEqual(await read(), before);
        await tap("offer");
        await tap("close");
        for (let i = 0; i < plan.length; i++) {
          if (i) await tap("next");
          if (i === 1 && width === 390) await shot("loop");
          if (i === 5 && width === 390) await shot("night");
          for (const action of plan[i].slice(i ? 0 : 3)) {
            await check("shift " + i);
            if (action === "c") await tap("offer");
            await tap(buttons[action]);
          }
          await p.waitForSelector(".rm-stars");
          assert.equal(await p.innerText(".rm-stars"), "★★★");
        }
        await tap("end");
        await p.waitForSelector("#restart");
        assert((await read()).dispatchBest > 3000);
      }
      assert.deepEqual(errors, []);
      console.log(engine.name(), width, lang, mode, "OK");
      await p.close();
    }
  } finally {
    await b.close();
  }
}
