import { build } from "esbuild";
import { chromium } from "playwright";
import fs from "node:fs/promises";
import assert from "node:assert/strict";
const dir = "arcade-results/mix/";
await fs.mkdir(dir, { recursive: true });
const b = await chromium.launch({ channel: "chromium" });
try {
  const p = await b.newPage();
  const source = await build({
    entryPoints: ["arcade/kit/sound.ts"],
    bundle: true,
    write: false,
    format: "iife",
    globalName: "Kit",
  });
  await p.addScriptTag({ content: source.outputFiles[0].text });
  const data = await p.evaluate(async () => {
    // Render music in isolation without accessing the microphone or speakers.
    window.AudioContext = class extends OfflineAudioContext {
      constructor() {
        super(1, 24000 * 7, 24000);
      }
      get state() {
        return "running";
      }
      resume() {
        return Promise.resolve();
      }
    };
    const results = [];
    for (const id of [
      "highway-outlaws",
      "honey-dash",
      "voxel-golf",
      "space-miner",
      "skate-rush",
      "last-stand",
    ]) {
      // Schedule against the offline clock in short blocks.
      const next = new Kit.Sound(0.48);
      next.unlock();
      next.play(id);
      const ctx = next.ctx;
      for (let i = 0; i < 68; i++)
        ctx.suspend(i / 10).then(() => {
          next.tick(i / 10);
          OfflineAudioContext.prototype.resume.call(ctx);
        });
      const buffer = await ctx.startRendering();
      const samples = buffer.getChannelData(0);
      let peak = 0,
        mean = 0;
      for (const s of samples) {
        peak = Math.max(peak, Math.abs(s));
        mean += s * s;
      }
      results.push({
        id,
        peak,
        rms: Math.sqrt(mean / samples.length),
        audio: Array.from(samples.slice(0, 24000 * 4), (s) =>
          Math.round(s * 32000),
        ),
      });
    }
    return results;
  });
  const bytes = [];
  for (const { id, peak, rms, audio } of data) {
    console.log(id, peak.toFixed(4), rms.toFixed(4));
    assert(peak > 0 && peak < 1);
    bytes.push(Buffer.from(Int16Array.from(audio).buffer));
  }
  await fs.writeFile(dir + "themes.pcm", Buffer.concat(bytes));
} finally {
  await b.close();
}
