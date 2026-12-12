import { lab } from "../golf/lab.mjs";
await lab("kingdom", 8842, async ({ p, open, shot, snap, assert }) => {
  const selected =
    process.argv[3]?.split(",").map(Number) ??
    Array.from({ length: 16 }, (_, i) => i);
  await p.goto("http://127.0.0.1:8842/games/");
  for (const i of selected) {
    await p.evaluate((n) => localStorage.setItem("lab.kingdom", String(n)), i);
    await open();
    assert.equal((await snap()).id, i);
    await shot((process.argv[2] ?? "maps") + "-" + i, 844, 390);
  }
});
