import { chromium } from "playwright";
import sharp from "sharp";
import assert from "node:assert/strict";
import { readFile } from "node:fs/promises";
const recipes = {
  ...JSON.parse(await readFile("arcade/quick/scenes.json")),
  ...JSON.parse(await readFile("arcade/studio/scenes.json")),
};
const browser = await chromium.launch({ channel: "chromium" });
const base = process.env.BASE ?? "http://127.0.0.1:8927";
const ids =
  process.argv.length > 2 ? process.argv.slice(2) : Object.keys(recipes);
try {
  for (const id of ids) {
    const p = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(5000);
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    try {
      await p.goto(base + "/games/" + id + "/?seed=1701");
      await p.click("#play");
      await p.waitForSelector(".quick-play");
      await p.evaluate(() => document.fonts.ready);
      const snapshot = () => p.evaluate(() => window.atsSnapshot());
      const [x, y, s] = (await snapshot()).area;
      const shot = async (n) => {
        const snapshotData = await snapshot();
        assert(
          snapshotData && !snapshotData.over,
          id + " ended before frame " + n,
        );
        const data = await p.screenshot();
        await sharp(data)
          .webp({ quality: 87 })
          .toFile("arcade/" + id + "/shot" + n + ".webp");
      };
      await shot(1);
      const actions = recipes[id];
      for (const [i, a] of actions.entries()) {
        if (typeof a === "number") await p.waitForTimeout(a);
        else if (a.tap) await p.click(a.tap);
        else if (typeof a === "string") await p.keyboard.press(a);
        else {
          await p.mouse.move(x + s * a[0], y + s * a[1]);
          await p.mouse.down();
          if (a.length === 4)
            await p.mouse.move(x + s * a[2], y + s * a[3], { steps: 6 });
          await p.mouse.up();
        }
        await p.waitForTimeout(55);
        if (i === Math.ceil(actions.length / 2) - 1) await shot(2);
      }
      await shot(3);
      // Dedicated posters use their own aspect ratio, outside the Quick Play canvas.
      if ((await snapshot()).customPoster) {
        assert((await snapshot()).moves > 0);
        assert.deepEqual(errors, []);
        console.log(id, "screenshots updated, keeping dedicated cover");
        continue;
      }
      const cover = await p.evaluate(
        ({ x, y, s }) => {
          const view = document.querySelector("canvas");
          const d = view.width / view.clientWidth;
          const hue = document
            .querySelector(".quick-play")
            .style.getPropertyValue("--ink");
          const poster = document.createElement("canvas");
          poster.width = 1440;
          poster.height = 600;
          const c = poster.getContext("2d");
          c.fillStyle = "#0a1122";
          c.fillRect(0, 0, 1440, 600);
          const light = c.createRadialGradient(910, 220, 0, 910, 220, 880);
          light.addColorStop(0, hue + "dd");
          light.addColorStop(1, hue + "00");
          c.fillStyle = light;
          c.fillRect(0, 0, 1440, 600);
          for (let i = 0; i < 90; i++) {
            c.fillStyle = i % 3 ? "#ffffff30" : hue + "49";
            c.beginPath();
            c.ellipse(
              (i * 379) % 1440,
              (i * 137) % 600,
              i % 4 ? 3 : 52,
              2,
              -0.18,
              0,
              Math.PI * 2,
            );
            c.fill();
          }
          const frame = (X, Y, scale, angle, alpha) => {
            c.save();
            c.translate(X, Y);
            c.rotate(angle);
            c.scale(scale, scale);
            c.globalAlpha = alpha;
            c.shadowColor = "#0009";
            c.shadowBlur = 40;
            c.shadowOffsetY = 18;
            c.fillStyle = "#0d1425";
            c.beginPath();
            c.roundRect(-180, -204, 360, 408, 18);
            c.fill();
            c.shadowBlur = 0;
            c.shadowOffsetY = 0;
            c.strokeStyle = hue;
            c.lineWidth = 3;
            c.stroke();
            c.clip();
            c.drawImage(
              view,
              x * d,
              y * d,
              360 * s * d,
              408 * s * d,
              -180,
              -204,
              360,
              408,
            );
            c.restore();
          };
          frame(230, 348, 1.4, -0.23, 0.22);
          frame(1490, 226, 1.2, -0.15, 0.32);
          frame(940, 300, 1.47, -0.13, 1);
          return poster.toDataURL();
        },
        { x, y, s },
      );
      await sharp(Buffer.from(cover.split(",")[1], "base64"))
        .webp({ quality: 91 })
        .toFile("arcade/" + id + "/cover.webp");
      const result = await snapshot();
      assert(
        result.moves > 0 || (result.active && !("turn" in result)),
        "Verify input for " + id,
      );
      assert.deepEqual(errors, []);
      console.log(id, result.score, result.moves, result.status);
    } catch (e) {
      console.log(id, errors, e);
      process.exitCode = 1;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
