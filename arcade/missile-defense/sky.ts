import { box, dot, line, halo, type Pen } from "../quick/art";
import { W, H, random } from "../quick/model";
import { field } from "../quick/series";
import { rules as r } from "./balance";

// Independent of the run seed. Render the landscape once per session.
const skies = [
  ["#080d27", "#383575", "#724dab52", "#191f52", "#29569b", "#85f9ff"],
  ["#05162e", "#156065", "#19e7b34a", "#0e354a", "#198891", "#b6ffe1"],
  ["#170f34", "#733d6e", "#f05e8849", "#4b234e", "#a85371", "#ffcda3"],
  ["#0d1233", "#52338e", "#796aff58", "#28134c", "#6f51ad", "#f8ceff"],
];
export function lunarSky(sector = 0) {
  const layer = document.createElement("canvas");
  layer.width = W * 3;
  layer.height = H * 3;
  const c = layer.getContext("2d")!;
  c.scale(3, 3);
  const colors = skies[sector];
  field(c, colors[0], colors[1]);
  halo(c, 94, 268, 230, colors[2]);
  halo(c, 267, 106, 150, "#397fff49");
  const rand = random(184 + sector);
  for (let i = 0; i < 155; i++) {
    const x = rand() * W,
      y = rand() * r.floor;
    dot(c, x, y, rand() + 0.18, i % 3 ? "#badeff80" : "#ffffffb5");
    if (i % 17 === 0) {
      line(c, x - 2, y, x + 2, y, "#caecff", 0.9);
      line(c, x, y - 3, x, y + 3, "#caecff", 0.9);
    }
  }
  c.save();
  if (sector === 1 || sector === 3) {
    for (let x = 0; x < W; x += 2) {
      const y = 98 + 32 * Math.sin(x / 56) + 16 * Math.cos(x / 29);
      const band = c.createLinearGradient(x, y - 85, x, y + 59);
      band.addColorStop(0, "#9cffe000");
      band.addColorStop(0.58, sector === 1 ? "#66ffbc38" : "#ba96ff3a");
      band.addColorStop(1, "#7affeb00");
      box(c, x, y - 85, 2, 144, 0, band);
    }
  }
  c.translate(sector % 2 ? 87 : 273, sector === 2 ? 158 : 121);
  c.rotate(-0.36);
  const orbit = (front: boolean) => {
    for (const [a, w, hue] of [
      [77, 8, "#75a5ea4a"],
      [86, 1.2, "#7cb7f690"],
      [65, 2, "#83e8ff60"],
    ] as const) {
      c.beginPath();
      c.ellipse(
        0,
        0,
        a,
        a * 0.21,
        0,
        front ? 0 : Math.PI,
        front ? Math.PI : Math.PI * 2,
      );
      c.strokeStyle = hue;
      c.lineWidth = w;
      c.stroke();
    }
  };
  if (sector !== 1) orbit(false);
  const globe = c.createRadialGradient(16, 23, 18, 3, 6, 52);
  globe.addColorStop(0, colors[3]);
  globe.addColorStop(0.76, colors[4]);
  globe.addColorStop(1, colors[5]);
  dot(c, 0, 0, 46, globe);
  c.save();
  c.clip();
  for (let i = 0; i < 16; i++)
    box(c, -50, rand() * 76 - 38, 100, rand() * 5, 0, "#4bb7e51a");
  c.restore();
  if (sector !== 1) orbit(true);
  if (sector > 0) {
    dot(c, 66, -37, 13, colors[4]);
    dot(c, 69, -40, 11, colors[3]);
    dot(c, -47, 48, 7, colors[5]);
    dot(c, -44, 46, 6, colors[3]);
  }
  c.restore();
  halo(c, 153, 348, 126, "#ff887b91");
  for (let j = 0; j < 3; j++) {
    const step = 8 - j * 2;
    for (let x = 0; x < W; x += step) {
      const y = Math.round(
        293 +
          j * 26 -
          25 * Math.cos(x / 34 + j * 2) -
          14 * rand() -
          10 * Math.sin(x / 10),
      );
      box(c, x, y, step, H - y, 0, ["#4d518b", "#333568", "#191e41"][j]);
      box(c, x, y, step, 2, 0, ["#837fbb", "#685e9d", "#474b79"][j]);
    }
  }
  box(c, 0, 369, W, 42, 0, "#080e20");
  for (let i = 0; i < 100; i++)
    box(c, rand() * W, 375 + rand() * 33, rand() * 15, 2, 1, "#4e65a028");
  return layer;
}
export function colony(
  c: Pen,
  x: number,
  index: number,
  hp: number,
  flash: number,
) {
  c.save();
  c.translate(x, 0);
  const accent = hp === 1 ? "#ff9b70" : "#5df1e1";
  if (hp) {
    halo(c, 0, 351, 64, flash ? "#ff5f4899" : "#52dbff4d");
    for (let i = -3; i <= 3; i++) {
      const h = 13 + ((i * i + index * 7 + 3 * i + 13) % 9) * 2;
      const u = i * 12 - 5;
      box(c, u, 368 - h, 10, h, 1, "#244776");
      box(c, u, 368 - h, 10, 2, 1, "#99dcff");
      for (let j = 0; j < h - 5; j += 5)
        box(c, u + 2, 372 - h + j, 3, 2, 0, j % 2 ? "#ffdb8e" : "#79d8ff");
    }
    line(c, 0, 320, 0, 346, "#aeeaff", 1.6);
    dot(c, 0, 319, 2, "#ffb878");
    const glass = c.createLinearGradient(0, 333, 0, 363);
    glass.addColorStop(0, "#d8ffff");
    glass.addColorStop(0.26, "#57d5ff");
    glass.addColorStop(1, "#103966");
    box(c, -19, 333, 38, 33, [19, 19, 1, 1], glass);
    box(c, -15, 348, 30, 4, 1, "#1e5284");
    box(c, -21, 354, 42, 15, 3, "#103051");
    box(c, -20, 354, 40, 3, 1, "#8ac4ff");
    box(c, -6, 357, 12, 12, [6, 6, 0, 0], "#ffda94");
    for (const side of [-1, 1]) box(c, side * 14 - 3, 360, 6, 3, 1, "#6bdaff");
  } else {
    for (let i = -3; i <= 3; i++)
      box(c, i * 10 - 4, 362 - ((i * i) % 5), 9, 9, 1, "#514762");
  }
  box(c, -48, 368, 96, 6, 3, "#182b50");
  box(c, -44, 368, 88, 2, 1, hp ? accent : "#6c5976");
  if (flash) box(c, -44, 333, 88, 39, 6, "#ff61385c");
  for (let i = 0; i < r.health; i++)
    box(
      c,
      (i - r.health / 2) * 17 + 1,
      383,
      14,
      6,
      2,
      i < hp ? accent : "#2d3b56",
    );
  c.restore();
}
