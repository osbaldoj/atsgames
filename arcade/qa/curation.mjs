import { qaAgent } from "./testing-agent.mjs";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readFile, mkdir } from "node:fs/promises";
const base = process.env.BASE ?? "http://localhost:8918";
const live = base.startsWith("https:");
const out = "arcade-results/curation/" + (live ? "published" : "local");
await mkdir(out, { recursive: true });
const config = async (file) =>
  JSON.parse(await readFile("arcade/" + file + ".json", "utf8"));
const { unlisted, closedCollections } = await config("catalog/visibility");
const hidden = new Set(unlisted);
const { featured } = await config("catalog/options");
const collections = await config("collections");
const tasks = await config("daily");
const sitemap = await readFile("dist/sitemap.xml", "utf8");
const local = async (path) => readFile("dist/" + path + "index.html", "utf8");
const decode = (text) =>
  JSON.parse(text.replaceAll("&#39;", "'").replaceAll("&amp;", "&"));
const home = await local("es/");
const games = decode(home.match(/data-games='([^']+)'/)[1]);
const visible = new Set(games.map((g) => g.id));
const ids = new Set(games.flatMap((g) => g.modes?.map((m) => m.id) ?? [g.id]));
assert.equal(games.length, visible.size);
assert.equal(
  ids.size + hidden.size,
  (await config("catalog")).filter((g) => g.status === "live").length +
    (await config("classics/catalog")).length +
    (await config("releases")).length,
);
for (const id of hidden) {
  const doc = await local("games/" + id + "/");
  assert(
    !ids.has(id) &&
      !sitemap.includes("/games/" + id + "/") &&
      !home.includes("/games/" + id + "/"),
    id,
  );
  assert.match(doc, /name="robots" content="noindex/);
  assert.equal(decode(doc.match(/data-direct='([^']+)'/)[1]).id, id);
}
for (const x of games) {
  assert(sitemap.includes("/games/" + x.id + "/"));
  for (const id of x.similar) assert(visible.has(id) && id !== x.id);
}
for (const h of collections) {
  assert(
    games.some((g) => g.hubs.includes(h.id)),
    h.id,
  );
  assert(sitemap.includes("/games/" + h.id + "/"));
  for (const pick of h.picks ?? []) assert(visible.has(pick), pick);
}
for (const group of [...tasks.groups, tasks.extras, tasks.boards]) {
  assert(group.length);
  for (const task of group) assert(visible.has(task.id));
}
for (const id of closedCollections)
  assert(!sitemap.includes("/games/" + id + "/"));
console.log(
  visible.size,
  "cards",
  hidden.size,
  "direct pages",
  collections.length,
  "collections, daily tasks and sitemap verified",
);
for (const engine of [chromium, webkit]) {
  const mobile = engine === webkit,
    b = await engine.launch(mobile ? {} : { channel: "chromium" });
  try {
    const context = await b.newContext({
      ...(live ? await qaAgent(b) : {}),
      locale: "es-MX",
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1366, height: 910 },
      isMobile: mobile,
      hasTouch: mobile,
      serviceWorkers: "block",
    });
    const p = await context.newPage(),
      errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(live ? 35000 : 9000);
    const open = async (path) => {
      await p.goto(base + path, { waitUntil: "domcontentloaded" });
    };
    await open("/es/");
    await p.waitForSelector(".poster");
    assert.deepEqual(
      await p.evaluate(() =>
        JSON.parse(document.body.dataset.games).map((g) => g.id),
      ),
      [...visible],
    );
    assert.deepEqual(
      await p
        .locator("[data-section=featured] .poster")
        .evaluateAll((ns) => ns.map((n) => n.dataset.id)),
      featured,
    );
    for (const key of ["adventure", "simulation", "management", "platform"])
      assert.equal(
        await p.locator('[data-genre="' + key + '"]').count(),
        0,
        key,
      );
    await p.evaluate(async () => {
      await document.fonts.ready;
      await Promise.all(
        [...document.querySelectorAll(".poster img")]
          .slice(0, 6)
          .map((i) => i.decode()),
      );
    });
    await p.screenshot({
      path: out + "/home-" + engine.name() + ".jpg",
      quality: 88,
    });
    for (const q of ["Ball Sort", "Water Sort"]) {
      await p.fill("#search", q);
      await p.waitForSelector("[data-id=water-sort]");
      assert.equal(await p.locator(".poster[data-id=ball-sort]").count(), 0);
    }
    await p.evaluate(() =>
      localStorage.setItem(
        "ats.arcade.v1",
        JSON.stringify({
          version: 2,
          language: "es",
          favorites: ["ball-sort", "paper-toss"],
          recent: ["ball-sort"],
          games: {
            "ball-sort": { best: 130 },
            "water-sort": { best: 200 },
            "paper-toss": { best: 42 },
          },
        }),
      ),
    );
    await open("/games/ball-sort/?lang=es");
    await p.waitForSelector("[data-mode=balls][aria-pressed=true]");
    assert(p.url().includes("/water-sort/") && p.url().includes("mode=balls"));
    assert.equal(await p.getAttribute("#favorite", "aria-pressed"), "true");
    for (const [mode, label, score] of [
      ["balls", "Canicas", 130],
      ["water", "Agua", 200],
    ]) {
      await p.click("[data-mode=" + mode + "]");
      assert.match(
        await p.innerText(".progress-line"),
        new RegExp(String(score)),
      );
      await p
        .locator(".hero img")
        .first()
        .evaluate((i) => i.decode());
      assert.equal(
        await p.evaluate(
          () => document.documentElement.scrollWidth > innerWidth,
        ),
        false,
      );
      await p.screenshot({
        path: out + "/" + mode + "-" + engine.name() + ".jpg",
        quality: 88,
      });
      await p.click("#play");
      await p.waitForSelector(".quick-play");
      assert((await p.textContent(".quick-play h2")).includes(label));
      await p.click("#pause");
      await p.click("#change-mode");
      await p.waitForSelector("[data-mode=" + mode + "][aria-pressed=true]");
    }
    await open("/games/paper-toss/?lang=es");
    await p.waitForSelector(".hero.paper-toss");
    assert.match(await p.innerText(".progress-line"), /42/);
    await p.click("#play");
    await p.waitForSelector(".quick-play");
    await p.click("#pause");
    await p.click("#exit");
    await p.waitForSelector(".poster");
    assert.equal(await p.locator(".poster[data-id=paper-toss]").count(), 0);
    await open("/games/daily/?lang=es");
    await p.waitForSelector(".daily-main");
    for (const id of await p
      .locator(".daily a")
      .evaluateAll((ns) => ns.map((n) => n.pathname.split("/")[2])))
      assert(visible.has(id), id);
    if (!live && !mobile) {
      for (const hub of collections) {
        await open("/games/" + hub.id + "/");
        await p.waitForSelector("#library a[href^='/games/']");
      }
    }
    assert.deepEqual(errors, []);
    console.log(engine.name(), "passed");
  } finally {
    await b.close();
  }
}

if (!live) {
  const browser = await chromium.launch({ channel: "chromium" });
  try {
    const context = await browser.newContext({ locale: "en-US" });
    const p = await context.newPage();
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(15000);
    const visit = (id) =>
      p.goto(base + "/games/" + id + "/", { waitUntil: "domcontentloaded" });
    for (const id of ["paper-toss", "ball-sort"]) {
      await visit(id);
      await p.click("#offline:not([disabled])");
      await p.waitForFunction(() =>
        document.querySelector("#offline")?.textContent.includes("Remove"),
      );
    }
    await context.setOffline(true);
    for (const id of ["paper-toss", "ball-sort", "water-sort"]) {
      await visit(id);
      await p.click("#play");
      await p.waitForSelector(".quick-play");
      if (id !== "paper-toss")
        assert(
          (await p.textContent(".quick-play h2")).includes(
            id === "ball-sort" ? "Balls" : "Water",
          ),
        );
    }
    await visit("water-sort");
    await p.click("#settings");
    await p.click("#manage-downloads");
    await p.waitForSelector("[data-remove=paper-toss]");
    assert.equal(await p.locator(".download-row").count(), 2);
    await p.click("[data-remove=paper-toss]");
    await p.waitForSelector("[data-remove=paper-toss]", { state: "detached" });
    assert.equal(await p.locator("[data-remove=water-sort]").count(), 1);
    assert.deepEqual(errors, []);
    console.log("Offline legacy routes, both modes and downloads passed");
  } finally {
    await browser.close();
  }
}
