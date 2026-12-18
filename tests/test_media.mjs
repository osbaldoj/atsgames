import assert from "node:assert/strict";
import { test } from "node:test";
import worker from "../worker/media.mjs";

const body = "0123456789";
const url = "https://atsgames.com/assets/video/teaser.mp4";
const env = {
  ASSETS: {
    fetch(request) {
      assert.equal(request.headers.has("Range"), false);
      return new Response(request.method === "HEAD" ? null : body, {
        headers: { "Content-Type": "video/mp4", "Content-Length": "10", ETag: '"preview"' },
      });
    },
  },
};

test("handles Safari's initial probe and supports open-ended and suffix seeks", async () => {
  const cases = [
    ["bytes=0-1", "bytes 0-1/10", "01"],
    ["bytes=7-", "bytes 7-9/10", "789"],
    ["bytes=-3", "bytes 7-9/10", "789"],
  ];
  for (const [Range, contentRange, expected] of cases) {
    const response = await worker.fetch(new Request(url, { headers: { Range } }), env);
    assert.equal(response.status, 206);
    assert.equal(response.headers.get("Content-Range"), contentRange);
    assert.equal(response.headers.get("Content-Length"), String(expected.length));
    assert.equal(response.headers.get("Accept-Ranges"), "bytes");
    assert.equal(await response.text(), expected);
  }
});

test("returns the media length for an unsatisfiable range", async () => {
  const response = await worker.fetch(new Request(url, { headers: { Range: "bytes=10-" } }), env);
  assert.equal(response.status, 416);
  assert.equal(response.headers.get("Content-Range"), "bytes */10");
});

test("serves the full file when If-Range is stale", async () => {
  const headers = { Range: "bytes=0-1", "If-Range": '"older"' };
  const response = await worker.fetch(new Request(url, { headers }), env);
  assert.equal(response.status, 200);
  assert.equal(await response.text(), body);
});

test("handles HEAD without a response body", async () => {
  const response = await worker.fetch(new Request(url, { method: "HEAD" }), env);
  assert.equal(response.status, 200);
  assert.equal(response.headers.get("Accept-Ranges"), "bytes");
  assert.equal(await response.text(), "");
});

test("arcade metadata localizes Spanish and applies the Japan naming rule only to HTML", async () => {
  const assets = { ASSETS: { fetch(req) {
    assert.equal(new URL(req.url).pathname, "/games/number-grid/es/");
    return new Response('<html lang="es"><title>Juega a Sudoku gratis | ATS Games</title><p>Sudoku mini</p>',{headers:{"Content-Type":"text/html","ETag":"original"}});
  }}};
  for (const [country,language,name] of [["MX","es-MX","Sudoku"],["US","en-US","Sudoku"],["JP","en","Number Place"],["US","ja-JP","Number Place"]]) {
    const request = new Request("https://atsgames.com/games/number-grid/?lang=es",{headers:{"Accept-Language":language}});
    request.cf={country};
    const response=await worker.fetch(request,assets);
    assert.equal(await response.text(),'<html lang="es"><title>Juega a '+name+' gratis | ATS Games</title><p>'+name+' mini</p>');
    assert.equal(response.headers.get("ETag"),null);
    assert.match(response.headers.get("Content-Security-Policy"), /frame-ancestors 'none'/);
  }
});

test("Arcade landing pages apply regional naming and keep studio responses isolated", async () => {
  const original = "Sudoku";
  const assets = { ASSETS: { fetch: () => new Response(original, {
    headers: { "Content-Type": "text/html", "Content-Security-Policy": "script-src 'none'" },
  }) }};
  for (const path of ["/", "/es/", "/games/", "/studio/", "/es/studio/"]) {
    const request = new Request("https://atsgames.com" + path);
    request.cf = { country: "JP" };
    const response = await worker.fetch(request, assets);
    const corporate = path.endsWith("/studio/");
    assert.equal(await response.text(), corporate ? original : "Number Place");
    assert.match(response.headers.get("Content-Security-Policy"), corporate ? /script-src 'none'/ : /script-src 'self'/);
    if (!corporate) assert.match(response.headers.get("Cache-Control"), /no-cache/);
  }
});

