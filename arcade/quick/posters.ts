import { craft, cosmos } from "../space-invasion/view";
import { landscape, draw as drawSnake, skins } from "../snake/art";
import { Play as Snake, index } from "../snake/rules";
import {
  colors,
  halo,
  dot,
  ring,
  line,
  tile,
  box,
  ship,
  jewel,
  rock,
  hole,
  label,
  tau,
  type Pen,
} from "./art";
import { bubble } from "../bubble-shooter/view";
import { piece, shapes } from "./shapes";
import { random } from "./model";
type Poster = [number, (c: Pen) => void];
const posters: Record<string, Poster> = {
  snake: [
    0,
    (c) => {
      const g = new Snake(0);
      g.body = [
        [9, 7],
        [8, 7],
        [7, 7],
        [7, 8],
        [7, 9],
        [6, 9],
        [5, 9],
        [5, 8],
        [5, 7],
        [4, 7],
        [3, 7],
        [2, 7],
      ].map(([x, y]) => index(x, y));
      g.food = index(11, 7);
      c.scale(1.68, 1.68);
      c.translate(-380, -310);
      drawSnake(c, g, skins[0], 0.63, false, -1, 0);
    },
  ],
  singularity: [
    1,
    (c) => {
      const rnd = random(212);
      for (let i = 0; i < 950; i++) {
        const a = rnd() * tau,
          r = 82 + rnd() ** 2 * 195;
        dot(
          c,
          Math.cos(a) * r,
          Math.sin(a) * r * 0.13 + 6,
          rnd() * 1.6,
          "#ff97485e",
        );
      }
      hole(c, 0, 0, 67);
    },
  ],
  "fusion-2048": [
    3,
    (c) => {
      for (const [x, y, n, i] of [
        [-135, -27, 512, 2],
        [-88, 45, 1024, 4],
        [81, -33, 256, 0],
        [0, 0, 2048, 3],
      ]) {
        const s = n === 2048 ? 113 : 80;
        tile(c, x - s / 2, y - s / 2, s, s, colors[i], 14);
        label(c, x, y + 1, n, n === 2048 ? 40 : 25, "#10182b");
      }
    },
  ],
  "brick-breaker": [
    4,
    (c) => {
      // Ringed sunset, jewel faces and a luminous return shot.
      c.save();
      c.translate(94, 47);
      c.rotate(-0.25);
      halo(c, 0, 0, 110, "#ff4269bb");
      const sun = c.createLinearGradient(0, -63, 0, 63);
      sun.addColorStop(0, "#ffcb65");
      sun.addColorStop(0.55, "#fe606e");
      sun.addColorStop(1, "#a5378e");
      dot(c, 0, 0, 65, sun);
      c.shadowBlur = 0;
      c.shadowOffsetY = 0;
      c.beginPath();
      c.arc(0, 0, 65, 0, tau);
      c.clip();
      for (let j = 0; j < 8; j++)
        line(c, -70, j * 8, 70, j * 8, "#461d60", 1 + j * 0.72);
      c.restore();
      c.save();
      c.shadowBlur = 0;
      c.shadowOffsetY = 0;
      c.beginPath();
      c.ellipse(94, 47, 104, 15, -0.25, 0, Math.PI);
      c.strokeStyle = "#ffd0a4cc";
      c.lineWidth = 2;
      c.stroke();
      c.restore();
      for (let i = 0; i < 22; i++) {
        if ([14, 17, 18, 19, 20].includes(i)) continue;
        const x = -210 + (i % 7) * 54,
          y = -111 + Math.floor(i / 7) * 31;
        const shade = ["#ff617b", "#ff9f55", "#ffde67", "#59f7c9"][
          Math.floor(i / 7)
        ];
        tile(c, x, y, 50, 26, shade, 6);
        c.save();
        c.shadowBlur = 0;
        c.shadowOffsetY = 0;
        line(c, x + 5, y + 3, x + 39, y + 3, "#ffffffbb", 2);
        line(c, x + 39, y + 6, x + 29, y + 17, "#ffffff52", 6);
        c.restore();
      }
      c.shadowBlur = 0;
      c.shadowOffsetY = 0;
      const glow = c.createLinearGradient(-71, 62, 5, -28);
      glow.addColorStop(0, "#00d3ff00");
      glow.addColorStop(1, "#b4fbff");
      c.fillStyle = glow;
      c.beginPath();
      c.moveTo(-84, 68);
      c.lineTo(-10, -39);
      c.lineTo(18, -15);
      c.closePath();
      c.fill();
      halo(c, 5, -29, 49, "#64ecff");
      dot(c, 5, -29, 16, "#fff");
      for (let j = 0; j < 16; j++) {
        const a = (tau * j) / 16,
          r = 25 + ((j * 19) % 33);
        const x = 5 + Math.cos(a) * r,
          y = -29 + Math.sin(a) * r;
        line(
          c,
          x,
          y,
          x + Math.cos(a) * 8,
          y + Math.sin(a) * 8,
          j % 2 ? "#fff" : "#ffe25a",
          3,
        );
      }
      halo(c, -93, 69, 94, "#34ecff89");
      box(c, -168, 59, 157, 24, 12, "#6affff");
      box(c, -156, 64, 133, 13, 7, "#123665");
      for (const x of [-159, -33]) box(c, x, 57, 13, 27, 5, "white");
      for (let j = 0; j < 3; j++) box(c, -107 + j * 14, 67, 8, 6, 2, "#84fcff");
    },
  ],
  "asteroid-rush": [
    2,
    (c) => {
      rock(c, -144, -60, 49, 0.3);
      rock(c, 88, -44, 43, 2);
      rock(c, 103, 75, 28, 0.6);
      rock(c, -214, 45, 24, 1);
      line(c, 13, 1, 55, -25, colors[0], 5);
      line(c, -82, 65, -205, 113, colors[2], 6);
      ship(c, -43, 25, 1, 3.4);
    },
  ],
  minesweeper: [
    2,
    (c) => {
      for (let i = 0; i < 15; i++) {
        const x = (i % 5) * 64 - 152,
          y = Math.floor(i / 5) * 64 - 64;
        tile(
          c,
          x - 30,
          y - 30,
          60,
          60,
          [2, 6, 7, 8, 12].includes(i) ? "#283850" : "#5187c1",
          9,
        );
        if (i === 7) {
          line(c, x - 9, y - 21, x - 9, y + 20, "white", 4);
          c.beginPath();
          c.moveTo(x - 7, y - 22);
          c.lineTo(x + 22, y - 10);
          c.lineTo(x - 7, y + 2);
          c.fillStyle = colors[1];
          c.fill();
        } else if ([2, 6, 8, 12].includes(i))
          label(c, x, y + 2, (i % 3) + 1, 35, colors[i % 3]);
      }
    },
  ],
  "bubble-shooter": [
    0,
    (c) => {
      c.shadowBlur = 0;
      c.shadowOffsetY = 0;
      halo(c, -20, -48, 219, "#1d96ce99");
      for (const [row, types] of [
        [0, [3, 2, 2, 4, 1, 3]],
        [1, [4, 2, 1, 1, 3]],
        [2, [0, 6, 0, 1, 3]],
      ] as const) {
        types.forEach((v, i) => {
          if (v)
            bubble(c, -209 + i * 65 + (row % 2) * 32, -106 + row * 56, v, 32);
        });
      }
      halo(c, -77, 20, 64, "#46ffe6aa");
      for (let i = 0; i < 14; i++) {
        const a = (i * tau) / 14,
          r = 20 + (i % 4) * 4;
        line(
          c,
          -77 + Math.cos(a) * r,
          18 + Math.sin(a) * r,
          -77 + Math.cos(a) * (r + 11),
          18 + Math.sin(a) * (r + 11),
          i % 2 ? "#fff" : "#7dffee",
          3,
        );
      }
      for (let i = 0; i < 5; i++)
        dot(c, -68 + 8 * i, 32 + 8 * i, 3.2, "#adfffc");
      bubble(c, 2, 99, 1, 36);
      for (let i = 0; i < 11; i++)
        ring(
          c,
          108 + 36 * Math.cos(i * 7),
          -48 + i * 15,
          (i % 3) * 4 + 2,
          "#afffff99",
          1.6,
        );
    },
  ],
  "falling-blocks": [
    4,
    (c) => {
      piece(c, shapes[4], -149, 12, 36, colors[2]);
      piece(c, shapes[6], -36, 16, 36, colors[1]);
      piece(c, shapes[3], 75, 9, 36, colors[0]);
      piece(c, shapes[2], -60, -85, 46, colors[3]);
      piece(c, shapes[1], -260, 10, 36, colors[4]);
    },
  ],
  "gravity-flip": [
    0,
    (c) => {
      for (const s of [-1, 1]) {
        line(c, -400, s * 82, 200, s * 82, colors[0], 5);
        tile(c, 101 * s, s > 0 ? 3 : -82, 36, 79, colors[5]);
      }
      for (let i = 1; i < 36; i++)
        dot(c, -i * 5, -30 + i * 2.3, 26 - i * 0.6, "#42edbf55");
      tile(c, -32, -62, 64, 64, colors[0], 16);
      box(c, -10, -47, 43, 29, 8, "#0c233b");
      dot(c, 20, -34, 6, "white");
    },
  ],
  "block-puzzle": [
    1,
    (c) => {
      piece(c, shapes[5], -66, -66, 44, colors[3]);
      piece(c, shapes[6], -192, -67, 44, colors[0]);
      piece(c, shapes[7], 63, -64, 41, colors[5]);
    },
  ],
  "space-invasion": [
    5,
    (c) => {
      c.shadowBlur = c.shadowOffsetY = 0;
      c.save();
      c.rotate(0.16);
      c.translate(-389, -120);
      c.scale(1.6, 1.6);
      c.translate(0, -182);
      cosmos(c, 1);
      c.restore();
      halo(c, 7, -34, 164, "#ff38736e");
      for (const side of [-1, 1]) {
        craft(c, 3, side * 137, -62, 3);
        craft(c, 1, side * 112, -12, 2.4);
        craft(c, 4, side * 80, 27, 1.75);
        halo(c, side * 40, 19, 22, "#ff3c708e");
        line(c, side * 40, 16, side * 45, 33, "#ff5065", 6);
        dot(c, side * 45, 33, 2, "#fff");
        line(c, side * 12, 20, side * 12, 44, "#a8fffe", 4);
        line(c, side * 12, 93, side * 12, 129, "#72f7ff", 8);
      }
      craft(c, 5, 0, -40, 4.8);
      halo(c, 0, 93, 81, "#36d8ff8f");
      craft(c, 0, 0, 79, 4.2);
    },
  ],
  orbit: [
    4,
    (c) => {
      for (const [x, y, r, i] of [
        [-172, 42, 52, 2],
        [64, -14, 57, 4],
      ]) {
        jewel(c, x, y, r, colors[i]);
        ring(c, x, y, r + 25, colors[i], 2);
      }
      ship(c, -50, 3, 1.2, 2.1);
      line(c, -127, 33, -90, 19, "white", 3);
    },
  ],
};
export function render(id: string) {
  const canvas = document.createElement("canvas");
  canvas.width = 1440;
  canvas.height = 600;
  const c = canvas.getContext("2d")!,
    [color, draw] = posters[id],
    hue = colors[color],
    rnd = random(66);
  c.scale(2.5, 2.5);
  c.fillStyle = "#090e1c";
  c.fillRect(0, 0, 576, 240);
  halo(c, 400, 120, 328, hue + "94");
  halo(c, 138, 240, 260, "#3962bd73");
  for (let i = 0; i < 310; i++) {
    const x = rnd() * 576,
      y = rnd() * 240;
    dot(c, x, y, rnd() * 1.1, "#ffffff91");
    if (i % 8 === 0) line(c, x, y, x - 15 - rnd() * 63, y + 9, hue + "30", 1);
  }
  if (id === "snake") landscape(c, 576, 240, 0);
  c.translate(id === "snake" ? 360 : 389, 120);
  c.rotate(id === "singularity" ? -0.065 : -0.16);
  c.shadowColor = "#03061575";
  c.shadowBlur = 18;
  c.shadowOffsetY = 9;
  draw(c);
  return canvas.toDataURL("image/webp", 0.93);
}
