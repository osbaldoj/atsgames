import { sample } from "./sample.mjs";
import { chromium } from "playwright";
import fs from "node:fs";
import sharp from "sharp";
const root = "arcade/classics/",
  path = root + "captures/",
  read = (file) => JSON.parse(fs.readFileSync(root + file + ".json"));
const moves = read("actions");
const b = await chromium.launch({ channel: "chromium" });
try {
  const p = await b.newPage({
    bypassCSP: true,
    viewport: { width: 1280, height: 720 },
    hasTouch: true,
    locale: "es-MX",
  });
  p.setDefaultTimeout(5000);
  p.on("pageerror", (e) => console.log(e.message));
  for (const [id, genre] of read("catalog")) {
    if (process.argv.length > 2 && !process.argv.includes(id)) continue;
    await p.setViewportSize({ width: 1280, height: 720 });
    await p.goto(
      (process.env.BASE || "http://localhost:8819") +
        "/games/" +
        id +
        "/?seed=1324",
    );
    await p.waitForSelector("#play");
    await p.evaluate(
      (id) => localStorage.removeItem("ats.classic.1." + id),
      id,
    );
    await p.tap("#play");
    await p.waitForSelector(".tabletop");
    await p.evaluate(() => document.fonts.ready);
    // Gallery assets are shared across languages and markets.
    await p.addStyleTag({ content: ".table-title{visibility:hidden}" });
    const move = async (index) =>
      p
        .locator('[data-move="' + index + '"]')
        .first()
        .click();
    const shot = async (n) => {
      await p.waitForTimeout(230);
      await p.evaluate(() =>
        Promise.all(
          document
            .getAnimations()
            .filter((a) => a.effect?.getTiming().iterations === 1)
            .map((a) => a.finished.catch(() => {})),
        ),
      );
      await sharp(await p.screenshot())
        .resize(1000)
        .webp({ quality: 85 })
        .toFile(path + id + "-" + n + ".webp");
    };
    const play = async (seq) => {
      for (let i of seq) await move(i);
    };
    const seq = await sample(p, id, moves);
    if (id === "fifteen") {
      let j = +(await p.locator(".hole").getAttribute("data-move"));
      for (let k = 0; k < 4; k++) {
        j += k % 2 === 0 ? (j % 4 > 1 ? -1 : 1) : j < 8 ? 4 : -4;
        seq.push(j);
      }
    }
    await shot(1);
    if (id === "hanoi") {
      // Feature each movement rule in the gallery, with a split opening
      // and a legal destination visible in the second screenshot.
      const select = async (stage) => {
        await p.click("#hn-stages");
        const option = '[data-stage="' + stage + '"]';
        if (!(await p.locator(option).count()))
          await p.click('[data-tab="' + Number(stage > 100) + '"]');
        await p.click(option);
        await p.waitForSelector(".posts");
      };
      await select(125);
      await p.click("#hn-hint");
      await shot(2);
      await select(136);
      await shot(3);
      await select(14);
      await play(seq);
    } else {
      await play(seq.splice(0, Math.ceil(seq.length / 2)));
      await shot(2);
      await play(seq);
      await shot(3);
    }
    console.log(id, await p.locator(".readout").innerText());
    // Board covers are produced separately from gameplay captures.
    if (process.env.GALLERY_ONLY === "1" || genre === "board") continue;
    await p.setViewportSize({ width: 390, height: 844 });
    await p.waitForTimeout(180);
    await p.screenshot({
      path: "arcade-results/classics/" + id + ".jpg",
      quality: 89,
    });
    await p.setViewportSize({ width: 1600, height: 780 });
    await p.evaluate(() => {
      const css = document.createElement("style");
      css.textContent =
        ".table-wrap{width:610px!important;position:absolute!important;right:12%;top:50%;transform:translateY(-50%) rotate(-8deg) scale(1.13)} .cards .columns{min-height:38cqi}.table-title,.readout,.table-bar,#tools,.level-meter,.levels,.digits~.helpers,.digits~.digit-keys,.binary-guide,.sum-guide,.hn-overview,.hn-goal,.hn-cap{display:none!important}";
      document.head.append(css);
    });
    await p.waitForTimeout(150);
    await sharp(await p.screenshot())
      .resize(1360)
      .webp({ quality: 91 })
      .toFile(path + id + "-cover.webp");
  }
} finally {
  await b.close();
}
