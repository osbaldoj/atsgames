import { random } from "../quick/model";
import type { Play } from "./run";
import { colors, rules as R } from "./space";
type Pen = CanvasRenderingContext2D;
export const teal = "#66fff0",
  gold = "#ffdc78",
  red = "#ff4265";
const skies = [
  ["#081125", "#24226d", "#147aa3", "#de6ef7"],
  ["#0b0824", "#712260", "#d04458", "#ffaf73"],
  ["#021730", "#14485f", "#18af93", "#7bbfff"],
  ["#100624", "#39277d", "#8945ee", "#ff5499"],
];
const tau = Math.PI * 2;
function disc(
  c: Pen,
  x: number,
  y: number,
  r: number,
  h: string | CanvasGradient,
) {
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
  h: string,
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
export function glow(c: Pen, x: number, y: number, r: number, h: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, h);
  g.addColorStop(1, h.slice(0, 7) + "00");
  disc(c, x, y, r, g);
}
function oval(
  c: Pen,
  x: number,
  y: number,
  r: number,
  ratio: number,
  h: string,
  w: number,
  a = 0,
  b = tau,
) {
  c.beginPath();
  c.ellipse(x, y, r, r * ratio, 0, a, b);
  c.strokeStyle = h;
  c.lineWidth = w;
  c.stroke();
}
function star(c: Pen, x: number, y: number, r: number, ink: string) {
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8,
      d = i % 2 ? r * 0.24 : r;
    c.lineTo(x + d * Math.cos(a), y + d * Math.sin(a));
  }
  c.closePath();
  c.fillStyle = ink;
  c.fill();
}
export function space(c: Pen, sky: number) {
  const [base, gas, light, warm] = skies[sky],
    rnd = random(5240 + sky);
  c.fillStyle = base;
  c.fillRect(0, 0, 360, 408);
  c.save();
  c.globalCompositeOperation = "screen";
  for (let i = 0; i < 92; i++) {
    const x = rnd() * 400 - 20,
      y = 268 - x * 0.57 + Math.cos(x / 76 + sky) * 62 + (rnd() - 0.5) * 145;
    glow(
      c,
      x,
      y,
      28 + rnd() * 97,
      (i % 4 === 0 ? warm : i % 3 === 0 ? light : gas) + "23",
    );
  }
  for (let i = 0; i < 1500; i++) {
    const x = rnd() * 360,
      y = rnd() * 408;
    if (i % 76 === 0) {
      glow(c, x, y, 8, light + "94");
      star(c, x, y, 1.6 + rnd() * 2, "#ecf9ffc0");
    } else disc(c, x, y, rnd() * 0.83, i % 5 ? "#dce4ff59" : "#aefaffaa");
  }
  c.restore();
  for (let i = 0; i < 34; i++)
    glow(c, rnd() * 360, rnd() * 408, 70 + rnd() * 68, base + "4d");
  c.save();
  c.translate(186, 195);
  c.rotate(-0.48);
  for (const r of [116, 196, 285]) oval(c, 0, 0, r, 0.58, "#add2ff1e", 0.85);
  c.restore();
  const edge = c.createRadialGradient(180, 200, 88, 180, 200, 265);
  edge.addColorStop(0, "#05091b31");
  edge.addColorStop(1, "#04051ba0");
  c.fillStyle = edge;
  c.fillRect(0, 0, 360, 408);
}
export function planet(c: Pen, x: number, y: number, r: number, skin: number) {
  const ink = colors[skin];
  c.save();
  c.translate(x, y);
  c.scale(r / 32, r / 32);
  c.rotate(((skin % 3) - 1) * 0.36 - 0.28);
  glow(c, 0, 0, 49, ink + "cc");
  const h = c.createRadialGradient(-12, -14, 1, 0, 0, 34);
  h.addColorStop(0, "#fffee3");
  h.addColorStop(0.31, ink);
  h.addColorStop(0.68, ink);
  h.addColorStop(1, "#201345");
  disc(c, 0, 0, 32, h);
  c.clip();
  if (skin % 2) {
    for (let i = -4; i <= 4; i++)
      oval(
        c,
        0,
        i * 7 - 3,
        46,
        0.17,
        i % 2 ? "#fff6d047" : "#4f195c40",
        i % 3 === 0 ? 6 : 3,
        0,
        Math.PI,
      );
    disc(c, 10, 10, 6, "#64235b45");
    oval(c, 10, 9, 9, 0.44, "#fff8ba85", 2);
  } else {
    for (const [u, v, d] of [
      [-17, -2, 5],
      [9, -15, 8],
      [18, -3, 3],
      [-6, 19, 7],
      [2, 0, 3],
    ]) {
      disc(c, u, v + 1, d, "#edffff6d");
      disc(c, u, v, d, "#1b236c44");
    }
  }
  const night = c.createLinearGradient(-12, -14, 17, 22);
  night.addColorStop(0, "#03133a00");
  night.addColorStop(0.62, "#09082619");
  night.addColorStop(1, "#0f024393");
  disc(c, 0, 0, 32, night);
  ring(c, 0, 0, 31, ink, 2);
  ring(c, 0, 0, 30, "#fff8ddbc", 2, 3.2, 5.1);
  c.restore();
}
const atlas = new Map<number, HTMLCanvasElement>();
function image(skin: number) {
  let a = atlas.get(skin);
  if (!a) {
    a = document.createElement("canvas");
    a.width = a.height = 192;
    const c = a.getContext("2d")!;
    c.scale(2, 2);
    planet(c, 48, 48, 32, skin);
    atlas.set(skin, a);
  }
  return a;
}
export function horizon(
  c: Pen,
  x: number,
  y: number,
  r: number,
  t: number,
  shield = false,
) {
  c.save();
  c.translate(x, y);
  c.scale(r / 25, r / 25);
  c.rotate(-0.31);
  const ink = shield ? teal : "#ff893b";
  glow(c, 0, 0, 53, ink + "cb");
  for (let i = 0; i < 6; i++) oval(c, 0, 0, 31 + i * 2, 0.24, ink + "ae", 1.5);
  disc(c, 0, 0, 26, "#030410");
  ring(c, 0, 0, 25, ink, 3.4);
  ring(c, 0, 0, 23, "#fffbda", 1.55);
  ring(c, 0, -1, 21, ink + "a9", 1.25, 3.15, 6.1);
  for (let i = 0; i < 8; i++) {
    const a = t * 1.75 + i * 2.4;
    oval(c, 0, 0, 30 + i * 1.9, 0.24, ink, 1.4, 0, Math.PI);
    oval(
      c,
      0,
      0,
      30 + i * 1.9,
      0.24,
      "#fff4bf",
      1,
      a % Math.PI,
      Math.min(Math.PI, (a % Math.PI) + 0.42),
    );
  }
  oval(c, 0, -1, 35, 0.19, "#fff5c8", 2.9, 0, Math.PI);
  oval(c, 0, -1, 39, 0.24, "#fffddd", 1.3, 0, Math.PI);
  for (let i = 0; i < 7; i++) {
    const a = t * 1.5 + i * 2.4;
    disc(c, Math.cos(a) * 46, Math.sin(a) * 15, 1.3, ink);
  }
  c.restore();
}
export function sun(c: Pen, x: number, y: number, t: number) {
  glow(c, x, y, 39, "#ffb522cf");
  ring(c, x, y, 15, gold, 1.3);
  star(c, x, y, 19 + Math.sin(t * 5) * 2, "#ffbc32");
  star(c, x, y, 13, "#ffffdc");
  disc(c, x, y, 5, "#fffde8");
}
export function warning(c: Pen, x: number, y: number, r: number) {
  ring(c, x, y, r + 4, "#220527", 4);
  ring(c, x, y, r + 4, red, 2.1);
  for (let i = 0; i < 4; i++) {
    const a = (i * Math.PI) / 2;
    star(c, x + (r + 4) * Math.cos(a), y + (r + 4) * Math.sin(a), 5, "#ff657b");
  }
  disc(c, x, y, 8, "#831337");
  c.fillStyle = "#fff";
  c.textAlign = "center";
  c.font = "bold 12px sans-serif";
  c.fillText("!", x, y + 4);
}
export function paint(c: Pen, p: Play) {
  const t = p.lowMotion ? 0 : p.elapsed / R.hz;
  c.lineCap = "round";
  if (!p.lowMotion)
    for (let i = 0; i < 24; i++)
      star(
        c,
        (i * 97 + t * (3 + (i % 4))) % 360,
        (i * 37) % 408,
        1.45 + Math.sin(i + t),
        "#e2edff8c",
      );
  for (const f of p.flares) {
    const hot = f.age >= R.warning;
    disc(c, f.x, f.y, f.r, hot ? "#ff20467d" : "#ff2e6d25");
    ring(c, f.x, f.y, f.r, red, hot ? 4 : 1.5);
    if (!hot) {
      ring(
        c,
        f.x,
        f.y,
        f.r,
        "#ffe189",
        3,
        -Math.PI / 2,
        (f.age / R.warning) * tau - Math.PI / 2,
      );
      ring(
        c,
        f.x,
        f.y,
        Math.max(1, f.r * (1 - f.age / R.warning)),
        "#ff5c76ce",
        1.5,
      );
    }
    for (let i = 0; i < 8; i++) {
      const a = (i * tau) / 8;
      star(c, f.x + Math.cos(a) * f.r, f.y + Math.sin(a) * f.r, 5, "#ffaf98");
    }
  }
  for (const b of p.bodies) {
    const s = b.r * 1.5;
    c.drawImage(image(b.skin ?? 0), b.x - s, b.y - s, 2 * s, 2 * s);
    if (b.giant && b.r < p.radius) ring(c, b.x, b.y, b.r + 2, teal, 1.65);
  }
  for (const b of p.bodies) if (b.r >= p.radius) warning(c, b.x, b.y, b.r);
  if (p.sun) {
    sun(c, p.sun.x, p.sun.y, t);
    const n = Math.hypot(p.sun.x - p.x, p.sun.y - p.y);
    for (let d = p.radius + 21 + ((t * 21) % 13); d < n - 17; d += 13)
      disc(
        c,
        p.x + ((p.sun.x - p.x) * d) / n,
        p.y + ((p.sun.y - p.y) * d) / n,
        1.5,
        gold,
      );
  }
  for (let i = 0; i < p.trail.length; i++) {
    const v = p.trail[i];
    disc(c, v.x, v.y, (p.radius * (i + 1)) / 12, "#f3a7ff26");
  }
  horizon(c, p.x, p.y, p.radius, t, !!p.safe);
  if (p.safe)
    ring(
      c,
      p.x,
      p.y,
      p.radius + 8,
      teal,
      2,
      -Math.PI / 2,
      -Math.PI / 2 + tau * Math.min(1, p.safe / R.shield),
    );
  if (p.wave)
    ring(c, p.x, p.y, R.reach * (1 - p.wave / R.pulse) + 1, "#68fffeb8", 2.5);
  if (p.sun && p.lock)
    ring(
      c,
      p.x,
      p.y,
      p.radius + 12,
      gold,
      4,
      -Math.PI / 2,
      -Math.PI / 2 + (tau * p.lock) / p.zone.lock,
    );
  if (!p.started) {
    const y = p.y - 40;
    c.font = "bold 12px sans-serif";
    c.textAlign = "center";
    c.fillStyle = "#ffffff";
    c.fillText(p.t("YOU", "TÚ"), p.x, y);
    star(c, p.x, y + 9, 4, gold);
  }
  for (const f of p.sparks) {
    const a = f.age / R.break;
    c.globalAlpha = 1 - a;
    ring(c, f.x, f.y, 6 + a * f.size, f.ink, 1.8);
    if (!p.lowMotion)
      for (let i = 0; i < 8; i++) {
        const ang = i * 2.4,
          len = (0.5 + a) * f.size;
        star(
          c,
          f.x + Math.cos(ang) * len,
          f.y + Math.sin(ang) * len,
          3.3,
          f.ink,
        );
      }
  }
  c.globalAlpha = 1;
}
