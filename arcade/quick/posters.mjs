import { chromium } from "playwright";
import { build } from "esbuild";
import { readFile, writeFile } from "node:fs/promises";
const { outputFiles } = await build({
  entryPoints: ["arcade/quick/posters.ts"],
  globalName: "posters",
  bundle: true,
  format: "iife",
  write: false,
});
const browser = await chromium.launch({ channel: "chromium" });
try {
  const p = await browser.newPage();
  await p.addScriptTag({ content: outputFiles[0].text });
  for (const id of process.argv.length > 2
    ? process.argv.slice(2)
    : JSON.parse(await readFile("arcade/editions.json")).find((e) =>
        e.games.includes("snake"),
      ).games) {
    const encoded = await p.evaluate((id) => posters.render(id), id);
    await writeFile(
      "arcade/" + id + "/cover.webp",
      Buffer.from(encoded.split(",")[1], "base64"),
    );
  }
} finally {
  await browser.close();
}
