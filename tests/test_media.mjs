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
  const assets = { ASSETS: { fetch() {
    return new Response('<html lang="en"><title>Sudoku · ATS Arcade</title><p>Sudoku mini</p>',{headers:{"Content-Type":"text/html","ETag":"original"}});
  }}};
  for (const [country,language,name] of [["MX","es-MX","Sudoku"],["US","en-US","Sudoku"],["JP","en","Number Place"],["US","ja-JP","Number Place"]]) {
    const request = new Request("https://atsgames.com/games/number-grid/?lang=es",{headers:{"Accept-Language":language}});
    request.cf={country};
    const response=await worker.fetch(request,assets);
    assert.equal(await response.text(),'<html lang="es"><title>'+name+' · ATS Arcade</title><p>'+name+' mini</p>');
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
