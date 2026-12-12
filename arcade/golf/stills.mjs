import { lab } from "./lab.mjs";
await lab("golf", 8810, async ({ p, open, wait, snap, shot, assert }) => {
  for (const [j, index] of [0, 11, 17].entries()) {
    await p.addInitScript(
      (i) => localStorage.setItem("ats.lab.golf", String(i)),
      index,
    );
    await open();
    assert.equal((await snap()).index, index);
    await shot("shot" + (j + 1), 1280, 720, true);
  }
});
