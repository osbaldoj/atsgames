import { chromium, webkit } from "playwright";
import { readFile } from "node:fs/promises";
import assert from "node:assert/strict";
const ids =
  process.argv.length > 2
    ? process.argv.slice(2)
    : JSON.parse(await readFile("arcade/editions.json"))
        .find((e) => e.games.includes("snake"))
        .games.concat(
          Object.keys(JSON.parse(await readFile("arcade/quick/scenes.json"))),
          Object.keys(JSON.parse(await readFile("arcade/studio/scenes.json"))),
        );
const base = process.env.BASE ?? "http://127.0.0.1:8930";
const offline = process.env.OFFLINE === "1";
for (const engine of offline ? [chromium] : [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    const p = await b.newPage({
      locale: offline ? "en-US" : "es-MX",
      viewport: { width: 390, height: 844 },
      isMobile: true,
      hasTouch: true,
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(String(e)));
    p.setDefaultTimeout(8500);
    await p.goto(base + "/games/");
    await p.waitForSelector("#profile");
    const games = await p.evaluate(() =>
      JSON.parse(document.body.dataset.games),
    );
    for (const id of ids) {
      const game = games.find((x) => x.id === id);
      assert(game?.hubs.length, id);
      if (game.pace === "short")
        assert(game.hubs.includes("quick-games") && game.seeded, id);
      assert.equal(game.shots.length, 3);
      assert(game.offline);
      await p.goto(base + "/games/" + id + "/");
      if (offline) {
        await p.click("#offline");
        await p.waitForFunction(() =>
          document.querySelector("#offline")?.textContent.includes("Remove"),
        );
        await p.context().setOffline(true);
        await p.reload();
      }
      await p.tap("#play");
      await p.waitForSelector(".quick-play");
      await p.evaluate(() => document.fonts.ready);
      for (const [width, height] of [
        [390, 844],
        [667, 375],
        [320, 568],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(100);
        const layout = await p.evaluate(() => {
          const rect = (s) => document.querySelector(s).getBoundingClientRect();
          const controls = [...document.querySelectorAll(".quick-play button")]
            .filter((e) => e.offsetWidth)
            .map((e) => e.getBoundingClientRect());
          const game = rect(".well"),
            tools = rect("#tools");
          return {
            usable: game.width > 200 && game.height > 190,
            buttons: controls.every(
              (r) =>
                r.height >= 44 &&
                r.width >= 44 &&
                r.x >= 0 &&
                r.right <= innerWidth + 1 &&
                r.bottom <= innerHeight + 1,
            ),
            clear:
              tools.right <= game.x ||
              tools.left >= game.right ||
              tools.bottom <= game.top,
          };
        });
        assert(
          Object.values(layout).every(Boolean),
          [engine.name(), id, width, JSON.stringify(layout)].join(" "),
        );
      }
      const keys = p.locator(".quick-play button");
      if (id === "snake") {
        await p.tap("[data-go=modes]");
        await p.tap('[data-go="mode:1"]');
        await p.tap("[data-go=play]");
        await p.tap("[data-act=right]");
      } else if (id === "tiny-airport") await p.tap('[data-air="flight:0"]');
      else if (id === "railway-manager") await p.tap('[data-rail="west"]');
      else if (await keys.count()) await keys.last().tap();
      if (id === "snake") {
        await p.waitForFunction(
          () =>
            document.querySelector(".snScore strong")?.textContent === "00010",
        );
        await p.tap("#pause");
        await p.tap("#snakeHome");
        assert.match(await p.innerText("[data-go=play]"), /Continuar|Continue/);
        assert.equal(await p.innerText(".snScore strong"), "00010");
        await p.tap("[data-go=play]");
      } else if (id === "fusion-2048") await p.keyboard.press("ArrowDown");
      else if (id === "tiny-airport") {
        await p.tap('[data-air="next"]');
        assert.match(await p.innerText(".at-goal b"), /^30 \/ 120/);
      } else if (id === "railway-manager") {
        await p.tap('[data-rail="east"]');
        assert.match(await p.innerText(".rm-stats"), /1 \/ 6/);
      } else if (id === "flow-lines" || id === "hex-merge")
        await p.keyboard.press("Space");
      else await p.touchscreen.tap(160, 280);
      await p.waitForTimeout(120);
      await p.tap("#pause");
      await p.tap("#resume");
      await p.tap("#pause");
      await p.tap("#restart");
      if (id === "snake") await p.tap("#restart[data-sure]");
      if (id === "block-puzzle") await p.tap("#bpAccept");
      if (id === "falling-blocks") await p.tap("#fbAccept");
      if (id === "flow-lines") await p.tap("#flAccept");
      if (id === "hex-merge") await p.tap("#hmAccept");
      await p.waitForSelector(".quick-play");
      assert.equal(await p.locator("canvas").count(), 1);
      if (id === "tiny-airport")
        assert.match(await p.innerText(".at-goal b"), /^0 \/ 120/);
      else if (id === "railway-manager")
        assert.match(await p.innerText(".rm-stats"), /0 \/ 6/);
      else
        assert.equal(
          await p.locator(".quick-play strong").textContent(),
          "00000",
        );
      if (id === "snake") {
        // Restart keeps the chosen rules. Return from Wrap to Classic to hit a wall.
        assert.match(await p.innerText(".quick-play b"), /Infinito|Wrap/);
        for (const [i, mode] of [
          /Laberinto|Maze/,
          /Blitz/,
          /Cósmico|Cosmic/,
          /Clásico|Classic/,
        ].entries()) {
          await p.tap("[data-go=modes]");
          await p.tap(`[data-go="mode:${[2, 3, 4, 0][i]}"]`);
          await p.waitForFunction(
            (source) =>
              new RegExp(source).test(
                document.querySelector(".quick-play b").textContent,
              ),
            mode.source,
          );
        }
        await p.keyboard.press("ArrowRight");
        await p.waitForSelector("#restart");
        assert.match(await p.innerText("#panel"), /10/);
        const data = await p.evaluate(() =>
          JSON.parse(localStorage.getItem("ats.arcade.v1")),
        );
        assert.equal(data.games.snake.best, 10);
        await p.tap("#restart");
        await p.waitForSelector(".quick-play");
      }
      if (offline) await p.context().setOffline(false);
      assert.deepEqual(errors, []);
      console.log(engine.name(), id, offline ? "offline" : "online", "OK");
    }
  } finally {
    await b.close();
  }
}
