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
      if (file === "/games/measure") {
        payloads.push(request.postDataJSON());
        return route.fulfill({ status: 204 });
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
    await page.goto(base + "/es/");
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
    const count = payloads.length;
    await page.goto(base + "/es/");
    await page.click("#settings");
    await page.click('dialog [data-measure="deny"]');
    await play();
    assert.equal(payloads.length, count);
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      "opt-in, decline, restart, exit, end, rating and withdrawal passed",
    );
  } finally {
    await b.close();
  }
}
