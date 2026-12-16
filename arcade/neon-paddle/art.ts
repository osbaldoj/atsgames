import type { Play } from "./run";
import { rules as R } from "./courts";
import { random } from "../quick/model";
type Pen = CanvasRenderingContext2D;
type Ink = CanvasGradient | string;
const tau = Math.PI * 2;
export const mint = "#47ffe5",
  rose = "#ff568b",
  gold = "#ffda6b";
const themes = [
  ["#341771", "#ff5899", "#9865ff", "#101840"],
  ["#004d60", "#6dfff4", "#38c6ff", "#032139"],
  ["#612246", "#ffac56", "#ff6567", "#31143a"],
  ["#29165b", "#b4ff83", "#d45cff", "#160e3e"],
];
function line(c: Pen, h: Ink, w: number, ...points: number[]) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.lineWidth = w;
  c.strokeStyle = h;
  c.stroke();
}
function box(
  c: Pen,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  ink: Ink,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = ink;
  c.fill();
}
function disc(c: Pen, x: number, y: number, r: number, h: Ink) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = h;
  c.fill();
}
function ring(
  c: Pen,
  x: number,
  y: number,
  r: number,
  h: Ink,
  w = 1,
  start = 0,
  end = tau,
) {
  c.beginPath();
  c.arc(x, y, r, start, end);
  c.strokeStyle = h;
  c.lineWidth = w;
  c.stroke();
}
function glow(c: Pen, x: number, y: number, r: number, h: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, h);
  g.addColorStop(1, h.slice(0, 7) + "00");
  disc(c, x, y, r, g);
}
function gradient(c: Pen, y: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((ink, i) => g.addColorStop(i / (colors.length - 1), ink));
  return g;
}
function word(
  c: Pen,
  x: number,
  y: number,
  s: string,
  color: string,
  size: number,
) {
  c.textAlign = "center";
  c.font = "800 " + size + "px Inter,sans-serif";
  c.lineWidth = 4;
  c.lineJoin = "round";
  c.strokeStyle = "#05091c";
  c.strokeText(s, x, y);
  c.fillStyle = color;
  c.fillText(s, x, y);
}
// Independent background layer. The skyline and radial lighting only need
// rebuilding on a change of venue, scale or orientation.
export function skyline(c: Pen, venue: number) {
  const [sky, sun, light, floor] = themes[venue],
    rnd = random(167 + venue);
  c.fillStyle = gradient(c, 0, 208, "#090820", sky, light);
  c.fillRect(0, 0, 360, 210);
  const sx = [224, 96, 163, 254][venue],
    sy = 133;
  glow(c, sx, sy, 133, sun + "aa");
  for (let i = 0; i < 130; i++)
    disc(c, rnd() * 360, rnd() * 160, rnd() * 0.85, "#efeaff80");
  c.save();
  disc(c, sx, sy, 54, gradient(c, sy - 54, 108, "#fff6aa", sun, light));
  c.clip();
  for (let i = 0; i < 10; i++)
    line(c, sky + "d1", 1 + i * 0.4, 0, sy - 10 + i * 7, 360, sy - 10 + i * 7);
  c.restore();
  for (let layer = 0; layer < 3; layer++) {
    for (let x = -3; x < 360; ) {
      const w = 8 + rnd() * 16,
        h =
          (20 + rnd() * 80) * (1 - layer * 0.19) +
          Math.max(0, Math.abs(x - 180) - 90) * 0.48;
      const y = 203 - h,
        ink = ["#2b195cb8", "#151330", "#090c26"][layer];
      box(c, x, y, w, h + 1, 1, ink);
      line(c, light + "77", 0.8, x, y + h, x, y, x + w, y);
      if (rnd() > 0.62) {
        line(c, ink, 1.5, x + w * 0.5, y, x + w * 0.5, y - 15);
        disc(c, x + w * 0.5, y - 15, 1, sun);
      }
      for (let u = x + 3; u < x + w - 1; u += 4)
        for (let v = y + 4; v < 201; v += 5)
          if (rnd() > 0.55)
            box(c, u, v, 1.6, 2, 0, rnd() > 0.5 ? sun + "99" : light + "72");
      if (rnd() > 0.6) box(c, x + w - 3, y + 1, 1, h * 0.57, 0, light + "b8");
      x += w + rnd() * 3;
    }
  }
  c.fillStyle = gradient(c, 204, 204, sky, "#090924", floor);
  c.fillRect(0, 204, 360, 204);
  for (let i = -17; i <= 17; i++)
    line(c, light + "60", 0.9, 180 + i * 9, 204, 180 + i * 55, 408);
  for (let i = 0; i < 15; i++) {
    const y = 204 + Math.pow(i, 2) * 1.07;
    line(c, light + "63", 0.9, 0, y, 360, y);
  }
  glow(c, sx, 203, 120, sun + "4d");
}
export function court(c: Pen, venue: number) {
  skyline(c, venue);
  c.fillStyle = gradient(
    c,
    0,
    408,
    "#140622e8",
    "#10062577",
    "#040e23bb",
    "#061727b5",
    "#072333e3",
  );
  c.fillRect(0, 0, 360, 408);
  c.save();
  c.strokeStyle = "#f6eaff3a";
  c.lineWidth = 1;
  c.beginPath();
  c.roundRect(17, 16, 326, 376, 10);
  c.stroke();
  for (const d of [-1, 1]) {
    const ink = d > 0 ? mint : rose;
    const y = 204 + d * 142;
    c.beginPath();
    c.roundRect(92, y - 28, 176, 56, 11);
    c.stroke();
    for (let i = 0; i < 7; i++) {
      const x = 24 + i * 45;
      box(c, x, 201 + d * 190, 42, 4, 1, ink + "78");
    }
    glow(c, 180, 204 + d * 192, 136, ink + "31");
    for (const x of [7, 353]) {
      line(c, "#070824", 14, x, 204, x, 204 + d * 177);
      line(c, ink + "55", 9, x, 204, x, 204 + d * 177);
      line(c, ink, 3.3, x, 205 + d * 3, x, 204 + d * 173);
      line(c, "#ffffff", 0.8, x, 206 + d * 3, x, 204 + d * 169);
      for (let i = 0; i < 6; i++)
        line(
          c,
          "#070c29",
          3,
          x - 4,
          204 + d * (5 + i * 33),
          x + 4,
          204 + d * (5 + i * 33),
        );
    }
  }
  c.setLineDash([6, 7]);
  line(c, "#f8dfff7f", 1.3, 15, 204, 345, 204);
  c.setLineDash([]);
  ring(c, 180, 204, 58, "#efe8ff3f", 1);
  ring(c, 180, 204, 52, "#efe8ff33", 0.7);
  c.restore();
}
export function paddle(
  c: Pen,
  x: number,
  y: number,
  half: number,
  ink: string,
  hot = false,
) {
  c.save();
  c.translate(x, y);
  c.save();
  c.scale(1.7, 0.55);
  glow(c, 0, 0, half, ink + "aa");
  c.restore();
  box(c, -half - 1, -7, half * 2 + 2, 17, 6, "#020614");
  box(
    c,
    -half,
    -7,
    2 * half,
    13,
    5,
    gradient(c, -7, 14, "#ffffff", ink, ink, "#19375c"),
  );
  box(c, -half + 5, -4, half * 2 - 10, 7, 2, "#071527");
  box(c, -half + 7, -2, half * 2 - 14, 3, 1, ink);
  for (const d of [-1, 1]) {
    const u = (half - 11) * d;
    line(c, "#fff", 1.65, u - d * 3, -4, u, -1, u - d * 3, 2);
    line(c, "#eefaff", 1.5, half * d, -4, half * d, 2);
  }
  box(c, -5, -4, 10, 7, 2, "#ffffff");
  if (hot) {
    ring(c, 0, -1, 11, ink, 2);
    disc(c, 0, -1, 5, "#ffffff");
  }
  c.restore();
}
export function bumper(
  c: Pen,
  x: number,
  y: number,
  r: number,
  t: number,
  venue: number,
) {
  const ink = themes[venue][2];
  glow(c, x, y, r * 2.2, ink + "a0");
  disc(c, x, y, r, "#080e25");
  ring(c, x, y, r, ink, 3);
  ring(c, x, y, r - 2, "#fff0ff", 1);
  for (let i = 0; i < 4; i++) {
    const a = t * 1.2 + (i * tau) / 4;
    ring(c, x, y, r * 0.61, ink, 2.3, a, a + 1);
  }
  disc(c, x, y, r * 0.35, ink);
  disc(c, x, y, r * 0.17, "#faf2ff");
}
export function orb(c: Pen, x: number, y: number, ink: string, r = 8) {
  glow(c, x, y, r * 2.8, ink + "b0");
  disc(c, x, y, r + 1.6, "#091025");
  disc(c, x, y, r, gradient(c, y - r, 2 * r, "#fff", "#fff", ink));
  ring(c, x, y, r, ink, 1.3);
  disc(c, x - 2, y - 2, r * 0.46, "#fff");
}
export function paint(c: Pen, p: Play) {
  const t = p.lowMotion ? 0 : p.elapsed / R.hz;
  c.lineCap = "round";
  if (!p.lowMotion)
    for (let i = 0; i < 27; i++) {
      const y = ((i * 73 + t * (8 + (i % 5) * 3)) % 378) + 15;
      disc(c, 22 + ((i * 37) % 317), y, 0.82, "#d2e2ff65");
    }
  for (const b of p.bumpers) bumper(c, b.x, b.y, b.r, t, p.chapter);
  if (p.winding) {
    const dir = p.x < 180 ? 1 : -1;
    for (let i = 0; i < 3; i++) {
      const x = p.cpu + dir * (22 + i * 10);
      line(c, rose, 2, x - 4 * dir, 59, x, 63, x - 4 * dir, 67);
    }
  }
  paddle(c, p.cpu, R.top, p.cpuHalf, p.winding ? "#ffab58" : rose, p.winding);
  paddle(c, p.x, R.bottom, R.half, p.primed ? gold : mint, !!p.primed);
  for (let i = 0; i < R.charge; i++)
    box(
      c,
      p.x - 17 + i * 18,
      R.bottom + 12,
      15,
      3,
      1,
      i < p.charge ? gold : "#49617a",
    );
  if (p.primed)
    line(c, gold, 3, p.x - 35, 352, p.x - 35 + (70 * p.primed) / R.window, 352);
  if (!p.active && !p.over && !p.delay) {
    const dx = p.serveX / R.launch;
    for (let i = 1; i <= 8; i++)
      disc(c, p.x + dx * 11 * i, p.p.y - 11 * i, 2, "#79fffec9");
    const x = p.x + dx * 99;
    line(c, mint, 2, x - 5, 260, x, 253, x + 5, 260);
  }
  const ink = p.enemyPower ? rose : p.struck ? gold : "#8cfaff";
  const tail = p.trail;
  for (let i = 0; i < tail.length; i++) {
    const a = tail[i],
      b = tail[i + 1] ?? p.p;
    c.globalAlpha = ((i + 1) / tail.length) * 0.77;
    line(
      c,
      ink,
      1 + ((i + 1) / tail.length) * (p.energy ? 11 : 6),
      a.x,
      a.y,
      b.x,
      b.y,
    );
  }
  c.globalAlpha = 1;
  for (const f of p.flashes) {
    const k = f.age / 0.38;
    c.globalAlpha = 1 - k;
    ring(c, f.x, f.y, 8 + (p.lowMotion ? 0 : f.size * k), f.hue, 2);
    if (!p.lowMotion)
      for (let i = 0; i < 9; i++) {
        const d = f.size * (0.4 + k),
          dx = Math.cos(i * 2.4) * d,
          dy = Math.sin(i * 2.4) * d;
        line(
          c,
          f.hue,
          1.7,
          f.x + dx,
          f.y + dy,
          f.x + dx * 1.29,
          f.y + dy * 1.29,
        );
      }
  }
  c.globalAlpha = 1;
  if (!p.over) orb(c, p.p.x, p.p.y, ink);
  if (p.last !== "none" && !p.over) {
    const yes = p.last === "player";
    box(c, 76, 161, 208, 86, 18, "#060a21e8");
    word(
      c,
      180,
      192,
      yes ? p.t("YOUR POINT", "TU PUNTO") : p.t("RIVAL POINT", "PUNTO RIVAL"),
      yes ? mint : rose,
      15,
    );
    word(c, 180, 230, p.wins + "  –  " + p.ai, "#fff", 29);
  } else if (!p.started) {
    word(c, 180, 319, p.t("YOU", "TÚ"), mint, 12);
  }
}
