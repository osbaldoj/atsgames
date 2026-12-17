import { build } from "esbuild";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";

const source = await build({
  entryPoints: ["arcade/kit/sound.ts"],
  bundle: true,
  write: false,
  format: "iife",
  globalName: "Kit",
});

async function render(page) {
  await page.addScriptTag({ content: source.outputFiles[0].text });
  const peaks = await page.evaluate(async () => {
    // Render effects and the silent tail without using a microphone or speakers.
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(1, 24000, 24000);
      }
      resume() {
        return Promise.resolve();
      }
    };
    const peak = (samples) =>
      samples.reduce((m, s) => Math.max(m, Math.abs(s)), 0);
    const levels = [];
    for (const mode of ["idle", "tone", "noise", "muted", "disabled"]) {
      const sound = new Kit.Sound(0.48);
      sound.unlock();
      if (mode === "muted") sound.set(0);
      if (mode === "disabled") sound.set(0.48, 0);
      if (mode === "noise") sound.noise();
      else if (mode !== "idle") sound.tone(440, 660);
      const samples = (await sound.ctx.startRendering()).getChannelData(0);
      levels.push([mode, peak(samples), peak(samples.subarray(12000))]);
    }
    return levels;
  });
  for (const [mode, peak, tail] of peaks) {
    if (mode === "tone" || mode === "noise") assert(peak > 0 && peak < 1, mode);
    else assert.equal(peak, 0, mode);
    assert.equal(tail, 0, mode);
  }
}

// Exercise a real game with the previous music controls saved at maximum.
async function checkGame(page, base) {
  await page.addInitScript(() => {
    localStorage.setItem(
      "ats.arcade.v1",
      JSON.stringify({
        version: 2,
        volume: 0.6,
        sfx: 0.7,
        music: 1,
        options: { "number-grid": { music: true, sensitivity: 1.12 } },
      }),
    );
    window.sources = 0;
    for (const type of [OscillatorNode, AudioBufferSourceNode]) {
      const start = type.prototype.start;
      type.prototype.start = function (...args) {
        window.sources++;
        return start.apply(this, args);
      };
    }
  });
  const count = () => page.evaluate(() => window.sources);
  await page.goto(base + "/games/number-grid/");
  await page.click("#settings");
  assert.equal(await page.locator("#music").count(), 0);
  assert.equal(await page.inputValue("#sfx"), "70");
  await page.click("#close");
  await page.click("#game-options");
  assert.equal(await page.locator("#game-music").count(), 0);
  assert.equal(await page.inputValue("#sense"), "112");
  await page.click("#close");
  await page.click("#play");
  await page.click("#sdk-level-1");
  const move = page.locator("#hint");
  await move.waitFor();
  await page.waitForTimeout(1500);
  assert.equal(await count(), 0, "idle board");
  await move.click();
  const heard = await count();
  assert(heard > 0, "move sound");
  await page.click("#audio");
  await move.click();
  assert.equal(await count(), heard, "mute");
  await page.click("#audio");
  await page.click("#pause");
  await page.click("#resume");
  await page.waitForTimeout(1500);
  assert.equal(await count(), heard, "resume");
  await move.click();
  assert((await count()) > heard, "move after resume");
}

for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    const page = await browser.newPage({ serviceWorkers: "block" });
    page.setDefaultTimeout(8000);
    await render(page);
    console.log(engine.name(), "idle silence, effects and mute passed");
    if (process.env.BASE) {
      await checkGame(page, process.env.BASE);
      console.log(
        engine.name(),
        "saved settings, idle board, move, mute and resume passed",
      );
    }
  } finally {
    await browser.close();
  }
}
