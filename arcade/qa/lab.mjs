// Local isolated preview, one source folder per port. No production output or cache worker.
import { build } from "esbuild";
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname } from "node:path";
const [folder, port = "8813"] = process.argv.slice(2);
if (!/^[a-z0-9-]+$/.test(folder))
  throw Error("node arcade/qa/lab.mjs <folder> [port]");
const path = "arcade/" + folder + "/";
const text = (file) => readFile(file, "utf8");
const mime = {
  ".html": "text/html",
  ".css": "text/css",
  ".js": "text/javascript",
  ".woff2": "font/woff2",
  ".png": "image/png",
  ".webp": "image/webp",
  ".webmanifest": "application/manifest+json",
};
const original = JSON.parse(await text("arcade/catalog.json")).find(
  (g) => g.source === folder,
);
const files = new Map();
for (const name of [
  "display.woff2",
  "sans.woff2",
  "app.webmanifest",
  "icon-180.png",
  "icon-192.png",
  "icon-512.png",
])
  files.set(
    name,
    await readFile("dist/games/" + name).catch(() => Buffer.alloc(0)),
  );
createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://localhost");
    const key = url.pathname.replace(/^\/games\//, "");
    const data = async () => {
      if (key === "sw.js")
        return 'self.addEventListener("install",()=>self.skipWaiting())';
      if (key === "favicon.ico" || key === "/favicon.ico") return "";
      if (files.has(key)) return files.get(key);
      if (key === "style.css")
        return (
          (await text("arcade/style.css")) +
          "\n" +
          (await text(path + "style.css").catch(() => ""))
        );
      if (key === "index.js" || key === "game.js") {
        const entry = key === "index.js" ? "arcade/main.ts" : path + "game.ts";
        return (
          await build({
            bundle: true,
            entryPoints: [entry],
            format: "esm",
            write: false,
            define: { __QA__: "true", __ROOMS__: "false" },
          })
        ).outputFiles[0].contents;
      }
      if (/^art\/[\w.-]+\.webp$/.test(key))
        return readFile(path + key.slice(4))
          .catch(() => readFile("arcade/art/" + key.slice(4)))
          .catch(() => readFile("arcade/art/highway.webp"));
      const g = {
        id: folder,
        title: folder,
        description: [folder, folder],
        genre: ["Lab", "Lab"],
        cover: "cover.webp",
        shots: [],
        players: 1,
        inputs: ["touch", "keyboard", "gamepad"],
        controls: ["Lab", "Lab"],
        category: "casual",
        ...original,
        ...JSON.parse(await text(path + "listing.json").catch(() => "{}")),
        feature: 1,
        offline: false,
        url: "/games/game.js",
      };
      // Isolated labs open the fixture detail. The real root is a collection.
      if (!key) {
        res.writeHead(302, { Location: `/games/${g.id}/${url.search}` });
        res.end();
        return;
      }
      return (await text("arcade/page.html"))
        .replaceAll("$title", g.title)
        .replaceAll("$canonical", "/games/")
        .replaceAll("$summary", g.title)
        .replace("$image", "/games/art/" + g.cover)
        .replace("$main", "/games/index.js")
        .replace("$catalog", JSON.stringify([g]).replaceAll("'", "&#39;"));
    };
    const result = await data();
    if (res.writableEnded) return;
    res.writeHead(200, {
      "content-type": (mime[extname(key)] || "text/html") + "; charset=utf-8",
      "cache-control": "no-store",
      "Content-Security-Policy":
        "default-src 'self';script-src 'self' 'wasm-unsafe-eval';frame-ancestors 'none'",
    });
    res.end(result);
  } catch (error) {
    res.writeHead(500);
    res.end(String(error));
    console.error(error);
  }
}).listen(+port, "127.0.0.1", () =>
  console.log("http://127.0.0.1:" + port + "/games/"),
);
