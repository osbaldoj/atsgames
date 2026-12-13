import assert from "node:assert/strict";
import { chromium, webkit } from "playwright";
import { mkdir } from "node:fs/promises";
import { build } from "esbuild";
import { tacticCount, tacticPosition, matingMoves } from "../kit/tactics";
import { legal, check, rules } from "../classics/rules/chess";
import { today } from "../kit/daily";
async function review() {
  const boards = new Set<string>();
  let ivory = 0;
  for (let day = 0; day < tacticCount; day++) {
    const s = tacticPosition(day);
    assert(!check(s, -s.turn));
    assert(!s.end);
    const moves = legal(s);
    assert(moves.length);
    assert(
      !moves.some(({ a, b }) => Math.abs(s.b[a]) === 1 && (b < 8 || b >= 56)),
      "requires promotion UI",
    );
    const wins = matingMoves(s);
    assert.equal(wins.length, 1, day + " mate count");
    assert.deepEqual(s, tacticPosition(day + tacticCount));
    const copy = structuredClone(s);
    assert.equal(
      rules.play(copy, wins[0].a, (a) => a),
      0,
    );
    assert.equal(
      rules.play(copy, wins[0].b, (a) => a),
      1,
    );
    assert(check(copy) && !legal(copy).length && !copy.tie);
    if (s.turn === 1) ivory++;
    boards.add(s.b.join(","));
  }
  assert.equal(boards.size, tacticCount);
  assert(ivory > 0 && ivory < tacticCount);
  console.log(
    tacticCount,
    "distinct legal openings, unique mate, repeats only after a full rotation",
    ivory,
    "Ivory",
  );
  const day = today(),
    s = tacticPosition(day),
    [win] = matingMoves(s);
  const bad = legal(s).find((m) => m.a !== win.a || m.b !== win.b)!;
  const root = process.env.BASE;
  const out = "arcade-results/classics/v2";
  await mkdir(out, { recursive: true });
  for (const engine of [chromium, webkit]) {
    const desktop = engine === chromium;
    const b = await engine.launch(desktop ? { channel: "chromium" } : {});
    try {
      const p = await b.newPage({
        viewport: desktop
          ? { width: 1366, height: 768 }
          : { width: 375, height: 667 },
        hasTouch: !desktop,
        locale: desktop ? "en-US" : "es-MX",
        reducedMotion: "reduce",
      });
      p.setDefaultTimeout(8000);
      const errors: string[] = [];
      p.on("pageerror", (e) => errors.push(String(e)));
      if (root) {
        await p.goto(root + "/games/daily/?lang=" + (desktop ? "en" : "es"));
      } else {
        const bundle = await build({
          entryPoints: ["arcade/kit/tactics.ts"],
          write: false,
          bundle: true,
          format: "iife",
          globalName: "exercise",
        });
        await p.setContent('<section id="tactics"></section>');
        await p.addScriptTag({ content: bundle.outputFiles[0].text });
        await p.evaluate(
          ([day, english]) => {
            const w = window as any;
            w.completed = 0;
            w.exercise.mountTactics(
              document.querySelector("#tactics"),
              day,
              (a: string, b: string) => (english ? a : b),
              () => w.completed++,
            );
          },
          [day, desktop],
        );
      }
      const board = p.locator(".tactic-board");
      await board.waitFor();
      const status = p.locator(".tactic-copy [role=status]");
      const ask = p.locator(".tactic-copy button");
      const sq = (i: number) => board.locator(`[data-square="${i}"]`);
      assert.equal(await board.locator('[role="button"]').count(), 64);
      assert.equal(await board.locator('[tabindex="0"]').count(), 1);
      const tap = async (i: number) => {
        if (desktop) await sq(i).click();
        else await sq(i).tap();
      };
      const bounds = await board.boundingBox();
      assert(
        bounds &&
          bounds.width > 260 &&
          bounds.x >= -1 &&
          bounds.x + bounds.width <= p.viewportSize()!.width + 1,
      );
      await tap(bad.a);
      await tap(bad.b);
      assert.match(
        await status.innerText(),
        /escape|escapatoria|sin mate|no mate/i,
      );
      await ask.click();
      assert.equal(await sq(win.a).getAttribute("aria-pressed"), "true");
      assert.equal(await sq(win.a).getAttribute("tabindex"), "0");
      if (desktop) {
        await board.scrollIntoViewIfNeeded();
        if (root)
          await p.screenshot({ path: out + "/daily-chess.jpg", quality: 89 });
        const sign = s.turn;
        const dx = ((win.b % 8) - (win.a % 8)) * sign,
          dy = ((win.b >> 3) - (win.a >> 3)) * sign;
        for (let x = 0; x < Math.abs(dx); x++)
          await p.keyboard.press(dx > 0 ? "ArrowRight" : "ArrowLeft");
        for (let y = 0; y < Math.abs(dy); y++)
          await p.keyboard.press(dy > 0 ? "ArrowDown" : "ArrowUp");
        assert.equal(await sq(win.b).getAttribute("tabindex"), "0");
        await p.keyboard.press("Enter");
      } else await tap(win.b);
      assert.match(await status.innerText(), /✓/);
      await ask.click();
      await tap(win.a);
      await tap(win.b);
      assert.match(await status.innerText(), /✓/);
      if (root) {
        assert.equal(
          await p.evaluate(() => localStorage.getItem("ats.tactics.v1")),
          String(day),
        );
        assert.equal(
          await p.evaluate(() => localStorage.getItem("ats.classic.1.chess")),
          null,
        );
        await p.reload();
        await board.waitFor();
        assert.match(await status.innerText(), /✓/);
      } else assert.equal(await p.evaluate(() => (window as any).completed), 1);
      assert.deepEqual(errors, []);
      console.log(
        engine.name(),
        root ? "Daily route + reload" : "isolated board",
        "wrong move, hint, mate, practice OK",
      );
    } finally {
      await b.close();
    }
  }
}
review().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
