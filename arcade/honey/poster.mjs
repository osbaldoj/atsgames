// Generate the cover and gallery from the same artwork and pilots as the game.
// Set FFMPEG to also refresh the five-second Arcade preview.
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
import { spawn } from "node:child_process";
import { once } from "node:events";
const b = await chromium.launch({ channel: "chromium" });
try {
  const p = await b.newPage({ viewport: { width: 1584, height: 720 } });
  await p.setContent(
    '<body style="margin:0"><canvas width="1584" height="720"></canvas>',
  );
  const src = await build({
    stdin: {
      contents: `
 import {Flight} from "./sim";
 import {routes} from "./routes";
 import {fly} from "./pilot";
 import {Apiary} from "./art";
 const c=document.querySelector("canvas").getContext("2d");
 import {loadArtwork} from "./media";
 import {icons} from "./sprites";
 window.assets=loadArtwork();
 window.cover=()=>{
   const art=new Apiary(c), f=new Flight(1729,undefined,undefined,routes.find(r=>r.id===11));
   art.backdrop(f,1584,720,1.6);
   for(let i=0;i<8;i++)art.stamp(icons.coin,50+i*90,350+94*Math.sin(i*.7),3+i*.4);
   art.bee(937,385,0,6.4,0);
   art.firefly(1340,265,4.2,1.8);
   art.firefly(1460,441,2.7,1.1);
 };
 window.scene=(id,skin)=>{
   const art=new Apiary(c),r=routes.find(r=>r.id===id),{keys}=fly(r);
   const f=new Flight(1234,s=>{if(s==="take"||s==="secret")art.burst(f.y,s==="take"?"#fff780":"white")},undefined,r);
   let i=0;
   window.render=target=>{
     while(i<target){
       const hold=keys[i]; f.step(hold,!i||hold&&!keys[i-1]); art.animate(1/60,f.y);i++;
     }
     art.draw(f,1584,720,f.time,skin);
   };
 }`,
      resolveDir: process.cwd() + "/arcade/honey",
    },
    bundle: true,
    write: false,
    format: "iife",
    loader: { ".webp": "dataurl", ".woff2": "dataurl" },
    define: { "import.meta.url": "location.href" },
  });
  await p.addScriptTag({ content: src.outputFiles[0].text });
  const image = async (name) =>
    sharp(await p.screenshot())
      .webp({ quality: 91 })
      .toFile("arcade/honey/" + name + ".webp");
  await p.evaluate(() => window.assets);
  await p.evaluate(() => cover());
  await image("cover");
  for (const [i, [route, skin, frame]] of [
    [2, 0, 359],
    [11, 0, 318],
    [6, 0, 317],
  ].entries()) {
    await p.evaluate(
      ([r, s, f]) => {
        scene(r, s);
        render(f);
      },
      [route, skin, frame],
    );
    await image("shot" + (i + 1));
  }
  if (process.env.FFMPEG) {
    await p.evaluate(() => scene(11, 6));
    const encoder = spawn(
      process.env.FFMPEG,
      [
        "-loglevel",
        "error",
        "-y",
        "-f",
        "image2pipe",
        "-framerate",
        "20",
        "-i",
        "-",
        "-an",
        "-vf",
        "scale=640:360",
        "-c:v",
        "libx264",
        "-pix_fmt",
        "yuv420p",
        "-crf",
        "26",
        "-movflags",
        "+faststart",
        "arcade/previews/honey-dash.mp4",
      ],
      { stdio: ["pipe", "inherit", "inherit"] },
    );
    const status = once(encoder, "exit");
    for (let j = 0; j < 108; j++) {
      await p.evaluate((n) => render(n), 174 + j * 3);
      if (
        !encoder.stdin.write(await p.screenshot({ type: "jpeg", quality: 94 }))
      )
        await once(encoder.stdin, "drain");
    }
    encoder.stdin.end();
    if ((await status)[0] !== 0) throw Error("Preview encoding failed");
  }
} finally {
  await b.close();
}
