import { chromium } from "playwright";
import { build } from "esbuild";
import sharp from "sharp";
export async function art(base, out) {
  const b = await chromium.launch({ channel: "chromium" });
  try {
    const p = await b.newPage({ viewport: { width: 1584, height: 720 } });
    const snap = async (name) => {
      const img = await p.screenshot();
      await sharp(img)
        .webp({ quality: 91 })
        .toFile("arcade/pool/" + name + ".webp");
      await sharp(img)
        .resize(640)
        .jpeg({ quality: 88 })
        .toFile(out + "/" + name + ".jpg");
    };
    await p.goto(base + "?en");
    await p.waitForSelector(".pool-game");
    await p.evaluate(() => {
      window.stepOnly = true;
      document.getElementById("tools").hidden = true;
      window.advance(1);
      return document.fonts.ready;
    });
    await p.waitForSelector("#pb-start");
    await p.selectOption("#pb-mode", "1");
    await p.click("#pb-start");
    await p.evaluate(() => window.advance(1));
    await snap("shot1");
    await p.click("#pb-shoot");
    await p.evaluate(() => window.advance(600));
    await p.click("#pb-options");
    await p.click('[data-variant="nine"]');
    await p.selectOption("#pb-theme", "1");
    await p.click("#pb-start");
    await p.click("#pb-shoot");
    await p.evaluate(() => window.advance(40));
    await snap("shot2");
    await p.evaluate(() => window.advance(600));
    await p.click("#pb-options");
    await p.selectOption("#pb-theme", "2");
    await p.click("#pb-school");
    await p.click('[data-lesson="13"]');
    await p.click("#pb-guide");
    await p.evaluate(() => window.advance(1));
    await snap("shot3");
    const code = await build({
      stdin: {
        contents: `
    import {sphere,cloth,cue} from "./arcade/pool/art";
    const c=document.querySelector("canvas").getContext("2d");
    const cols=cloth(0,false);
    c.drawImage(cols,0,0,1584,720);
    c.save();c.translate(1584/2,720/2);c.rotate(-.27);c.drawImage(cols,-950,-560,1900,1120);c.restore();
    const shade=c.createRadialGradient(925,310,115,850,300,825);shade.addColorStop(0,"#00000000");shade.addColorStop(1,"#001c35bf");c.fillStyle=shade;c.fillRect(0,0,1584,720);
    function orb(id,x,y,r,tilt){
      c.save();c.translate(x,y);c.rotate(tilt);
      c.shadowBlur=r*.2;c.shadowColor="#00111acc";c.shadowOffsetY=r*.11;
      sphere(c,id,0,0,r);c.restore();
    }
    orb(12,1330,87,90,.31);orb(15,1210,470,161,-.38);
    orb(9,699,532,148,.28);orb(8,900,228,216,-.09);
    orb(0,391,307,166,.1);
    c.save();c.translate(391,307);c.scale(5.3,5.3);cue(c,0,0,.24,.25);c.restore();
  `,
        resolveDir: process.cwd(),
      },
      bundle: true,
      format: "iife",
      write: false,
    });
    const artPage = await b.newPage({ viewport: { width: 1584, height: 720 } });
    await artPage.setContent(
      '<body style="margin:0"><canvas width="1584" height="720"></canvas></body>',
    );
    await artPage.addScriptTag({ content: code.outputFiles[0].text });
    const cover = await artPage.screenshot();
    await sharp(cover).webp({ quality: 92 }).toFile("arcade/pool/cover.webp");
    await sharp(cover)
      .resize(640)
      .jpeg({ quality: 89 })
      .toFile(out + "/cover.jpg");
  } finally {
    await b.close();
  }
}
