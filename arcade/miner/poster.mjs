import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
const browser = await chromium.launch({ channel: "chromium" });
try {
  const page = await browser.newPage({
    viewport: { width: 1600, height: 900 },
  });
  const src = await build({
    bundle: true,
    write: false,
    stdin: {
      resolveDir: process.cwd(),
      contents: `
import * as T from 'three'
import {craft,mothership,crystal,nebula} from './arcade/miner/models'
import {light} from './arcade/kit/scene'
import {random} from './arcade/miner/sim'
const scene=new T.Scene(),cam=new T.OrthographicCamera(-6.4,6.4,3.6,-3.6,.1,120)
const r=new T.WebGLRenderer({antialias:true,preserveDrawingBuffer:true})
r.setSize(1600,900);document.body.style.margin=0;document.body.append(r.domElement)
light(scene,0xe1eeff,0xffc299)
cam.position.set(0,18,16);cam.lookAt(0,0,0)
const ship=craft(0)
ship.position.set(1.1,0,.35);ship.rotation.set(.08,2.34,.24);ship.scale.setScalar(2.23)
scene.add(nebula(),ship)
const station=mothership();station.position.set(5,-4,-7);station.scale.setScalar(.58);scene.add(station)
for(const [x,z,c,s] of [[-2.55,-.14,0x25f6ff,1.85],[5.7,5,0xffbc30,1.36],[-5.9,4.9,0xfa64fe,1.42],[-.7,-4.3,0xffba47,.48],[1.2,-5,0x85ffe7,.48],[-5.5,-3.4,0xfad161,.63]]){
const rock=crystal(Math.floor(15*x),c);rock.scale.setScalar(s);rock.position.set(x,-1,z);scene.add(rock)}
const rng=random(56)
for(let i=0;i<530;i++){
const d=.02+.065*rng()**4
const star=new T.Mesh(new T.OctahedronGeometry(d),new T.MeshBasicMaterial({color:i%3===0?0x50e8ff:0xffd394}))
star.position.set(rng()*17-8,-8,rng()*13-14);scene.add(star)
}
for(let i=0;i<90;i++){
const jet=new T.Mesh(new T.OctahedronGeometry(.043+rng()*.066),new T.MeshBasicMaterial({color:i%3===0?0x8cffff:0x21afff}))
jet.position.set((i%2?-.29:.29)+(rng()-.5)*.22,0,1+rng()*1.56);ship.add(jet)
}
r.render(scene,cam)
`,
    },
  });
  await page.addScriptTag({ content: src.outputFiles[0].text });
  const img = sharp(await page.screenshot());
  await img
    .clone()
    .resize(1280)
    .webp({ quality: 90 })
    .toFile("arcade/miner/cover.webp");
  await img.resize(720).jpeg().toFile("arcade-results/miner/poster.jpg");
} finally {
  await browser.close();
}
