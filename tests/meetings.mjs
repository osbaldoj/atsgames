import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const origin = process.env.BASE || "http://127.0.0.1:8792";
const browser = await (
  process.env.ENGINE === "webkit" ? webkit : chromium
).launch(process.env.CHANNEL ? { channel: process.env.CHANNEL } : {});
try {
  const p = await browser.newPage({ viewport: { width: 1280, height: 840 } });
  p.setDefaultTimeout(6500);
  const issues = [];
  p.on("pageerror", (e) => issues.push(e.message));
  p.on("console", (msg) => {
    if (msg.type() === "error") issues.push(msg.text());
  });
  p.on("request", (r) => {
    if (!r.url().startsWith(origin + "/")) issues.push("external " + r.url());
  });
  const response = await p.goto(origin + "/meetings", {
    waitUntil: "networkidle",
  });
  assert.equal(response.status(), 200);
  assert.match(response.headers()["x-robots-tag"], /noindex/);
  assert.equal(await p.locator(".pad").count(), 8);
  const snap = async (name) => {
    if (process.env.SHOTS)
      await p.screenshot({
        path: process.env.SHOTS + "/" + name + ".png",
        fullPage: true,
      });
  };
  await snap("pads");
  for (let i = 1; i <= 8; i++) {
    await p.keyboard.press(String(i));
    await p.locator(".pad[aria-pressed=true]").first().waitFor();
    await p.waitForTimeout(85);
    assert.equal(await p.locator(".pad[aria-pressed=true]").count(), 1);
    await p.keyboard.press("Escape");
  }
  const view = (name) => p.click('[data-view="' + name + '"]');
  const tabPositions = () =>
    p.locator("nav button").evaluateAll((buttons) =>
      buttons.map((button) => {
        const { x, y, width, height } = button.getBoundingClientRect();
        return { x, y, width, height };
      }),
    );
  await p.evaluate(() => document.fonts.ready);
  const desktopTabs = await tabPositions();
  await view("draw");
  assert.deepEqual(await tabPositions(), desktopTabs);
  await snap("draw");
  await p.click("#edit");
  await p.fill("#names", "Example\nexample");
  await p.click("#apply");
  assert.match(await p.innerText("#nameIssue"), /match/);
  const names = "Alpha\nBeta\nGamma\nDelta\nEpsilon\nZeta\nEta\nTheta";
  await p.setInputFiles("#file", {
    name: "wheel.txt",
    mimeType: "text/plain",
    buffer: Buffer.from(names),
  });
  await p.waitForFunction(
    (n) => document.getElementById("names").value === n,
    names,
  );
  const [download] = await Promise.all([
    p.waitForEvent("download"),
    p.click("#export"),
  ]);
  assert.equal(download.suggestedFilename(), "wheel-names.txt");
  await p.check("#remember");
  await p.click("#apply");
  await p.reload({ waitUntil: "networkidle" });
  await view("draw");
  assert.equal(await p.locator("#disc text").count(), 8);
  const fixed = () => p.locator("#pin").boundingBox();
  const pin = await fixed();
  await p.click("#spin");
  await p.waitForTimeout(650);
  assert.deepEqual(await fixed(), pin);
  await snap("spinning");
  await p.waitForSelector("#result[open]");
  const top = await p
    .locator("#disc text")
    .evaluateAll(
      (list) =>
        list.sort(
          (a, b) =>
            a.getBoundingClientRect().top - b.getBoundingClientRect().top,
        )[0].textContent,
    );
  assert.equal(await p.textContent("#winner"), top);
  await p.click("#remove");
  assert.equal(await p.locator("#disc text").count(), 7);
  await p.click("#prefs");
  await p.click("#clear");
  await p.click("#settings [data-close]");
  assert.equal(
    await p.evaluate(() => localStorage.getItem("ats.meetings.v1.names")),
    null,
  );
  await view("timer");
  assert.deepEqual(await tabPositions(), desktopTabs);
  await p.click("#start");
  await p.waitForTimeout(1300);
  await p.click("#start");
  assert.equal(await p.textContent("#time"), "04:59");
  assert.deepEqual(await tabPositions(), desktopTabs);
  await p.click("#reset");
  assert.equal(await p.textContent("#time"), "05:00");
  await p.click("#setup");
  await p.waitForSelector("#audio[open]");
  await p.click("#audio [data-close]");
  for (const [width, height] of [
    [375, 812],
    [320, 650],
    [660, 500],
    [800, 700],
  ]) {
    await p.setViewportSize({ width, height });
    await p.evaluate(() => window.scrollTo(0, 0));
    const tabs = await tabPositions();
    for (const screen of ["board", "draw", "timer"]) {
      await view(screen);
      assert.deepEqual(
        await tabPositions(),
        tabs,
        screen + " tab shift at " + width,
      );
      if (width === 375) await snap(screen + "-phone");
      assert.equal(
        await p.evaluate(
          () =>
            document.documentElement.scrollWidth -
            document.documentElement.offsetWidth,
        ),
        0,
        screen + " overflow at " + width,
      );
    }
    await p.fill("#minutes", "120");
    await p.locator("#minutes").blur();
    await p.click("#start");
    await p.waitForSelector("#remaining:not(:empty)");
    assert.deepEqual(await tabPositions(), tabs, "countdown shift at " + width);
    const counter = await p.locator("#remaining").boundingBox();
    assert(counter.x >= 0 && counter.x + counter.width <= width);
    await p.click("#reset");
  }
  assert.deepEqual(issues, []);
  console.log(
    "PASS",
    origin,
    browser.browserType().name(),
    "soundboard, timer, wheel, storage, export, mobile, page policy",
  );
} finally {
  await browser.close();
}
