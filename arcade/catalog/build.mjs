import * as fs from "node:fs/promises";
const icons =
  "search heart chevron-down chevron-right x gamepad-2 monitor smartphone tablet sliders-horizontal history circle-play calendar-days menu house user-round settings trophy shuffle arrow-down-to-line languages circle-help building-2 dice-5 globe star flame clock-3 users sparkles panel-left arrow-up-down compass cloud-download list-restart check arrow-left share-2".split(
    " ",
  );
export async function design(root, shell) {
  const dest = root + "/art/ui";
  await fs.cp("arcade/catalog/media", dest, { recursive: true });
  let sprite = "";
  for (const id of icons) {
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
  for (const family of ["fredoka", "nunito-sans"]) {
    const path = "node_modules/@fontsource-variable/" + family;
    await fs.copyFile(
      path + "/files/" + family + "-latin-wght-normal.woff2",
      dest + "/" + family + ".woff2",
    );
    await fs.copyFile(path + "/LICENSE", root + "/" + family + "-license.txt");
  }
  for (const file of (await fs.readdir(dest)).sort())
    shell.push("/games/art/ui/" + file);
}
