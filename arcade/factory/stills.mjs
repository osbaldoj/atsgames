import { lab } from "../golf/lab.mjs";
await lab("factory", 8843, async ({ p, open, shot, wait, snap, assert }) => {
  const phase = process.argv[2] || "lines";
  await p.goto("http://127.0.0.1:8843/games/");
  await p.addInitScript(() => {
    window.labPressed = false;
    const pad = {
      mapping: "standard",
      index: 0,
      axes: [0, 0],
      buttons: Array.from({ length: 16 }, () => ({ pressed: false, value: 0 })),
    };
    Object.defineProperty(navigator, "getGamepads", {
      value: () => {
        pad.buttons[3].pressed = window.labPressed;
        return [pad];
      },
    });
    const factory = {
      lines: 1,
      power: 1,
      cash: 6100,
      last: Date.now() - 66000,
    };
    for (let i = 0; i < 9; i++) factory["level" + i] = 3;
    localStorage.setItem(
      "ats.arcade.v1",
      JSON.stringify({ version: 2, games: { "factory-idle": factory } }),
    );
  });
  await open();
  assert((await snap()).bonus > 0);
  for (let i = 1; i <= 3; i++) {
    await wait(i === 1 ? 2500 : 4100);
    assert.equal((await snap()).lines, i);
    if (phase === "final") await shot("shot" + i, 1280, 720, true);
    else await shot(phase + i, 1280, 720);
    await shot(phase + "-mobile" + i, 390, 844);
    await shot(phase + "-short" + i, 667, 375);
    if (i === 3) {
      if (phase === "final") {
        await shot("cover", 1280, 620, true);
      }
      await p.tap("#expand");
      assert.equal((await snap()).prestige, 0);
    }
    if (i === 1) await p.keyboard.press("KeyE");
    else if (i === 2) {
      await p.evaluate(() => (window.labPressed = true));
      await wait(170);
      await p.evaluate(() => (window.labPressed = false));
    } else await p.tap("#expand");
    await wait(200);
  }
  assert.equal((await snap()).prestige, 1);
  await p.waitForSelector("#restart");
  await p.tap("#restart");
  await p.waitForSelector("#register");
  assert.equal((await snap()).lines, 1);
  assert.equal((await snap()).prestige, 1);
});
