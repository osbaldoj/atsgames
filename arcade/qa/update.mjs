import { chromium } from "playwright";
import fs from "node:fs/promises";
import { createServer } from "node:http";
import { extname } from "node:path";
import assert from "node:assert/strict";
let revision = 0, staleShell = false, repairedShell = false;
const server = createServer(async (req, res) => {
  let key = new URL(req.url, "http://localhost").pathname;
  if (!key.startsWith("/games/")) {
    res.writeHead(404);
    res.end();
    return;
  }
  if (key.endsWith("/")) key += "index.html";
  try {
    let data = await fs.readFile("dist" + key);
    // Reproduce a stale catalog served just as the next worker installs.
    if (revision && key === "/games/index.html") {
      if (req.url.includes("?revision=test" + revision)) repairedShell = true;
      else {
        staleShell = true;
        data = data.toString().replace(/main-[A-Z0-9]+[.]js/, "main-RETIRED0.js");
      }
    }
    if (key.endsWith("/sw.js"))
      data = data
        .toString()
        .replace(
          /const version="[^"]+"/,
          'const version="test' + revision + '"',
        );
    res.writeHead(200, {
      "cache-control": "no-cache",
      "content-type":
        {
          ".js": "text/javascript",
          ".html": "text/html",
          ".css": "text/css",
          ".webmanifest": "application/manifest+json",
          ".woff2": "font/woff2",
          ".png": "image/png",
          ".webp": "image/webp",
        }[extname(key)] || "application/octet-stream",
    });
    res.end(data);
  } catch {
    res.writeHead(404);
    res.end();
  }
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const browser = await chromium.launch({ channel: "chromium" });
try {
  const base = "http://127.0.0.1:" + server.address().port;
  const context = await browser.newContext({ locale: "en-US" });
  const p = await context.newPage();
  p.setDefaultTimeout(12000);
  await p.goto(base + "/games/voxel-golf/");
  await p.click("#favorite");
  await p.click("#offline");
  await p.waitForFunction(() =>
    document.querySelector("#offline").textContent.includes("Remove"),
  );
  await p.reload();
  const extra = await p.context().newPage();
  await extra.goto(base + "/games/");
  revision++;
  await p.evaluate(async () => {
    const r = await navigator.serviceWorker.ready;
    await r.update();
  });
  await p.click("#update button");
  await p.waitForFunction(() =>
    document.querySelector("#update").textContent.includes("Close"),
  );
  await extra.close();
  await p.reload();
  await p.click("#update button");
  await p.waitForFunction(async () =>
    (await caches.keys()).every((n) => !n.includes("test0")),
  );
  await p.waitForFunction(() =>
    document.querySelector("#offline")?.textContent.includes("Remove"),
  );
  assert(staleShell && repairedShell, "Mismatched catalog was not recovered");
  const names = await p.evaluate(() => caches.keys());
  assert.deepEqual(names.sort(), [
    "ats-arcade-test1",
    "ats-arcade-test1-voxel-golf",
  ]);
  assert.equal(await p.getAttribute("#favorite", "aria-pressed"), "true");
  await p.context().setOffline(true);
  await p.reload();
  await p.click("#play");
  await p.click("#launch");
  await p.waitForSelector("#stroke");
  await p.click("#pause");
  await p.click("#exit");
  await p.click("#settings");
  await p.click("#manage-downloads");
  await p.waitForSelector('[data-remove="voxel-golf"]');
  assert.equal(await p.locator(".download-row").count(), 1);
  await p.click('[data-remove="voxel-golf"]');
  await p.waitForFunction(() =>
    document.querySelector("#downloads").textContent.includes("No games"),
  );
  assert.deepEqual(await p.evaluate(() => caches.keys()), ["ats-arcade-test1"]);
  assert(
    (
      await p.evaluate(
        () => JSON.parse(localStorage["ats.arcade.v1"]).favorites,
      )
    ).includes("voxel-golf"),
  );
  console.log("Offline removal preserved favorite and core cache");
  console.log(
    "Upgrade kept favorites and selected download. Two-client guard and offline start passed.",
  );
} finally {
  await browser.close();
  server.close();
}
