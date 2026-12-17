import { sample } from "./sample.mjs";
import { chromium, webkit } from "playwright";
import fs from "node:fs";
import assert from "node:assert/strict";
const base = process.env.BASE || "http://localhost:8792",
  root = base + "/games/";
const dir = "arcade-results/classics/" + (process.env.BASE ? "live" : "local");
fs.mkdirSync(dir, { recursive: true });
const read = (f) =>
    JSON.parse(fs.readFileSync("arcade/classics/" + f + ".json")),
  actions = read("actions"),
  list = read("catalog"),
  visible = list.filter((row) => !row[8]?.mode?.parent);
async function run(engine, width, height) {
  const mobile = width < 700,
    es = mobile,
    tag = engine.name() + width;
  const b = await engine.launch(
    engine === chromium ? { channel: "chromium" } : {},
  );
  try {
    const p = await b.newPage({
      viewport: { width, height },
      locale: es ? "es-MX" : "en-US",
      hasTouch: mobile,
      isMobile: mobile,
    });
    p.setDefaultTimeout(8000);
    const errors = [],
      loads = [];
    p.on("pageerror", (e) => errors.push(e.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 120));
    });
    p.on("response", (r) => {
      if (r.status() >= 400) errors.push(r.url());
      loads.push(new URL(r.url()).pathname);
    });
    const act = async (sel) =>
      mobile ? p.locator(sel).first().tap() : p.locator(sel).first().click();
    const openFirstPick = async () => {
      await act(".picks a");
      await p.waitForSelector("#play");
    };
    const move = (i) => act('[data-move="' + i + '"]');
    const shot = async (name) => {
      if (engine === webkit) return;
      await p.evaluate(() => document.fonts.ready);
      await p.waitForTimeout(190);
      await p.screenshot({
        caret: "initial",
        path: dir + "/" + name + "-" + tag + ".jpg",
        quality: 88,
      });
    };
    const response = await p.goto(root + "?lang=" + (es ? "es" : "en"));
    await p.waitForSelector("#explore");
    assert.equal(
      await p.locator("#play,#offline,#favorite,.hero,.shots").count(),
      0,
    );
    const games = await p.evaluate(() =>
      JSON.parse(document.body.dataset.games),
    );
    assert.deepEqual(
      games.filter((g) => g.classic).map((g) => g.id),
      visible.map((row) => row[0]),
    );
    assert(!games.some((g) => loads.includes(g.url)));
    assert(
      await p
        .locator(".picks a")
        .evaluateAll(
          (links) =>
            links.filter((a) => a.getBoundingClientRect().bottom <= innerHeight)
              .length >= 2,
        ),
    );
    await shot("home");
    await act("#explore");
    await p.waitForTimeout(600);
    assert(await p.evaluate(() => scrollY > 0));
    await p.evaluate(() => scrollTo(0, 0));
    await openFirstPick();
    assert(games.some((g) => p.url() === root + g.id + "/"));
    await act(".return");
    await p.waitForSelector("#explore");
    assert.equal(p.url(), root);
    await act(".classics-link");
    await p.waitForSelector("#search");
    await shot("classics");
    const cats = ["board", "cards", "puzzles", "numbers"];
    for (const [j, cat] of cats.entries()) {
      await p
        .locator(".shelf nav button")
        .nth(j + 1)
        .click();
      assert.equal(
        await p.locator(".tile").count(),
        visible.filter((row) => row[1] === cat).length,
      );
    }
    await p.goto(root);
    await p.fill("#search", "sudoku");
    assert.equal(await p.locator(".tile").count(), 1);
    await act('a[href="/games/numbers/"]');
    await p.waitForSelector("#explore");
    assert.equal(
      await p.locator(".tile").count(),
      visible.filter((row) => row[1] === "numbers").length,
    );
    await shot("numbers");
    await openFirstPick();
    assert.equal(p.url(), root + "number-grid/");
    await act(".return");
    await p.waitForSelector("#explore");
    assert.equal(p.url(), root + "numbers/");
    const test = process.argv.slice(2);
    for (const [id, , en, spanish] of list) {
      if (test.length && !test.includes(id)) continue;
      await p.goto(root + id + "/");
      await p.waitForSelector("#play");
      const expected = es ? spanish : en;
      assert.equal(
        await p.textContent("h1"),
        response.headers()["x-arcade-naming"] === "number-place"
          ? expected.replace("Sudoku", "Number Place")
          : expected,
      );
      await act("#play");
      await p.waitForSelector(".tabletop");
      if (await p.locator("#launch").count()) {
        await act('[data-mode-choice="local"]');
        await act("#launch");
      }
      const sudoku = id === "number-grid" || id === "mini-grid";
      if (sudoku) await act("#sdk-level-1");
      await act("#rules");
      await p.waitForSelector(sudoku ? ".sdk-example" : ".rule-sheet");
      await act(
        sudoku ? "#sdk-back" : (await p.locator(".board-pop").count())
          ? '[data-action="close"]'
          : "#rules",
      );
      if (id === "pairs") {
        await act("#pmMenu");
        await act('[data-stage="0"]');
      }
      const seq = await sample(p, id, actions);
      if (id === "fifteen") {
        const j = Number(await p.locator(".hole").getAttribute("data-move"));
        seq.push(j < 12 ? j + 4 : j - 4);
      }
      if (id === "chess" && !mobile) {
        await p.locator('[data-move="52"]').focus();
        await p.keyboard.press("Enter");
        await p.keyboard.press("ArrowUp");
        await p.keyboard.press("ArrowUp");
        await p.keyboard.press("Enter");
        seq.splice(0, 2);
      }
      for (const i of seq) await move(i);
      const count = () => p.locator(".readout small").textContent();
      const n = await count();
      assert(Number(n.split(" ").at(-1)) > 0, id + " move failed " + n);
      if (id === "fifteen") {
        assert(
          await p
            .locator(".slider .loose")
            .first()
            .evaluate((el) =>
              getComputedStyle(el).backgroundImage.includes("gradient"),
            ),
        );
      }
      if (id === "three-in-row")
        assert(
          await p
            .locator(".marks button")
            .first()
            .evaluate(
              (el) =>
                getComputedStyle(el).backgroundColor !== "rgba(0, 0, 0, 0)",
            ),
        );
      if (id === "cells")
        assert.equal(
          await p
            .locator(".tabletop")
            .evaluate((el) => getComputedStyle(el).aspectRatio),
          "auto",
        );
      await shot(id);
      assert(
        await p.evaluate(() =>
          [
            ...document.querySelectorAll(".tabletop button,#tools button"),
          ].every((x) => {
            const r = x.getBoundingClientRect();
            return (
              r.bottom <= innerHeight + 1 &&
              r.top >= -1 &&
              r.left >= -1 &&
              r.right <= innerWidth + 1
            );
          }),
        ),
        id + " overflow " + tag,
      );
      await p.reload();
      await act("#play");
      await p.waitForSelector(".tabletop");
      assert.equal(await count(), n, id + " resume");
      await act("#undo");
      assert.notEqual(await count(), n, id + " undo");
      await act("#pause");
      await act("#restart");
      if (sudoku && await p.locator("#restart[data-sure]").count()) await act("#restart");
      if (id === "pyramid") await act("#pyRetry");
      if (id === "fifteen") await act("#ftAccept");
      if (id === "magic-square") await act("#msAccept");
      if (id === "sum-lines") await act("#slAccept");
      if (id === "pairs") await act("#pmAccept");
      await p.waitForSelector(".tabletop");
      assert.equal((await count()).split(" ").at(-1), "0");
      if (id === "chess" || id === "three-in-row") {
        for (const i of id === "chess"
          ? [53, 45, 12, 28, 54, 38, 3, 39]
          : [0, 1, 4, 3, 8])
          await move(i);
        await p.waitForSelector("#restart");
        if (id === "chess")
          assert.match(await p.innerText(".board-pop"), /mate/i);
        await act("#restart");
        await p.waitForSelector(".tabletop");
      }
      await act("#pause");
      await act("#exit");
      await p.waitForSelector("#explore");
      assert.equal(p.url(), root);
      console.log(tag, id, n);
    }
    assert.deepEqual(errors, []);
    console.log(tag, "PASS", games.length, errors);
  } finally {
    await b.close();
  }
}
await Promise.all([run(chromium, 1366, 768), run(webkit, 390, 844)]);
