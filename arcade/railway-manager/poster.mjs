// Compose the catalog image from the same landscape, rolling stock and track geometry as play.
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
const code = await build({
  stdin: {
    contents:
      'export {Valley} from "./valley";export {Dispatch} from "./dispatch";',
    resolveDir: "arcade/railway-manager",
    loader: "ts",
  },
  bundle: true,
  format: "iife",
  globalName: "rail",
  write: false,
});
const b = await chromium.launch({ channel: "chromium" });
try {
  const p = await b.newPage();
  await p.addScriptTag({ content: code.outputFiles[0].text });
  const uri = await p.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1440;
    canvas.height = 600;
    const c = canvas.getContext("2d"),
      d = new rail.Dispatch(),
      scene = new rail.Valley();
    d.index = 1;
    d.launched = true;
    d.act("loop");
    scene.play(d, false);
    scene.step(0.335);
    c.fillStyle = "#0e3445";
    c.fillRect(0, 0, 1440, 600);
    c.translate(720, 300);
    c.rotate(-0.18);
    c.scale(3.05, 3.05);
    c.translate(-360, -267);
    scene.paint(c, d);
    c.resetTransform();
    const shade = c.createLinearGradient(0, 0, 1440, 200);
    shade.addColorStop(0, "#0b263fb8");
    shade.addColorStop(0.45, "#0b263f00");
    shade.addColorStop(1, "#0b263f36");
    c.fillStyle = shade;
    c.fillRect(0, 0, 1440, 600);
    return canvas.toDataURL();
  });
  await sharp(Buffer.from(uri.split(",")[1], "base64"))
    .webp({ quality: 92 })
    .toFile("arcade/railway-manager/cover.webp");
} finally {
  await b.close();
}
