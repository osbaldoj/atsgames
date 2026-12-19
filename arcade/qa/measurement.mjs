// Exercise the opt-in experience against a fully intercepted, offline test origin.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { readFile } from "node:fs/promises";
import { build } from "esbuild";
const base = "https://arcade.test";
const types = {
  svg: "image/svg+xml",
  js: "text/javascript",
  html: "text/html",
  css: "text/css",
  json: "application/json",
  webp: "image/webp",
  woff2: "font/woff2",
};
const { outputFiles } = await build({
  entryPoints: ["arcade/main.ts"],
  format: "esm",
  bundle: true,
  write: false,
  define: {
    __QA__: "false",
    __ROOMS__: "false",
    "navigator.webdriver": "false",
  },
  plugins: [
    {
      name: "local-catalog",
      setup(build) {
        build.onLoad({ filter: /content\/site\.json$/ }, async ({ path }) => ({
          contents: JSON.stringify({
            ...JSON.parse(await readFile(path)),
            domain: base,
          }),
          loader: "json",
        }));
      },
    },
  ],
});
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    const page = await b.newPage({
      serviceWorkers: "block",
      hasTouch: true,
      isMobile: true,
      locale: "es-MX",
      viewport: { width: 390, height: 844 },
    });
    let policyDown = false;
    let unavailable = false,
      automatic = true;
    const anonymous = [];
    const votes = [],
      discoveries = [];
    const payloads = [],
      errors = [];
    page.setDefaultTimeout(5000);
    page.on("pageerror", (e) => errors.push(e.message));
    await page.route("**/*", async (route) => {
      const request = route.request(),
        u = new URL(request.url());
      if (u.origin !== base) return route.abort();
      const file = u.pathname + (u.pathname.endsWith("/") ? "index.html" : "");
      if (file === "/games/audience") {
        if (request.method() === "GET")
          return policyDown
            ? route.fulfill({ status: 503 })
            : route.fulfill({ json: { automatic } });
        anonymous.push(request.postDataJSON());
        return route.fulfill({
          status: 204,
          headers: { "X-ATS-Recorded": "1" },
        });
      }
      if (file === "/games/measure") {
        if (unavailable) return route.fulfill({ status: 503 });
        payloads.push(request.postDataJSON());
        return route.fulfill({
          status: 204,
          headers: { "X-ATS-Recorded": "1" },
        });
      }
      if (file === "/games/discovery") {
        discoveries.push(request.postDataJSON());
        return route.fulfill({ status: 204 });
      }
      if (file === "/games/ratings") {
        if (request.method() === "GET") return route.fulfill({ json: {} });
        const row = request.postDataJSON();
        votes.push(row);
        return route.fulfill({
          json: { avg: row.stars, count: 1, bins: [0, 0, 0, 1, 0] },
        });
      }
      if (file === "/games/popular") return route.fulfill({ json: ["snake"] });
      if (file.startsWith("/games/bin/main-"))
        return route.fulfill({
          contentType: types.js,
          body: outputFiles[0].text,
        });
      try {
        const body = await readFile("dist" + file);
        return route.fulfill({
          contentType:
            types[file.split(".").pop()] || "application/octet-stream",
          body,
        });
      } catch {
        return route.fulfill({ status: 404 });
      }
    });
    const pending = () =>
      page.evaluate(() =>
        Object.keys(localStorage).filter((k) =>
          k.startsWith("ats.arcade.pending."),
        ),
      );
    const openFruit = async () => {
      await page.goto(base + "/games/fruit-merge/");
      await page.click("#play");
      await page.locator("#fruit-merge #skip").click();
      await page.touchscreen.tap(184, 420);
      await page.waitForTimeout(1750);
      await page.click("#fruit-merge #pause");
      await page.waitForTimeout(300);
    };
    await openFruit();
    assert.deepEqual(anonymous[0], {
      game: "fruit-merge",
      kind: "start",
      seconds: 0,
    });
    assert.equal(anonymous[1].kind, "time");
    assert(anonymous[1].seconds >= 1);
    assert.equal(anonymous.length, 2);
    await page.evaluate(() =>
      window.dispatchEvent(
        new PageTransitionEvent("pagehide", { persisted: true }),
      ),
    );
    assert.equal(anonymous.length, 2);
    await page.evaluate(() =>
      window.dispatchEvent(
        new PageTransitionEvent("pagehide", { persisted: false }),
      ),
    );
    await page.waitForTimeout(250);
    assert.equal(anonymous.at(-1).kind, "exit");
    assert.equal(anonymous.at(-1).duration, anonymous[1].seconds);
    assert.equal(anonymous.at(-1).seconds, 0);
    assert.deepEqual(await pending(), []);
    assert.equal(
      await page.evaluate(() => localStorage.getItem("ats.arcade.measure.v1")),
      null,
    );
    assert.equal(payloads.length + discoveries.length, 0);
    await page.goto(base + "/games/fruit-merge/");
    await page.click("#settings");
    await page.waitForSelector(
      'dialog [data-measure="basic"][aria-pressed="true"]',
    );
    await page.click('dialog [data-measure="deny"]');
    await page.evaluate(() => {
      for (const k of Object.keys(localStorage))
        if (k !== "ats.arcade.measure.v1") localStorage.removeItem(k);
    });
    const last = anonymous.length;
    await openFruit();
    assert.equal(anonymous.length, last);
    assert.equal(payloads.length, 0);
    await page.goto(base + "/games/bin/titles.json");
    await page.evaluate(() => localStorage.clear());
    automatic = false;
    await openFruit();
    assert.equal(anonymous.length, last);
    assert.equal(payloads.length, 0);
    await page.goto(base + "/games/bin/titles.json");
    await page.evaluate(() => localStorage.clear());
    await page.goto(base + "/games/fruit-merge/");
    await page.click("#game-activity");
    await page.waitForSelector("dialog [data-measure=basic]");
    assert.match(await page.innerText(".my-activity"), /Solo se guarda aquí/);
    await page.click('dialog [data-measure="basic"]');
    await openFruit();
    assert.equal(anonymous.at(-2).kind, "start");
    const activity = page
      .locator("#fruit-merge #actions button")
      .filter({ hasText: "Mi tiempo" });
    await activity.click();
    await page.waitForSelector("dialog .my-activity");
    assert.match(
      await page.innerText(".my-activity"),
      /Inicio registrado por el servidor/,
    );
    await page.screenshot({
      path: "arcade-results/" + engine.name() + "-fruit-report.png",
    });
    await page.click("dialog #close");
    assert.equal(payloads.length, 0);
    await page.goto(base + "/games/fruit-merge/");
    await page.click("#settings");
    await page.click("dialog #internal-testing >> xpath=../.. >> summary");
    await page.click("#internal-testing");
    await page.waitForFunction(
      () => localStorage.getItem("ats.arcade.internal.v1") === "1",
    );
    await page.evaluate(() => {
      for (const k of Object.keys(localStorage))
        if (!["ats.arcade.internal.v1", "ats.arcade.measure.v1"].includes(k))
          localStorage.removeItem(k);
    });
    const beforeQA = anonymous.length;
    await openFruit();
    assert.equal(anonymous.length, beforeQA);
    await page.goto(base + "/games/bin/titles.json");
    await page.evaluate(() => localStorage.clear());
    await page.goto(base + "/games/fruit-merge/");
    await page.click('[data-measure="allow"]');
    automatic = true;
    await page.click("#play");
    const fruit = page.locator("#fruit-merge");
    await fruit.locator("#skip").click();
    await page.touchscreen.tap(184, 420);
    await page.waitForTimeout(1800);
    await fruit.locator("#pause").click();
    await page.waitForTimeout(350);
    await activity.click();
    assert.match(
      await page.innerText(".my-activity"),
      /Inicio registrado por el servidor/,
    );
    await page.click("dialog #close");
    const first = payloads.at(-1);
    assert.equal(first.game, "fruit-merge");
    assert(first.seconds >= 1);
    await page.waitForTimeout(1400);
    await page.evaluate(() =>
      Object.defineProperty(navigator, "onLine", {
        value: false,
        configurable: true,
      }),
    );
    await fruit.locator("#actions .row button").first().click();
    await fruit.locator("#actions > button").last().click();
    await fruit.locator("#scene").waitFor({ state: "attached" });
    await page.waitForTimeout(150);
    assert.equal((await pending()).length, 2);
    await page.evaluate(() => {
      delete navigator.onLine;
      window.dispatchEvent(new Event("online"));
    });
    await page.waitForFunction(
      () =>
        !Object.keys(localStorage).some((k) =>
          k.startsWith("ats.arcade.pending."),
        ),
      null,
      { timeout: 9000 },
    );
    const exit = payloads.find(
      (x) => x.run === first.run && x.state === "exit",
    );
    assert.equal(
      exit?.seconds,
      first.seconds,
      "nested menus must not count play time",
    );
    assert(
      payloads.some(
        (x) => x.run !== first.run && x.restart === 1 && x.state === "start",
      ),
    );
    const before = new Set(payloads.map((x) => x.run));
    await page.goto(base + "/games/fruit-merge/?lang=es#activity");
    await page.waitForSelector(".my-activity");
    assert.match(await page.innerText(".my-activity"), /Fruit Merge/);
    await page.screenshot({
      path: "arcade-results/" + engine.name() + "-activity.png",
    });
    assert.deepEqual(new Set(payloads.map((x) => x.run)), before);
    await page.evaluate(() => localStorage.clear());
    discoveries.length = payloads.length = 0;
    await page.goto(base + "/es/");
    await page.waitForSelector(".poster");
    assert.equal(discoveries.length, 0);
    assert.equal(payloads.length, 0);
    await page
      .locator(".measure-choice")
      .screenshot({ path: "arcade-results/" + engine.name() + "-choice.png" });
    await page.click('[data-measure="deny"]');
    const play = async () => {
      await page.goto(base + "/games/snake/");
      await page.click("#play");
      await page.waitForSelector(".quick-play");
      await page.waitForTimeout(180);
    };
    await play();
    assert.equal(payloads.length, 0);
    await page.goto(base + "/games/snake/");
    await page.click("#settings");
    await page.click('dialog [data-measure="allow"]');
    await play();
    assert.equal(payloads.at(-1)?.state, "start");
    await page.tap("#pause");
    await page.tap("#restart");
    await page.waitForTimeout(650);
    assert.deepEqual(
      payloads.filter((d) => d.state !== "start").map((d) => d.state),
      ["exit"],
    );
    assert.equal(payloads.at(-1)?.restart, 1);
    if (await page.locator(".snGo:visible").count()) await page.click(".snGo");
    await page.keyboard.press("ArrowRight");
    await page.waitForSelector(".measure-rating button", { timeout: 12000 });
    await page.click(".measure-rating button:nth-child(4)");
    await page.waitForTimeout(180);
    assert.equal(votes.at(-1)?.stars, 4);
    await page.click(".measure-rating button:nth-child(2)");
    await page.waitForTimeout(200);
    assert.equal(votes.at(-1)?.stars, 2);
    assert.equal(votes[0].actor, votes[1].actor);
    assert(
      discoveries.some((e) => e.name === "vote") &&
        discoveries.some((e) => e.name === "revote"),
    );
    // Keep a failed report through navigation, then withdraw before retry.
    unavailable = true;
    await play();
    assert.equal((await pending()).length, 1);
    const count = payloads.length;
    await page.goto(base + "/games/snake/");
    await page.click("#settings");
    await page.click('dialog [data-measure="deny"]');
    assert.deepEqual(await pending(), []);
    unavailable = false;
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await play();
    assert.equal(payloads.length, count);
    assert.equal(anonymous.length, beforeQA);
    await page.goto(base + "/games/bin/titles.json");
    await page.evaluate(() => localStorage.clear());
    const prior = anonymous.length;
    policyDown = true;
    automatic = true;
    await openFruit();
    assert.equal(anonymous.length, prior);
    policyDown = false;
    await page.evaluate(() => window.dispatchEvent(new Event("online")));
    await activity.click();
    await page.waitForFunction(() =>
      document
        .querySelector(".my-activity")
        ?.textContent.includes("Inicio registrado"),
    );
    assert.equal(
      anonymous.slice(prior).filter((row) => row.kind === "start").length,
      1,
    );
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "Fruit Merge touch, pause, restart, offline recovery, opt-in, decline, ratings and withdrawal passed",
    );
  } finally {
    await b.close();
  }
}
