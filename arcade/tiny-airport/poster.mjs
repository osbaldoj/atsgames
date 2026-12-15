// Render original map and aircraft art for the wide and square catalog crops.
import { build } from "esbuild";
import { chromium } from "playwright";
import sharp from "sharp";
const bundle = await build({
  stdin: {
    contents: 'export {Scene,jet} from "./art";export {Airport} from "./sim";',
    resolveDir: "arcade/tiny-airport",
    loader: "ts",
  },
  bundle: true,
  globalName: "airport",
  format: "iife",
  write: false,
});
const b = await chromium.launch({ channel: "chromium" });
try {
  const p = await b.newPage();
  await p.addScriptTag({ content: bundle.outputFiles[0].text });
  const data = await p.evaluate(() => {
    const canvas = document.createElement("canvas");
    canvas.width = 1440;
    canvas.height = 600;
    const c = canvas.getContext("2d"),
      g = new airport.Airport(1, true),
      s = new airport.Scene();
    g.s.cash = 5000;
    for (const index of [0, 1, 2]) g.act({ kind: "build", index });
    for (const index of [1, 2, 0]) g.act({ kind: "accept", index });
    c.save();
    c.translate(720, 300);
    c.rotate(-0.125);
    c.scale(2.16, 2.16);
    c.translate(-360, -213);
    s.paint(c, g, false);
    c.restore();
    const shade = c.createLinearGradient(0, 0, 1440, 150);
    shade.addColorStop(0, "#002437d9");
    shade.addColorStop(0.72, "#11315556");
    shade.addColorStop(1, "#1565921b");
    c.fillStyle = shade;
    c.fillRect(0, 0, 1440, 600);
    c.save();
    c.translate(942, 290);
    c.rotate(-0.57);
    for (const y of [-122, 122]) {
      const streak = c.createLinearGradient(-650, 0, -20, 0);
      streak.addColorStop(0, "#e8fbff00");
      streak.addColorStop(1, "#ffffffce");
      c.fillStyle = streak;
      c.beginPath();
      c.moveTo(-650, y - 34);
      c.lineTo(-650, y + 34);
      c.lineTo(-12, y + 4);
      c.lineTo(-12, y - 4);
      c.fill();
    }
    c.restore();
    airport.jet(c, 942, 290, -0.57, 0, 5.55);
    return canvas.toDataURL();
  });
  await sharp(Buffer.from(data.split(",")[1], "base64"))
    .webp({ quality: 93 })
    .toFile("arcade/tiny-airport/cover.webp");
} finally {
  await b.close();
}
