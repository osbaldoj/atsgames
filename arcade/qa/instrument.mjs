import { chromium } from "playwright";
import assert from "node:assert/strict";
const browser = await chromium.launch({ channel: "chromium" });
try {
  const p = await browser.newPage({ viewport: { width: 844, height: 390 } });
  p.setDefaultTimeout(6000);
  const errors = [];
  p.on("pageerror", (err) => errors.push(err.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.goto(
    (process.env.BASE || "http://localhost:8819") +
      "/games/highway-outlaws/?stats&collisions&seed=47",
  );
  await p.click("#play");
  await p.waitForFunction(() =>
    document.querySelector("#instrument")?.textContent.includes("draws"),
  );
  await p.screenshot({ path: "arcade-results/collisions.jpg" });
  await p.keyboard.press("ArrowLeft");
  await p.waitForTimeout(300);
  await p.click("#pause");
  console.log(
    await p.innerText("#instrument"),
    await p.evaluate(() => window.atsEvents().map((e) => e.name)),
  );
  await p.click("#exit");
  assert.equal(await p.locator("#instrument").count(), 0);
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
