import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync } from "node:fs";
const rows = JSON.parse(
  readFileSync(new URL("./catalog.json", import.meta.url)),
);
const list = rows.filter((r) => !r[8]?.mode?.parent);
const base = process.env.BASE || "http://127.0.0.1:8848",
  root = base + "/games/";
for (const [engine, lang] of [
  [chromium, "es"],
  [webkit, "en"],
]) {
  const es = lang === "es",
    browser = await engine.launch(es ? { channel: "chromium" } : {});
  try {
    const page = await browser.newPage({
      locale: es ? "es-MX" : "en-US",
      viewport: es ? { width: 390, height: 844 } : { width: 1366, height: 768 },
      hasTouch: es,
      isMobile: es,
    });
    page.setDefaultTimeout(12000);
    const errors = [];
    page.on("pageerror", (e) => errors.push(String(e)));
    page.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text());
    });
    const response = await page.goto(root + "classics/?lang=" + lang);
    const jp = response.headers()["x-arcade-naming"] === "number-place";
    const name = (row) =>
      row[es ? 3 : 2].replace("Sudoku", jp ? "Number Place" : "Sudoku");
    const out =
      "arcade-results/classics/" +
      (root.startsWith("https") ? "production" : "preview");
    mkdirSync(out, { recursive: true });
    const shot = async (label) => {
      if (es) {
        await page.evaluate(() => document.fonts.ready);
        await page.waitForTimeout(220);
        await page.screenshot({
          path: out + "/" + label + (jp ? "-jp" : "") + ".jpg",
          quality: 92,
        });
      }
    };
    await page.waitForSelector("#search");
    assert.equal(await page.locator(".tile").count(), list.length);
    const card = (id) => page.locator(`.tile[href="/games/${id}/"] span`);
    for (const row of list)
      assert.equal(await card(row[0]).textContent(), name(row));
    for (const [id, ...queries] of [
      [
        "number-grid",
        "SuDoKu",
        "CUADRICULA 9x9",
        "Cuadrícula 6×6",
        "Mini Sudoku",
        "Sudoku mini (6×6)",
        "Number Place",
      ],
      ["dots", "TÍmbiriche", "Cuadritos", "Puntos y cajas", "Dots and Boxes"],
      ["cells", "cuatro celdas libres", "FreeCell"],
      ["pyramid", "Solitario Piramide", "Pyramid of thirteen"],
      ["tafl", "El rey y las esquinas", "Hnefatafl"],
    ]) {
      for (const query of queries) {
        await page.fill("#search", query);
        assert.equal(await page.locator(".tile").count(), 1, query);
        assert.equal(await card(id).count(), 1, query);
      }
    }
    for (const row of list) {
      const route = root + row[0] + "/";
      await page.goto(route);
      await page.waitForSelector("#play");
      const expected = name(row);
      assert.equal(await page.textContent("h1"), expected);
      assert.equal(
        await page.title(),
        (await page.locator("html").getAttribute("lang")) === "es"
          ? "Juega a " + expected + " gratis | ATS Games"
          : "Play " + expected + " Online for Free | ATS Games",
      );
      for (const selector of [
        '[name="twitter:title"]',
        '[property="og:title"]',
      ])
        assert.equal(
          await page.getAttribute("meta" + selector, "content"),
          await page.title(),
        );
      assert.equal(
        await page.getAttribute('link[rel="canonical"]', "href"),
        route,
      );
      assert(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
        row[0],
      );
    }
    await page.goto(root + "numbers/");
    assert.equal(
      await page.locator(".tile").count(),
      list.filter((r) => r[1] === "numbers").length,
    );
    await page.fill("#search", "sudoku");
    assert.equal(await page.locator(".tile").count(), 1);
    await card("number-grid").click();
    await page.waitForSelector("#play");
    const size = async (n) =>
      assert.equal(await page.getAttribute(".digits", "data-size"), String(n));
    await shot("sudoku");
    await page.click("#offline");
    await page.waitForFunction(() =>
      /Remove|Quitar/.test(document.querySelector("#offline").textContent),
    );
    if (process.env.CUT_ORIGIN) await fetch(base + "/test-offline?yes");
    else if (engine === chromium) await page.context().setOffline(true);
    await page.click("#favorite");
    await page.click("#play");
    await page.waitForSelector(".digits");
    await size(9);
    await page.click('[data-move="112"]');
    await page.click('[data-move="102"]');
    await page.click("#pause");
    await page.click("#change-mode");
    await page.click('[data-mode="6x6"]');
    await shot("mini");
    await page.click("#play");
    await page.waitForSelector(".digits");
    await size(6);
    await page.click('[data-move="110"]');
    await page.click('[data-move="102"]');
    await page.goto(root + "mini-grid/");
    await page.waitForSelector("#play");
    assert.equal(page.url(), root + "number-grid/?mode=6x6");
    assert.equal(await page.getAttribute("#favorite", "aria-pressed"), "true");
    await page.click("#play");
    await page.waitForSelector(".level-meter");
    await size(6);
    assert.equal(await page.textContent(".level-meter"), es ? "Fácil" : "Easy");
    await page.click("#pause");
    await page.click("#change-mode");
    await page.click('[data-mode="9x9"]');
    await page.click("#play");
    await page.waitForSelector(".level-meter");
    await size(9);
    assert.equal(
      await page.textContent(".level-meter"),
      es ? "Difícil" : "Hard",
    );
    await page.click("#pause");
    await page.click("#exit");
    await page.waitForSelector("#search");
    for (const label of es
      ? ["Favoritos", "Recientes"]
      : ["Favorites", "Recently played"]) {
      await page.getByRole("button", { name: label, exact: true }).click();
      assert.equal(await page.locator(".tile").count(), 1);
      assert.equal(await card("number-grid").count(), 1);
    }
    console.log(
      engine.name(),
      lang,
      jp ? "Number Place" : "Sudoku",
      list.length,
      "titles, search, metadata, legacy route, shared download and independent saves",
      errors,
    );
    assert.deepEqual(errors, []);
  } finally {
    if (process.env.CUT_ORIGIN) await fetch(base + "/test-offline?no");
    await browser.close();
  }
}
