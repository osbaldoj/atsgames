import { chromium } from "playwright";
import { readFile } from "node:fs/promises";
import sharp from "sharp";
import assert from "node:assert/strict";
const editions = JSON.parse(await readFile("arcade/editions.json"));
const origin = process.env.BASE || "http://127.0.0.1:8927";
const browser = await chromium.launch({ channel: "chromium" });
try {
  for (const id of process.argv.length > 2
    ? process.argv.slice(2)
    : editions.find((e) => e.games.includes("snake")).games) {
    const p = await browser.newPage({
      viewport: { width: 1280, height: 720 },
      serviceWorkers: "block",
    });
    p.setDefaultTimeout(4000);
    try {
      await p.goto(origin + "/games/" + id + "/?seed=1701");
      await p.click("#play");
      await p.waitForSelector(".quick-play");
      await p.evaluate(() => document.fonts.ready);
      const snapshot = () => p.evaluate(() => window.atsSnapshot());
      const key = async (...keys) => {
        for (const k of keys) {
          await p.keyboard.press(k);
          await p.waitForTimeout(50);
        }
      };
      const wait = (ms) => p.waitForTimeout(ms);
      const click = async (x, y) => {
        const [u, v, s] = (await snapshot()).area;
        await p.mouse.click(u + x * s, v + y * s);
      };
      const shot = async (i) => {
        assert.equal((await snapshot()).over, false, id + " ended early");
        const data = await p.screenshot();
        await sharp(data)
          .webp({ quality: 88 })
          .toFile("arcade/" + id + "/shot" + i + ".webp");
      };
      await shot(1);
      switch (id) {
        case "snake":
          await p.click("[data-go=modes]");
          await p.click('[data-go="mode:5"]');
          await key("ArrowRight");
          await wait(1090);
          await shot(2);
          await p.click("#pause");
          await p.click("#snakeHome");
          await p.click("[data-go=modes]");
          await p.click('[data-go="mode:6"]');
          await key("ArrowRight");
          await wait(1540);
          break;
        case "fusion-2048":
          for (let i = 0; i < 9; i++) {
            await key("ArrowLeft", "ArrowUp", "ArrowRight", "ArrowDown");
            if (i === 2) await shot(2);
          }
          break;
        case "minesweeper":
          await click(181, 205);
          await shot(2);
          await key("KeyX");
          await click(28, 52);
          await click(332, 52);
          break;
        case "block-puzzle":
          await click(61, 35);
          await click(180, 35);
          await shot(2);
          await click(54, 225);
          await click(250, 199);
          break;
        case "falling-blocks":
          await key(
            "ArrowLeft",
            "ArrowLeft",
            "ArrowLeft",
            "Space",
            "ArrowRight",
            "Space",
          );
          await shot(2);
          await key(
            "ArrowRight",
            "ArrowRight",
            "ArrowRight",
            "Space",
            "ArrowUp",
            "Space",
            "Space",
          );
          break;
        case "brick-breaker":
          await key("Space");
          await wait(900);
          await shot(2);
          await wait(565);
          break;
        case "gravity-flip":
          await key("Space");
          await wait(690);
          await shot(2);
          await wait(1370);
          await key("Space");
          await wait(480);
          break;
        case "orbit":
          await shotOrbit();
          break;
        case "bubble-shooter":
          await click(164, 70);
          await wait(490);
          await shot(2);
          await click(36, 95);
          await wait(555);
          await click(319, 140);
          await wait(545);
          break;
        case "asteroid-rush":
          await key("Space");
          await wait(880);
          await shot(2);
          await wait(1540);
          await click(245, 140);
          await wait(500);
          break;
        case "singularity":
          await click(235, 172);
          await wait(860);
          await shot(2);
          await click(138, 263);
          await wait(1040);
          break;
        default:
          await key("Space");
          await wait(940);
          await shot(2);
          await click(220, id === "space-invasion" ? 350 : 160);
          await wait(1350);
      }
      async function shotOrbit() {
        await p.waitForFunction(() => {
          const s = window.atsSnapshot();
          return (
            Math.abs(
              Math.atan2(Math.sin(s.angle + 0.72), Math.cos(s.angle + 0.72)),
            ) < 0.09
          );
        });
        await key("Space");
        await wait(290);
        await shot(2);
        await wait(920);
      }
      await shot(3);
      console.log(id, (await snapshot()).score);
    } catch (e) {
      console.error(id, e);
      process.exitCode = 1;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
