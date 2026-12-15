export function replay(p) {
  const stopFrames = async () => {
    // Supply a deterministic animation clock to the page. Each 50 ms frame
    // advances three fixed steps. All player commands go through the keyboard.
    await p.evaluate(() => {
      let time = performance.now(),
        q = [];
      performance.now = () => time;
      window.requestAnimationFrame = (fn) => q.push(fn);
      window.tick = (key) => {
        if (key) {
          const code = {
            boost: "Space",
            up: "ArrowUp",
            down: "ArrowDown",
            left: "ArrowLeft",
            right: "ArrowRight",
          }[key];
          for (const type of ["keydown", "keyup"])
            window.dispatchEvent(
              new KeyboardEvent(type, { key: code, code, bubbles: true }),
            );
        }
        time += 50.001;
        const fns = q;
        q = [];
        for (const fn of fns) fn(time);
      };
    });
    await p.waitForTimeout(120);
    await p.evaluate(() => tick());
  };
  const play = (inputs) =>
    p.evaluate((a) => {
      for (let i = 0; i < a.length; i += 3) tick(a[i]);
    }, inputs);
  return { stopFrames, play };
}
