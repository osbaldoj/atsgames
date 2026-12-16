// Create only a synthetic test wheel and delete it at the end of the test.
import { chromium, webkit } from "playwright";
import { sharedList } from "../meetings/shared.js";
import assert from "node:assert/strict";
const origin = process.env.BASE || "http://127.0.0.1:8792";
const engine = process.env.ENGINE === "webkit" ? webkit : chromium;
const browser = await engine.launch(
  process.env.CHANNEL ? { channel: process.env.CHANNEL } : {},
);
const api = await browser.newContext();
globalThis.location = { origin };
globalThis.fetch = async (path, init) => {
  const r = await api.request.post(origin + path, {
    headers: { ...init.headers, Origin: origin },
    data: init.body,
  });
  return { ok: r.ok(), status: r.status(), json: () => r.json() };
};
const shared = await sharedList(undefined, { name: "Demo", shortcut: "d" });
try {
  await shared.save("Test A\nDemo\nTest B");
  const p = await browser.newPage();
  p.setDefaultTimeout(11000);
  await p.goto(shared.link);
  await p.waitForSelector("#spin:enabled");
  await p.uncheck("#fx");
  await p.click("#edit");
  await p.fill("#names", "Test A\nTest B");
  await p.keyboard.press("d");
  assert.equal(await p.isVisible("#result"), false);
  await p.fill("#names", "Test A\nTest B");
  await p.click("#apply");
  await p.waitForSelector("#editor", { state: "hidden" });
  await p.reload();
  await p.waitForSelector("#spin:enabled");
  assert.deepEqual(await p.locator("#disc text").allTextContents(), [
    "Test A",
    "Test B",
    "Demo",
  ]);
  await p.keyboard.press("d");
  await p.waitForSelector("#fx.spotlight", { state: "attached" });
  await p.waitForSelector("#result[open]");
  assert.equal(await p.innerText("#winner"), "Demo");
  assert(await p.isDisabled("#remove"));
  const top = await p
    .locator("#disc text")
    .evaluateAll(
      (texts) =>
        texts.sort(
          (a, b) => a.getBoundingClientRect().y - b.getBoundingClientRect().y,
        )[0].textContent,
    );
  assert.equal(top, "Demo");
  await p.click("#result [data-close]");
  await p.emulateMedia({ reducedMotion: "reduce" });
  await p.click("#edit");
  await p.setInputFiles("#file", {
    name: "sample.txt",
    mimeType: "text/plain",
    buffer: Buffer.from("Test Z"),
  });
  await p.waitForFunction(
    () => document.getElementById("names").value === "Test Z\nDemo",
  );
  await p.fill("#names", "demo");
  await p.click("#apply");
  await p.waitForSelector("#editor", { state: "hidden" });
  await p.click("#spin");
  await p.waitForSelector("#result[open]");
  assert.equal(await p.innerText("#winner"), "Demo");
  assert(await p.isDisabled("#remove"));
  assert.equal((await shared.load()).text, "Demo");
  console.log(
    "PASS fixed entry, keyboard, actual pointer, import, manual removal and regular draw",
    engine.name(),
  );
} finally {
  try {
    await shared.load();
    await shared.delete();
  } finally {
    await browser.close();
  }
}
