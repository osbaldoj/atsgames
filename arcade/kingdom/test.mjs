import { lab } from "../golf/lab.mjs";
await lab(
  "kingdom",
  8842,
  async ({ open, p, wait, shot, snap, assert, perf }) => {
    const phase = process.argv[2] || "first";
    await open();
    await shot(phase);
    if (phase === "controls") {
      for (const k of ["Space", "ArrowUp", "Space"]) {
        await p.keyboard.press(k);
        await wait(100);
      }
    } else {
      await p.tap("#keep4");
      await p.tap("#keep2");
    }
    assert.equal((await snap()).waves.length, 1);
    await wait(650);
    await shot(phase + "-march", 844, 390);
    await p.waitForFunction(() => window.atsSnapshot().bases[2].team === 1);
    assert.equal((await snap()).bases[2].team, 1);
    await p.tap("#keep2");
    await shot(phase + "-attack", 1280, 720);
    await p.tap("#keep0");
    await p.waitForSelector("#restart");
    console.log(await snap(), await perf());
    await p.waitForSelector("#restart");
    await p.tap("#restart");
    await p.waitForSelector("#realm");
    assert.equal((await snap()).id, 1);
    p.on("pageerror", e => console.log(e.message))
    await p.tap("#nextMap");
    assert.equal((await snap()).id, 15);
    await p.tap("#keep10");
    await p.tap("#improve");
    assert.equal((await snap()).bases[10].level, 2);
    await p.tap("#pause");
    await p.tap("#resume");
  },
);
