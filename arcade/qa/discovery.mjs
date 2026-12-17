import { chromium, webkit } from "playwright";
import { strict as assert } from "node:assert";
import { mkdirSync, writeFileSync } from "node:fs";
const root = (process.env.BASE || "http://127.0.0.1:8848") + "/games/";
const out =
  "arcade-results/" + (root.startsWith("https") ? "released" : "candidate");
mkdirSync(out, { recursive: true });
for (const engine of [chromium, webkit]) {
  const mobile = engine === webkit;
  const b = await engine.launch(mobile ? {} : { channel: "chromium" });
  const errors = [];
  try {
    const ctx = await b.newContext({
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1366, height: 800 },
      locale: "es-MX",
      isMobile: mobile,
      hasTouch: mobile,
    });
    const p = await ctx.newPage();
    const seen = [];
    p.setDefaultTimeout(10000);
    p.on("request", (r) => {
      const u = new URL(r.url());
      if (
        u.origin !== new URL(root).origin ||
        r.method() !== "GET" ||
        /insights|telemetry|api\/|csv/.test(u.pathname)
      )
        errors.push(u.pathname);
      seen.push(u.pathname);
    });
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 105));
    });
    const home = async () => {
      await p.goto(root + "?lang=es");
      await p.waitForSelector("#discovery");
    };
    await home();
    const games = await p.evaluate(() =>
      JSON.parse(document.body.dataset.games),
    );
    assert(!games.some((g) => seen.includes(g.url)));
    const links = await p
      .locator(".arcade-categories a")
      .evaluateAll((links) =>
        links.map((a) => [
          a.pathname.split("/")[2],
          Number(a.querySelector("small").textContent),
        ]),
      );
    assert(links.length > 0);
    for (const [id, count] of links) {
      assert(count > 0);
      assert.equal(count, games.filter((g) => g.hubs.includes(id)).length, id);
    }
    const shot = async (name) => {
      if (!mobile)
        await p.screenshot({ path: out + "/" + name + ".jpg", quality: 91 });
    };
    await p.evaluate(() => document.fonts.ready);
    await shot("home");
    if (mobile) {
      await p.waitForTimeout(850);
      assert.equal(seen.filter((url) => url.endsWith(".mp4")).length, 0);
      await p.tap("#preview");
    }
    await p.waitForSelector("video.ready");
    assert.equal(await p.locator("video").count(), 1);
    assert(
      await p
        .locator("video")
        .evaluate((v) => v.muted && v.duration >= 5 && v.duration <= 8),
    );
    await p.click("#preview");
    await p.click('[data-rotate="1"]');
    const overlap = await p.evaluate(() => {
      const pick = [...document.querySelectorAll(".picks a")].map(
        (a) => a.pathname,
      );
      return [...document.querySelectorAll('[data-rail="originals"] a')].some(
        (a) => pick.includes(a.pathname),
      );
    });
    assert(!overlap);
    await p.click('[data-rail="originals"] [data-save]');
    const saved = await p
      .locator('[data-rail="originals"] [data-save]')
      .first()
      .getAttribute("data-save");
    await p.click("#find-games");
    assert.equal(await p.evaluate(() => document.activeElement.id), "search");
    await p.getByRole("button", { name: "Favoritos", exact: true }).click();
    assert.equal(await p.locator(".tile").count(), 1);
    assert.equal(
      await p.locator(".tile").getAttribute("href"),
      "/games/" + saved + "/",
    );
    await p.evaluate(() => {
      const k = "ats.arcade.v1",
        s = JSON.parse(localStorage[k]);
      s.recent = s.favorites = [
        "number-grid",
        "binary-grid",
        "mini-grid",
        "inequalities",
        "magic-square",
        "sum-lines",
        "fifteen",
      ];
      localStorage[k] = JSON.stringify(s);
    });
    await home();
    assert.equal(await p.locator('[data-rail="recent"] .pick-card').count(), 6);
    await p.click('[data-rail="recent"] [data-quick]');
    await p.waitForSelector(".digits");
    await p.click("#sdk-level-1");
    await p.click("#pause");
    await p.click("#exit");
    await p.waitForSelector("#search");
    for (const [query, count] of [
      ["sudoku", 1],
      [
        "golf",
        games.filter((g) =>
          /golf/i.test([g.title, ...(g.names ?? [])].join(" ")),
        ).length,
      ],
      ["ajedrez", 1],
      ["memory", 1],
      ["timbiriche", 1],
    ]) {
      await p.fill("#search", query);
      assert.equal(await p.locator(".tile").count(), count, query);
    }
    const results = [];
    for (const g of games) {
      await p.goto(root + g.id + "/");
      await p.waitForSelector("#play");
      const related = await p
        .locator(".tile")
        .evaluateAll((els) => els.map((a) => a.pathname.split("/")[2]));
      assert.equal(new Set(related).size, 4);
      assert(!related.includes(g.id));
      if (g.similar)
        for (const id of g.similar)
          assert(
            related.slice(0, g.similar.length).includes(id),
            g.id + " " + related,
          );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        g.id,
      );
      results.push({
        id: g.id,
        related,
        engine: g.engine,
        category: g.category,
        local: g.local,
        pace: g.pace,
        bytes: g.bytes,
        download: g.downloadBytes,
      });
    }
    writeFileSync(
      out + "/catalog-" + engine.name() + ".json",
      JSON.stringify(results, null, 2),
    );
    for (const hub of new Set(games.flatMap((g) => g.hubs))) {
      await p.goto(root + hub + "/");
      await p.waitForSelector(".tile");
      assert.equal(
        await p.locator(".tile").count(),
        games.filter((g) => g.hubs.includes(hub)).length,
        hub,
      );
      assert.equal(
        await p.getAttribute("link[rel=canonical]", "href"),
        root + hub + "/",
      );
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        hub,
      );
    }
    await home();
    await p.evaluate(() => {
      const k = "ats.arcade.v1",
        s = JSON.parse(localStorage[k]);
      s.motion = "reduce";
      localStorage[k] = JSON.stringify(s);
    });
    for (const [width, height] of [
      [320, 568],
      [390, 844],
      [844, 390],
      [1024, 768],
      [1366, 768],
    ]) {
      await p.setViewportSize({ width, height });
      await home();
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(230);
      assert(
        await p.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth + 1,
        ),
        String(width),
      );
      if (width === 390) await shot("returning");
    }
    await p.waitForTimeout(820);
    assert.equal(await p.locator("video").count(), 0);
    await p.addInitScript(() => {
      const orig = HTMLCanvasElement.prototype.getContext;
      HTMLCanvasElement.prototype.getContext = function (k, ...args) {
        return k === "webgl2" ? null : orig.call(this, k, ...args);
      };
    });
    await p.goto(root + "voxel-golf/");
    await p.waitForSelector("#play");
    const recent = () =>
      p.evaluate(() => JSON.parse(localStorage["ats.arcade.v1"]).recent);
    const before = await recent();
    seen.length = 0;
    await p.click("#play");
    await p.waitForSelector(".compatible a");
    await shot("graphics");
    assert(!seen.includes(games.find((g) => g.id === "voxel-golf").url));
    assert.deepEqual(await recent(), before);
    const fallback = await p
      .locator(".compatible a")
      .first()
      .getAttribute("href");
    const other = games.find((g) => fallback === "/games/" + g.id + "/");
    assert(other.engine !== "webgl2");
    await p.locator(".compatible a").first().click();
    await p.click("#play");
    await p.waitForSelector(other.readySelector);
    console.log(
      engine.name(),
      games.length,
      "games, curated recommendations with conflicting history, previews, categories, quick launch, favorites, graphics fallback",
      other.id,
      errors,
    );
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
