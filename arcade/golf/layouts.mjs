import { lab } from "./lab.mjs";
await lab("golf", 8810, async ({ p, open, wait, snap, shot, assert }) => {
  const phase = process.argv[2] ?? "world";
  const list =
    process.argv[3]?.split(",").map(Number) ??
    Array.from({ length: 18 }, (_, j) => j);
  for (const index of list) {
    await p.addInitScript((i) => {
      localStorage.setItem("ats.lab.golf", String(i));
    }, index);
    await open();
    assert.equal((await snap()).index, index);
    await shot(phase + "-" + index, 844, 390);
  }
});
