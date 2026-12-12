import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
import assert from "node:assert/strict";
const b = await chromium.launch({ channel: "chromium" });
try {
  const p = await b.newPage({ viewport: { width: 844, height: 390 } });
  await p.setContent(
    '<body style="margin:0;color:white;--x:14px;--top:12px;--bottom:12px"><canvas style="width:100vw;height:100vh"></canvas><div id="hud"></div></body>',
  );
  await p.addStyleTag({ path: "arcade/stand/style.css" });
  const bundle = await build({
    stdin: {
      contents: `import {create} from './game'
 window.setup=async()=>{
 let frame=0
 const ctx={saved:{},seed:1701,audio:{tone(){},noise(){}},hud:document.getElementById('hud'),canvas:document.querySelector('canvas'),t:(en,es)=>es,input:{axisX:0,axisY:0,tap(){return false},down(){return false}},save(){},finish(){}}
 const game=await create(ctx)
 game.resize(1);game.start()
 document.querySelector('#gs-begin').click()
 window.advance=time=>{
 for(let i=0;i<6000;i++){
 const snap=game.snapshot()
 if(snap.time>=time)break
 if(snap.choices.length)document.querySelector('.gs-panel button').click()
 ctx.input.axisX=Math.cos(frame/75);ctx.input.axisY=Math.sin(frame/75);frame++
 game.update(1/60)
 }
 game.draw()
 return game.snapshot()
 }
 }`,
      resolveDir: process.cwd() + "/arcade/stand",
    },
    bundle: true,
    write: false,
    format: "iife",
  });
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  await p.evaluate(() => window.setup());
  for (const sec of [13.2, 43.1, 50.2]) {
    const state = await p.evaluate((sec) => window.advance(sec), sec);
    assert(state.time >= sec);
    const hint = await p.locator(".gs-way").textContent(),
      alert = await p.locator(".gs-toast").textContent();
    console.log(sec, hint, alert);
    if (sec < 50) assert(hint.includes("Escudo"));
    if (sec > 40) assert(alert.includes("Guardián"));
    await sharp(await p.screenshot())
      .resize(680)
      .jpeg()
      .toFile("/tmp/ats-stand-beacon" + Math.floor(sec) + ".jpg");
  }
} finally {
  await b.close();
}
