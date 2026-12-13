import sharp from "sharp";
import { readFile } from "node:fs/promises";
const [dir, width = "390"] = process.argv.slice(2);
const { results } = JSON.parse(await readFile(dir + "/results.json"));
const cell = +width > 600 ? [350, 228] : [180, 410];
const cols = +width > 600 ? 3 : 6;
for (let page = 0; page * cols * 4 < results.length; page++) {
  const layers = [];
  const rows = results.slice(page * cols * 4, (page + 1) * cols * 4);
  for (const [i, { id }] of rows.entries()) {
    const left = (i % cols) * cell[0],
      top = Math.floor(i / cols) * cell[1];
    const input = await sharp(`${dir}/${id}-${width}.jpg`)
      .resize(cell[0] - 4, cell[1] - 22, {
        fit: "contain",
        background: "#101116",
      })
      .toBuffer();
    layers.push(
      { input, left, top },
      {
        input: Buffer.from(
          `<svg width="${cell[0]}" height="20"><text x="3" y="14" fill="white" font-size="13">${id}</text></svg>`,
        ),
        left,
        top: top + cell[1] - 22,
      },
    );
  }
  await sharp({
    create: {
      width: cell[0] * cols,
      height: cell[1] * Math.ceil(rows.length / cols),
      channels: 3,
      background: "#101116",
    },
  })
    .composite(layers)
    .jpeg({ quality: 90 })
    .toFile(`${dir}/sheet-${width}-${page}.jpg`);
}
