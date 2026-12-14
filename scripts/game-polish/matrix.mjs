import { chromium, webkit, firefox } from "playwright";
import assert from "node:assert/strict";
import { mkdir, writeFile } from "node:fs/promises";
const base = process.env.BASE || "http://127.0.0.1:8967";
const out =
  "artifacts/game-polish/last-signal/2.0/" + (process.argv[2] || "after");
await mkdir(out, { recursive: true });
const sizes = [
  [320, 568],
  [360, 800],
  [375, 667],
  [390, 844],
  [393, 852],
  [428, 926],
  [667, 375],
  [800, 360],
  [844, 390],
  [926, 428],
  [768, 1024],
  [1024, 768],
  [1180, 820],
  [1280, 720],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
];
const engine = { chromium, webkit, firefox }[process.env.ENGINE || "chromium"];
const b = await engine.launch({
  timeout: 30000,
  channel: engine === chromium ? "chromium" : undefined,
  executablePath: process.env.BROWSER_PATH,
});
const errors = [],
  results = [];
try {
  const p = await b.newPage({
    hasTouch: true,
    locale: "es-MX",
    serviceWorkers: "block",
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => errors.push(e.message));
  p.on("console", (m) => {
    if (m.type() === "error") errors.push(m.text());
  });
  await p.addInitScript(() => {
    const Native = window.AudioContext;
    if (Native)
      window.AudioContext = class extends Native {
        constructor(...a) {
          super(...a);
          window.mix = this;
        }
      };
    window.pad = {
      index: 0,
      axes: [0, 0],
      mapping: "standard",
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    };
    Object.defineProperty(navigator, "getGamepads", {
      value: () => [window.pad],
    });
  });
  await p.goto(base + "/games/last-signal/");
  await p.waitForSelector("#play");
  await p.evaluate(() => {
    const k = "ats.arcade.v1",
      data = JSON.parse(localStorage.getItem(k) || '{"version":2,"games":{}}');
    data.games["last-signal"] = { best: 2190, victories: 7 };
    localStorage.setItem(k, JSON.stringify(data));
  });
  await p.reload();
  await p.tap("#play");
  await p.waitForSelector(".signal");
  await p.evaluate(() => document.fonts.ready);
  assert.match(await p.innerText(".signal small"), /2190/);
  assert.match(await p.innerText(".signal b"), /6 \/ 120/);
  for (const key of ["menu", "campaign", "chapter-1", "level-1"])
    await p.tap("[data-signal=" + key + "]");
  for (const [width, height] of sizes) {
    await p.setViewportSize({ width, height });
    await p.waitForTimeout(150);
    const metrics = await p.evaluate(() => {
      const rect = (q) => document.querySelector(q).getBoundingClientRect();
      const well = rect(".well"),
        nav = rect(".signal nav"),
        head = rect(".signal header"),
        tools = rect("#tools");
      const overlap = (a, b) =>
        Math.min(a.right, b.right) - Math.max(a.left, b.left) > 0.5 &&
        Math.min(a.bottom, b.bottom) - Math.max(a.top, b.top) > 0.5;
      const buttons = [
        ...document.querySelectorAll(".signal button:not([hidden])"),
      ].map((el) => el.getBoundingClientRect());
      return {
        width: innerWidth,
        height: innerHeight,
        cell: Math.min(well.width / 360, well.height / 408) * 60,
        clip: [well, head, nav, ...buttons].some(
          (r) =>
            r.x < -0.5 ||
            r.y < -0.5 ||
            r.bottom > innerHeight + 0.5 ||
            r.right > innerWidth + 0.5,
        ),
        tiny: buttons.some((r) => r.height < 44 || r.width < 44),
        overlap:
          [tools, head, nav].some((r) => overlap(r, well)) ||
          overlap(nav, head) ||
          overlap(tools, nav) ||
          overlap(tools, rect(".signal strong")) ||
          overlap(tools, rect(".signal h2")),
      };
    });
    results.push(metrics);
    if (
      metrics.clip ||
      metrics.overlap ||
      metrics.tiny ||
      [320, 667, 768, 800].includes(width)
    )
      await p.screenshot({
        path: out + "/" + engine.name() + "-" + width + ".png",
      });
    const {
        x,
        y,
        width: w,
        height: h,
      } = await p.locator(".well").boundingBox(),
      s = metrics.cell / 60;
    await p.touchscreen.tap(x + w / 2 - 60 * s, y + h / 2 + 60 * s);
    await p.waitForSelector("[data-signal=secondary]:enabled");
    await p.tap("[data-signal=secondary]");
    await p.waitForSelector("[data-signal=secondary]:disabled");
    await p.tap("[data-signal=use]");
  }
  assert.equal(await p.evaluate(() => window.mix?.state), "running");
  await p.keyboard.press("Enter");
  await p.waitForSelector("[data-signal=boost]:visible");
  await p.keyboard.press("Space");
  await p.waitForSelector(".linked");
  await p.tap("[data-signal=boost]");
  await p.waitForFunction(() =>
    document.querySelector(".signal b").textContent.includes("2 /"),
  );
  for (let n = 0; n < 3; n++) {
    await p.tap("#pause");
    await p.tap("#restart");
    await p.waitForSelector(".signal");
    assert.equal(await p.locator("canvas").count(), 1);
  }
  assert.match(await p.innerText(".signal b"), /2 \/ 120/);
  for (const key of ["menu", "campaign", "chapter-1", "level-1"])
    await p.tap("[data-signal=" + key + "]");
  const press = async (i) => {
    for (const value of [true, false]) {
      await p.evaluate(
        ([i, value]) => (window.pad.buttons[i].pressed = value),
        [i, value],
      );
      await p.waitForTimeout(100);
    }
  };
  await press(13);
  await press(0);
  await p.waitForFunction(() =>
    document.querySelector(".signal p").textContent.includes("plateados"),
  );
  await press(12);
  await press(0);
  await p.waitForSelector("[data-signal=boost]:visible");
  await p.evaluate(() => window.dispatchEvent(new Event("blur")));
  await p.waitForSelector("#resume");
  await p.tap("#resume");
  await p.waitForSelector(".linked");
  await p.tap("#pause");
  await p.tap("#exit");
  await p.waitForSelector("#profile");
  const audio = await p.evaluate(() => window.mix?.state ?? "unavailable");
  console.log(
    engine.name(),
    audio,
    results.length,
    Math.min(...results.map((r) => r.cell)),
    errors,
  );
  const bad = results.filter(
    (r) => r.clip || r.tiny || r.overlap || r.cell < 40,
  );
  await writeFile(
    out + "/" + engine.name() + ".json",
    JSON.stringify({ results, errors, audio }, null, 2),
  );
  assert.deepEqual(errors, []);
  assert.deepEqual(bad, []);
} finally {
  await b.close();
}
