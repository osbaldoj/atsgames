import { backdrop, fruit, star } from "./art";
import type { Strings } from "./language";

type Card = { score: string; daily: boolean; theme: number; rtl: boolean };
const size = 1080;
const plum = "#492340";
const cream = "#fff9df";

// Render directly at export resolution. The preview and the shared PNG are
// identical and contain no profile, account, device or leaderboard identifiers.
export function scoreCard({ score, daily, theme, rtl }: Card, l: Strings) {
  const image = document.createElement("canvas");
  image.width = image.height = size;
  const label = daily ? l.daily : l.myBest;
  image.setAttribute("role", "img");
  image.setAttribute("aria-label", label + " · " + score);
  image.className = "scoreCard";
  const c = image.getContext("2d")!;
  backdrop(c, size, size, theme);
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.direction = rtl ? "rtl" : "ltr";
  const text = (
    value: string,
    y: number,
    px: number,
    width: number,
    color: string | CanvasGradient,
    outline = 0,
  ) => {
    c.font =
      "900 " +
      px +
      'px ui-rounded, "Arial Rounded MT Bold", "Avenir Next", system-ui, sans-serif';
    if (outline) {
      c.lineWidth = outline;
      c.strokeStyle = plum;
      c.strokeText(value, 540, y + outline * 0.3, width);
      c.strokeText(value, 540, y, width);
    }
    c.fillStyle = color;
    c.fillText(value, 540, y, width);
  };
  const panel = (
    x: number,
    y: number,
    w: number,
    h: number,
    r: number,
    fill: string,
  ) => {
    c.fillStyle = fill;
    c.beginPath();
    c.roundRect(x, y, w, h, r);
    c.fill();
  };
  c.save();
  c.translate(540, 428);
  for (let i = 0; i < 24; i++) {
    c.rotate(Math.PI / 12);
    c.fillStyle = "#fffbda32";
    c.beginPath();
    c.moveTo(0, 0);
    c.lineTo(-48, 740);
    c.lineTo(48, 740);
    c.fill();
  }
  c.restore();
  const title = c.createLinearGradient(0, 53, 0, 139);
  title.addColorStop(0, cream);
  title.addColorStop(0.48, "#fff79c");
  title.addColorStop(1, "#ffad29");
  text("FRUIT MERGE", 105, 110, 835, title, 19);
  for (const [tier, x, y, r, angle] of [
    [0, 110, 334, 70, -0.32],
    [3, 966, 324, 80, 0.4],
    [1, 224, 494, 137, -0.24],
    [4, 842, 488, 150, 0.28],
    [10, 530, 405, 213, -0.08],
  ])
    fruit(c, tier, x, y, r, angle);
  for (const [x, y, r] of [
    [82, 165, 37],
    [280, 260, 36],
    [173, 226, 14],
    [805, 242, 31],
    [1005, 174, 39],
    [97, 434, 19],
    [741, 325, 16],
    [965, 450, 18],
  ]) {
    star(c, x, y, r + 5, "#ffac21");
    star(c, x, y - 3, r, cream);
  }
  panel(76, 568, 928, 362, 86, plum);
  panel(87, 556, 906, 346, 78, "#f8a739");
  panel(87, 549, 906, 333, 78, cream);
  panel(107, 569, 866, 293, 61, "#ffda79");
  panel(114, 576, 852, 279, 56, cream);
  panel(260, 510, 560, 97, 48, plum);
  text(label, 558, 52, 495, "#ffe17a");
  text(score, 732, 183, 765, plum);
  for (const x of [182, 898]) star(c, x, 631, 25, "#ffac21", 5);
  text(l.beatMe, 950, 55, 870, cream, 12);
  text("atsgames.com/games/fruit-merge", 1020, 34, 854, "#fff6cd", 7);
  return image;
}

export function prepareFile(image: HTMLCanvasElement, score: number) {
  return new Promise<File>((resolve, reject) =>
    image.toBlob((blob) => {
      if (!blob) return reject(Error("No image"));
      resolve(
        new File([blob], "Fruit-Merge-" + score + ".png", { type: blob.type }),
      );
    }, "image/png"),
  );
}

export function downloadCard(file: File) {
  const a = document.createElement("a");
  a.download = file.name;
  a.href = URL.createObjectURL(file);
  document.body.append(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(a.href), 30000);
}
