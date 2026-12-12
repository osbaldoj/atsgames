import { lab } from "../golf/lab.mjs";
await lab("kingdom", 8842, async ({ p, open, shot, wait }) => {
  await p.goto("http://127.0.0.1:8842/games/");
  for (const [name, id, from, to] of [
    ["cover", 6, 9, 6],
    ["shot1", 0, 4, 2],
    ["shot2", 10, 10, 7],
    ["shot3", 14, 10, 7],
  ]) {
    await p.evaluate((n) => localStorage.setItem("lab.kingdom", String(n)), id);
    await open();
    await p.tap("#keep" + from);
    await p.tap("#keep" + to);
    await wait(id === 10 ? 1800 : 670);
    await shot(name, 1280, name === "cover" ? 620 : 720, true);
  }
});
