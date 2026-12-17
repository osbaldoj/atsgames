// Run with node --import tsx, on an isolated browser profile.
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { build } from "./rules/number-grid.ts";
import { build as mini } from "./rules/mini-grid.ts";
import { build as signs } from "./rules/inequalities.ts";
import { build as bits } from "./rules/binary-grid.ts";
import { build as sums } from "./rules/sum-lines.ts";
import { mkdirSync } from "node:fs";
const root = (process.env.BASE || "http://localhost:8792") + "/games/";
const out =
  "arcade-results/classics/" +
  (root.startsWith("https:") ? "public-numbers" : "local-numbers");
mkdirSync(out, { recursive: true });
for (const engine of [chromium, webkit]) {
  const chrome = engine === chromium;
  const b = await engine.launch(chrome ? { channel: "chromium" } : {});
  try {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      hasTouch: true,
      isMobile: true,
      locale: "es-MX",
    });
    const errors = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (e) => {
      if (e.type() === "error") errors.push(e.text().slice(0, 120));
    });
    p.setDefaultTimeout(9000);
    const tap = (sel) => p.tap(sel);
    const move = (i) => tap('[data-move="' + i + '"]');
    const shot = async (name) => {
      if (!chrome) return;
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(250);
      await p.screenshot({ path: out + "/" + name + ".jpg", quality: 90 });
    };
    const start = async () => {
      await tap("#play");
      await p.waitForSelector(".tabletop");
    };
    await p.goto(root + "?lang=es");
    await p.waitForSelector("#search", { state: "attached" });
    await shot("home");
    await p.fill("#search", "SuDoKu");
    await p.waitForSelector('#library [data-id="number-grid"]');
    assert.equal(await p.locator("#library .poster").count(), 1);
    await shot("numbers");
    await p.press("#search", "ArrowDown");
    await p.press("#search", "Enter");
    await p.waitForSelector("#play");
    const seed = 12345;
    const saved = async (id, log) =>
      p.evaluate(
        ({ id, seed, log }) =>
          localStorage.setItem(
            "ats.classic.1." + id,
            JSON.stringify({ seed, log }),
          ),
        { id, seed, log },
      );
    await saved("number-grid", [2, 82]);
    await start();
    assert.equal(await p.getAttribute('[data-move="2"]', "data-value"), "1");
    await tap("#undo");
    const pick = () => p.getAttribute(".digits .chosen", "data-move");
    await tap("#sdk-menu");
    await tap("#sdk-new");
    await tap("#sdk-level-2");
    const read = () =>
      p.evaluate(() =>
        JSON.parse(localStorage.getItem("ats.classic.1.number-grid")),
      );
    const free = await read();
    assert.notEqual(free.seed, seed);
    assert.deepEqual(free.log, [112]);
    const cell = await pick();
    await move(82);
    assert.equal(await pick(), cell);
    await p.keyboard.press("4");
    assert.equal(await pick(), cell);
    assert.equal(await p.getAttribute(".chosen", "data-value"), "4");
    await tap("#sdk-menu");
    await tap("#sdk-new");
    await tap("#sdk-level-0");
    await tap("#sdk-cancel");
    assert.equal((await read()).seed, free.seed);
    assert.equal(await p.getAttribute(".chosen", "data-value"), "4");
    await tap("#undo");
    await tap("#undo");
    assert.equal(await p.locator(".tier button").count(), 0);
    await saved("number-grid", [112]);
    await p.reload();
    await start();
    const hard = build(seed, 2),
      index = hard.board.indexOf(0),
      d = hard.solution[index];
    await p.keyboard.press("n");
    await p.keyboard.press(String(d));
    assert.equal(await p.textContent(".candidates"), String(d));
    await p.reload();
    await start();
    assert.equal(await p.textContent(".candidates"), String(d));
    assert.equal(await p.textContent(".level-meter"), "Difícil");
    await shot("notes");
    await move(102);
    assert.equal(
      await p.getAttribute('[data-move="' + index + '"]', "data-value"),
      String(d),
    );
    await tap("#undo");
    assert.equal(await p.textContent(".candidates"), String(d));
    await tap("#undo");
    assert.equal(await p.textContent(".level-meter"), "Difícil");
    assert.equal(await p.locator(".tier button").count(), 0);
    await p.reload();
    await start();
    assert.equal(await p.textContent(".level-meter"), "Difícil");
    assert.equal(await p.locator(".tier button").count(), 0);
    console.log(
      engine.name(),
      "legacy save, hard level, keyboard, notes, resume, hint and undo OK",
    );
    const grids = [
      ["number-grid", build],
      ["mini-grid", mini],
      ["inequalities", signs],
      ["binary-grid", bits],
      ["sum-lines", sums],
    ];
    for (const [id, make] of grids) {
      const { board, solution } = make(seed);
      const log = solution.flatMap((v, i) =>
        id === "binary-grid"
          ? board[i] < 0
            ? Array(v + 1).fill(i)
            : []
          : id === "sum-lines"
            ? !v
              ? [i]
              : []
            : board[i]
              ? []
              : [i, board.length + v],
      );
      const last = log.splice(
        id === "sum-lines" || id === "binary-grid" ? -1 : -2,
      );
      await p.goto(root + id + "/");
      await saved(id, log);
      await start();
      for (const [width, height] of [
        [320, 568],
        [375, 667],
        [390, 844],
        [844, 390],
        [1366, 768],
      ]) {
        await p.setViewportSize({ width, height });
        await p.waitForTimeout(60);
        const missing = await p.evaluate(() =>
          [...document.querySelectorAll(".tabletop button")]
            .filter((el) => {
              const r = el.getBoundingClientRect();
              return (
                !el.contains(
                  document.elementFromPoint(
                    r.left + r.width / 2,
                    r.top + r.height / 2,
                  ),
                ) ||
                r.left < -1 ||
                r.right > innerWidth + 1 ||
                r.top < -1 ||
                r.bottom > innerHeight + 1
              );
            })
            .map((el) => el.dataset.move || el.id),
        );
        assert.deepEqual(missing, [], id + " at " + width + " " + missing);
      }
      await p.setViewportSize({ width: 390, height: 844 });
      await shot(id);
      for (const i of last) await move(i);
      await p.waitForSelector("#restart");
      await tap("#restart");
      await p.waitForSelector(".tabletop");
      assert.equal(await p.textContent(".readout small"), "Jugadas 0");
      console.log(engine.name(), id, "completed and restarted");
    }
    assert.deepEqual(errors, []);
  } finally {
    await b.close();
  }
}
