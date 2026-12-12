import { lab } from "../golf/lab.mjs";
await lab(
  "tower",
  8841,
  async ({ open, p, snap, shot, wait, perf, assert }) => {
    await open();
    const phase = process.argv[2] ?? "first",
      floors = Number(process.argv[3] ?? 3);
    await shot(phase);
    for (let j = 0; j < floors; j++) {
      await p.waitForFunction(
        () => {
          const s = window.atsSnapshot();
          return s.ready && Math.abs(s.x - s.top) < 0.18;
        },
        null,
        { polling: "raf" },
      );
      await p.evaluate(() => document.querySelector("#dropFloor").click());
      await p.waitForFunction((n) => window.atsSnapshot().count === n, j + 1);
      if ([3, 8, 16].includes(j)) {
        await wait(410);
        if (phase === "final") {
          await shot("shot" + ([3, 8, 16].indexOf(j) + 1), 1280, 720, true);
          if (j === 8) await shot("cover", 1280, 620, true);
        } else await shot(phase + "-" + j, 1280, 720);
      }
    }
    console.log(await snap(), await perf());
    await p.tap("#pause");
    await p.tap("#resume");
    await p.waitForFunction(() => Math.abs(window.atsSnapshot().x) > 3);
    await p.keyboard.press("Space");
    await wait(660);
    await shot(phase + "-fall", 428, 926);
    await p.waitForSelector("#restart");
    await p.tap("#restart");
    await p.waitForSelector("#dropFloor");
    assert.equal((await snap()).count, 0);
  },
);
