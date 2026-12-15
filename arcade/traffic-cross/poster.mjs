// Run with node --import tsx after the local Arcade server is up.
// BASE selects the server. FFMPEG enables a catalog preview and MOVIE a full replay.
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
import { spawn } from "node:child_process";
import { once } from "node:events";
import { routes } from "./city.ts";
import { pilot } from "./pilot.ts";
import { replay } from "./replay.mjs";
const folder = "arcade/traffic-cross/";
const b = await chromium.launch({ channel: "chromium" });
async function cover() {
  const p = await b.newPage({ viewport: { width: 1584, height: 720 } });
  await p.setContent(
    '<body style="margin:0"><canvas width="1584" height="720"></canvas>',
  );
  const src = await build({
    stdin: {
      resolveDir: process.cwd() + "/" + folder,
      contents: `
  import {bot,stamp,post,vehicle} from './view';
  const c=document.querySelector('canvas').getContext('2d');
  function art(x,y,scale,angle,draw){
    c.save();c.translate(x,y);c.rotate(angle);c.scale(scale,scale);draw();c.restore()
  }
  function bar(x,y,w,h,color){c.fillStyle=color;c.fillRect(x,y,w,h)}
  art(792,360,1,-.13,()=>{
    bar(-900,-550,1800,1100,'#54c694');
    for(let i=-9;i<=9;i++)bar(i*120,-520,112,1040,'#86d488');
    bar(-900,-265,1800,563,'#166368');
    bar(-900,-256,1800,539,'#ffe6a6');
    bar(-900,-235,1800,493,'#344769');
    for(let i=-9;i<=9;i++)bar(i*120,6,65,9,'#ffdc6c');
    for(let i=-4;i<=4;i++)bar(84,i*54-8,275,28,'#aec6d4');
    const car=(x,y,speed,col)=>art(x,y,6,0,()=>vehicle(c,0,0,{kind:'car',length:54,speed},col,false));
    car(-481,-116,1,'#ff6852');car(-120,136,-1,'#57d4ca');car(648,145,-1,'#ff6852');
    for(let i=0;i<3;i++){
       bar(-895,-180+i*48,178+i*20,11,'#ffe8b2');
       bar(130,93+i*42,200-i*26,9,'#8af4e4');
    }
  });
  art(1400,203,4.5,.1,()=>post(c,0,0,0));
  art(611,204,4,-.2,()=>stamp(c,0,0,0));
  art(480,340,5,-.27,()=>stamp(c,0,0,0));
  art(303,500,6,.14,()=>stamp(c,0,0,0));
  art(958,447,14,-.11,()=>bot(c,0,0,4,.2));
  `,
    },
    bundle: true,
    write: false,
    format: "iife",
  });
  await p.addScriptTag({ content: src.outputFiles[0].text });
  await image(p, "cover");
  await p.close();
}
const image = async (p, n) =>
  sharp(await p.screenshot())
    .webp({ quality: 91 })
    .toFile(folder + n + ".webp");
async function scene(viewport, locale) {
  const p = await b.newPage({ viewport, locale, hasTouch: true });
  await p.goto(
    (process.env.BASE || "http://127.0.0.1:8946") +
      "/games/traffic-cross/?lang=" +
      locale,
  );
  // Use a separate browser profile with the delivery map unlocked.
  await p.evaluate(
    (ids) => {
      const key = "ats.arcade.v1",
        data = JSON.parse(localStorage[key] || "{}");
      data.games ??= {};
      data.games["traffic-cross"] = {
        crossRoute: 0,
        crossSuit: 2,
        ...Object.fromEntries(ids.map((id) => ["deliveryStars" + id, 1])),
      };
      localStorage[key] = JSON.stringify(data);
    },
    routes.map((r) => r.id),
  );
  await p.reload();
  await p.tap("#play");
  await p.waitForSelector(".tx");
  await p.evaluate(() => document.fonts.ready);
  const { stopFrames, play } = replay(p);
  await stopFrames();
  const click = (sel) => p.locator(sel).evaluate((el) => el.click());
  async function select(id) {
    await click(".tx-open");
    await click('[data-route="' + id + '"]');
    const { inputs } = pilot(
      routes.find((r) => r.id === id),
      60,
      21,
    );
    return inputs;
  }
  return { p, play, select };
}
async function video(p, play, inputs, path, preview) {
  const enc = spawn(
    process.env.FFMPEG,
    [
      "-y",
      "-loglevel",
      "error",
      "-f",
      "image2pipe",
      "-framerate",
      "20",
      "-i",
      "-",
      "-an",
      ...(preview ? ["-vf", "scale=640:360"] : []),
      "-c:v",
      "libx264",
      "-pix_fmt",
      "yuv420p",
      "-crf",
      preview ? "24" : "18",
      "-movflags",
      "+faststart",
      path,
    ],
    { stdio: ["pipe", "inherit", "inherit"] },
  );
  const done = once(enc, "exit");
  for (let i = 0; i < inputs.length; i += 3) {
    await play(inputs.slice(i, i + 3));
    if (!preview && (await p.locator("#tx-next").count())) {
      await p.waitForSelector(".reward", { state: "detached" });
      await p.waitForTimeout(350);
    }
    const frame = await p.screenshot({ type: "jpeg", quality: 95 });
    const times = !preview && i + 3 >= inputs.length ? 40 : 1;
    for (let j = 0; j < times; j++)
      if (!enc.stdin.write(frame)) await once(enc.stdin, "drain");
  }
  enc.stdin.end();
  if ((await done)[0]) throw Error("Could not encode " + path);
}
try {
  await cover();
  const { p, play, select } = await scene({ width: 1120, height: 630 }, "en");
  for (const [i, [id, frame]] of [
    [1, 231],
    [13, 246],
    [18, 258],
  ].entries()) {
    const inputs = await select(id);
    await play(inputs.slice(0, frame));
    await image(p, "shot" + (i + 1));
  }
  if (process.env.FFMPEG) {
    const preview = await scene({ width: 1120, height: 630 }, "en");
    const inputs = await preview.select(8);
    await preview.play(inputs.slice(0, 126));
    await video(
      preview.p,
      preview.play,
      inputs.slice(126, 450),
      "arcade/previews/traffic-cross.mp4",
      true,
    );
  }
  if (process.env.FFMPEG && process.env.MOVIE) {
    const mobile = await scene({ width: 450, height: 900 }, "es");
    const inputs = await mobile.select(12);
    await video(
      mobile.p,
      mobile.play,
      inputs.concat(Array(27).fill("")),
      process.env.MOVIE,
      false,
    );
    await mobile.p.waitForSelector("#tx-next", { timeout: 2000 });
  }
} finally {
  await b.close();
}
