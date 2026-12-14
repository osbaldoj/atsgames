import { box, dot, line, halo, type Pen } from "../quick/art";
import { field, stars } from "../quick/series";
export function poly(c: Pen, col: string, ...p: number[]) {
  c.beginPath();
  for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  c.closePath();
  c.fillStyle = col;
  c.fill();
}
export function pine(c: Pen, x: number, y: number, k = 1) {
  box(c, x - 1, y - 7 * k, 3, 8 * k, 1, "#493345");
  for (let i = 0; i < 2; i++) {
    const a = y - (5 + i * 6) * k,
      b = (9 - 2 * i) * k;
    poly(c, i ? "#42b88f" : "#207463", x - b, a, x + b, a, x, a - 14 * k);
    poly(c, "#18344c55", x, a, x + b, a, x, a - 14 * k);
  }
}
export function orb(c: Pen, x: number, y: number, r: number, col: string) {
  halo(c, x, y, r * 2, col + "59");
  dot(c, x, y, r, col);
  c.save();
  c.beginPath();
  c.arc(x, y, r, 0, Math.PI * 2);
  c.clip();
  for (let i = -3; i <= 3; i++)
    line(
      c,
      x - r,
      y + (i * r) / 4,
      x + r,
      y + (i * r) / 4 - r / 4,
      "#fff3",
      i % 2 ? 2 : r / 8,
    );
  dot(c, x + r * 0.5, y + r * 0.3, r * 0.9, "#12204451");
  c.restore();
}
export function landscape(c: Pen, scene: number, clock = 0) {
  const night = scene === 2;
  const palettes = [
    ["#409bde", "#ffdab6", "#ffc977", "#30769a", "#134567"],
    ["#ac527e", "#ffc276", "#ffed94", "#844561", "#452f59"],
    ["#101239", "#855b96", "#72f2de", "#303a78", "#111f49"],
  ];
  const [a, b, sun, sea, deep] = palettes[scene];
  const sky = c.createLinearGradient(0, 0, 0, 194);
  sky.addColorStop(0, a);
  sky.addColorStop(1, b);
  box(c, 0, 0, 360, 194, 0, sky);
  if (night) stars(c, clock, "#ff98cd");
  const sx = [258, 107, 232][scene];
  orb(c, sx, 103, night ? 48 : 32, sun);
  for (let i = 0; i < 6; i++) {
    const x = ((i * 127 + clock * 3) % 460) - 60,
      y = 50 + i * 17;
    box(c, x, y, 60, 4, 2, "#fff6");
    box(c, x + 19, y - 5, 24, 7, 4, "#fff4");
  }
  for (let j = 0; j < 2; j++) {
    for (let i = 0; i < 6; i++) {
      const x = i * 82 - 28 + j * 28,
        y = 96 + ((i * 43) % 62) + 28 * j;
      poly(c, j ? deep : sea, x - 94, 195, x, y, x + 105, 195);
      poly(c, "#ffffff25", x, y, x - 18, y + 52, x - 72, 195, x - 94, 195);
      if (!j)
        poly(
          c,
          "#fff1dd",
          x,
          y,
          x + 21,
          y + (195 - y) * 0.2,
          x + 1,
          y + (195 - y) * 0.13,
          x - 20,
          y + (195 - y) * 0.21,
        );
    }
  }
  const water = c.createLinearGradient(0, 190, 0, 408);
  water.addColorStop(0, sea);
  water.addColorStop(1, deep);
  box(c, 0, 190, 360, 218, 0, water);
  for (let i = 0; i < 52; i++) {
    const x = (i * 193 + Math.sin(clock + i) * 5) % 360,
      y = 192 + ((i * 31) % 218);
    box(c, x, y, 8 + (i % 5) * 6, 2, 1, "#ffffff21");
    if (i < 26)
      box(
        c,
        sx - 17 + Math.sin(i + clock) * 13,
        193 + i * 6,
        16 + (i % 6) * 4,
        2,
        1,
        sun + "87",
      );
  }
  for (let i = 0; i < 12; i++) {
    const x = i * 8;
    pine(c, x, 198 - x * 0.23, 1.7 - i * 0.11);
    pine(c, 360 - x, 200 - x * 0.2, 2 - i * 0.12);
  }
}
export function house(
  c: Pen,
  x: number,
  y: number,
  color: string,
  floors: number,
  w = 30,
) {
  const h = 10 + floors * 7;
  box(c, x - w / 2 + 4, y - 4, w, 8, 3, "#10224055");
  box(c, x - w / 2, y - h, w, h, 2, color);
  box(c, x + w * 0.2, y - h, w * 0.3, h, 1, "#18304f55");
  box(c, x - w / 2 - 2, y - h - 4, w + 4, 6, 2, "#ffefd1");
  for (let i = 0; i < floors; i++)
    for (let j = 0; j < 3; j++)
      box(
        c,
        x - w * 0.39 + w * 0.25 * j,
        y - h + 4 + i * 7,
        w * 0.14,
        4,
        1,
        (i + j) % 3 ? "#233b57" : "#fff2aa",
      );
  box(c, x - 4, y - 7, 7, 7, 1, "#28344d");
}
