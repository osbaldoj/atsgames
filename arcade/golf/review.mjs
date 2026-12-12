import { lab } from "./lab.mjs";
const runs = [
  ["golf", 8810, "#swing"],
  ["tower", 8841, "#dropFloor"],
  ["kingdom", 8842, "#keep4"],
  ["factory", 8843, "#level"],
];
for (const [folder, port, trigger] of runs) {
  await lab(folder, port, async ({ p, open, shot, wait, assert }) => {
    await p.addInitScript(() => {
      // Observe the game mix before it reaches browser output. No system audio changes.
      const create = AudioContext.prototype.createDynamicsCompressor;
      AudioContext.prototype.createDynamicsCompressor = function () {
        const mixer = create.call(this),
          meter = this.createAnalyser();
        meter.fftSize = 2048;
        mixer.connect(meter);
        const data = new Float32Array(meter.fftSize);
        let peak = 0,
          total = 0,
          n = 0;
        setInterval(() => {
          meter.getFloatTimeDomainData(data);
          for (let x of data) {
            peak = Math.max(peak, Math.abs(x));
            total += x * x;
          }
          n += data.length;
        }, 20);
        window.measure = () => {
          const result = { peak, rms: Math.sqrt(total / n), count: n };
          peak = total = n = 0;
          return result;
        };
        return mixer;
      };
      localStorage.setItem(
        "ats.arcade.v1",
        JSON.stringify({
          version: 2,
          language: "es",
          games: { "voxel-golf": { hole0: 1, resume: 1, skin: 1 } },
        }),
      );
    });
    await open();
    if (folder === "golf") await shot("small", 320, 568);
    if (folder === "tower")
      await p.waitForFunction(() => Math.abs(window.atsSnapshot().x) < 0.3);
    await p.tap(trigger);
    if (folder === "kingdom") await p.tap("#keep2");
    await wait(2100);
    const live = await p.evaluate(() => window.measure());
    await p.tap("#audio");
    await wait(350);
    await p.evaluate(() => window.measure());
    await wait(580);
    const mute = await p.evaluate(() => window.measure());
    console.log(folder, { live, mute });
    assert(live.rms > 0 && live.peak < 1);
    assert.equal(mute.peak, 0);
    await p.tap("#audio");
    if (folder === "golf") await shot("wide", 568, 320);
  });
}
