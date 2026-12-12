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
      contents: `import {Ride} from './sim';import {Street} from './art'
 const v=new Street(document.querySelector('canvas'))
 v.resize(1)
 window.paint=(i)=>{
 const g=new Ride(i,i,(k,n)=>v.event(g,k))
 for(let f=0;f<2850&&!g.done;f++){
 const next=g.track.items.find(o=>o.x>=g.x)
 const dt=next?(next.x-g.x)/g.speed:5
 const ramp=g.surface?.kind==='ramp'&&g.x>g.surface.x+g.surface.w-.46
 const jump=g.on&&!g.grind&&(ramp||(next?.kind==='cone'||next?.kind==='box')&&dt<.32||next?.kind==='rail'&&dt<.25)
 g.step(!!jump,true,!g.on&&g.vel>1&&g.flips===0,g.vel<0)
 if(i===0&&g.grind&&g.x>14)break
 if(i===1&&g.grind&&g.x>47)break
 if(i===2&&g.y>2.38&&g.spin>0)break
 if(i===3&&g.grind&&g.y>1.93&&g.x>16)break
 }
 v.draw(g,i?1:1.89);return [g.x,g.y,g.time]
 }`,
      resolveDir: process.cwd() + "/arcade/skate",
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
      .toFile("arcade/skate/" + (i ? "shot" + i : "cover") + ".webp");
    await sharp(image)
      .resize(550)
      .jpeg()
      .toFile("/tmp/ats-skate-p" + i + ".jpg");
  }
} finally {
  await b.close();
}
