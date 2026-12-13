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
import { piece, shapes } from "./shapes";
import { random } from "./model";
type Poster = [number, (c: Pen) => void];
const posters: Record<string, Poster> = {
  snake: [
    0,
    (c) => {
      const trail = [
        [50, -12],
        [16, -12],
        [-18, -12],
        [-52, -12],
        [-52, 22],
        [-52, 56],
        [-86, 56],
        [-120, 56],
        [-154, 56],
        [-154, 22],
        [-154, -12],
        [-154, -46],
        [-188, -46],
        [-222, -46],
        [-256, -46],
      ];
      trail.reverse().forEach(([x, y], i) => {
        tile(c, x - 18, y - 18, 36, 36, i === 14 ? "#afffae" : colors[0], 10);
      });
      for (const y of [-21, -3]) dot(c, 57, y, 5, "#101623");
      halo(c, 113, -12, 52, "#ff633cca");
      jewel(c, 113, -12, 20, colors[1]);
      line(c, 113, -30, 123, -40, colors[0], 7);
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
    1,
    (c) => {
      for (let i = 0; i < 18; i++) {
        if ([9, 14, 15, 16].includes(i)) continue;
        tile(
          c,
          -190 + (i % 6) * 58,
          -100 + Math.floor(i / 6) * 33,
          55,
          30,
          colors[1 + Math.floor(i / 6)],
          6,
        );
      }
      for (let i = 0; i < 30; i++)
        dot(c, 9 + i * 2.6, -16 + i * 2, 16 - i * 0.5, "#fffac244");
      dot(c, 9, -16, 15, "white");
      tile(c, 10, 66, 135, 19, colors[0], 10);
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
    4,
    (c) => {
      for (let j = 0; j < 3; j++)
        for (let i = 0; i < 6; i++) {
          if (j === 2 && i === 3) continue;
          jewel(
            c,
            -179 + 58 * i + (j % 2) * 29,
            -82 + 51 * j,
            29,
            colors[(i + j) % 4],
          );
        }
      for (let i = 0; i < 5; i++) dot(c, -5 - i * 10, 18 + i * 10, 3, "white");
      jewel(c, -68, 81, 28, colors[3]);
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
      for (let i = 0; i < 10; i++) {
        const x = -188 + (i % 5) * 72,
          y = -67 + Math.floor(i / 5) * 60,
          hue = colors[i < 5 ? 5 : 4];
        box(c, x - 25, y - 21, 50, 42, 14, hue);
        box(c, x - 18, y - 9, 36, 18, 7, "#182136");
        for (const s of [-1, 1]) {
          dot(c, x + s * 8, y, 4, "white");
          line(c, x + s * 21, y, x + s * 32, y + 13, hue, 6);
        }
      }
      ship(c, -17, 71, 0, 2.3);
      line(c, 39, 24, 39, 84, colors[1], 5);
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
  c.translate(389, 120);
  c.rotate(id === "singularity" ? -0.065 : -0.16);
  c.shadowColor = "#03061575";
  c.shadowBlur = 18;
  c.shadowOffsetY = 9;
  draw(c);
  return canvas.toDataURL("image/webp", 0.93);
}
