import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
const base = process.env.BASE || "http://127.0.0.1:8792";
const engine = process.env.ENGINE === "webkit" ? webkit : chromium;
const browser = await engine.launch();
try {
  const problems = [];
  const requests = [];
  async function host(url, width = 1280) {
    const page = await browser.newPage({
      viewport: { width, height: 810 },
      reducedMotion: "reduce",
    });
    page.setDefaultTimeout(9000);
    page.on("pageerror", (e) => problems.push(e.message));
    page.on("request", (req) => {
      if (req.url().endsWith("/meetings/wheels")) requests.push(req.postData());
    });
    await page.goto(url);
    return page;
  }
  const home = base + "/meetings";
  const first = await host(home);
  await first.click("[data-view=draw]");
  await first.click("#edit");
  const roster = "Test North\nTest South\nTest East\nTest West";
  await first.fill("#names", roster);
  await first.click("#apply");
  await first.click("#share");
  await first.click("#makeLink");
  await first.waitForSelector("#copyLink:visible");
  const link = first.url();
  assert.match(link, /#wheel=[a-f0-9]{64}$/);
  await first.click("#sharing [data-close]");
  const ready = (p) => p.waitForSelector("#draw:not([hidden]) #spin:enabled");
  const list = (p) => p.locator("#disc text").allTextContents();
  const second = await host(link, 375);
  await ready(second);
  assert.equal(
    await second.evaluate(
      () =>
        document.documentElement.scrollWidth -
        document.documentElement.offsetWidth,
    ),
    0,
  );
  assert.deepEqual(await list(second), roster.split("\n"));
  if (process.env.SHOTS)
    await second.screenshot({
      path: process.env.SHOTS + "/shared.png",
      fullPage: true,
    });
  await second.click("#edit");
  assert.equal(await second.isVisible("#remember"), false);
  await first.uncheck("#fx");
  await first.click("#spin");
  await first.waitForSelector("#result[open]");
  const name = await first.innerText("#winner");
  await first.click("#remove");
  await first.waitForSelector("#result", { state: "hidden" });
  const remaining = roster.split("\n").filter((n) => n !== name);
  assert.deepEqual(await list(first), remaining);
  await second.fill("#names", roster + "\nLate editor");
  await second.click("#apply");
  await second.waitForSelector("#nameIssue:not(:empty)");
  assert.match(await second.innerText("#nameIssue"), /not saved/);
  await second.click("#editor [data-close]");
  await second.click("#reloadWheel");
  await ready(second);
  assert.deepEqual(await list(second), remaining);
  await second.click("#edit");
  await second.fill("#names", "Test Purple\nTest Orange");
  await second.click("#apply");
  await second.waitForSelector("#editor", { state: "hidden" });
  const nextWeek = await host(link);
  await ready(nextWeek);
  assert.deepEqual(await list(nextWeek), ["Test Purple", "Test Orange"]);
  assert.equal(
    await nextWeek.evaluate(() =>
      localStorage.getItem("ats.meetings.v1.names"),
    ),
    null,
  );
  await first.click("#spin");
  await first.waitForFunction(() =>
    document.querySelector("#syncNote").textContent.includes("List changed"),
  );
  assert.deepEqual(await list(first), await list(nextWeek));
  assert.equal(await first.isVisible("#result"), false);
  const guest = await host(home);
  await guest.click("[data-view=draw]");
  assert.equal((await list(guest))[0], "Player 1");
  assert(requests.length > 4);
  for (const req of requests) {
    assert(!req.includes(link.split("=")[1]));
    assert(!req.includes("Test ") && !req.includes("Late editor"));
  }
  for (let count = 2; count > 0; count--) {
    await first.click("#spin");
    await first.click("#remove");
    await first.waitForSelector("#result", { state: "hidden" });
  }
  assert.equal(await first.isDisabled("#spin"), true);
  await first.reload();
  await first.waitForSelector("#edit:enabled");
  assert.equal((await list(first)).length, 0);
  await first.click("#prefs");
  first.once("dialog", (d) => d.accept());
  await first.click("#deleteWheel");
  await first.waitForURL(home);
  await second.reload();
  await second.waitForFunction(() =>
    document.querySelector("#syncNote").textContent.includes("not found"),
  );
  assert.deepEqual(problems, []);
  console.log(
    "PASS",
    base,
    engine.name(),
    "separate hosts, saved removal, edits, stale writes, spin refresh, encryption, isolation, empty round and deletion",
  );
} finally {
  await browser.close();
}
