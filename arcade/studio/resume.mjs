import { chromium, webkit } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const scenes = JSON.parse(await readFile("arcade/studio/scenes.json"));
const base = process.env.BASE ?? "http://127.0.0.1:8927";
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    const p = await b.newPage({
      hasTouch: true,
      isMobile: true,
      viewport: { width: 390, height: 844 },
      locale: "es-MX",
      serviceWorkers: "block",
    });
    const state = () => p.evaluate(() => window.atsSnapshot());
    for (const [id, actions] of Object.entries(scenes)) {
      if (
        !Object.hasOwn(
          JSON.parse(await readFile("arcade/checkpoints.json")),
          id,
        )
      )
        continue;
      await p.goto(base + "/games/" + id + "/");
      await p.tap("#play");
      await p.waitForSelector(".quick-play");
      const [x, y, s] = (await state()).area;
      for (const a of actions) {
        if (a?.tap) await p.tap(a.tap);
        else if (Array.isArray(a))
          await p.touchscreen.tap(x + a[0] * s, y + a[1] * s);
        await p.waitForTimeout(80);
        if ((await state()).turn >= 2) break;
      }
      const before = await state();
      assert(before.turn > 0, id);
      await p.reload();
      await p.tap("#play");
      await p.waitForSelector(".quick-play");
      const after = await state();
      for (const key of Object.keys(before))
        if (!["area", "time", "moves", "active"].includes(key))
          assert.deepEqual(after[key], before[key], id + " " + key);
      console.log(engine.name(), id, "reload OK", after.turn);
    }
  } finally {
    await b.close();
  }
}
