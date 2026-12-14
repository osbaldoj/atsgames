import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { mkdirSync, writeFileSync } from "node:fs";
import { campaign } from "../../arcade/last-signal/campaign";
import { total } from "../../arcade/last-signal/chapters";
import { center, compile, type Puzzle } from "../../arcade/last-signal/optics";
import { closest } from "../../arcade/last-signal/solver";
import { procedural } from "../../arcade/last-signal/generator";
import { dailySpec } from "../../arcade/last-signal/session";
import { today } from "../../arcade/kit/daily";
const base = process.env.BASE || "http://127.0.0.1:8976";
const url = base + "/games/last-signal/";
const out =
  "artifacts/game-polish/last-signal/2.0/" +
  (base.startsWith("https") ? "production" : "after");
mkdirSync(out, { recursive: true });
const phone = process.env.ENGINE === "webkit",
  full = !!process.env.FULL;
const engine = phone ? webkit : chromium;
const key = "ats.arcade.v1";
const screens = [0, 13, 26, 37, 43, 54, 65, 77, 87, 97, 108, 119];
const view = phone ? { width: 390, height: 844 } : { width: 1280, height: 720 };
async function qa() {
  const b = await engine.launch(phone ? {} : { channel: "chromium" });
  const errors: string[] = [];
  try {
    const p = await b.newPage({
      viewport: view,
      locale: phone ? "es-MX" : "en-US",
      isMobile: phone,
      hasTouch: phone,
      serviceWorkers: "block",
      recordVideo: process.env.VIDEO ? { dir: out, size: view } : undefined,
    });
    const name = phone ? "phone" : "desktop";
    const shot = async (tag: string) =>
      p.screenshot({ path: out + "/" + name + "-" + tag + ".png" });
    const wait = (ms: number) => p.waitForTimeout(ms);
    const btn = (id: string) => '[data-signal="' + id + '"]';
    const click = (id: string) => (phone ? p.tap(id) : p.click(id));
    const tap = (id: string) => click(btn(id));
    const save = () =>
      p.evaluate(
        (k) => JSON.parse(localStorage.getItem(k)!).games["last-signal"],
        key,
      );
    const start = async () => {
      await click("#play");
      await p.waitForSelector(".signal");
      await p.evaluate(() => document.fonts.ready);
      await wait(160);
    };
    const launch = async (query = "") => {
      await p.goto(url + query);
      await start();
    };
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url() + " " + r.status());
    });
    p.setDefaultTimeout(5700);
    async function solve(board: Puzzle, pace = 0, cut = 0) {
      const { x, y, width, height } = (await p.locator(".well").boundingBox())!;
      const s = Math.min(width / 360, height / 408);
      let { changes } = closest(board.solutions, board.initial);
      const cells = [];
      for (const [i, bit] of compile(board).bits) {
        if (!(bit & changes)) continue;
        cells.push(i);
        changes ^= bit;
      }
      for (const i of cells.slice(0, cells.length - cut)) {
        const loc = center(i, board.n),
          cx = x + width / 2 + (loc.x - 180) * s,
          cy = y + height / 2 + (loc.y - 204) * s;
        if (phone) await p.touchscreen.tap(cx, cy);
        else await p.mouse.click(cx, cy);
        if (pace) await wait(pace);
      }
    }
    await launch();
    await shot("early");
    const startTime = Date.now();
    let steps = 0;
    if (full) {
      for (let i = 0; i < total; i++) {
        const board = campaign(i);
        if (screens.includes(i)) {
          await wait(300);
          await shot("level-" + (i + 1));
        }
        await solve(board);
        steps += board.par;
        if (!(await p.locator(btn("boost")).count())) {
          await shot("problem-" + i);
          throw Error("unsolved " + (i + 1));
        }
        if (screens.includes(i)) {
          await wait(2260);
          await shot("result-" + (i + 1));
        } else await p.keyboard.press("Enter");
        if (i !== total - 1) {
          await p.waitForSelector(".linked");
          await p.keyboard.press("Enter");
          await p.waitForFunction(
            (n) =>
              document
                .querySelector(".signal b")
                ?.textContent?.includes(n + " /"),
            i + 2,
          );
        }
        if (i % 10 === 9) console.log(name, "level", i + 1, steps);
      }
      await p.waitForSelector("#exit");
      await shot("win");
      const data = await save();
      assert.equal(data.signalOpen, total);
      for (let i = 0; i < total; i++) assert.equal(data["star" + i], 3);
      const result = {
        steps,
        elapsedMs: Date.now() - startTime,
        score: await p.innerText("#panel"),
        stars: 360,
      };
      console.log(result);
      writeFileSync(
        out + "/" + name + "-campaign.json",
        JSON.stringify(result),
      );
      await launch();
      assert.match(await p.innerText(".signal b"), /120/);
    } else if (process.env.VIDEO) {
      await wait(950);
      await solve(campaign(0));
      await wait(2360);
      await tap("boost");
      await wait(450);
      await solve(campaign(1), 330);
      await wait(2250);
      await tap("menu");
      await tap("campaign");
      await shot("chapters");
      await wait(700);
      await tap("close");
      if (!base.startsWith("https")) {
        await p.addInitScript((k) => {
          const d = JSON.parse(localStorage.getItem(k)!);
          d.games["last-signal"].signalOpen = 120;
          localStorage.setItem(k, JSON.stringify(d));
        }, key);
        await launch();
        for (const i of [43, 54, 65, 87, 97, 108, 119]) {
          await tap("menu");
          await tap("campaign");
          await tap("chapter-" + (Math.floor(i / 10) + 1));
          await tap("level-" + (i + 1));
          await wait(600);
          await shot("level-" + (i + 1));
          await solve(campaign(i), 260);
          await wait(2000);
          await p.waitForSelector(".linked");
          await shot("result-" + (i + 1));
        }
      }
    } else {
      await tap("hint");
      await shot("hint");
      await tap("hint");
      await tap("hint");
      await tap("boost");
      await p.waitForSelector(".linked");
      await tap("boost");
      assert.equal((await save()).hints0, 3);
      await launch();
      assert.match(await p.innerText(".signal b"), /2 \/ 120/);
    }
    if (!process.env.VIDEO) {
      await tap("menu");
      await shot("modes");
      await tap("campaign");
      await shot("chapters");
      await tap("chapter-1");
      await shot("levels");
      await tap("level-1");
      await tap("menu");
      await tap("infinite");
      await p.selectOption(".signal-sheet select", { index: 5 });
      await tap("stream");
      await tap("hint");
      await tap("hint");
      await tap("hint");
      const stream = await save();
      assert.equal(stream.streamTurns, 1);
      await launch();
      await tap("menu");
      await tap("infinite");
      await tap("stream");
      assert.equal((await save()).streamMask, stream.streamMask);
      for (let i = 0; i < 10 && !(await p.locator(btn("boost")).count()); i++) {
        await tap("hint");
        await tap("hint");
        await tap("hint");
      }
      await tap("boost");
      await p.waitForSelector(".linked");
      await tap("boost");
      assert.equal((await save()).stream, 1);
      await tap("menu");
      await tap("infinite");
      await tap("history-0");
      await shot("history");
      await tap("menu");
      await tap("zen");
      await p.waitForSelector(".calm");
      await shot("zen");
      await tap("menu");
      await tap("perfect");
      await shot("perfect");
      await tap("menu");
      await tap("attack");
      await tap("time-120");
      await wait(1200);
      await shot("attack");
      await click("#pause");
      await click("#restart");
      await p.waitForSelector(".signal");
      assert.match(await p.innerText(".signal b"), /1[12]\d s/);
      await tap("menu");
      await p.keyboard.press("ArrowLeft");
      await p.keyboard.press("Escape");
      await p.waitForSelector(".signal-sheet", { state: "detached" });
      assert(!(await p.locator("#resume").count()));
      await tap("menu");
      await tap("custom");
      await p.fill(".signal-sheet input", "12345");
      const select = p.locator(".signal-sheet select");
      for (const [i, k] of [2, 5, 11].entries())
        await select.nth(i).selectOption({ index: k });
      await shot("configure");
      await tap("generate");
      await wait(320);
      await shot("custom");
      await solve(procedural(12345, 5, 7, 11));
      await p.waitForSelector(".linked");
      await launch("?signal=1.12345.7.5.11");
      await solve(procedural(12345, 5, 7, 11));
      await p.waitForSelector(".linked");
      await tap("menu");
      await tap("daily");
      await start();
      const d = dailySpec(today());
      await shot("daily");
      await solve(procedural(d.seed, d.difficulty, d.size, d.theme));
      await p.waitForSelector("#challenge");
      await shot("daily-complete");
      assert.match(await p.innerText("#panel"), /80 XP/);
      await click("#exit");
      await p.waitForSelector("#profile");
    }
    console.log(name, "errors", errors);
    assert.deepEqual(errors, []);
    await p.close();
    if (p.video()) {
      await p.video()!.saveAs(out + "/" + name + ".webm");
      await p.video()!.delete();
    }
  } catch (e) {
    for (const page of b.contexts().flatMap((c) => c.pages()))
      await page
        .screenshot({ path: out + "/" + engine.name() + "-failure.png" })
        .catch(() => {});
    console.error(errors);
    throw e;
  } finally {
    await b.close();
  }
}
qa().catch((e) => {
  console.error(e);
  process.exitCode = 1;
});
