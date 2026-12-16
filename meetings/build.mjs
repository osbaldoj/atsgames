import fs from "node:fs/promises";
import path from "node:path";
import { build } from "esbuild";
const outdir = path.join(process.argv[2], "meetings");
const result = await build({
  entryPoints: ["meetings/app.js", "meetings/theme.css"],
  bundle: true,
  external: ["/meetings/*"],
  format: "esm",
  minify: true,
  metafile: true,
  entryNames: "[name]-[hash]",
  outdir,
});
const files = Object.keys(result.metafile.outputs).map((f) => path.basename(f));
let html = await fs.readFile("meetings/index.html", "utf8");
for (const ext of ["js", "css"])
  html = html.replace(
    "@" + ext,
    files.find((f) => f.endsWith("." + ext)),
  );
const icons = JSON.parse(
  await fs.readFile("node_modules/lucide-static/icon-nodes.json", "utf8"),
);
html = html.replace(/@icon\(([\w-]+)\)/g, (_, name) => {
  const parts = icons[name].map(
    ([tag, attrs]) =>
      "<" +
      tag +
      " " +
      Object.entries(attrs)
        .map(([k, v]) => k + '="' + v + '"')
        .join(" ") +
      "/>",
  );
  return (
    '<svg aria-hidden="true" class="icon" viewBox="0 0 24 24">' +
    parts.join("") +
    "</svg>"
  );
});
await fs.writeFile(outdir + "/index.html", html);
await fs.cp("meetings/audio", outdir + "/audio", { recursive: true });
const font = "node_modules/@fontsource-variable/space-grotesk/";
await fs.copyFile(
  font + "files/space-grotesk-latin-wght-normal.woff2",
  outdir + "/grotesk.woff2",
);
const licenses = await Promise.all(
  [
    "meetings/credits.txt",
    font + "LICENSE",
    "node_modules/lucide-static/LICENSE",
  ].map((p) => fs.readFile(p, "utf8")),
);
await fs.writeFile(outdir + "/credits.txt", licenses.join("\n\n"));
