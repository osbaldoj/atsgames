import { dot, ring, line, label, box, tau, type Pen } from "../quick/art";
import { chargeGoal, origin, pearl, reef, pos, type Point } from "./board";
import type { Play } from "./rules";
export const tones = [
  "#1df1c3",
  "#ff4979",
  "#47baff",
  "#ffc72e",
  "#c486ff",
  "#fff5cf",
];
const shade = [
  "#046660",
  "#a00b53",
  "#123ed5",
  "#d4670b",
  "#7231c0",
  "#995b91",
];
function symbol(c: Pen, v: number) {
  c.beginPath();
  if (v === 1) c.arc(0, 0, 0.32, 0, tau);
  else if (v === 2) {
    c.moveTo(0, 0.38);
    c.bezierCurveTo(-0.85, -0.18, -0.18, -0.54, 0, -0.22);
    c.bezierCurveTo(0.18, -0.54, 0.85, -0.18, 0, 0.38);
  } else if (v === 3) {
    c.moveTo(0, -0.42);
    c.lineTo(0.36, 0);
    c.lineTo(0, 0.42);
    c.lineTo(-0.36, 0);
  } else if (v === pearl) {
    // The collectible is a scallop, distinct from every matchable piece.
    c.moveTo(-0.14, 0.38);
    for (let i = 0; i < 5; i++) {
      const a = -2.8 + i * 0.49;
      c.quadraticCurveTo(
        0.65 * Math.cos(a),
        0.61 * Math.sin(a),
        0.48 * Math.cos(a + 0.245),
        0.4 * Math.sin(a + 0.245),
      );
    }
    c.lineTo(0.14, 0.38);
  } else if (v === 5) c.roundRect(-0.31, -0.31, 0.62, 0.62, 0.09);
  else
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10,
        r = i % 2 ? 0.23 : 0.48;
      c.lineTo(Math.sin(a) * r, -Math.cos(a) * r);
    }
  c.closePath();
  c.fillStyle = v === pearl ? "#9d4977" : shade[v - 1];
  c.fill();
}
export function bubble(c: Pen, x: number, y: number, v: number, r = 16) {
  c.save();
  c.translate(x, y);
  c.scale(r, r);
  const g = c.createRadialGradient(-0.24, -0.35, 0.04, 0, 0, 1);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.29, tones[v - 1]);
  g.addColorStop(0.63, tones[v - 1]);
  g.addColorStop(0.93, shade[v - 1]);
  g.addColorStop(1, tones[v - 1]);
  dot(c, 0, 0.065, 1.01, "#04102a88");
  dot(c, 0, 0, 0.99, g);
  ring(c, 0, 0, 0.96, v === pearl ? "#fff1c2" : "#ffffff7f", 0.05);
  c.beginPath();
  c.arc(0, 0, 0.79, 0.48, 2.23);
  c.strokeStyle = "#ffffff55";
  c.lineWidth = 0.08;
  c.stroke();
  c.beginPath();
  c.ellipse(-0.33, -0.58, 0.27, 0.112, -0.5, 0, tau);
  c.fillStyle = "#ffffffed";
  c.fill();
  dot(c, 0.23, -0.69, 0.07, "white");
  symbol(c, v);
  if (v === pearl) {
    for (let i = -1; i <= 1; i++)
      line(c, i * 0.06, 0.22, i * 0.29, -0.22, "#fff4d6", 0.055);
    dot(c, 0, 0.2, 0.115, "#fff9c9");
  }
  c.restore();
}
// Reuse the static underwater landscape and high resolution sprites across frames.
const cache = new WeakMap<
  Pen,
  { key: number; sea: HTMLCanvasElement; orbs: HTMLCanvasElement }
