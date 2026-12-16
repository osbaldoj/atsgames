import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
const base = (process.env.BASE || "http://127.0.0.1:8901") + "/games/";
for (const engine of [chromium, webkit]) {
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      locale: "en-US",
      hasTouch: true,
      serviceWorkers: "block",
    });
    const errors = [];
    p.setDefaultTimeout(14000);
    p.on("pageerror", (e) => errors.push(e.message));
    await p.addInitScript(() => {
      window.workers = { live: 0, peak: 0, opened: 0 };
      window.Worker = class extends Worker {
        constructor(...a) {
          super(...a);
          window.workers.peak = Math.max(
            window.workers.peak,
            ++window.workers.live,
          );
          window.workers.opened++;
        }
        terminate() {
          if (!this.closed) {
            this.closed = true;
            window.workers.live--;
          }
          super.terminate();
        }
      };
    });
    await p.goto(base + "chess/");
    await p.evaluate(() => {
      localStorage.setItem("ats.board.2.chess", "broken");
      localStorage.setItem(
        "ats.classic.1.chess",
        JSON.stringify({ seed: 17, log: [52, 36] }),
      );
    });
    await p.tap("#play");
    await p.waitForSelector(".surface");
    assert.equal(await p.innerText(".readout small"), "Moves 1");
    await p.tap("#more");
    await p.tap("[data-action=menu]");
    await p.tap("[data-mode-choice=cpu]");
    await p.tap("[data-rival='6']");
    await p.tap("#launch");
    await p.tap("[data-keep]");
    await p.tap("[data-start=saved]");
    await p.tap("#pause");
    await p.tap("#chessHome");
    await p.tap("[data-start=saved]");
    assert.equal(await p.innerText(".readout small"), "Moves 1");
    await p.tap("#pause");
    await p.tap("#panel #restart");
    await p.tap("[data-keep]");
    await p.tap("#resume");
    await p.tap("#more");
    await p.tap("[data-action=menu]");
    await p.tap("[data-mode-choice=cpu]");
    await p.tap("[data-rival='6']");
    await p.tap("#launch");
    await p.tap("[data-replace]");
    const read = () => p.evaluate(() => window.workers);
    const play = async () => {
      await p.tap("[data-move='52']");
      await p.tap("[data-move='36']");
    };
    for (let i = 0; i < 6; i++) {
      await play();
      await p.tap("#undo");
      assert.equal((await read()).live, 0);
      assert.equal(await p.innerText(".readout small"), "Moves 0");
    }
    await play();
    await p.tap("#pause");
    assert.equal((await read()).live, 0);
    await p.tap("#exit");
    await p.waitForSelector("#library");
    await p.waitForTimeout(500);
    const stats = await read();
    assert.equal(stats.live, 0);
    assert(stats.opened >= 7);
    assert.equal(
      await p.evaluate(
        () =>
          JSON.parse(localStorage.getItem("ats.board.2.chess")).turns.length,
      ),
      1,
    );
    await p.route("**/stockfish-19-lite-single.js", (r) => r.abort());
    await p.goto(base + "chess/");
    await p.tap("#play");
    await p.waitForSelector('[data-engine="ATS"] .surface:not(.thinking)');
    assert.equal(await p.innerText(".readout small"), "Moves 2");
    await p.tap("#more");
    await p.tap("[data-action=resign]");
    await p.tap("[data-action=confirm]");
    await p.tap("[data-action=menu]");
    await p.tap("[data-start=stats]");
    await p.tap("[data-history='0']");
    await p.tap("#scan");
    await p.tap("#return-review");
    assert.equal((await read()).live, 0);
    await p.tap("[data-mode-choice=local]");
    await p.tap("#launch");
    await p.tap("#more");
    await p.tap("[data-action=draw]");
    await p.tap("[data-action=agree]");
    await p.waitForSelector(".board-pop #restart");
    await p.tap(".board-pop #restart");
    assert.equal(await p.innerText(".readout small"), "Moves 0");
    assert.deepEqual(errors, []);
    console.log(
      engine.name(),
      stats,
      "cancel, switch, legacy migration, malformed save, missing WASM worker, replay, draw and rematch passed",
    );
  } finally {
    await b.close();
  }
}
