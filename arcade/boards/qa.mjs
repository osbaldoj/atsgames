import { chromium, webkit, firefox } from "playwright";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
import { newBoard, games } from "./registry.ts";
import { decide } from "./search/index.ts";
import { decide as dice } from "./backgammon/index.ts";
const base = (process.env.BASE || "http://127.0.0.1:8901") + "/games/";
const engine = { chromium, webkit, firefox }[process.env.ENGINE || "chromium"];
const manifest = JSON.parse(readFileSync("arcade/boards/manifest.json"));
const dir = "arcade-results/boards/qa";
mkdirSync(dir, { recursive: true });
const browser = await engine.launch(
  engine === chromium ? { channel: "chromium" } : { timeout: 18000 },
);
const type = engine.name(),
  mobile = type === "webkit";
try {
  for (const id of process.env.ONLY?.split(",") ?? Object.keys(manifest)) {
    const p = await browser.newPage({
      locale: mobile ? "es-MX" : "en-US",
      viewport: mobile
        ? { width: 390, height: 844 }
        : { width: 1366, height: 768 },
      isMobile: mobile,
      hasTouch: mobile,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.setDefaultTimeout(9000);
    const shot = (tag) =>
      p.screenshot({
        path: dir + "/" + id + "-" + type + "-" + tag + ".jpg",
        quality: 84,
      });
    const click = (sel) => (mobile ? p.tap(sel) : p.click(sel));
    const move = (n) => click('[data-move="' + n + '"]');
    const wait = async () => {
      await p.waitForSelector(".surface:not(.thinking)", { timeout: 16000 });
      await p.waitForTimeout(80);
    };
    const key = "ats.board.2." + id;
    const save = () =>
      p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key);
    try {
      await p.goto(base + id + "/");
      await click("#play");
      await p.waitForSelector("#launch");
      assert.equal(
        await p.locator("[data-rival]").count(),
        manifest[id].levels.length,
      );
      if (id === "chess") {
        await shot("start");
        await click('[data-rival="5"]');
        assert.equal(
          await p.getAttribute('[data-rival="5"]', "aria-pressed"),
          "true",
        );
        await p.selectOption("[name=time]", "5");
      }
      await click("#launch");
      await wait();
      let data = await save();
      for (
        let k = 0;
        k < 7 &&
        !(
          (await p.locator("[data-engine]").count()) &&
          (await p.locator("#undo:enabled").count())
        );
        k++
      ) {
        const s = newBoard(id)(data.seed);
        for (const line of data.turns)
          for (const v of line) games[id].play(s, v, (a) => a);
        const taps =
          id === "chess"
            ? [52, 36]
            : id === "backgammon"
              ? dice(s, 1, 4, 300).moves
              : decide(id, s, 1, 4, 300).moves;
        const before = data.turns.length;
        for (const v of taps) await move(v);
        await wait();
        data = await save();
        assert(data.turns.length > before, id + " stalled");
      }
      if (id === "chess") {
        assert.equal(
          await p.locator(".board-stage").getAttribute("data-engine"),
          "Stockfish 19 Lite",
        );
        assert(data.remaining[0] > 300000 && data.remaining[1] < 305000);
      }
      assert(await p.locator("[data-engine]").count());
      await shot("match");
      await p.reload();
      await click("#play");
      await wait();
      assert.deepEqual((await save()).turns, data.turns);
      await click("#undo");
      await wait();
      assert((await save()).turns.length < data.turns.length);
      await click("#redo");
      await wait();
      assert.deepEqual((await save()).turns, data.turns);
      await click("#more");
      await click(".board-pop [data-action=resign]");
      await click("[data-action=confirm]");
      await p.waitForSelector(".board-pop #restart");
      await click("[data-action=review]");
      await click("#prev");
      if (id === "chess") {
        await click("#scan");
        await p.waitForSelector("#graph button");
        await click("#fork");
        await p.waitForSelector("#suggest");
        await click("#suggest");
        await p.waitForSelector(".suggested");
        await click("#more");
        await click("[data-action=menu]");
        await click("[data-start=puzzles]");
        await p.waitForSelector(".study-grid");
        await shot("puzzles");
        await p.reload();
        await click("#play");
        await click('[data-rival="6"]');
        await p.selectOption("[name=side]", "-1");
        await click("#launch");
        await wait();
        assert.equal(
          await p.locator(".board-stage").getAttribute("data-engine"),
          "Stockfish 19 Lite",
        );
        await p.reload();
        await p.waitForSelector("#play");
        await p.evaluate((k) => {
          const d = JSON.parse(localStorage.getItem(k));
          d.options.minutes = 1;
          d.remaining = [58000, 650];
          localStorage.setItem(k, JSON.stringify(d));
        }, key);
        await p.reload();
        await click("#play");
        await p.waitForSelector(".board-pop #restart");
        await shot("timeout");
      }
      assert.deepEqual(errors, []);
      console.log(type, id, "pass", data.turns.length);
    } catch (e) {
      await shot("failure");
      console.error(
        id,
        errors,
        (await p.locator("body").innerText()).slice(-350),
      );
      throw e;
    } finally {
      await p.close();
    }
  }
} finally {
  await browser.close();
}
