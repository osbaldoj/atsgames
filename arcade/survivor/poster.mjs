import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
const b = await chromium.launch({ channel: "chromium" });
try {
  const p = await b.newPage({ viewport: { width: 1552, height: 736 } });
  await p.setContent(
    '<body style="margin:0"><canvas width="1552" height="736"></canvas>',
  );
  const bundle = await build({
    stdin: {
      contents: `import {Castaway} from './sim';import {Tropic} from './art'
 const v=new Tropic(document.querySelector('canvas'))
 v.resize(1)
 window.paint=(i)=>{
 const g=new Castaway({},(a,n,o)=>v.emit(a,n,o,g.time))
 v.camera.clearViewOffset();v.camera.zoom=1
 if(!i){
 g.x=.38;g.z=.25;g.stage=3;g.time=4.74;g.angle=-.35
 v.camera.zoom=1.49;v.camera.setViewOffset(1552,736,-238,-28,1552,736)
 }else{
 for(let f=0;f<18000&&g.stage<[0,3,5,7][i];f++){
 if(g.busy<=0&&!g.destination){
 if(g.focus){if(g.bite)g.act()}
 else if(g.goal&&g.nearby===g.goal)g.act()
 else if(g.goal)g.guide()
 }
 g.step(0,0)
 }
 for(let j=0;j<55;j++)g.step(0,0)
 }
 v.camera.updateProjectionMatrix()
 v.paint(g);return [g.stage,g.time,v.renderer.info.render.calls]
 }`,
      resolveDir: process.cwd() + "/arcade/survivor",
    },
    bundle: true,
    write: false,
    format: "iife",
  });
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  for (let i = 0; i < 4; i++) {
    console.log(await p.evaluate((i) => window.paint(i), i));
    const image = await p.screenshot();
    await sharp(image)
      .webp({ quality: 91 })
      .toFile("arcade/survivor/" + (i ? "shot" + i : "cover") + ".webp");
    await sharp(image)
      .resize(550)
      .jpeg()
      .toFile("/tmp/ats-survivor-p" + i + ".jpg");
  }
} finally {
  await b.close();
}
