import { build } from "esbuild";
import { chromium, webkit } from "playwright";
import assert from "node:assert/strict";
import sharp from "sharp";
import { mkdir, readFile } from "node:fs/promises";
import { createServer } from "node:http";
const dir = "arcade-results/fruit",
  src = "arcade/fruit/";
await mkdir(dir, { recursive: true });
const assets = process.argv.includes("--assets");
const files = {
  "/": [
    "text/html",
    `<!doctype html><html><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><link rel="stylesheet" href="/style.css"></head><body class="playing"><main><canvas></canvas><div id="hud"></div><div id="tools"><button class="icon">♫</button><button class="icon">⛶</button><button class="icon" id="pause">Ⅱ</button></div><div id="panel"></div></main><script type="module" src="/game.js"></script></body></html>`,
  ],
  "/favicon.ico": ["image/png", ""],
  "/style.css": [
    "text/css",
    (await readFile("arcade/style.css", "utf8")) +
      "\n" +
      (await readFile(src + "style.css", "utf8")),
  ],
  "/sans.woff2": [
    "font/woff2",
    await readFile(
      "node_modules/@fontsource-variable/space-grotesk/files/space-grotesk-latin-wght-normal.woff2",
    ),
  ],
  "/game.js": [
    "text/javascript",
    (
      await build({
        stdin: {
          resolveDir: process.cwd(),
          contents: `
 import {create} from './arcade/fruit/game';
 import {backdrop,fruit} from './arcade/fruit/art';
 import {Input} from './arcade/kit/input';
 import {Sound} from './arcade/kit/sound';
 const query=new URLSearchParams(location.search);
 const audio=new Sound(.35),input=new Input(),canvas=document.querySelector('canvas'),hud=document.querySelector('#hud');
 input.playing=true;
 const saved=JSON.parse(localStorage.getItem("local-test")||"{}");
 addEventListener("pointerdown",()=>audio.unlock(),{once:true});
 let paused=false;
 const g=window.g=await create({seed:1324,canvas,hud,saved,audio,input,sensitivity:1,reducedMotion:query.has('reduce'),t:(a,b)=>query.has('es')?b:a,save(values){Object.assign(saved,values);localStorage.setItem('local-test',JSON.stringify(saved))},finish(score,details,victory){window.result={score,details,victory}}});
 const resize=()=>g.resize(1);
 window.addEventListener('resize',resize);resize();g.start();g.draw(0);
 document.getElementById('pause').onclick=()=>{ paused=!paused;paused?g.pause():g.resume() };
 window.tick=(frames=1)=>{
  if(paused)return;
  for(let i=0;i<frames;i++){input.poll();g.update(1/60);input.edges.clear()}
  g.draw(0)
 }
 if(query.has('live')){
  const frame=()=>{window.tick();requestAnimationFrame(frame)};requestAnimationFrame(frame)
 }
 window.dropAt=(x,frames)=>{
  const {box}=g.snapshot();
  const event=new PointerEvent('pointermove',{clientX:box.left+x*box.scale,pointerType:'mouse'});
  canvas.dispatchEvent(event);input.edges.add('boost');window.tick(frames)
 }
 window.cover=()=>{
   hud.hidden=true;
   document.getElementById('tools').hidden=true;
   const c=canvas.getContext('2d');backdrop(c,canvas.width,canvas.height,0);
   c.lineCap='round';
   for(const [tier,x,y,r,a] of [
    [6,146,550,117,-.23],[2,366,591,123,.1],[5,635,623,153,-.25],
    [10,1155,341,269,.24],[3,1497,617,155,-.15],[4,842,499,175,-.23],
    [1,816,190,114,.17],[0,1436,209,96,.25],[5,1127,625,191,-.04],[2,1354,494,106,.28]
   ])fruit(c,tier,x,y,r,a)
 };
`,
        },
        format: "esm",
        bundle: true,
        write: false,
      })
    ).outputFiles[0].contents,
  ],
};
const server = createServer((req, res) => {
  const item = files[new URL(req.url, "http://localhost").pathname] || [
    "text/plain",
    "",
  ];
  res.writeHead(200, {
    "Content-Type": item[0] + "; charset=utf-8",
    "Content-Security-Policy":
      "default-src 'self'; script-src 'self'; style-src 'self'; frame-ancestors 'none'",
  });
  res.end(item[1]);
});
await new Promise((r) => server.listen(0, "127.0.0.1", r));
const origin = "http://127.0.0.1:" + server.address().port;
if (process.argv.includes("--serve")) console.log(origin + "/?live&es");
else
  try {
    for (const engine of [chromium, webkit]) {
      const desktop = engine === chromium;
      const b = await engine.launch(desktop ? { channel: "chromium" } : {});
      try {
        const p = await b.newPage({
          viewport: { width: 390, height: 844 },
          hasTouch: true,
          isMobile: !desktop,
        });
        const errors = [];
        p.on("pageerror", (e) => errors.push(String(e)));
        p.on("console", (m) => {
          if (m.type() === "error") errors.push(m.text());
        });
        p.setDefaultTimeout(5000);
        const state = () => p.evaluate(() => g.snapshot());
        const tick = (n = 1) => p.evaluate((n) => tick(n), n);
        const launch = async (query = "") => {
          await p.goto(origin + "/?" + query);
          await p.waitForSelector("#fruit-merge");
          await p.evaluate(() => document.fonts.ready);
          await tick();
        };
        const shot = async (name, file) => {
          if (!desktop) return;
          const data = await p.screenshot();
          await sharp(data)
            .resize({ width: Math.min(800, p.viewportSize().width) })
            .jpeg({ quality: 90 })
            .toFile(dir + "/" + name + ".jpg");
          if (assets && file)
            await sharp(data)
              .webp({ quality: 92 })
              .toFile(src + file + ".webp");
        };
        const size = async (width, height) => {
          await p.setViewportSize({ width, height });
          await p.waitForTimeout(50);
          await p.evaluate(() => g.resize(1));
          await tick();
        };
        const drops = async (n, frames = 49) =>
          p.evaluate(
            ([n, frames]) => {
              for (let i = 0; i < n && !window.result; i++) {
                const { fruits, active, drops } = g.snapshot(),
                  xs = fruits
                    .filter((f) => f.tier === active)
                    .sort((a, b) => a.y - b.y);
                dropAt(xs[0]?.x ?? ((drops * 139 + 50) % 355) + 17, frames);
              }
            },
            [n, frames],
          );
        await launch("es");
        await shot("first");
        const initial = await state(),
          x = initial.box.left + initial.aim * initial.box.scale;
        await p.tap("canvas", { position: { x, y: 350 } });
        await tick(55);
        assert.equal((await state()).drops, 1);
        assert((await state()).merges >= 1);
        await p.tap("#pause");
        const frozen = await state();
        await tick(100);
        assert.deepEqual(await state(), frozen);
        await p.tap("#pause");
        await p.keyboard.down("ArrowRight");
        await tick(9);
        await p.keyboard.up("ArrowRight");
        assert((await state()).aim > frozen.aim);
        await p.keyboard.press("Space");
        await tick(55);
        assert.equal((await state()).drops, 2);
        await drops(14);
        assert.equal((await state()).sun, 5);
        const prior = await state();
        await p.tap("#fm-sun");
        await tick();
        assert.equal((await state()).active, prior.active + 1);
        await drops(14);
        assert((await state()).bank >= 8);
        await p.tap("#fm-skin");
        await tick();
        assert.equal((await state()).theme, 1);
        await shot("mobile");
        for (const [w, h] of [
          [320, 568],
          [375, 667],
          [390, 844],
          [428, 926],
          [844, 390],
          [926, 428],
          [768, 1024],
          [1024, 768],
          [1366, 768],
          [1920, 1080],
          [2560, 1440],
        ]) {
          await size(w, h);
          const { box } = await state();
          assert(
            box.left >= 0 &&
              box.top >= 0 &&
              box.left + 390 * box.scale <= w &&
              box.top + 516 * box.scale <= h + 1,
            "board " + w,
          );
          assert(
            await p.evaluate(() =>
              [...document.querySelectorAll("button:not([hidden])")].every(
                (n) => {
                  const r = n.getBoundingClientRect();
                  return (
                    r.left >= 0 &&
                    r.right <= innerWidth + 1 &&
                    r.top >= 0 &&
                    r.bottom <= innerHeight + 1 &&
                    document.elementFromPoint(
                      r.x + r.width / 2,
                      r.y + r.height / 2,
                    ) === n
                  );
                },
              ),
            ),
            String(w),
          );
          if (w === 844 || w === 1366) await shot("wide-" + w);
        }
        await size(1280, 720);
        await launch();
        assert.equal((await state()).theme, 1);
        assert((await state()).peak > 0);
        await drops(65);
        await tick(20);
        await shot("dusk", "shot2");
        await p.click("#fm-skin");
        await tick();
        assert.equal((await state()).theme, 2);
        await drops(37);
        await shot("night", "shot3");
        await p.click("#fm-skin");
        await tick();
        assert.equal((await state()).theme, 0);
        await drops(19);
        await shot("day", "shot1");
        await drops(390);
        assert(
          await p.evaluate(() => !!window.result && !window.result.victory),
        );
        await launch("reduce&es");
        await p.click("#fm-mode");
        await tick();
        assert((await state()).daily);
        await drops(29);
        await shot("daily");
        const penultimate = await state();
        assert(!(await p.evaluate(() => !!window.result)));
        await drops(1);
        await tick(325);
        const result = await p.evaluate(() => window.result);
        assert(result && result.score >= penultimate.score);
        await launch("reduce&es");
        assert((await state()).daily);
        assert.equal((await state()).dayPeak, result.score);
        await drops(29);
        assert.equal((await state()).score, penultimate.score);
        await size(1584, 720);
        await p.evaluate(() => window.cover());
        await shot("cover", "cover");
        await p.evaluate(() => g.destroy());
        assert.equal(await p.locator("#fruit-merge").count(), 0);
        console.log(
          engine.name(),
          "11 layouts, tap, arrow, keyboard, merges, ripening, unlocks, persistence, daily, replay, pause, failure, disposal",
          result,
          errors,
        );
        assert.deepEqual(errors, []);
      } finally {
        await b.close();
      }
    }
  } finally {
    server.close();
  }
