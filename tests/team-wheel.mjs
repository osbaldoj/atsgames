import assert from "node:assert/strict";
import { randomBytes } from "node:crypto";
import { chromium, webkit } from "playwright";
import { teamSecret } from "../meetings/team.js";
import { sharedList } from "../meetings/shared.js";
const origin = process.env.BASE || "http://127.0.0.1:8792";
const path = "/meetings-Example";
const code = randomBytes(16).toString("base64url");
const secret = await teamSecret(path, code);
assert.notEqual(secret, await teamSecret("/meetings-other", code));
const engine = process.env.ENGINE === "webkit" ? webkit : chromium;
const browser = await engine.launch();
const client = await browser.newContext();
globalThis.location = { origin };
globalThis.fetch = async (path, init) => {
  const r = await client.request.post(origin + path, {
    headers: { ...init.headers, Origin: origin },
    data: init.body,
  });
  return { ok: r.ok(), status: r.status(), json: () => r.json() };
};
const demo = await sharedList(secret, { name: "Demo", shortcut: "d" });
const roster = ["Test North", "Demo", "Test West"];
const requests = [],
  errors = [];
async function host(path, width) {
  const p = await browser.newPage({
    viewport: { width, height: 800 },
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(8000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("request", (r) => requests.push(r.url() + (r.postData() || "")));
  await p.addInitScript(() =>
    Object.defineProperty(navigator, "clipboard", {
      value: {
        writeText: async (txt) => {
          window.copied = txt;
        },
      },
    }),
  );
  const r = await p.goto(origin + path);
  assert.equal(r.status(), 200);
  assert.match(r.headers()["x-robots-tag"], /noindex/);
  await p.waitForSelector("#teamGate[open]");
  await p.keyboard.press("Escape");
  assert.equal(await p.isVisible("main"), false);
  assert.equal(await p.locator("#disc text").count(), 0);
  return p;
}
const list = (p) => p.locator("#disc text").allTextContents();
async function enter(p, code) {
  await p.fill("#teamCode", code);
  await p.press("#teamCode", "Enter");
}
async function unlock(p) {
  await enter(p, code);
  await p.waitForSelector("#spin:enabled");
  assert.equal(await p.inputValue("#teamCode"), "");
  assert.equal(
    await p.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.offsetWidth,
    ),
    0,
  );
  assert.deepEqual(await list(p), roster);
}
try {
  await demo.save(roster.join("\n"));
  const a = await host(path, 1280);
  const b = await host(path.toLowerCase() + "/", 375);
  assert(!requests.some((r) => r.includes("/meetings/wheels")));
  await enter(a, "wrong-code");
  await a.waitForSelector("#teamStatus:text('Check the team')");
  assert.equal(await a.isVisible("main"), false);
  await unlock(a);
  await unlock(b);
  await a.click("#share");
  await a.click("#copyLink");
  assert.equal(await a.evaluate(() => window.copied), origin + path);
  await a.click("#sharing [data-close]");
  await a.click("#prefs");
  assert.equal(await a.isVisible("#deleteWheel"), false);
  await a.click("#settings [data-close]");
  await a.click("#edit");
  await a.fill("#names", "Test East");
  await a.click("#apply");
  await a.waitForSelector("#editor", { state: "hidden" });
  await b.click("#reloadWheel");
  await b.waitForSelector("#spin:enabled");
  assert.deepEqual(await list(b), ["Test East", "Demo"]);
  await b.uncheck("#fx");
  await b.keyboard.press("d");
  await b.waitForSelector("#result[open]");
  assert.equal(await b.innerText("#winner"), "Demo");
  assert(await b.isDisabled("#remove"));
  const stored = await a.evaluate(() =>
    JSON.stringify([localStorage, sessionStorage]),
  );
  for (const value of [code, secret, "Test East", "Test North"]) {
    assert(!stored.includes(value));
    assert(!requests.some((r) => r.includes(value)));
  }
  await a.click("#lockTeam");
  await a.waitForSelector("#teamGate[open]");
  assert.equal(await a.locator("#disc text").count(), 0);
  assert.equal(await a.inputValue("#teamCode"), "");
  assert.deepEqual(errors, []);
  console.log(
    "PASS team code, private link, lock, two hosts, shared edits, fixed winner, mobile",
    engine.name(),
  );
} finally {
  try {
    await demo.load();
    await demo.delete();
  } finally {
    await browser.close();
  }
}
