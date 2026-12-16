import * as fs from "node:fs/promises";
const icons =
  "search heart chevron-down chevron-right x gamepad-2 monitor smartphone tablet sliders-horizontal history circle-play calendar-days menu house user-round settings trophy shuffle arrow-down-to-line languages circle-help building-2 dice-5 globe star flame clock-3 users sparkles panel-left arrow-up-down compass cloud-download list-restart check arrow-left share-2".split(
    " ",
  );
export async function design(root, shell) {
  const dest = root + "/art/ui";
  await fs.cp("arcade/catalog/media", dest, { recursive: true });
  let sprite = "";
  const { icons: genres } = JSON.parse(
    await fs.readFile("arcade/catalog/options.json", "utf8"),
  );
  for (const id of new Set([...icons, ...Object.values(genres)])) {
    const file = await fs.readFile(
      "node_modules/lucide-static/icons/" + id + ".svg",
      "utf8",
    );
    sprite +=
      '<symbol id="' +
      id +
      '" viewBox="0 0 24 24">' +
      file.split(/<svg[^>]*>/)[1].split("</svg>")[0] +
      "</symbol>";
  }
  await fs.writeFile(
    dest + "/icons.svg",
    '<svg xmlns="http://www.w3.org/2000/svg">' + sprite + "</svg>",
  );
  await fs.copyFile(
    "node_modules/lucide-static/LICENSE",
    root + "/lucide-license.txt",
  );
  // The outlined logo still uses Fredoka. Only ship its license.
  await fs.copyFile(
    "node_modules/@fontsource-variable/fredoka/LICENSE",
    root + "/fredoka-license.txt",
  );
  for (const file of (await fs.readdir(dest)).sort())
    shell.push("/games/art/ui/" + file);
}
