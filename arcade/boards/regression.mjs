import { createServer } from "node:http";
import { chromium, webkit } from "playwright";
import { boardTasks, today } from "../kit/daily.ts";
import { readFileSync, mkdirSync } from "node:fs";
import assert from "node:assert/strict";
const base = (process.env.BASE || "http://127.0.0.1:8901") + "/games/";
const out = "arcade-results/boards/checks/";
mkdirSync(out, { recursive: true });
for (const engine of [chromium, webkit]) {
  const browser = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  const name = engine.name();
  // A loopback origin lets us disconnect the server without WebKit's
  // browser-wide offline toggle, which can block cached navigations too.
  let disconnected = false,
    origin = base;
  const server = createServer(async (req, res) => {
    if (disconnected) return res.destroy();
    try {
      const target = new URL(req.url, base);
      if (
        target.origin !== new URL(base).origin ||
        !target.pathname.startsWith("/games/")
      )
        return res.writeHead(404).end();
      const response = await fetch(target);
      const headers = {};
      for (const k of [
        "content-type",
        "content-security-policy",
        "cache-control",
      ])
        if (response.headers.has(k)) headers[k] = response.headers.get(k);
      res.writeHead(response.status, headers);
      res.end(Buffer.from(await response.arrayBuffer()));
    } catch {
      res.destroy();
    }
  });
  if (engine === webkit) {
    await new Promise((resolve) => server.listen(0, "127.0.0.1", resolve));
    origin = "http://127.0.0.1:" + server.address().port + "/games/";
  }
  try {
    const page = await browser.newPage({
      hasTouch: true,
      viewport: { width: 1024, height: 768 },
      locale: "en-US",
    });
    const errors = [];
    page.on("pageerror", (e) => errors.push(e.message));
    page.setDefaultTimeout(16000);
    const cell = (n) => page.locator('[data-move="' + n + '"]');
    const open = async (id) => {
      await page.goto(base + id + "/");
      await page.click("#play");
      await page.waitForSelector(".board-room");
    };
    const count = () => page.innerText(".readout small");
    const drag = async (from, to) => {
      const r = await cell(from).boundingBox(),
        d =
          to === null
            ? { x: 10, y: 430, width: 0, height: 0 }
            : await cell(to).boundingBox();
      await page.mouse.move(r.x + r.width / 2, r.y + r.height / 2);
      await page.mouse.down();
      await page.mouse.move(d.x + d.width / 2, d.y + d.height / 2, {
        steps: 8,
      });
      await page.mouse.up();
    };
    for (const [id, from, to, valid] of [
      ["three-in-row", 0, 4],
      ["go", 0, 40],
      ["dots", 1, 3],
      ["oware", 2, 3],
      ["draughts", 40, 33, true],
      ["chess", 52, 36, true],
    ]) {
      await open(id);
      await page.click("[data-mode-choice=local]");
      if (valid) {
        await page.click("summary");
        await page.check("[name=rotate]");
      }
      await page.click("#launch");
      await drag(from, null);
      assert.equal(await count(), "Moves 0", id + " cancel");
      await drag(from, to);
      assert.equal(await count(), "Moves " + Number(!!valid), id + " drag");
      if (valid) {
        assert(await page.locator(".surface.flip").count());
        await page.click("#flip");
        assert(!(await page.locator(".surface.flip").count()));
      }
    }
    console.log(
      name,
      "drag cancellation, human moves, manual and automatic rotation passed",
    );
    const task = boardTasks().find((t) => t.id === "three-in-row");
    const route = ".board-games a[href*='three-in-row']";
    await page.goto(base + "daily/");
    await page.click(route);
    await page.click("#play");
    const gameKey = "ats.board.2." + task.id;
    const read = (k) =>
      page.evaluate((k) => JSON.parse(localStorage.getItem(k)), k);
    const other = await read(gameKey);
    const line = JSON.parse(
      readFileSync(
        "arcade-results/boards/daily-" + task.id + "-" + task.seed + ".json",
      ),
    );
    for (let i = 0; i < line.length; i += 2) {
      await page.waitForSelector(".surface:not(.thinking)");
      await cell(line[i][0]).tap();
    }
    await page.waitForSelector(".board-pop #restart");
    assert.match(await page.innerText(".board-pop"), /You win/);
    assert.deepEqual(await read(gameKey), other);
    assert.equal(await read(gameKey + ".daily"), null);
    const p = await read("ats.arcade.v1");
    assert(p.completed.includes(task.id) && p.challengeDay === today());
    await page.click("[data-action=share-daily]");
    assert((await page.inputValue("textarea")).includes("?daily=" + today()));
    await page.goto(base + "daily/");
    assert.match(await page.innerText(route), /✓/);
    console.log(name, "Daily win, XP, separate save, share, completion passed");
    const cpu = await browser.newPage({
      viewport: { width: 390, height: 844 },
      locale: "en-US",
      hasTouch: true,
    });
    cpu.setDefaultTimeout(30000);
    cpu.on("pageerror", (e) => errors.push(e.message));
    await cpu.goto(origin + "chess/");
    await cpu.evaluate(() => navigator.serviceWorker.ready.then(() => true));
    await cpu.waitForSelector("#offline:enabled");
    await cpu.click("#offline");
    await cpu.waitForFunction(() =>
      document.querySelector("#offline")?.innerText.includes("Remove"),
    );
    await cpu.waitForFunction(() => !!navigator.serviceWorker.controller);
    if (engine === chromium) await cpu.context().setOffline(true);
    else disconnected = true;
    await cpu.reload({ waitUntil: "domcontentloaded" });

    await cpu.tap("#play");
    await cpu.tap("[data-rival='6']");
    await cpu.selectOption("[name=side]", "-1");
    await cpu.tap("#launch");
    await cpu.waitForSelector(
      '[data-engine="Stockfish 19 Lite"] .surface:not(.thinking)',
    );
    await cpu.screenshot({ path: out + name + "-offline.jpg" });
    console.log(name, "offline including Stockfish passed");
    disconnected = false;
    await cpu.context().setOffline(false);
    await cpu.tap("#more");
    await cpu.tap("[data-action=menu]");
    await cpu.tap("[data-start=import]");
    await cpu.fill("textarea", "1. e4 e5 2. Nf3 Nc6 *");
    await cpu.tap("[data-action=read]");
    await cpu.waitForSelector("#fork");
    await cpu.tap("#prev");
    await cpu.tap("#fork");
    await cpu.tap("#more");
    await cpu.tap("[data-action=share]");
    await cpu.tap("[data-action=fen]");
    assert.match(await cpu.inputValue("textarea"), / b KQkq /);
    assert.deepEqual(errors, []);
    console.log(name, "PGN import, previous move and FEN passed");
  } finally {
    server.close();
    await browser.close();
  }
}
