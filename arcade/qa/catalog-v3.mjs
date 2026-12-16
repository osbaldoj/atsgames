import { chromium, webkit, firefox } from "playwright";
import assert from "node:assert/strict";
import { mkdir } from "node:fs/promises";
const base = process.env.BASE || "http://127.0.0.1:8897",
  live = base.startsWith("https://");
const out = "arcade-results/v3/" + (live ? "public" : "local");
await mkdir(out, { recursive: true });
const sizes = [
  [320, 568],
  [360, 800],
  [375, 667],
  [390, 844],
  [393, 852],
  [428, 926],
  [844, 390],
  [926, 428],
  [768, 1024],
  [1024, 768],
  [1180, 820],
  [1280, 720],
  [1366, 768],
  [1440, 900],
  [1920, 1080],
  [2560, 1440],
];
const engine = { chromium, webkit, firefox }[process.env.ENGINE || "chromium"];
const browser = await engine.launch(
  engine === chromium
    ? { channel: "chromium" }
    : engine === firefox
      ? { headless: false, timeout: 25000 }
      : {},
);
const errors = [];
async function open(w, h, mobile = false) {
  const p = await browser.newPage({
    locale: "es-MX",
    viewport: { width: w, height: h },
    isMobile: mobile && engine !== firefox,
    hasTouch: mobile,
    serviceWorkers: "block",
  });
  p.setDefaultTimeout(6500);
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.status() + " " + r.url());
  });
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text().slice(0, 130));
  });
  p.on("request", (r) => {
    if (r.method() !== "GET") errors.push(r.method() + " " + r.url());
  });
  await p.addInitScript(() => {
    window.vitals = { lcp: 0, cls: 0 };
    for (const type of ["layout-shift", "largest-contentful-paint"]) {
      if (PerformanceObserver.supportedEntryTypes.includes(type))
        new PerformanceObserver((l) => {
          for (const e of l.getEntries())
            if (type === "layout-shift") {
              if (!e.hadRecentInput) window.vitals.cls += e.value;
            } else window.vitals.lcp = e.startTime;
        }).observe({ type, buffered: true });
    }
  });
  await p.goto(base + "/es/");
  await p.waitForSelector(".poster");
  return p;
}
async function matrix() {
  for (const mobile of [true, false]) {
    const p = await open(mobile ? 390 : 1440, mobile ? 844 : 900, mobile);
    await p.evaluate(() => document.fonts.ready);
    await p.waitForTimeout(350);
    console.log(engine.name(), mobile, await p.evaluate(() => window.vitals));
    const count = await p.evaluate(
      () => JSON.parse(document.body.dataset.games).length,
    );
    assert.equal(await p.locator(".poster").count(), count);
    for (const [width, height] of (live
      ? [
          [390, 844],
          [1440, 900],
        ]
      : sizes
    ).filter(([w]) => mobile === w < 1024)) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(260);
      const issues = await p.evaluate(() => {
        const bad = [];
        if (document.documentElement.scrollWidth > innerWidth)
          bad.push("overflow " + document.documentElement.scrollWidth);
        for (const e of document.querySelectorAll(
          ".poster, .poster b,.facts,.quick-filters button,.dock,.heading,.mast,.swipe button",
        )) {
          if (!e.offsetWidth) continue;
          if (e.scrollWidth > e.clientWidth + 2)
            bad.push(
              e.className +
                " " +
                e.textContent.slice(0, 25) +
                " " +
                (e.scrollWidth - e.clientWidth),
            );
        }
        for (const e of document.images)
          if (e.complete && !e.naturalWidth) bad.push(e.src);
        return [...new Set(bad)];
      });
      if (issues.length) errors.push([width, issues.slice(0, 5)]);
      if ([320, 390, 844, 768, 1024, 1440, 2560].includes(width))
        if (engine !== webkit || process.env.CAPTURE_WEBKIT)
          await p.screenshot({
            caret: "initial",
            path: out + "/" + engine.name() + "-" + width + ".png",
          });
    }
    await p.close();
  }
}
async function flows(mobile) {
  const p = await open(mobile ? 390 : 1366, mobile ? 844 : 768, mobile);
  const click = (s) => p.locator(s).first().click();
  const search = p.locator("#search");
  for (const [term, id] of Object.entries({
    sudoko: "number-grid",
    ajedrez: "chess",
    carros: "highway-outlaws",
    serpiente: "snake",
    memorama: "pairs",
    billar: "eight-ball-pool",
    "sin internet": "voxel-golf",
    control: "voxel-golf",
  })) {
    await search.fill(term);
    assert(await p.locator('.poster[data-id="' + id + '"]').count(), term);
  }
  await search.fill("sudoko");
  await search.press("ArrowDown");
  await search.press("Enter");
  await p.waitForSelector("#play");
  assert(p.url().includes("number-grid"));
  await p.goBack();
  await p.waitForSelector("#search");
  assert.equal(await search.inputValue(), "sudoko");
  await p.goForward();
  await p.waitForSelector("#play");
  await click(".return");
  await p.waitForSelector("#search");
  await click(".chosen [data-act=home]");
  if (!mobile) {
    await click("[data-act=collapse]");
    await p.reload();
    await p.waitForSelector(".compact .poster");
    await click("[data-act=collapse]");
  }
  await click((mobile ? ".swipe" : ".side") + " [data-genre=racing]");
  await click(".quick-filters [data-act=gamepad]");
  await p.selectOption("#sort", "az");
  const shared = p.url();
  assert(shared.includes("genre=racing") && shared.includes("input=gamepad"));
  await p.reload();
  await p.waitForSelector(".poster");
  assert.equal(await p.locator("#sort").inputValue(), "az");
  await click(".quick-filters [data-act=filters]");
  await click("[data-key=puzzles]");
  await click("[data-key=offline]");
  await click("[data-key=portrait]");
  if (engine !== webkit || process.env.CAPTURE_WEBKIT)
    await p.screenshot({
      caret: "initial",
      path: out + "/" + engine.name() + "-filter-" + mobile + ".png",
    });
  const count = parseInt(
    (await p.textContent("[data-act=apply]")).match(/\d+/)[0],
  );
  await click("[data-act=apply]");
  assert(count > 0);
  assert.equal(await p.locator(".poster").count(), count);
  await click(".chosen [data-act=home]");
  await click("[data-save=voxel-golf]");
  await click((mobile ? ".dock" : ".side") + " [data-act=favorites]");
  assert.equal(await p.locator(".poster").count(), 1);
  await click("[data-save=voxel-golf]");
  await p.waitForSelector(".empty");
  await click(".empty button");
  await click("#profile");
  await click(".account [data-act=profile]");
  await p.fill("#nick", "QA");
  await click("#close");
  await click("#profile");
  await click(".account [data-act=settings]");
  await p.selectOption("#lang", "en");
  await p.waitForSelector("html[lang=en] .poster");
  await click("#profile");
  await click(".account a[href='/games/daily/']");
  await p.waitForURL("**/games/daily/");
  await p.goto(base + "/es/");
  await p.waitForSelector(".poster");
  await p.evaluate(() => window.scrollTo(0, 1100));
  const chosen = p.locator(".poster .game-link").nth(18);
  // Keep the target clear of the fixed header before measuring return position.
  await chosen.evaluate((el) =>
    el.scrollIntoView({ block: "center", inline: "center" }),
  );
  const y = await p.evaluate(() => scrollY);
  await chosen.click();
  await p.waitForSelector("#play");
  await click(".return");
  await p.waitForSelector(".poster");
  await p.waitForTimeout(300);
  assert(Math.abs((await p.evaluate(() => scrollY)) - y) < 60, "return scroll");
  await p.evaluate(() => scrollTo(0, 0));
  await p.evaluate(() => {
    const pad = {
      index: 0,
      id: "Xbox",
      mapping: "standard",
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    };
    Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
    window.pad = pad;
    window.dispatchEvent(
      Object.assign(new Event("gamepadconnected"), { gamepad: pad }),
    );
  });
  await p.waitForSelector("#pad-status button");
  await p.evaluate(() => {
    document.activeElement.blur();
    window.pad.buttons[13].pressed = true;
  });
  await p.waitForTimeout(140);
  assert(await p.evaluate(() => document.activeElement.matches(".poster a")));
  await p.evaluate(() => {
    window.pad.buttons[13].pressed = false;
    window.dispatchEvent(new Event("gamepaddisconnected"));
  });
  await p.waitForSelector("#pad-status button", { state: "detached" });
  await click((mobile ? ".quick-filters" : ".cosmos") + " [data-act=random]");
  await p.waitForSelector("#play");
  console.log(
    "Search, languages, filters, history, favorites, profile, daily, scroll, surprise passed",
    mobile,
  );
  await p.close();
}
async function games() {
  assert(!live);
  const p = await open(390, 844, true);
  const games = await p.evaluate(() => JSON.parse(document.body.dataset.games));
  await p.close();
  let remaining = games.filter(
    (g) => !process.env.ONLY || process.env.ONLY.split(",").includes(g.id),
  );
  await Promise.all(
    [0, 1].map(async () => {
      const tab = await browser.newPage({
        viewport: { width: 390, height: 844 },
        hasTouch: true,
        isMobile: true,
        serviceWorkers: "block",
      });
      tab.setDefaultTimeout(6500);
      tab.on("pageerror", (e) => errors.push([tab.url(), e.message]));
      await tab.addInitScript(() => {
        const pad = {
          mapping: "standard",
          index: 0,
          axes: [0, 0],
          buttons: Array.from({ length: 16 }, () => ({
            pressed: false,
            value: 0,
          })),
        };
        Object.defineProperty(navigator, "getGamepads", { value: () => [pad] });
        window.pad = pad;
      });
      while (remaining.length) {
        const g = remaining.shift();
        try {
          await tab.goto(base + "/games/" + g.id + "/");
          await tab.tap("#play");
          await tab.waitForSelector(g.readySelector, { state: "attached" });
          if (await tab.locator("#launch:visible").count())
            await tab.tap("#launch");
          const orchard = tab.locator("#fruit-merge");
          const custom = await orchard.count();
          if (custom) await orchard.locator("#skip").click();
          await tab.waitForTimeout(120);
          await tab.touchscreen.tap(187, 403);
          await tab.keyboard.press("ArrowRight");
          await tab.mouse.click(150, 360);
          if (g.inputs.includes("gamepad")) {
            await tab.evaluate(() => (window.pad.buttons[0].pressed = true));
            await tab.waitForTimeout(85);
            await tab.evaluate(() => (window.pad.buttons[0].pressed = false));
          }
          await tab.setViewportSize({ width: 844, height: 390 });
          await tab.waitForTimeout(100);
          const pause = custom
            ? orchard.locator("#pause")
            : tab.locator("#pause");
          await pause.tap();
          if (custom)
            await orchard.locator("#actions > button.green").tap();
          else await tab.tap("#resume");
          await tab.setViewportSize({ width: 390, height: 844 });
          await pause.tap();
          if (custom) {
            await orchard.locator("#actions .row button").first().tap();
            await orchard.locator("#actions > button").last().tap();
          } else {
            await tab.tap("#restart");
            if (await tab.locator("#restart[data-confirm]:visible").count())
              await tab.tap("#restart[data-confirm]");
          }
          await tab.waitForSelector(g.readySelector, { state: "attached" });
          assert.equal(await tab.locator(".catalog .dock").count(), 0);
          console.log("OK", g.id, g.inputs.join(","));
        } catch (e) {
          console.log("FAIL", g.id, e.message.slice(0, 600));
          errors.push(g.id);
          await tab.setViewportSize({ width: 390, height: 844 });
        }
      }
      await tab.close();
    }),
  );
}
try {
  if (process.env.GAMES) await games();
  else {
    await matrix();
    if (!live) {
      await flows(true);
      await flows(false);
    }
  }
} finally {
  await browser.close();
  console.log("issues", JSON.stringify(errors).slice(0, 1100));
}
assert.equal(errors.length, 0);
