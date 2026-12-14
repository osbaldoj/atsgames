import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { writeFileSync, mkdirSync } from "node:fs";
import { center } from "../../arcade/last-signal/optics";
import { procedural } from "../../arcade/last-signal/generator";
import { link } from "../../arcade/last-signal/session";
const base = process.env.BASE || "http://127.0.0.1:8976";
const out = "artifacts/game-polish/last-signal/2.0/after";
mkdirSync(out, { recursive: true });
async function run() {
  for (const engine of [webkit, chromium]) {
    const b = await engine.launch(
      engine === webkit ? {} : { channel: "chromium" },
    );
    const metrics = [],
      errors: string[] = [];
    try {
      const p = await b.newPage({
        viewport: { width: 320, height: 568 },
        isMobile: true,
        hasTouch: true,
        locale: "es-MX",
        serviceWorkers: "block",
      });
      p.on("pageerror", (e) => errors.push(e.message));
      p.setDefaultTimeout(5000);
      for (const n of [5, 6, 7]) {
        const setup = { seed: 12345, size: n, difficulty: 5, theme: 11 };
        const puzzle = procedural(setup.seed, 5, n, 11);
        await p.goto(base + "/games/last-signal/" + link(setup));
        await p.tap("#play");
        await p.waitForSelector(".signal");
        await p.evaluate(() => document.fonts.ready);
        for (const [width, height] of [
          [320, 568],
          [375, 667],
          [390, 844],
          [667, 375],
          [800, 360],
          [844, 390],
          [768, 1024],
          [1024, 768],
        ]) {
          await p.setViewportSize({ width, height });
          await p.waitForTimeout(155);
          const area = (await p.locator(".well").boundingBox())!;
          const scale = Math.min(area.width / 360, area.height / 408);
          const cell = (300 * scale) / n;
          assert(cell > 30);
          const target = center(puzzle.nodes.at(-1)![0], n);
          await p.touchscreen.tap(
            area.x + area.width / 2 + (target.x - 180) * scale,
            area.y + area.height / 2 + (target.y - 204) * scale,
          );
          await p.waitForSelector("[data-signal=secondary]:enabled");
          await p.tap("[data-signal=secondary]");
          await p.waitForSelector("[data-signal=secondary]:disabled");
          if (width === 320 || height === 360) {
            await p.screenshot({
              path: out + "/" + engine.name() + "-" + width + "-" + n + ".png",
            });
            await p.tap("[data-signal=menu]");
            await p.tap("[data-signal=custom]");
            assert(await p.isHidden("#tools"));
            await p.tap("[data-signal=close]");
            assert(await p.isVisible("#tools"));
          }
          metrics.push({ width, height, n, cell });
        }
      }
      const perf = await p.evaluate(async () => {
        const times: number[] = [];
        for (let i = 0; i <= 120; i++)
          times.push(
            await new Promise<number>((r) => requestAnimationFrame(r)),
          );
        const frames = times
          .slice(1)
          .map((x, i) => x - times[i])
          .sort((a, b) => a - b);
        return {
          fps: 120000 / (times[120] - times[0]),
          p95: frames[113],
          max: frames[119],
          js: (
            performance.getEntriesByType(
              "resource",
            ) as PerformanceResourceTiming[]
          )
            .filter((e) => e.name.includes(".js"))
            .reduce((s, e) => s + e.decodedBodySize, 0),
        };
      });
      console.log(
        engine.name(),
        metrics.length,
        Math.min(...metrics.map((m) => m.cell)),
        perf,
        errors,
      );
      writeFileSync(
        out + "/" + engine.name() + "-sizes.json",
        JSON.stringify({ metrics, perf, errors }, null, 2),
      );
      assert.deepEqual(errors, []);
    } finally {
      await b.close();
    }
  }
}
run().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
