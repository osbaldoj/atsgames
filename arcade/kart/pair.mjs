// Local transport double. Uses both compiled clients without requiring a live room.
import { chromium } from "playwright";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chromium" });
const errors = [];
try {
  const pages = await Promise.all(
    [0, 1].map(() => b.newPage({ viewport: { width: 680, height: 420 } })),
  );
  await Promise.all(
    pages.map(async (page, seat) => {
      page.on("pageerror", (e) => errors.push(String(e)));
      page.setDefaultTimeout(50000);
      await page.route("**/games/index.js", async (route) => {
        const response = await route.fetch(),
          source = await response.text();
        const body = source.replace(/room:\s*party,/, "room: window.fixture,");
        assert.notEqual(body, source);
        await route.fulfill({ response, body });
      });
      await page.exposeFunction("dispatchFixture", async (d) =>
        pages[1 - seat].evaluate((d) => window.receiveFixture(d), {
          ...d,
          seat,
        }),
      );
      await page.addInitScript((seat) => {
        const frames = [];
        window.receiveFixture = (d) => frames.push(d);
        window.fixture = {
          seat,
          seed: 1701,
          send(d) {
            void window.dispatchFixture(d);
          },
          on(cb) {
            window.receiveFixture = cb;
            for (const d of frames) cb(d);
            return () => {
              window.receiveFixture = () => {};
            };
          },
        };
        const raf = requestAnimationFrame.bind(window);
        let now = performance.now(),
          last = 0;
        window.requestAnimationFrame = (f) =>
          raf((t) => {
            if (t !== last) {
              now += 93;
              last = t;
            }
            f(now);
          });
      }, seat);
      await page.goto("http://127.0.0.1:8915/games/?seed=1701");
    }),
  );
  await Promise.all(
    pages.map(async (page, seat) => {
      await page.click("#play");
      await page.waitForFunction(() => window.atsSnapshot?.()?.active);
      await page.keyboard.down("ArrowUp");
      if (seat) await page.keyboard.down("ArrowLeft");
      await page.waitForFunction(() => window.atsSnapshot().pos > 30);
      if (seat) await page.keyboard.up("ArrowLeft");
      await page.waitForSelector("#restart");
    }),
  );
  const snapshots = await Promise.all(
    pages.map((page) => page.evaluate(() => window.atsSnapshot())),
  );
  console.log(snapshots);
  assert.equal(snapshots[0].seat, 0);
  assert.equal(snapshots[1].seat, 1);
  assert.equal(snapshots[0].track, snapshots[1].track);
  assert.notEqual(snapshots[0].rank, snapshots[1].rank);
  assert(Math.abs(snapshots[0].elapsed - snapshots[1].elapsed) < 0.1);
  assert.deepEqual(errors, []);
} finally {
  console.log(errors);
  await b.close();
}
