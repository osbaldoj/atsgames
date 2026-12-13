import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
const b = await chromium.launch({ channel: "chromium" });
try {
  const p = await b.newPage({
    viewport: { width: 1280, height: 720 },
    deviceScaleFactor: 1.25,
  });
  const source = await build({
    stdin: {
      contents: `import {Valley} from './sim';import {ValleyView} from './art';
 window.frame=(stage,cover)=>{
 const canvas=document.querySelector("canvas"),c=canvas.getContext("2d");
 canvas.width=1600;canvas.height=900;
 const v=new Valley(stage),view=new ValleyView(c),effects=[];
 view.resize(1600,900,0,0,v,1);
 const pads=[...v.map.pads];const total=stage?6:4;
 for(let i=0;i<total;i++){
   v.coins+=130;v.build(pads[Math.floor((i+.5)*pads.length/total)],(i+stage)%6);
 }
 v.wave=stage?4:1;v.begin();for(let j=0;j<405;j++)v.step(1/60);
 view.draw(v,-1,0,0,effects);
 if(cover){
  const shot=document.createElement("canvas");shot.width=canvas.width;shot.height=canvas.height;shot.getContext("2d").drawImage(canvas,0,0);
  const grad=c.createLinearGradient(0,0,0,900);grad.addColorStop(0,"#215981");grad.addColorStop(1,"#164066");
  c.fillStyle=grad;c.fillRect(0,0,1600,900);
  c.translate(800,450);c.rotate(-.115);c.scale(1.87,1.87);c.translate(-791,-411);c.drawImage(shot,0,0)
 }

 }`,
      resolveDir: "arcade/defense",
    },
    bundle: true,
    write: false,
  });
  await p.setContent(
    '<body style="margin:0"><canvas style="width:100vw;height:100vh"></canvas>',
  );
  await p.addScriptTag({ content: source.outputFiles[0].text });
  for (const [i, stage] of [0, 0, 2, 7].entries()) {
    await p.evaluate(
      ([stage, cover]) => window.frame(stage, cover),
      [stage, !i],
    );
    await sharp(await p.screenshot())
      .webp({ quality: 86 })
      .toFile("arcade/defense/" + (i ? "shot" + i : "cover") + ".webp");
  }
} finally {
  await b.close();
}
