// Run from the repository root. Set BASE to the site origin, without a path.
// Use --prime before a release and --upgrade after it, on the same machine.
// The dedicated test browser never attaches to a personal browser profile.
import assert from "node:assert/strict";
import { mkdirSync, mkdtempSync, readFileSync, writeFileSync } from "node:fs";
import { basename, join } from "node:path";
import { qaAgent } from "../arcade/qa/testing-agent.mjs";
import { chromium, webkit } from "playwright";
const base = new URL(process.env.BASE || "http://127.0.0.1:8787").origin;
const out = join(
  "arcade-results/boards/home",
  new URL(base).host.replaceAll(":", "-"),
);
mkdirSync(out, { recursive: true });
const file = join(out, "previous.json");
const launch = { channel: "chromium" };
const freshHeaders = { "Cache-Control": "no-cache", Pragma: "no-cache" };
const scope = base + "/games/";
const errors = [];
function audit(p) {
  p.setDefaultTimeout(20000);
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("request", (r) => {
    if (!r.url().startsWith(base + "/") && /^https?:/.test(r.url()))
      errors.push(r.url());
  });
}
const checkVersion = (p) =>
  p.evaluate(async () => {
    const keys = await caches.keys();
    const core = keys.find((n) => /^ats-arcade-[a-f0-9]+$/.test(n));
    return { core, download: keys.includes(core + "-hanoi") };
  });
