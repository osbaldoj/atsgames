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
  await p.addStyleTag({ path: "arcade/skate/style.css" });
  const bundle = await build({
    stdin: {
      contents: `import {create} from './game'
 window.setup=async()=>{
 let frame=0
 const ctx={saved:{},seed:1701,audio:{tone(){},noise(){}},hud:document.getElementById('hud'),canvas:document.querySelector('canvas'),t:(en,es)=>es,input:{axisX:0,axisY:0,tap(){return false},down(){return false}},save(){},finish(){}}
 const game=await create(ctx)
 game.resize(1);game.start()
 document.querySelector('#sk-track').click();document.querySelector('#sk-start').click()
 window.advance=stage=>{
 let jump=false,grind=false
 ctx.input.down=action=>action==='boost'?jump:action==='brake'?grind:false
 ctx.input.tap=action=>action==='boost'&&jump
 for(let i=0;i<120;i++){
 jump=stage===1&&i===0;grind=stage===2&&i===0
 game.update(1/60);game.draw()
 if(stage===0&&document.querySelector('[data-act="boost"].sk-now'))break
 if(stage===1&&document.querySelector('[data-act="brake"].sk-now'))break
 if(stage===2&&game.snapshot().y===0)break
 }
 return game.snapshot()
 }
 }`,
      resolveDir: process.cwd() + "/arcade/skate",
    },
    bundle: true,
    write: false,
    format: "iife",
  });
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  await p.evaluate(() => window.setup());
  for (const stage of [0, 1, 2]) {
    const state = await p.evaluate((stage) => window.advance(stage), stage);
    if (stage < 2) assert.equal(await p.locator(".sk-now").count(), 1);
    if (stage === 2) assert(state.score >= 85 && state.life === 3);
    console.log(stage, state.x, state.y, state.score);
    await sharp(await p.screenshot())
      .resize(680)
      .jpeg()
      .toFile("/tmp/ats-skate-timing" + stage + ".jpg");
  }
} finally {
  await b.close();
}
