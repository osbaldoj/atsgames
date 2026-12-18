import assert from "node:assert/strict";
import { qaAgent } from "./testing-agent.mjs";
import { chromium, webkit } from "playwright";
import { mkdir } from "node:fs/promises";
const base = process.env.BASE ?? "http://localhost:8918";
const live = base.startsWith("https:");
const out = "arcade-results/polish/" + (live ? "published" : "local");
await mkdir(out, { recursive: true });
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  const mobile = engine === webkit;
  try {
    const page = await browser.newPage({
      ...(live ? await qaAgent(browser) : {}),
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1348, height: 850 },
      isMobile: mobile,
      hasTouch: mobile,
      locale: "es-MX",
      serviceWorkers: "block",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(live ? 40000 : 14000);
    await page.goto(base + "/es/");
    await page.waitForSelector(".poster");
    await page.evaluate(() => document.fonts.ready);
    await page.waitForTimeout(650);
    const widths = await page.evaluate(() => {
      const font = (s) => {
        const f = getComputedStyle(document.querySelector(s));
        return [f.fontFamily.split(",")[0], f.fontSize, f.fontWeight];
      };
      const rows = [...document.querySelectorAll(".poster")];
      return {
        total: rows.length,
        distinct: new Set(rows.map((e) => e.dataset.id)).size,
        preview: rows.filter((e) => e.dataset.preview).length,
        all: JSON.parse(document.body.dataset.games).length,
        heading: font(".catalog h1"),
        title: font(".poster a>b"),
        side: font(".side [data-genre]"),
        filter: font(".quick-filters button"),
        banner: document.querySelector(".cosmos").offsetHeight,
        first: rows[0].getBoundingClientRect().top,
        columns: getComputedStyle(document.querySelector(".catalog"))
          .getPropertyValue("--cols")
          .trim(),
      };
    });
    console.log(engine.name(), widths);
    for (const k of ["total", "distinct", "preview"])
      assert.equal(widths[k], widths.all);
    assert.equal(widths.columns, mobile ? "2" : "4");
    if (!mobile) {
      assert.deepEqual(widths.heading, ["Inter", "28px", "600"]);
      assert.deepEqual(widths.side, ["Inter", "15px", "400"]);
      assert.deepEqual(widths.title, ["Inter", "16px", "500"]);
      assert.deepEqual(widths.filter, ["Inter", "14px", "450"]);
      assert.equal(widths.banner, 160);
      assert(widths.first < 360);
    }
    const shot = async (name) =>
      page.screenshot({
        path: out + "/" + name + "-" + engine.name() + ".png",
        caret: "initial",
      });
    await shot("home");
    if (!mobile) {
      await page.locator(".poster[data-id=highway-outlaws]").hover();
      await page.waitForSelector(".poster video.ready");
      await page.waitForSelector(".poster video", {
        state: "detached",
        timeout: 8500,
      });
    }
    await page
      .locator((mobile ? ".swipe" : ".side") + " [data-genre=racing]")
      .click();
    await page.keyboard.press("/");
    assert(await page.evaluate(() => document.activeElement.id === "search"));
    await page.fill("#search", "Sudoku");
    await page.waitForSelector("[data-section=outside] [data-id=number-grid]");
    assert(await page.locator(".cosmos").isHidden());
    assert(await page.locator("#suggestions img").count());
    await page.keyboard.press("Escape");
    await page.waitForTimeout(230);
    await shot("search");
    await page.fill("#search", "cars");
    await page.waitForSelector("[data-id=highway-outlaws]");
    await page.goto(base + "/games/highway-outlaws/?lang=es");
    await page.waitForSelector("#bindings");
    assert.match(
      await page.innerText("#bindings"),
      mobile ? /Táctil/ : /Teclado/,
    );
    await page.evaluate(() =>
      window.dispatchEvent(
        Object.assign(new Event("gamepadconnected"), {
          gamepad: { mapping: "standard", id: "Xbox" },
        }),
      ),
    );
    assert.match(await page.innerText("#bindings"), /Xbox/);
    await page.evaluate(() =>
      window.dispatchEvent(new Event("gamepaddisconnected")),
    );
    const order = await page.evaluate(() =>
      [
        ".hero",
        ".game-social",
        ".shots",
        "#bindings",
        ".progress-line",
        "#library",
        ".game-more",
      ].map((s) => document.querySelector(s).getBoundingClientRect().top),
    );
    assert.deepEqual(
      order,
      [...order].sort((a, b) => a - b),
    );
    await page.screenshot({
      path: out + "/highway-" + engine.name() + ".jpg",
      fullPage: true,
      caret: "initial",
    });
    await page.click(".watch");
    await page.waitForSelector("dialog video");
    await page.click("#close");
    await page.click("#view-achievements");
    await page.waitForSelector("dialog #achievements");
    await page.click("#close");
    if (!live) {
      await page.route("**/games/ratings", (route) =>
        route.fulfill({
          json: {
            snake: { trend: 14, avg: 4.5, count: 2, bins: [0, 0, 0, 1, 1] },
          },
        }),
      );
      await page.evaluate(() =>
        localStorage.setItem(
          "ats.arcade.v1",
          JSON.stringify({
            version: 2,
            recent: ["voxel-golf"],
            favorites: ["chess"],
            games: { "voxel-golf": { resume: 3, best: 110 } },
          }),
        ),
      );
      await page.goto(base + "/es/");
      await page.waitForSelector("[data-section=personal] [data-id=snake]");
      await page.waitForSelector("[data-section=saved] .resume");
      assert.equal(await page.innerText("[data-section=saved] .record"), "110");
      assert.equal(
        await page.locator("[data-id=snake] .stars b").innerText(),
        "4.5",
      );
      await page.click("[data-section=saved] .resume");
      await page.click("#launch");
      await page.click("#pause");
      await page.waitForSelector('#panel .report-game[href^="mailto:"]');
    }
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "Global search, device controls, media and discovery passed",
    );
  } finally {
    await browser.close();
  }
}
