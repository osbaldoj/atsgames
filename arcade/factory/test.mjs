import { lab } from "../golf/lab.mjs";
await lab(
  "factory",
  8843,
  async ({ p, open, shot, wait, assert, snap, perf }) => {
    const phase = process.argv[2] ?? "initial";
    await open();
    await shot(phase);
    await p.tap("#level");
    await p.tap("#route");
    assert.equal((await snap()).level1, 2);
    assert.equal((await snap()).power, 1);
    await p.keyboard.press("ArrowRight");
    await wait(100);
    assert.equal((await snap()).selected, 2);
    await p.keyboard.press("KeyX");
    await wait(120);
    assert.equal((await snap()).power, 2);
    await wait(4300);
    await shot(phase + "-moving", 1280, 720);
    await p.waitForFunction(() => window.atsSnapshot().shipments > 0, null, {
      timeout: 14000,
    });
    console.log(await snap(), await perf());
    await p.tap("#pause");
    await p.tap("#resume");
    await open();
    assert.equal((await snap()).power, 2);
  },
);