test("retired game entries resolve only to the matching current script or stylesheet", async () => {
  const { indexEntries, indexPath } = await import("../worker/arcade-entries.mjs");
  const current = {
    url: "/games/bin/example-game-ABC34DEF.js",
    css: "/games/bin/shared-a123456789.css",
  };
  const entries = indexEntries([current, current]);
  let lookups = 0;
  const assets = { ASSETS: { fetch(request) {
    const path = new URL(request.url).pathname;
    if (path === indexPath) {
      lookups++;
      return Response.json(entries);
    }
    return new Response(null, { status: path === current.url ? 200 : 404 });
  } } };
  const get = (path, method = "GET") =>
    worker.fetch(new Request(new URL(path, url), { method }), assets);
  assert.equal((await get(current.url)).status, 200);
  assert.equal(lookups, 0);
  for (const [path, target] of [
    ["/games/bin/example-game-ZZ123456.js", current.url],
    ["/games/bin/shared-0123456789.css", current.css],
  ]) {
    for (const method of ["GET", "HEAD"]) {
      const r = await get(path, method);
      assert.equal(r.status, 307);
      assert.equal(r.headers.get("location"), target);
      assert.equal(r.headers.get("cache-control"), "no-store");
    }
  }
  for (const path of [
    "/games/bin/chunk-ZZ123456.js", "/games/bin/missing-ZZ123456.js",
    "/games/bin/example-game-0123456789.css", "/games/bin/example-game.js",
    "/games/bin/main-ZZ123456.js", "/games/bin/entries.json/missing", current.css,
  ]) assert.equal((await get(path)).status, 404);
  assert.equal((await get("/games/bin/example-game-ZZ123456.js", "POST")).status, 404);
});

test("Spanish landing metadata matches its visible description", async () => {
  const { readFile } = await import("node:fs/promises");
  const path = "/games/two-player-games/";
  const html = await readFile("dist" + path + "es/index.html", "utf8");
  const response = await worker.fetch(new Request("https://atsgames.com" + path + "?lang=es"), {
    ASSETS: { fetch: () => new Response(html, { headers: { "Content-Type": "text/html" } }) },
  });
  const localized = await response.text();
  assert.match(localized, /<title>Juegos para dos en un mismo dispositivo \| ATS Games<\/title>/);
  assert.match(localized, /<p>Elijan un juego para dos/);
  assert.doesNotMatch(localized, /Two-Player Games on One Device/);
});

test("meeting tools are unlisted with a dedicated script policy on public and team entry paths", async () => {
  for (const path of ["/meetings", "/meetings/", "/meetings-Example", "/meetings-example/"]) {
    const response = await worker.fetch(new Request(new URL(path, url)), {
      ASSETS: {fetch(request) {
        assert.equal(new URL(request.url).pathname, "/meetings/");
        return new Response("board");
      }}
    });
    assert.match(response.headers.get("X-Robots-Tag"), /noindex/);
    assert.match(response.headers.get("Content-Security-Policy"), /script-src 'self';/);
    assert.equal(await response.text(), "board");
  }
});

test("wheel API requires same-origin JSON and keeps responses out of caches", async () => {
  const endpoint = new URL("/meetings/wheels", url);
  const unavailable = { WHEELS: {prepare() {throw Error("offline")}} };
  const post = (origin, body) => {
    const text = JSON.stringify(body);
    return worker.fetch(new Request(endpoint, {
      method: "POST",
      headers: {Origin: origin, "Content-Type": "application/json", "Content-Length": String(text.length)},
      body: text,
    }),unavailable);
  };
  const read = {action:"read",key:"a".repeat(64)};
  assert.equal((await worker.fetch(new Request(endpoint),unavailable)).status,405);
  assert.equal((await post("https://example.org", read)).status,403);
  assert.equal((await post(endpoint.origin,{...read,key:"short"})).status,400);
  assert.equal((await post(endpoint.origin,{...read,action:"save",version:0,sealed:"a".repeat(13000)})).status,413);
  const response=await post(endpoint.origin,read);
  assert.equal(response.status,503);
  assert.match(response.headers.get("Cache-Control"), /no-store/);
  assert.match(response.headers.get("X-Robots-Tag"), /noindex/);
});