>();
function layer(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w * 3;
  canvas.height = h * 3;
  const c = canvas.getContext("2d")!;
  c.scale(3, 3);
  return c;
}
function textures(ctx: Pen, level: number) {
  const key = Math.floor(Math.max(level - 1, 0) / 6),
    existing = cache.get(ctx);
  if (existing?.key === key) return existing;
  const { light, deep, leaf } = reef(level),
    c = layer(360, 408),
    sheet = layer(36 * tones.length, 36);
  tones.forEach((_, i) => bubble(sheet, 18 + i * 36, 18, i + 1));
  const g = c.createLinearGradient(0, 0, 0, 408);
  g.addColorStop(0, light);
  g.addColorStop(0.7, deep);
  g.addColorStop(1, "#050e27");
  c.fillStyle = g;
  c.fillRect(0, 0, 360, 408);
  for (const x of [35, 116, 160, 192, 293, 318]) {
    const ray = c.createLinearGradient(0, 0, 0, 330);
    ray.addColorStop(0, "#befffa32");
    ray.addColorStop(1, "#caffff00");
    c.fillStyle = ray;
    c.beginPath();
    c.moveTo(x, 0);
    c.lineTo(x + 13, 0);
    c.lineTo(x - 42, 350);
    c.lineTo(x - 135, 350);
    c.fill();
  }
  for (const side of [1, -1]) {
    c.save();
    if (side < 0) {
      c.translate(360, 0);
      c.scale(-1, 1);
    }
    for (let i = 0; i < 14; i++) {
      const x = i * 11 - 13,
        y = 252 + i * 7 + Math.sin(i * 5) * 18 + side * 13;
      c.fillStyle = i % 2 ? light + "44" : deep + "cf";
      c.beginPath();
      c.moveTo(x - 32, 408);
      c.quadraticCurveTo(x - 12, y - 60, x + 29, y + 20);
      c.lineTo(x + 63, 408);
      c.fill();
    }
    for (let i = 0; i < 22; i++) {
      const x = (i * 73) % 115,
        h = (115 - x) * (0.43 + 0.42 * Math.sin(i + side) ** 2);
      c.fillStyle = i % 3 ? leaf + "53" : leaf + "8a";
      c.beginPath();
      c.moveTo(x, 407);
      c.bezierCurveTo(x - 23, 404 - h * 0.5, x + 14, 418 - h, x, 404 - h);
      c.quadraticCurveTo(x + 21, 410 - h * 0.36, x + 9, 412);
      c.fill();
    }
    c.lineCap = "round";
    for (let i = 0; i < 6; i++) {
      const x = 4 + i * 5,
        y = 380 - 9 * i + side * 8;
      line(c, x, y, x + 3, y - 11, "#ec797c99", 5);
      line(c, x, y - 4, x + 12, y - 11, "#ec797c99", 4);
      line(c, x + 12, y - 11, x + 12, y - 16, "#ffab8499", 3);
    }
    c.restore();
  }
  const result = { key, sea: c.canvas, orbs: sheet.canvas };
  cache.set(ctx, result);
  return result;
}
function at(path: Point[], travel: number) {
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      dx = b.x - a.x,
      dy = b.y - a.y,
      len = Math.hypot(dx, dy);
    if (travel < len)
      return { x: a.x + (dx * travel) / len, y: a.y + (dy * travel) / len };
    travel -= len;
  }
  return path[path.length - 1];
}
export function paint(c: Pen, g: Play) {
  const { sea, orbs } = textures(c, g.level),
    t = g.reduced ? 0 : g.time;
  const draw = (x: number, y: number, v: number, r = 16) =>
    c.drawImage(
      orbs,
      (v - 1) * 108,
      0,
      108,
      108,
      x - r * 1.125,
      y - r * 1.125,
      r * 2.25,
      r * 2.25,
    );
  c.drawImage(sea, 0, 0, 360, 408);
  for (let i = 0; i < 25; i++) {
    const x = (45 * i + Math.sin(t + i) * 6) % 363,
      y = 403 - ((i * 51 + t * (5 + (i % 5))) % 410);
    ring(c, x, y, 1 + (i % 4), "#b4ffff40", 0.7);
  }
  for (let i = 0; i < 4; i++) {
    const x = ((t * 13 + i * 23 + 35) % 448) - 44,
      y = 231 + Math.sin(i * 5 + t * 0.72) * 13;
    c.fillStyle = "#051e3d56";
    c.beginPath();
    c.ellipse(x, y, 7, 3, 0.1, 0, tau);
    c.moveTo(x - 5, y);
    c.lineTo(x - 10, y - 4);
    c.lineTo(x - 10, y + 4);
    c.fill();
  }
  const danger = g.misses === g.limit - 1;
  c.save();
  c.setLineDash([6, 5]);
  line(c, 0, 302, 360, 302, danger ? "#ff828c" : "#ffb4ac88", danger ? 2 : 1);
  c.restore();
  g.grid.forEach((v, i) => {
    if (v) {
      const p = pos(i, g.offset);
      draw(p.x, p.y - (g.reduced ? 0 : g.warning ** 4 * 280), v);
    }
  });
  for (const d of g.debris) {
    c.save();
    c.globalAlpha = 1 - d.age / 0.65;
    if (d.fall) draw(d.x, d.y - 70 * d.age + 970 * d.age ** 2, d.color);
    else if (d.age < 0.26)
      ring(c, d.x, d.y, 10 + d.age * 70, tones[d.color - 1], 3 - d.age * 10);
    c.restore();
  }
  const { x, y } = origin,
    color = g.charged ? "#fff3ab" : tones[g.current - 1],
    { path, index, length } = g.guide;
  if (!g.flight && !g.over) {
    for (let k = 32 + ((t * 23) % 12); k < length; k += 12) {
      const p = at(path, k);
      dot(c, p.x, p.y, 2.15, color);
      dot(c, p.x - 0.4, p.y - 0.5, 1, "#ffffff");
    }
    for (const p of path.slice(1, -1)) ring(c, p.x, p.y, 6, "#fff", 2);
    if (index >= 0) {
      const p = pos(index, g.offset);
      dot(c, p.x, p.y, 15, color + "49");
      ring(c, p.x, p.y, 14, "#ffffff", 1.6);
      dot(c, p.x, p.y, 3, color);
    }
  }
  box(c, 49, 325, 262, 69, 29, "#030e2b99");
  label(
    c,
    83,
    342,
    g.level ? g.t("POWER", "CARGA") : g.t("CHAIN", "RACHA"),
    10,
    "#a7e8ef",
  );
  if (g.level) {
    const segments = 6;
    for (let i = 0; i < segments; i++) {
      const fraction = Math.min(1, (g.charge * segments) / chargeGoal - i);
      box(c, 61 + i * 8, 354, 6, 13, 3, "#427087");
      if (fraction > 0)
        box(c, 61 + i * 8, 367 - 13 * fraction, 6, 13 * fraction, 3, "#ffd970");
    }
  } else label(c, 83, 363, "×" + Math.max(1, Math.min(4, g.combo)), 18);
  label(c, 277, 339, g.t("NEXT", "SIGUE"), 10, "#a7e8ef");
  draw(277, 363, g.next, 14);
  ring(c, x, y, 29, "#061834", 10);
  ring(c, x, y, 27, "#ea9e58", 5);
  ring(c, x, y, 25, "#fff3ac", 2);
  c.save();
  c.translate(x, y);
  c.rotate(g.angle);
  box(c, -12, -36, 24, 13, 5, "#faaf66");
  box(c, -9, -34, 18, 4, 2, "#fff2ab");
  c.restore();
  if (!g.over) {
    const p = at(path, g.flight);
    if (g.flight && !g.reduced)
      for (let i = 1; i <= 5; i++) {
        const q = at(path, Math.max(0, g.flight - i * 5));
        dot(c, q.x, q.y, 12 - i * 1.5, color + "66");
      }
    if (g.charged) {
      dot(c, p.x, p.y, 16, "#fff1bb");
      ring(c, p.x, p.y, 17 + Math.sin(6 * t), "#ffab49", 2);
      label(c, p.x, p.y + 1, "✹", 23, "#b3540e");
    } else draw(p.x, p.y, g.current, 16);
  }
  if (g.warning || (g.celebrate && g.dropped)) {
    const msg = g.warning
      ? g.t("Row added", "Nueva fila")
      : g.t("Dropped ", "Caídas ") + g.dropped;
    box(c, 118, 277, 124, 25, 12, "#081634ee");
    label(c, 180, 290, msg, 13, g.warning ? "#ff928d" : "#9dfcea");
  }
}
