// Serve a previous catalog on the same origin, then replace assets before Play.
// OLD_DIST may point at an actual prior production build. Otherwise mutate just
// the entry filenames in the HTML to simulate a rollout without a second build.
import { readFile } from "node:fs/promises";
import { createServer } from "node:http";
import { extname, resolve, sep } from "node:path";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import worker from "../../worker/media.mjs";
const game = "last-signal";
const old = process.env.OLD_DIST;
let deployed = false;
const redirects = new Set();
const mime = {
  ".svg": "image/svg+xml",
  ".js": "text/javascript",
  ".css": "text/css",
  ".html": "text/html",
  ".json": "application/json",
  ".webp": "image/webp",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webmanifest": "application/manifest+json",
};
const assets = {
  async fetch(req) {
    const path = new URL(req.url).pathname;
    const dir = resolve(!deployed && old ? old : "dist");
    const src = resolve(
      dir,
      "." + path + (path.endsWith("/") ? "index.html" : ""),
    );
    if (!src.startsWith(dir + sep)) return new Response(null, { status: 404 });
    try {
      let data = await readFile(src);
      if (!old && !deployed && src.endsWith(".html"))
        data = data
          .toString()
          // Keep the shell and its module preloads intact. Only game entries retire.
          .replaceAll(
            /(\/games\/bin\/(?!main-|chunk-)[a-z0-9-]+-)[A-Z0-9]{8}\.js/g,
            "$1AAAAAAAA.js",
          )
          .replaceAll(
            /(\/games\/bin\/[a-z0-9-]+-)[a-f0-9]{10}\.css/g,
            "$1aaaaaaaaaa.css",
          );
      return new Response(data, {
        headers: {
          "Content-Type": mime[extname(src)] ?? "application/octet-stream",
          "Cache-Control": "no-cache",
        },
      });
    } catch {
      return new Response(null, { status: 404 });
    }
  },
};
const server = createServer(async (req, res) => {
  const url = new URL(req.url, base);
  if (url.pathname === "/games/ratings") {
    res.writeHead(200, { "content-type": "application/json" });
    res.end("{}");
    return;
  }
  const reply = await worker.fetch(new Request(url), { ASSETS: assets });
  if (deployed && reply.status === 307) redirects.add(extname(url.pathname));
  res.writeHead(reply.status, Object.fromEntries(reply.headers));
  res.end(Buffer.from(await reply.arrayBuffer()));
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const base = "http://127.0.0.1:" + server.address().port;
try {
  for (const engine of [webkit, chromium]) {
    deployed = false;
    redirects.clear();
    const browser = await engine.launch(
      engine === chromium ? { channel: "chromium" } : {},
    );
    try {
      const p = await browser.newPage({
        locale: "es-MX",
        viewport: { width: 1366, height: 768 },
      });
      p.setDefaultTimeout(12000);
      const errors = [];
      p.on("pageerror", (e) => errors.push(String(e)));
      p.on("console", (m) => {
        if (m.type() === "error") errors.push(m.text());
      });
      await p.goto(base + "/games/" + game + "/");
      await p.waitForSelector("#play");
      await p.evaluate(async () => {
        await navigator.serviceWorker.ready;
      });
      await p.reload();
      await p.waitForSelector("#play");
      assert(await p.evaluate(() => !!navigator.serviceWorker.controller));
      await p.click("#favorite");
      deployed = true;
      await p.click("#play");
      await p.waitForSelector(".signal,#panel-title");
      if (await p.locator("#panel-title").count()) {
        console.log(engine.name(), await p.innerText("#panel"), errors);
        if (process.env.EVIDENCE)
          await p.screenshot({
            path: process.env.EVIDENCE + "/" + engine.name() + "-error.png",
          });
      }
      assert.equal(await p.locator(".signal").count(), 1);
      await p.keyboard.press("Enter");
      await p.waitForSelector(".signal.linked");
      assert.equal(await p.innerText(".signal strong"), "00440");
      await p.click("#pause");
      await p.click("#restart");
      await p.waitForSelector(".signal");
      assert.equal(await p.innerText(".signal strong"), "00000");
      assert(
        await p.evaluate(
          (id) =>
            JSON.parse(localStorage["ats.arcade.v1"]).favorites.includes(id),
          game,
        ),
      );
      assert.deepEqual(errors, []);
      assert.deepEqual(redirects, new Set([".js", ".css"]));
      // A genuinely unavailable asset must allow recovery after connectivity returns.
      const clean = await browser.newPage({
        locale: "es-MX",
        serviceWorkers: "block",
      });
      clean.setDefaultTimeout(8000);
      await clean.goto(base + "/games/" + game + "/");
      const script = await clean.evaluate(
        (id) =>
          JSON.parse(document.body.dataset.games).find((g) => g.id === id).url,
        game,
      );
      await clean.route(base + script, (r) => r.abort(), { times: 1 });
      await clean.click("#play");
      await clean.waitForSelector("#restart");
      assert.equal(await clean.innerText("#restart"), "Recargar página");
      await clean.click("#restart");
      await clean.click("#play");
      await clean.waitForSelector(".signal");
      console.log(
        engine.name(),
        "stale entry, first relay, restart and favorite OK",
      );
    } finally {
      await browser.close();
    }
  }
} finally {
  server.close();
}
