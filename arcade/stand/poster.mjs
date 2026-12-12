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
      contents: `import {Grove} from './sim';import {Arena} from './art'
 const v=new Arena(document.querySelector('canvas'))
 v.resize(1)
 window.paint=(i)=>{
 const g=new Grove(i,i,i%3)
 if(!i){
 for(let j=0;j<9;j++)g.enemy(j,j*.71,2.1+j*.13)
 v.camera.zoom=2.31;v.camera.setViewOffset(1552,736,-248,0,1552,736);v.camera.updateProjectionMatrix()
 }else{
 v.camera.clearViewOffset();v.camera.zoom=1;v.camera.updateProjectionMatrix()
 for(let f=0;f<11300&&!g.over;f++){
 if(g.choices.length)g.choose(Math.max(0,g.choices.findIndex(k=>[0,1,2,4,5,6,7,16].includes(k))))
 g.step(Math.cos(f/75),Math.sin(f/75))
 if(g.time>45&&g.foes.length>=18&&g.effects.length>1)break
 }
 }
 v.draw(g);return [g.time,g.foes.length,v.renderer.info.render.calls]
 }`,
      resolveDir: process.cwd() + "/arcade/stand",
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
      .toFile("arcade/stand/" + (i ? "shot" + i : "cover") + ".webp");
    await sharp(image)
      .resize(550)
      .jpeg()
      .toFile("/tmp/ats-stand-p" + i + ".jpg");
  }
} finally {
  await b.close();
}
