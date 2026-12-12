import { lab } from "./lab.mjs";
await lab("golf", 8810, async ({ p, open, wait, snap, shot, assert }) => {
  await p.addInitScript(() => {
    window.nodes = [];
    for (const method of ["createOscillator", "createBufferSource"]) {
      const real = AudioContext.prototype[method];
      AudioContext.prototype[method] = function () {
        window.nodes.push([this.state, method]);
        return real.call(this);
      };
    }
  });
  await open();
  await p.tap("#swing");
  await p.waitForFunction(() => window.atsSnapshot().wait > 0);
  await wait(200);
  await shot("ace");
  const nodes = await p.evaluate(() => window.nodes);
  console.log(nodes.slice(-4), nodes.length);
  assert(
    nodes.some(
      ([state, k]) => state === "running" && k === "createBufferSource",
    ),
  );
});
