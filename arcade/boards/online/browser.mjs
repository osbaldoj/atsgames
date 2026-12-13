import { chromium, webkit } from "playwright";
import { mkdirSync, readFileSync } from "node:fs";
import assert from "node:assert/strict";
const base = process.env.BASE || "http://127.0.0.1:8819";
if (!["127.0.0.1", "localhost", "[::1]"].includes(new URL(base).hostname))
  throw Error("Local preview only");
const url = base + "/games/chess/?boardRoom=new";
const output = "arcade-results/boards/rooms/";
mkdirSync(output, { recursive: true });
// --isolated mounts the same UI directly against the real local API for
// staged rollouts where the preview menu does not expose this game yet.
// Default mode tests the generated page from the preview build.
async function isolated(page) {
  const { build } = await import("esbuild");
  const bundle = await build({
    stdin: {
      contents: `import {mountRoom} from './arcade/boards/online/index';
    mountRoom(document.querySelector('#hud'),'chess',(a,b)=>navigator.language.startsWith('es')?b:a,()=>{});`,
      resolveDir: process.cwd(),
    },
    bundle: true,
    write: false,
  });
  const files = [
    "arcade/style.css",
    "arcade/classics/style.css",
    "arcade/boards/online/style.css",
  ];
  const css = files
    .map((path) => readFileSync(path, "utf8"))
    .join("\n")
    .replaceAll("url(sans.woff2)", "url(/games/sans.woff2)");
  await page.route("**/games/chess/?boardRoom=*", (r) =>
    r.fulfill({
      contentType: "text/html",
      body: `<!doctype html><html><head><meta name="viewport" content="width=device-width,initial-scale=1"><style>${css}</style></head><body class="playing"><main><div id="hud"></div></main><script>${bundle.outputFiles[0].text}</script></body></html>`,
    }),
  );
}
const chrome = await chromium.launch({ channel: "chromium" });
const safari = await webkit.launch();
const errors = [];
const click = (page, button) => page.click('[data-room="' + button + '"]');
const turn = (page, who) => page.waitForSelector('[data-turn="' + who + '"]');
const move = async (page, ...taps) => {
  await turn(page, "me");
  for (const tap of taps)
    await page.click('.board-room [data-move="' + tap + '"]');
};
const capture = async (p, name) => {
  await p.screenshot({ path: output + name + ".jpg", quality: 85 });
  assert(
    await p
      .locator(".board-room")
      .evaluate((el) => el.scrollWidth <= el.clientWidth + 1),
    "No horizontal overflow on " + name,
  );
};
try {
  const host = await chrome.newPage({
    viewport: { width: 1366, height: 768 },
    locale: "en-GB",
  });
  const guest = await safari.newPage({
    isMobile: true,
    hasTouch: true,
    viewport: { width: 375, height: 667 },
    locale: "es-MX",
  });
  for (const page of [host, guest]) {
    if (process.argv.includes("--isolated")) await isolated(page);
    page.setDefaultTimeout(16000);
    page.on("pageerror", (e) => errors.push(e.message));
  }
  await host.goto(url);
  if(!process.argv.includes("--isolated"))await host.click("#play");
  await host.fill(".board-room [name=name]", "Luna");
  await host.selectOption(".board-room [name=control]", "move-24");
  await click(host, "create");
  await host.waitForSelector(".room-invite svg");
  assert((await host.locator(".room-invite svg").boundingBox()).width >= 135);
  const invite = host.url();
  const code = await host.innerText(".room-invite code");
  assert.match(code, /^[A-HJ-NP-Z2-9]{16}$/);
  assert.equal(invite, url.replace("new", code));
  await capture(host, "invite");
  await guest.goto(invite);
  if(!process.argv.includes("--isolated"))await guest.click("#play");
  assert.equal(await guest.inputValue("[name=code]"), code);
  await guest.fill(".board-room [name=name]", "Sol");
  await click(guest, "join");
  await host.getByText("Sol", { exact: true }).first().waitFor();
  await guest.waitForSelector(".room-invite");
  await capture(guest, "lobby");
  await Promise.all([click(host, "ready"), click(guest, "ready")]);
  await turn(host, "me");
  await turn(guest, "them");
  await capture(guest, "mobile");
  await capture(host, "desktop");
  await move(host, 53, 45);
  await turn(guest, "me");
  await guest.reload();
  if(!process.argv.includes("--isolated"))await guest.click("#play");
  await turn(guest, "me");
  assert.match(await guest.innerText(".room-moves"), /f3/);
  await host.context().setOffline(true);
  await move(guest, 12, 28);
  await turn(guest, "them");
  await host.waitForSelector(".room-notice:not(:empty)");
  await host.context().setOffline(false);
  await move(host, 54, 38);
  await turn(host, "them");
  await click(host, "home");
  await move(guest, 3, 39);
  await turn(guest, "done");
  await host.reload();
  if(!process.argv.includes("--isolated"))await host.click("#play");
  await host.waitForSelector('.room-shelf [data-room="' + code + '"]');
  await click(host, code);
  await turn(host, "done");
  for (const p of [host, guest])
    assert.match(await p.innerText(".room-moves"), /Qh4#/);
  await Promise.all([click(host, "ready"), click(guest, "ready")]);
  await turn(guest, "me");
  await turn(host, "them");
  await click(host, "draw");
  await click(guest, "accept");
  await turn(guest, "done");
  await turn(host, "done");
  assert.equal(await guest.locator(".room-game details p").count(), 2);
  assert.deepEqual(errors, []);
  console.log(
    "Chromium + touch WebKit passed lobby, invites, move, refresh, offline, resume, mate, rematch and draw.",
  );
} catch (e) {
  console.error(errors);
  throw e;
} finally {
  await Promise.all([chrome.close(), safari.close()]);
}