// Read a resolved cache key list across controller changes. In-page async
// predicates can otherwise race the worker's activation and the ensuing reload.
async function until(predicate, timeout = 120000) {
  const deadline = Date.now() + timeout;
  while (Date.now() < deadline) {
    try {
      if (await predicate()) return;
    } catch (error) {
      if (!String(error).includes("Execution context was destroyed"))
        throw error;
    }
    await new Promise((resolve) => setTimeout(resolve, 250));
  }
  throw Error("Timed out waiting for the installed Arcade revision to change");
}
async function cache(upgrade) {
  const previous = upgrade ? JSON.parse(readFileSync(file, "utf8")) : undefined;
  if (upgrade) {
    assert.equal(previous.base, base);
    assert.match(previous.profile, /^profile-[a-z0-9_-]+$/i);
  }
  const folder = upgrade
    ? join(out, basename(previous.profile))
    : mkdtempSync(join(out, "profile-"));
  const c = await chromium.launchPersistentContext(folder, {
    ...launch,
    locale: "en-US",
    viewport: { width: 1366, height: 768 },
  });
  try {
    if (base.startsWith("https:")) await c.addInitScript(() => localStorage.setItem("ats.arcade.internal.v1", "1"));
    const p = c.pages()[0] || (await c.newPage());
    audit(p);
    await p.goto(scope + "hanoi/");
    await p.waitForSelector("#offline:not([disabled])", { timeout: 120000 });
    assert.equal(
      await p.evaluate(async () => (await navigator.serviceWorker.ready).scope),
      scope,
    );
    if (!upgrade) {
      await p.click("#favorite");
      await p.click("#offline");
      await p.waitForFunction(() =>
        document.querySelector("#offline")?.textContent.includes("Remove"),
      );
      await p.click("#play");
      for (const n of [0, 1]) await p.click('[data-move="' + n + '"]');
      await p.click("#pause");
      await p.click("#exit");
      await p.waitForSelector('.catalog .side [data-act="saved"]');
      const snapshot = await checkVersion(p);
      assert(snapshot.core && snapshot.download);
      writeFileSync(
        file,
        JSON.stringify(
          { ...snapshot, base, profile: basename(folder) },
          null,
          2,
        ),
      );
      console.log("Primed isolated Chromium profile", snapshot);
      return;
    }
    // A previous worker may still be controlling this tab. Use the existing
    // in-app update button if necessary. Never clear the caches to pass a test.
    await p.evaluate(async () => {
      const r = await navigator.serviceWorker.ready;
      await r.update();
    });
    const upgraded = () =>
      p.evaluate(
        async (old) => (await caches.keys()).every((k) => !k.startsWith(old)),
        previous.core,
      );
    await until(
      async () =>
        (await upgraded()) || (await p.locator("#update button").count()),
    );
    if (await p.locator("#update button").count())
      await p.click("#update button");
    await until(upgraded);
    await p.waitForLoadState("domcontentloaded");
    await p.reload();
    await p.waitForFunction(() =>
      document.querySelector("#offline")?.textContent.includes("Remove"),
    );
    assert.equal(await p.getAttribute("#favorite", "aria-pressed"), "true");
    const current = await checkVersion(p);
    assert(current.core && current.download && current.core !== previous.core);
    const manifest = await p.evaluate(
      async () => await (await fetch("/games/app.webmanifest")).json(),
    );
    assert.equal(manifest.start_url, "/games/");
    assert.equal(manifest.scope ?? "/games/", "/games/");
    // Emulate the launch URL and standalone capability. OS installation
    // itself is deliberately outside this test.
    await p.addInitScript(() =>
      Object.defineProperty(navigator, "standalone", { value: true }),
    );
    await c.setOffline(true);
    await p.goto(scope);
    await p.waitForSelector(".catalog");
    assert.equal(await p.locator('[data-act="install"]').count(), 0);
    await p.click('.catalog .side [data-act="saved"]');
    await p.click('.catalog .poster a[href*="/hanoi/"]');
    await p.click("#play");
    await p.waitForSelector('[data-move="1"] .ring');
    await p.click("#pause");
    await p.click("#exit");
    await p.waitForSelector(".catalog");
    assert.equal(p.url(), scope + "?other=saved");
    await p.reload();
    await p.waitForSelector(".catalog");
    await p.goto(scope + "hanoi/es/");
    await p.waitForSelector("#play");
    assert.equal(await p.getAttribute("html", "lang"), "es");
    assert.equal(new URL(await p.getAttribute("link[rel=canonical]", "href")).pathname, "/games/hanoi/es/");
    await c.setOffline(false);
    await p.goto(base + "/");
    await p.waitForSelector(".catalog");
    assert.equal(
      await p.evaluate(() => navigator.serviceWorker.controller === null),
      true,
    );
    assert.deepEqual(
      await p.evaluate(async () =>
        (await navigator.serviceWorker.getRegistrations()).map((r) => r.scope),
      ),
      [scope],
    );
    writeFileSync(
      join(out, "upgrade.json"),
      JSON.stringify({ previous, current }, null, 2),
    );
    console.log(
      "Upgraded cache, download, favorite, saved game and offline launch verified",
      current,
    );
  } finally {
    await c.close();
  }
}
// Hold the module until the first screen is painted. Checking only after
// DOMContentLoaded misses a flash of the text catalog on slow networks.
async function verifyFirstPaint(context, path, engine) {
  const page = await context.newPage();
  audit(page);
  let resume;
  const gate = new Promise(resolve => { resume = resolve; });
  await page.route("**/games/bin/main-*.js", async route => {
    await gate;
    await route.continue();
  });
  const snapshot = () => page.evaluate(() => {
    const banner = document.querySelector(".cosmos");
    const cover = document.querySelector(".highlights .poster img");

    const rect = el => {
      const { x, y, width, height } = el.getBoundingClientRect();
      return [x, y, width, height];
    };
    return {
      banner: rect(banner), cover: rect(cover),
      href: cover.closest("a").getAttribute("href"),
      overflow: document.documentElement.scrollWidth - innerWidth,
    };
  });
  try {
    await page.goto(base + path, { waitUntil: "commit" });
    await page.waitForSelector(".initial-home .highlights .poster img");
    assert.equal(await page.locator("main > ul, #search").count(), 0);
    // WebKit can defer document.fonts.ready until the blocked module loads.
    const waitForArt = () => page.waitForFunction(() => {
      const cover = document.querySelector(".highlights .poster img");
      return cover?.complete && cover.naturalWidth && document.querySelector(".cosmos").offsetHeight;
    });
    await waitForArt();
    const initial = await snapshot();
    assert.ok(initial.overflow <= 1 && initial.banner[3] > 0 && initial.cover[2] > 0);
    if (engine === "chromium") await page.screenshot({path: join(out, engine + "-initial.jpg"),quality:85});
    resume();
    await page.waitForSelector("#search");
    await waitForArt();
    const ready = await snapshot();
    assert.equal(initial.href, ready.href);
    const delta = Math.max(...["banner","cover"].flatMap(key =>
      ready[key].map((v,i) => Math.abs(v - initial[key][i]))
    ));
    assert.ok(delta <= 1, JSON.stringify({initial,ready}));
    console.log(engine, path, "banner and first cover shift (px)", delta);
  } finally {
    resume();
    await page.close();
  }
}
async function verify(engine) {
  const mobile = engine === webkit;
  const b = await engine.launch(mobile ? {} : launch);
  const label = engine.name();
  const results = [];
  try {
    const c = await b.newContext({
      ...(base.startsWith("https:")?await qaAgent(b):{}),
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1366, height: 768 },
      locale: mobile ? "es-MX" : "en-US",
      isMobile: mobile,
      hasTouch: mobile,
      serviceWorkers: "block",
      extraHTTPHeaders: freshHeaders,
    });
    if (base.startsWith("https:")) await c.addInitScript(() => localStorage.setItem("ats.arcade.internal.v1", "1"));
    await verifyFirstPaint(c, mobile ? '/es/' : '/', label);
    const p = await c.newPage();
    audit(p);
    if (!mobile) {
      for (const path of [
        "/",
        "/es/",
        "/games/",
        "/studio/",
        "/es/studio/",
        "/fotoswipe/",
        "/es/fotoswipe/",
        "/fotoswipe/privacy",
        "/es/fotoswipe/privacy",
        "/fotoswipe/support",
        "/es/fotoswipe/support",
        "/fotoswipe/terms",
        "/es/fotoswipe/terms",
      ]) {
        const r = await c.request.get(base + path, {
          params: { check: Date.now() },
          maxRedirects: 0,
        });
        assert.equal(r.status(), 200, path);
        const html = await r.text();
        const arcade = ["/", "/es/", "/games/"].includes(path);
        assert.equal(html.includes("data-games="), arcade, path);
        assert.equal(html.includes("<script"), arcade, path);
        assert.match(
          r.headers()["content-security-policy"],
          arcade ? /script-src 'self'/ : /script-src 'none'/,
        );
        const canonical = new URL(
          html.match(/rel="canonical" href="([^"]+)"/)[1],
        );
        assert.equal(canonical.pathname, path === "/games/" ? "/" : path);
        if (arcade) assert.ok(html.includes(`href="/games/hanoi/${path === "/es/" ? "es/" : ""}"`));
        results.push(path);
      }
      // Safari starts playback with this short byte probe.
      const probe = await c.request.get(scope + "previews/hanoi.mp4", {
        headers: { Range: "bytes=0-1" },
      });
      assert.equal(probe.status(), 206);
      assert.equal((await probe.body()).length, 2);
      const jp = await c.request.get(base + "/", {
        headers: { "Accept-Language": "ja-JP" },
      });
      assert.equal(jp.headers()["x-arcade-naming"], "number-place");
      assert(!/sudoku/i.test(await jp.text()));
      const xml = await (await c.request.get(base + "/sitemap.xml")).text();
      const paths = Array.from(
        xml.matchAll(/<loc>([^<]+)<\/loc>/g),
        (m) => new URL(m[1]).pathname,
      );
      assert.equal(new Set(paths).size, paths.length);
      for (const path of results.filter((x) => x !== "/games/"))
        assert(paths.includes(path), path);
      assert(!paths.includes("/games/"));
    }
    const plain = await b.newContext({
      ...(base.startsWith("https:") ? await qaAgent(b) : {}),
      javaScriptEnabled: false,
      viewport: { width: 320, height: 568 },
    });
    try {
      const tab = await plain.newPage();
      for (const path of ["/es/", "/games/numbers/es/", "/games/number-grid/es/"]) {
        await tab.goto(base + path);
        assert.equal(await tab.locator("main h1").count(), 1);
        assert.ok(await tab.locator("main a").count());
        assert.ok(await tab.evaluate(() => document.documentElement.scrollWidth <= innerWidth));
      }
      assert.match(await tab.innerText("main"), /Cómo jugar/);
    } finally {
      await plain.close();
    }
    const click = (selector) => (mobile ? p.tap(selector) : p.click(selector));
    const nav = async (path, selector) => {
      await p.goto(base + path, { waitUntil: "domcontentloaded" });
      await p.waitForSelector(selector);
      await p.evaluate(() => document.fonts.ready);
    };
    const snap = (name) =>
      p.screenshot({
        path: join(out, label + "-" + name + ".jpg"),
        quality: 85,
      });
    await nav("/?check=" + Date.now(), ".catalog .poster");
    assert.equal(new URL(p.url()).pathname, "/");
    const lang = mobile ? "es" : "en";
    assert.equal(await p.locator("html").getAttribute("lang"), lang);
    for (const [width, height] of mobile
      ? [
          [320, 568],
          [390, 844],
          [430, 932],
          [844, 390],
        ]
      : [
          [768, 1024],
          [1024, 768],
          [1366, 768],
        ]) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(100);
      const fit = await p.evaluate(() => {
        const el = (s) => document.querySelector(s).getBoundingClientRect();
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          cta: el(".mast .studio-shortcut").bottom,
          other: el(".poster").top,
          studio: el(".mast .studio-shortcut").height,
          footerStudio: el(".end-links a[href*=studio]").height,
          header: el(".mast").height,
        };
      });
      assert(
        fit.overflow <= 1 &&
          fit.cta <= fit.header &&
          fit.other < height &&
          fit.studio >= 42 && fit.footerStudio >= 42,
        JSON.stringify({ width, height, fit }),
      );
      await snap("root-" + width);
    }
    if (mobile) {
      await p.setViewportSize({ width: 390, height: 844 });
      await click("#profile");
      await click('.account [data-act="install"]');
      await click("dialog .install-target");
      await p.waitForSelector(".catalog");
      assert.equal(p.url(), scope);
      await nav("/", ".catalog");
    }
    // Home shows discovery shelves first. Explore puts filters above results.
    await click('.catalog :is(.dock,.side) [data-act="catalog"]:visible');
    await p.waitForSelector(".highlights", { state: "hidden" });
    assert(await p.locator(".quick-filters").evaluate(
      el => el.getBoundingClientRect().bottom <= innerHeight
    ));
    await click(".mast .studio-shortcut");
    await p.waitForSelector("#contact");
    assert.equal(
      new URL(p.url()).pathname,
      mobile ? "/es/studio/" : "/studio/",
    );
    assert(await p.locator('#apps a[href*="fotoswipe"]').count());
    const download = p.locator("#fotoswipe .app-store");
    assert.equal(await download.getAttribute("href"), "https://apps.apple.com/app/id6841862567");
    await download.scrollIntoViewIfNeeded();
    await snap("studio");
    await click("#fotoswipe .text-link");
    await p.waitForSelector(".product-copy .app-store");
    assert.equal(await p.getAttribute(".product-copy .app-store", "href"), "https://apps.apple.com/app/id6841862567");
    await nav("/#contact", "#contact");
    assert.equal(p.url(), base + "/studio/#contact");
    await nav("/es/#apps", "#apps");
    assert.equal(p.url(), base + "/es/studio/#apps");
    await nav("/es/", ".catalog");
    assert.equal(await p.locator("html").getAttribute("lang"), "es");
    const checkEdition = async (path, language, type) => {
      const metadata = await p.evaluate(() => ({
        canonical: new URL(document.querySelector('link[rel="canonical"]').href).pathname,
        alternates: Object.fromEntries([...document.querySelectorAll("link[hreflang]")]
          .map(a => [a.hreflang, new URL(a.href).pathname])),
        entity: JSON.parse(document.querySelector("#page-schema").textContent)["@graph"][0],
        title: document.title,
        social: document.querySelector('meta[property="og:title"]').content,
        lang: document.documentElement.lang,
        overflow: document.documentElement.scrollWidth - innerWidth,
      }));
      assert.equal(metadata.lang, language);
      assert.equal(metadata.canonical, path);
      assert.equal(metadata.alternates[language], path);
      assert.equal(metadata.alternates["x-default"], metadata.alternates.en);
      assert.equal(metadata.entity["@type"], type);
      assert.equal(metadata.entity.inLanguage, language);
      assert.equal(new URL(metadata.entity.url).pathname, path);
      assert.equal(metadata.title, metadata.social);
      assert.ok(metadata.overflow < 2, path + " overflows by " + metadata.overflow);
    };
    await checkEdition("/es/", "es", "WebSite");
    await p.fill("#search", "hanoi");
    await p.keyboard.press("Escape");
    await click('#library .game-link[href="/games/hanoi/es/"]');
    await p.waitForSelector("#play");
    await checkEdition("/games/hanoi/es/", "es", "VideoGame");
    await nav("/games/numbers/es/", "#library");
    await checkEdition("/games/numbers/es/", "es", "CollectionPage");
    await nav("/games/number-grid/es/?mode=6x6", "#play");
    await checkEdition("/games/number-grid/es/", "es", "VideoGame");
    assert.ok(await p.locator(".related-categories p").count());
    await click("#settings");
    await p.selectOption("#lang", "en");
    await p.waitForURL(base + "/games/number-grid/?mode=6x6");
    await p.waitForSelector("#play");
    await checkEdition("/games/number-grid/", "en", "VideoGame");
    await nav("/?lang=" + lang, "#search");
    await click("#search");
    await p.fill("#search", "hanoi");
    await p.keyboard.press("Escape");
    await click('#library .game-link[href="/games/hanoi/"]');
    await p.waitForSelector("#play");
    await click("#play");
    await p.waitForSelector(".posts");
    await click("#pause");
    await click("#exit");
    await p.waitForSelector(".catalog");
    assert.equal(new URL(p.url()).pathname, "/");
    await nav("/games/?lang=es&campaign=old#library", "#search");
    const legacy = new URL(p.url());
    assert.equal(legacy.pathname, "/games/");
    assert.equal(legacy.searchParams.get("campaign"), "old");
    assert.equal(legacy.hash, "#library");
    assert.equal(await p.getAttribute("html", "lang"), "es");
    assert.equal(
      new URL(await p.getAttribute("link[rel=canonical]", "href")).pathname,
      "/",
    );
    await nav("/games/mini-grid/?lang=en&origin=classic", "#play");
    assert.equal(new URL(p.url()).searchParams.get("mode"), "6x6");
    assert.equal(new URL(p.url()).searchParams.get("origin"), "classic");
    await nav("/games/hanoi/?lang=es#duel=1.77.50.1~ATS", ".mission");
    assert((await p.innerText(".mission")).includes("50"));
    await nav("/games/classics/", ".traditional");
    await nav("/games/daily/", ".daily-main a");
    await click(".daily-main a");
    await p.waitForSelector(".mission");
    assert(new URL(p.url()).searchParams.has("daily"));
    writeFileSync(
      join(out, label + ".json"),
      JSON.stringify({ base, results, errors }, null, 2),
    );
    console.log(
      label,
      "home, Studio, legacy URLs, localized games, Daily and challenge verified",
    );
  } finally {
    await b.close();
  }
}
if (process.argv.includes("--prime")) await cache(false);
else if (process.argv.includes("--upgrade")) await cache(true);
else for (const engine of [chromium, webkit]) await verify(engine);
assert.deepEqual(errors, []);
