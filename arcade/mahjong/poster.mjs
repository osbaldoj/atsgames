import { chromium } from "playwright";
import { build } from "esbuild";
import sharp from "sharp";
export async function poster(base) {
  const b = await chromium.launch({ channel: "chromium" });
  try {
    const p = await b.newPage({ viewport: { width: 1584, height: 720 } });
    await p.goto(base + "?en");
    await p.waitForSelector(".mj-face");
    await p.evaluate(() => {
      document.getElementById("tools").hidden = true;
      return document.fonts.ready;
    });
    async function capture(name) {
      const shot = await p.screenshot();
      await sharp(shot)
        .webp({ quality: 91 })
        .toFile("arcade/mahjong/" + name + ".webp");
      await sharp(shot)
        .resize(620)
        .jpeg({ quality: 90 })
        .toFile("arcade-results/mj/" + name + ".jpg");
    }
    for (const [i, layout] of [0, 17, 23].entries()) {
      await p.click("[data-op=menu]");
      await p.selectOption("[data-choice=layout]", String(layout));
      await p.selectOption("[data-choice=theme]", String(i));
      await p.click("[data-op=apply]");
      if (i === 1) {
        await p.click("[data-op=hint]");
      }
      if (i === 2) {
        await p.click("[data-op=hint]");
        await p.locator(".mj-hint").first().click();
        await p.locator(".mj-hint:not(.mj-picked)").first().click();
      }
      await p.mouse.move(0, 0);
      await p.waitForTimeout(470);
      await capture("shot" + (i + 1));
    }
    const art = await build({
      stdin: {
        contents: `
  import {icons,landscape} from "./arcade/mahjong/art";
  const root=document.querySelector(".mj");
  root.dataset.theme="0";root.innerHTML=landscape;
  function tile(id,x,y,angle,w){
    const el=document.createElement("button");
    el.className="mj-face";el.innerHTML=icons[id].art;
    Object.assign(el.style,{width:w+"px",height:w*1.19+"px",left:x+"px",top:y+"px",transform:"rotate("+angle+"deg)",boxShadow:"inset 4px 6px #fff,inset -3px -5px #e3bb78,2px 12px #d5ae6c,4px 27px #015e52,4px 32px #003631,4px 40px 21px #0a242876"});root.append(el)
  }
  tile(8,466,204,-18,252);tile(20,953,184,19,270);tile(0,677,112,-3.5,340);
  for(let i=0;i<48;i++){
    const px=(i*593)%1590,py=(i*349)%740;
    if(px>479&&px<1192&&py>82&&py<622)continue;
    const leaf=document.createElement("i");
    leaf.style.cssText="position:absolute;left:"+px+"px;top:"+py+"px;width:"+(12+i%5*6)+"px;aspect-ratio:1.7;background:linear-gradient(120deg,#ffc9bf,#ed717e);border-radius:85% 0;transform:rotate("+(i*91)+"deg);opacity:"+(i%4*.14+.57);
    root.append(leaf);
  }
 `,
        resolveDir: process.cwd(),
      },
      bundle: true,
      write: false,
      format: "iife",
    });
    await p.addScriptTag({ content: art.outputFiles[0].text });
    await capture("cover");
  } finally {
    await b.close();
  }
}
