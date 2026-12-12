import sharp from "sharp";
import fs from "node:fs/promises";
const dir = "arcade-results/matrix-chromium/";
const games = process.argv.slice(2);
for (const [k, w, h] of [
  ["390", 238, 515],
  ["844", 396, 183],
  ["page", 238, 515],
]) {
  const columns = k === "844" ? 2 : 4;
  const data = await Promise.all(
    games.map(async (g, i) => ({
      input: await sharp(dir + g + "-" + k + ".jpg")
        .resize(w, h)
        .toBuffer(),
      left: w * (i % columns),
      top: h * Math.floor(i / columns),
    })),
  );
  await sharp({
    create: {
      width: w * columns,
      height: h * Math.ceil(games.length / columns),
      channels: 3,
      background: "black",
    },
  })
    .composite(data)
    .jpeg({ quality: 91 })
    .toFile(dir + "sheet-" + k + ".jpg");
}
