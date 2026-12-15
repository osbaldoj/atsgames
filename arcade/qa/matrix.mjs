import { chromium, webkit, firefox } from "playwright";
import { mkdir, writeFile } from "node:fs/promises";
import sharp from "sharp";
import assert from "node:assert/strict";
const engine = { chromium, webkit, firefox }[process.env.ENGINE || "chromium"];
const root = process.env.BASE || "http://localhost:8792";
const dir =
  process.env.MATRIX_DIR ||
  "arcade-results/" + (process.env.BASE ? "live-" : "matrix-") + engine.name();
await mkdir(dir, { recursive: true });
const b = await engine.launch(
  engine === chromium ? { channel: "chromium" } : { timeout: 30000 },
);
const sizes = [
  [375, 667],
  [390, 844],
  [428, 926],
  [844, 390],
  [926, 428],
  [768, 1024],
  [1024, 768],
  [1366, 768],
  [1920, 1080],
  [2560, 1440],
];
const results = [],
  errors = [];
try {
  const p = await b.newPage({
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: engine !== firefox,
    locale: "es-MX",
  });
  p.setDefaultTimeout(11000);
  p.on("pageerror", (e) => errors.push(String(e)));
  p.on("console", (e) => {
    if (e.type() === "error") errors.push(e.text().slice(0, 150));
  });
  p.on("response", (r) => {
    if (r.status() >= 400) errors.push(r.url());
  });
  await p.addInitScript(() => {
    const connect = AudioNode.prototype.connect;
    AudioNode.prototype.connect = function (...args) {
      if (args[0] instanceof AudioDestinationNode) {
        const source = this,
          analyser = (window.meter = source.context.createAnalyser());
        analyser.fftSize = 1024;
        connect.call(source, analyser);
      }
      return connect.apply(this, args);
    };
  });
  await p.goto(root + "/games/");
  const listing = await p.evaluate(() =>
    JSON.parse(document.body.dataset.games),
  );
  const take = async (name) => {
    if (engine !== chromium) return;
    const shot = await p.screenshot();
    await sharp(shot)
      .resize({ width: Math.min(780, p.viewportSize().width) })
      .jpeg({ quality: 86 })
      .toFile(dir + "/" + name + ".jpg");
  };
  const metrics =
    engine === chromium ? await p.context().newCDPSession(p) : null;
  if (metrics) await metrics.send("Performance.enable");
  for (const game of listing) {
    if (process.env.ONLY && !process.env.ONLY.split(",").includes(game.id))
      continue;
    await p.setViewportSize({ width: 390, height: 844 });
    await p.goto(root + "/games/" + game.id + "/");
    await p.waitForSelector("#play");
    await p.evaluate(() => document.fonts.ready);
    await p.locator(".hero img").evaluate((im) => im.decode());
    await take(game.id + "-page");
    const start = Date.now();
    await p.tap("#play");
    await p.waitForSelector(game.readySelector);
    const ms = Date.now() - start;
    const launch = p
      .locator("#launch:visible,#gs-begin:visible,#sk-start:visible")
      .first();
    if (await launch.count()) await launch.tap();
    await p.waitForTimeout(190);
    // For games that stay silent until input, sample a real effect on demand.
    if (game.playPath) {
      const hit = await p.locator(game.readySelector).first().boundingBox();
      await p.touchscreen.tap(hit.x + hit.width / 2, hit.y + hit.height / 2);
    } else if (process.env.AUDIO_KEY) await p.keyboard.press(process.env.AUDIO_KEY);
    const audio = await p.evaluate(async () => {
      const a = window.meter,
        d = new Float32Array(a.fftSize);
      let peak = 0;
      for (let i = 0; i < 15; i++) {
        await new Promise(requestAnimationFrame);
        a.getFloatTimeDomainData(d);
        for (const n of d) peak = Math.max(peak, Math.abs(n));
      }
      return Math.round(peak * 10000) / 10000;
    });
    const frame = await p.evaluate(async () => {
      const times = [];
      for (let j = 0; j <= 30; j++)
        times.push(await new Promise(requestAnimationFrame));
      const gaps = times
        .slice(1)
        .map((v, i) => v - times[i])
        .sort((a, b) => a - b);
      return {
        fps: Math.round(30000 / (times.at(-1) - times[0])),
        p95ms: Math.round(gaps[28] * 10) / 10,
      };
    });
    const heap = metrics
      ? (await metrics.send("Performance.getMetrics")).metrics.find(
          (x) => x.name === "JSHeapUsedSize",
        )?.value
      : undefined;
    const layout = [];
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await p.waitForTimeout(80);
      const clipped = await p.evaluate(() => {
        const rect = document.querySelector("canvas").getBoundingClientRect();
        if (
          Math.abs(rect.width - innerWidth) > 2 ||
          Math.abs(rect.height - innerHeight) > 2
        )
          return ["canvas"];
        return [...document.querySelectorAll("#tools button,#hud button")]
          .filter((b) => {
            const r = b.getBoundingClientRect();
            return (
              r.height > 0 &&
              (r.left < -1 ||
                r.right > innerWidth + 1 ||
                r.top < -1 ||
                r.bottom > innerHeight + 1)
            );
          })
          .map((el) => el.id || el.innerText.slice(0, 20));
      });
      if (clipped.length) layout.push({ width, height, clipped });
      if (width === 390 || width === 844 || width === 1366)
        await take(game.id + "-" + width);
    }
    const gameOver = await p.locator("#exit").isVisible();
    if (game.playPath) {
      await p.focus("#lock");
      await p.keyboard.press("Enter");
    } else if (!gameOver) await p.tap("#pause");
    await p.waitForTimeout(170);
    const muted = await p.evaluate(
      () => window.meter.context.state === "suspended",
    );
    await p.tap("#exit");
    await p.waitForSelector("#search");
    const result = {
      id: game.id,
      ms,
      heap,
      ...frame,
      audio,
      muted,
      layout,
      gameOver,
    };
    console.log(JSON.stringify(result));
    results.push(result);
  }
} finally {
  await b.close();
  await writeFile(
    dir + "/results.json",
    JSON.stringify({ sizes, results, errors }, null, 2),
  );
}
assert.deepEqual(errors, []);
assert(
  results.every(
    (g) => g.muted && g.audio > 0 && g.audio < 1 && g.layout.length === 0,
  ),
);
