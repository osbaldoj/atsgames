// Local, real-time browser telemetry from a race in progress. No system audio input.
import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
const [engine = "chromium"] = process.argv.slice(2);
const browser = await { chromium, webkit }[engine].launch(
  engine === "chromium" ? { channel: "chromium" } : {},
);
const errors = [];
try {
  for (const [game, port] of [
    ["highway", 8811],
    ["drift", 8912],
    ["kart", 8915],
  ]) {
    const page = await browser.newPage({
      viewport: { width: 1366, height: 768 },
      hasTouch: true,
    });
    page.on("pageerror", (e) => errors.push(String(e)));
    page.setDefaultTimeout(22000);
    await page.addInitScript(() => {
      const make = AudioContext.prototype.createDynamicsCompressor;
      AudioContext.prototype.createDynamicsCompressor = function () {
        const node = make.call(this);
        const analyser = this.createAnalyser();
        node.connect(analyser);
        analyser.fftSize = 2048;
        window.probe = analyser;
        return node;
      };
      window.sample = async (frames) => {
        const samples = new Float32Array(2048),
          times = [];
        let peak = 0,
          square = 0,
          hot = 0,
          calls = 0;
        for (let frame = 0; frame < frames; frame++) {
          times.push(await new Promise(requestAnimationFrame));
          calls = Math.max(calls, window.atsSnapshot()?.calls || 0);
          window.probe.getFloatTimeDomainData(samples);
          for (const x of samples) {
            peak = Math.max(peak, Math.abs(x));
            square += x * x;
            if (Math.abs(x) >= 0.999) hot++;
          }
        }
        return {
          fps: +((1000 * (frames - 1)) / (times.at(-1) - times[0])).toFixed(1),
          calls,
          peak: +peak.toFixed(5),
          rms: +Math.sqrt(square / (frames * samples.length)).toFixed(5),
          hot,
        };
      };
    });
    await page.goto("http://127.0.0.1:" + port + "/games/?seed=1701");
    await page.click("#play");
    await page.waitForFunction(() => window.atsSnapshot?.());
    if (game !== "highway") {
      await page.click("#selectTrack");
      await page.click("#selectTrack");
      await page.click("#launch");
    }
    await page.keyboard.down("ArrowUp");
    if (game !== "highway")
      await page.waitForFunction(() => window.atsSnapshot().pos > 8);
    await page.keyboard.down("Space");
    if (game !== "highway") await page.keyboard.down("ArrowLeft");
    const a = await page.evaluate(() => window.sample(62));
    await page.keyboard.up("ArrowLeft");
    await page.keyboard.up("Space");
    const b = await page.evaluate(() => window.sample(52));
    await page.click("#audio");
    await page.waitForTimeout(170);
    const silent = await page.evaluate(() => window.sample(15));
    console.log(engine, game, { a, b, silent });
    assert(a.peak > 0 && b.peak > 0);
    assert.equal(a.hot + b.hot, 0);
    assert.equal(silent.peak, 0);
    await page.close();
  }
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await browser.close();
}
