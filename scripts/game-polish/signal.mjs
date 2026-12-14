import { chromium, firefox, webkit } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import assert from "node:assert/strict";
const phase = process.argv[2] || "after",
  before = phase === "before";
const base = process.env.BASE || "http://127.0.0.1:8967";
const out = "artifacts/game-polish/last-signal/1.1/" + phase;
await mkdir(out, { recursive: true });
const engine = { chromium, webkit, firefox }[process.env.ENGINE || "chromium"];
const browser = await engine.launch();
const errors = [];
const moves = [[1], [20, 8, 13], [11, 3, 23], [0, 22, 12, 4], [16, 3, 23, 9]];
async function play(mobile) {
  const viewport = mobile
    ? { width: 390, height: 844 }
    : { width: 1280, height: 720 };
  const name = mobile ? "phone" : "desktop";
  const p = await browser.newPage({
    viewport,
    hasTouch: mobile,
    locale: mobile ? "es-MX" : "en-US",
    serviceWorkers: "block",
    recordVideo: { dir: out, size: viewport },
  });
  p.setDefaultTimeout(5500);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push([r.status(), r.url()]);
  });
  const shot = async (tag) =>
    p.screenshot({ path: out + "/" + name + "-" + tag + ".png" });
  const wait = (ms) => p.waitForTimeout(ms);
  await p.goto(base + "/games/last-signal/?seed=1701");
  await p.waitForSelector("#play");
  await p.evaluate(() => document.fonts.ready);
  await shot("menu");
  const start = Date.now();
  await p.click("#play");
  await p.waitForSelector(".well");
  await p.evaluate(() => document.fonts.ready);
  const launch = Date.now() - start;
  await wait(440);
  await shot("early");
  async function turn(i) {
    const { x, y, width, height } = await p.locator(".well").boundingBox();
    const s = Math.min(width / 360, height / 408);
    const [left, top, side] = before ? [12, 36, 67] : [30, 54, 60];
    const a = x + width / 2 + (left + ((i % 5) + 0.5) * side - 180) * s,
      b = y + height / 2 + (top + (Math.floor(i / 5) + 0.5) * side - 204) * s;
    if (mobile) await p.touchscreen.tap(a, b);
    else await p.mouse.click(a, b);
  }
  await turn(16);
  await wait(510);
  await turn(1);
  await wait(750);
  await shot("miss");
  await p.click("#pause");
  await p.click("#resume");
  await p.click("#pause");
  await p.click("#restart");
  await p.waitForSelector(".well");
  await wait(300);
  const stats = await p.evaluate(async () => {
    let t = [];
    for (let i = 0; i < 121; i++)
      t.push(await new Promise(requestAnimationFrame));
    let d = t
      .slice(1)
      .map((v, i) => v - t[i])
      .sort((a, b) => a - b);
    return {
      fps: 120000 / (t.at(-1) - t[0]),
      p95: d[113],
      max: d.at(-1),
      js: performance
        .getEntriesByType("resource")
        .filter((e) => e.name.endsWith(".js"))
        .reduce((sum, e) => sum + e.decodedBodySize, 0),
    };
  });
  for (let j = 0; j < moves.length; j++) {
    await wait(440);
    if (j === 2 || j === 4) await shot(j === 2 ? "mid" : "advanced");
    for (const i of moves[j]) {
      await turn(i);
      await wait(360);
    }
    await wait(370);
    if (j === 0) await shot("pulse");
    await wait(1580);
    if (j === 0 || j === 4) await shot("linked" + j);
    if (!before && j < 4) await p.click(".linked [data-signal=boost]");
  }
  await p.waitForSelector("#exit");
  await shot("victory");
  const result = await p.locator("body").innerText();
  console.log(name, stats, result.slice(-220));
  await p.click("#exit");
  await p.waitForSelector("#profile");
  await p.goto(base + "/games/last-signal/");
  await p.click("#play");
  await p.waitForSelector(".well");
  const best = await p.innerText(".quick-play small");
  assert.match(best, /2100/);
  assert.equal(
    await p.evaluate(
      () =>
        JSON.parse(localStorage.getItem("ats.arcade.v1")).games["last-signal"]
          .victories,
    ),
    1,
  );
  await p.close();
  await p.video().saveAs(out + "/" + name + ".webm");
  await p.video().delete();
  return { stats, launch, best, result: result.slice(-220) };
}
try {
  const desktop = await play(false),
    phone = await play(true);
  await writeFile(
    out + "/run.json",
    JSON.stringify({ desktop, phone, errors }, null, 2),
  );
  assert.deepEqual(errors, []);
} finally {
  await browser.close();
}
