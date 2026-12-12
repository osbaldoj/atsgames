import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
const b = await chromium.launch({ channel: "chromium" });
try {
  const p = await b.newPage({ viewport: { width: 1584, height: 720 } });
  await p.setContent(
    '<body style="margin:0"><canvas width="1584" height="720"></canvas>',
  );
  const src = await build({
    stdin: {
      contents: `import {Flight,center} from './sim';import {Apiary} from './art'
const f=new Flight(1729),c=document.querySelector('canvas').getContext('2d'),art=new Apiary(c)
let hold=false
window.render=target=>{
 while(f.time<target){
 const g=f.gates.find(g=>!g.passed)
 const before=hold
 hold=f.y+f.speed*.09>center(g,f.time)
 f.step(hold,(!before&&hold)||!f.active);art.animate(1/60,f.y)
 if(f.life===0)throw Error('pilot failed')
 }
 art.draw(f,1584,720,f.time,0)
}
window.cover=()=>{
 art.backdrop(f,1584,720,1.6)
 for(let i=0;i<8;i++)art.flower(60+i*220,677+Math.sin(i)*61,98+i*2,i%2?'#fff5a0':'#ff8370',i)
 for(let i=0;i<17;i++)art.comb(i*51,320+80*Math.sin(i*.4),12+i,'#ffeb62')
 art.bee(1050,337,1.5,6.7,f,0)
 art.flower(1472,282,145,'#fff5de',.4)
}`,
      resolveDir: process.cwd() + "/arcade/honey",
    },
    bundle: true,
    write: false,
    format: "iife",
  });
  await p.addScriptTag({ content: src.outputFiles[0].text });
  for (const [i, t] of [0, 3, 18, 32, 42, 57].entries()) {
    await p.evaluate((t) => (t ? window.render(t) : window.cover()), t);
    const image = await p.screenshot();
    if (i <= 3)
      await sharp(image)
        .webp({ quality: 91 })
        .toFile("arcade/honey/" + (i ? "shot" + i : "cover") + ".webp");
    await sharp(image)
      .resize(420)
      .jpeg()
      .toFile("/tmp/ats-honey-a" + i + ".jpg");
  }
} finally {
  await b.close();
}
