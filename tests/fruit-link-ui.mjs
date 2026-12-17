import { client } from "./fruit-test-host.mjs";
import { webkit } from "playwright";
import assert from "node:assert/strict";
import { pathToFileURL } from "node:url";
const server = "http://127.0.0.1:8866";
const browser = await webkit.launch();
const iphone = client("phone"),
  desktop = client("web");
try {
  const setup = async () => {
    const page = await browser.newPage({
      hasTouch: true,
      viewport: { width: 390, height: 844 },
      locale: "es",
      serviceWorkers: "block",
    });
    page.setDefaultTimeout(5500);
    page.on("pageerror", (e) => console.log(e.message));
    return page;
  };
  const web = await setup(),
    phone = await setup();
  let save = "";
  await phone.exposeFunction("host", async (m) => {
    if (m.op === "boot") return { save, lang: "es", beta: true };
    if (m.op === "store") return {};
    if (m.op === "save") save = m.save;
    if (m.op === "ranking") return iphone(JSON.parse(m.body));
    return true;
  });
  await phone.addInitScript(() => {
    window.webkit = {
      messageHandlers: {
        orchard: {
          postMessage(m) {
            return window.host(m);
          },
        },
      },
    };
  });
  await web.route("**/games/fruit-merge/ranking", async (route) =>
    route.fulfill({ json: await desktop(route.request().postDataJSON()) }),
  );
  await web.goto(server + "/games/fruit-merge/?lang=es", {
    waitUntil: "domcontentloaded",
  });
  await web.locator("#play").first().click();
  await phone.goto(pathToFileURL(process.env.FRUIT_HTML).href);
  const w = (s) => web.locator("#fruit-merge").locator(s),
    i = (s) => phone.locator(s);
  for (const get of [i, w]) {
    for (const selector of [
      "#skip",
      "#pause",
      ".champions",
      ".acceptAlias",
      ".linkDevices",
    ])
      await get(selector).tap();
  }
  await i(".pairContinue").tap();
  const code = await i(".pairValue").innerText();
  await w(".pairValue").fill(code);
  await w(".pairContinue").tap();
  await w("bdi.pairValue").waitFor();
  await i(".pairContinue").tap();
  await i("#subtitle").filter({ hasText: "190246" }).waitFor();
  assert.equal(
    await w(".pairValue").innerText(),
    await i(".pairValue").innerText(),
  );
  await i(".pairContinue").tap();
  await i(".linkDevices:disabled").filter({ hasText: "✓" }).waitFor();
  await w(".pairContinue").tap();
  await w(".linkDevices:disabled").filter({ hasText: "✓" }).waitFor();
  assert.equal(
    await w(".rankLine.mine bdi").innerText(),
    await i(".rankLine.mine bdi").innerText(),
  );
  assert.equal(JSON.parse(save).player.best, 212678);
  assert.equal(
    await web.evaluate(
      () => JSON.parse(localStorage.getItem("ats.fruit-merge.v1")).player.best,
    ),
    212678,
  );
  console.log(
    "PASS iPhone WebKit + arcade web linked via production handlers and isolated Unity/DO fixtures",
  );
} finally {
  await browser.close();
}
