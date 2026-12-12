import { chromium } from "playwright";
import assert from "node:assert/strict";

const root = process.env.BASE || "http://localhost:8819";
const game = process.argv[2] || "voxel-golf";
const b = await chromium.launch({ channel: "chromium" });
const tabs = [],
  errors = [];
try {
  const url = root + "/games/" + game + "/";
  for (let i = 0; i < 2; i++) {
    const p = await b.newPage({
      viewport: { width: 390, height: 844 },
      locale: "en-GB",
      hasTouch: true,
      isMobile: true,
    });
    p.setDefaultTimeout(8500);
    p.on("pageerror", (err) => errors.push(err.message));
    p.on("console", (m) => {
      if (m.type() === "error") errors.push(m.text().slice(0, 135));
    });
    await p.addInitScript(() => {
      const Native = window.WebSocket;
      window.WebSocket = class extends Native {
        constructor(...a) {
          super(...a);
          window.ws = this;
          window.received = [];
          this.addEventListener("message", (e) => {
            const data = JSON.parse(e.data);
            window.received.push(data.op === "game" ? data.data.type : data.op);
          });
        }
      };
    });
    tabs.push(p);
  }
  const [host, guest] = tabs;
  await host.goto(url);
  await host.click("#private");
  await host.fill("#alias", "Luna");
  await host.click("#host");
  await host.waitForSelector("#pin");
  const code = await host.innerText("#pin");
  await guest.goto(url + "?room=" + code);
  assert.equal(await guest.inputValue("#roomcode"), code);
  await guest.fill("#alias", "Sol");
  await guest.tap("#join");
  await host.getByText("Sol", { exact: false }).first().waitFor();
  await host.tap("#ready");
  await guest.tap("#ready");
  await host.waitForSelector("#countdown");
  const both = (fn) => Promise.all(tabs.map(fn));
  const snap = () => both((p) => p.evaluate(() => window.atsSnapshot()));
  const started = () =>
    both((p) => p.waitForFunction(() => !!window.atsSnapshot()));
  await started();
  if (game === "voxel-golf") {
    await host.tap("#swing");
    await both((p) =>
      p.waitForFunction(() => window.atsSnapshot().player === 1),
    );
    await guest.tap("#swing");
    await both((p) =>
      p.waitForFunction(
        () =>
          window.atsSnapshot().player === 0 &&
          document.querySelector("#stroke").textContent.includes("2/"),
      ),
    );
  } else if (game === "tiny-kingdom") {
    await guest.keyboard.press("Space");
    await guest.keyboard.press("x");
    await guest.waitForFunction(() => window.received.includes("state"));
    await host.waitForFunction(() => window.received.includes("order"));
    await both((p) =>
      p.waitForFunction(() =>
        window.atsSnapshot().bases.some((b) => b.team === 2 && b.level === 2),
      ),
    );
  } else {
    await guest.keyboard.down("ArrowLeft");
    await guest.waitForTimeout(4300);
    await guest.keyboard.up("ArrowLeft");
    await host.waitForFunction(() => window.received.includes("input"));
    await guest.waitForFunction(() => window.received.includes("state"));
  }
  console.log(game, "in play", JSON.stringify(await snap()).slice(0, 350));
  await guest.evaluate(() => window.ws.close());
  await host.waitForSelector("#resume");
  await both((p) =>
    p.waitForFunction(() => window.received.includes("connected")),
  );
  await both((p) => p.waitForSelector("#resume", { state: "hidden" }));
  if(process.env.FULL&&game==="kart-racing"){
    await both(p=>p.keyboard.down("ArrowUp"))
    await both(p=>p.waitForSelector("#ready",{timeout:180000}))
    await both(p=>p.keyboard.up("ArrowUp"))
    const scores=await both(p=>p.innerText("#roster"))
    assert.equal(scores[0],scores[1]);assert.match(scores[0],/\d+/)
    console.log("Completed race",scores)
  }else{
    await host.tap("#pause");
    await host.tap("#restart");
  }
  await both((p) => p.waitForSelector("#ready"));
  await host.tap("#ready");
  await guest.tap("#ready");
  await started();
  console.log(game, "reconnected and rematched");
  await host.tap("#pause");
  await host.tap("#exit");
  await host.waitForSelector("#search");
  await guest.waitForSelector("dialog[open]");
  assert.deepEqual(errors, []);
} catch (e) {
  for (const p of tabs)
    console.log(
      (await p.innerText("body")).slice(0, 265),
      await p.evaluate(() => window.received?.slice(-12)),
    );
  console.log(errors);
  throw e;
} finally {
  await b.close();
}
