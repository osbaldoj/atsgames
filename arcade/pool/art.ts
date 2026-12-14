import { canvasLabel } from "../kit/type";
import { W, H, R, pockets, cushions, drop, trace } from "./physics";
import type { Match } from "./match";
type C = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const border = 54;
export const tw = W + border * 2,
  th = H + border * 2;
export const colours = [
  "#faf8ef",
  "#ffbf16",
  "#1b61fd",
  "#fc353a",
  "#8e3cda",
  "#ff6a1a",
  "#0cba78",
  "#a21e41",
  "#0a1122",
];
export const themes = [
  {
    en: "Lagoon",
    es: "Laguna",
    mid: "#259891",
    end: "#0b5558",
    rim: "#49ad92",
  },
  {
    en: "Atlantic",
    es: "Atlántico",
    mid: "#2c8ccb",
    end: "#10396c",
    rim: "#319ccf",
  },
  { en: "Plum", es: "Ciruela", mid: "#954176", end: "#421b47", rim: "#b86693" },
];
function grad(g: CanvasGradient, stops: string[]) {
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
function rect(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  colour: Paint,
) {
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fillStyle = colour;
  c.fill();
}
function disc(c: C, x: number, y: number, r: number, colour: Paint) {
  c.beginPath();
  c.arc(x, y, r, 0, 2 * Math.PI);
  c.fillStyle = colour;
  c.fill();
}
function line(
  c: C,
  x: number,
  y: number,
  u: number,
  v: number,
  colour: Paint,
  w: number,
) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.lineWidth = w;
  c.strokeStyle = colour;
  c.stroke();
}
export function sphere(
  c: C,
  id: number,
  x: number,
  y: number,
  r: number,
  rotation = 0,
  vertical = false,
) {
  c.save();
  c.translate(x, y);
  if (vertical) c.rotate(Math.PI / 2);
  const key = colours[id > 8 ? id - 8 : id];
  disc(c, 0.09 * r, 0.21 * r, 1.02 * r, "#0005");
  disc(c, 0, 0, r, id > 8 ? "#fdf9f0" : key);
  if (id > 8) {
    c.save();
    c.clip();
    c.rotate(rotation * 0.43 + 0.32);
    rect(c, -r, -r * 0.58, 2 * r, r * 1.16, 0, key);
    c.restore();
  }
  if (id) {
    const k = r * (id > 9 ? 0.49 : 0.45);
    disc(c, 0, 0, k, "#fffdf4");
    c.fillStyle = "#10131d";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = canvasLabel(r * (id > 9 ? 0.65 : 0.8));
    c.fillText(String(id), 0, r * 0.05);
    if (id === 9 || id === 6)
      line(c, -r * 0.12, r * 0.32, r * 0.12, r * 0.32, "#0a1231", r * 0.04);
  }
  const light = c.createRadialGradient(-r * 0.23, -r * 0.38, 0, 0, 0, r);
  for (const [a, col] of [
    [0, "#ffffff38"],
    [0.61, "#ffffff00"],
    [0.93, "#05011887"],
    [1, "#ffffff33"],
  ] as const)
    light.addColorStop(a, col);
  disc(c, 0, 0, r, light);
  c.beginPath();
  c.ellipse(-r * 0.36, -r * 0.65, r * 0.26, r * 0.093, -0.42, 0, Math.PI * 2);
  c.fillStyle = "#ffffffbd";
  c.fill();
  disc(c, -r * 0.58, -r * 0.42, r * 0.058, "#ffffffa0");
  c.restore();
}
export function cloth(theme: number, vertical: boolean) {
  const el = document.createElement("canvas");
  el.width = tw * 2;
  el.height = th * 2;
  const c = el.getContext("2d")!,
    t = themes[theme];
  c.scale(2, 2);
  c.translate(border, border);
  const frame = grad(c.createLinearGradient(0, -54, 0, H + 54), [
    "#cf8a54",
    "#704433",
    "#542a21",
    "#2e1615",
    "#71452f",
  ]);
  rect(c, -54, -54, tw, th, 52, "#1b161a");
  rect(c, -52, -52, tw - 4, th - 4, 51, frame);
  c.save();
  c.clip();
  for (let i = 0; i < 125; i++) {
    const y = i * 5 - 50;
    c.strokeStyle = i % 3 ? "#10050840" : "#fab67636";
    c.lineWidth = 0.8;
    c.beginPath();
    c.moveTo(-50, y);
    c.bezierCurveTo(230, y + 10, 630, y - 10, 1030, y + 6);
    c.stroke();
  }
  const trim = grad(c.createLinearGradient(0, 0, W, H), [
    "#fff0ac",
    "#af7133",
    "#f0c88c",
    "#97542e",
    "#fee1a4",
  ]);
  for (const p of pockets) rect(c, p.x - 60, p.y - 60, 120, 120, 12, trim);
  c.restore();
  rect(c, -26, -26, W + 52, H + 52, 34, t.end);
  for (let i = 1; i < 8; i++) {
    for (const y of [-36, H + 36])
      if (i !== 4) disc(c, (i * W) / 8, y, 3.1, trim);
    if (i < 4)
      for (const x of [-36, W + 36]) disc(c, x, (i * H) / 4, 3.1, trim);
  }
  const field = grad(
    c.createRadialGradient(W * 0.44, H * 0.42, 10, W / 2, H / 2, W * 0.58),
    [t.mid, t.mid, t.end],
  );
  rect(c, 0, 0, W, H, 20, field);
  let seed = 2401;
  const rand = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  for (let i = 0; i < 50000; i++) {
    c.fillStyle = i % 2 ? "#ffffff10" : "#00000018";
    c.fillRect(rand() * W, rand() * H, 0.75, 1.5);
  }
  c.save();
  c.translate(W / 2, H / 2);
  if (vertical) c.rotate(Math.PI / 2);
  c.fillStyle = "#e7fff019";
  c.font = "italic 1000 100px Arial";
  c.textAlign = "center";
  c.fillText("ats.", 0, 22);
  c.font = canvasLabel(16);
  c.fillText("B  I  L  L  I  A  R  D  S", 0, 51);
  c.restore();
  line(c, W / 4, 0, W / 4, H, "#e4fff431", 1.35);
  disc(c, W * 0.75, H / 2, 4, "#e8ffff73");
  for (const [x, y, u, v] of cushions) {
    const nx = x === u ? (x ? 1 : -1) : 0,
      ny = y === v ? (y ? 1 : -1) : 0;
    c.save();
    c.shadowBlur = 10;
    c.shadowColor = "#00111cd1";
    c.shadowOffsetY = 4;
    c.beginPath();
    c.moveTo(x, y);
    c.lineTo(u, v);
    c.lineTo(u + nx * 21 + ny * ny * 14, v + ny * 21 + nx * nx * 14);
    c.lineTo(x + nx * 21 - ny * ny * 14, y + ny * 21 - nx * nx * 14);
    c.closePath();
    c.fillStyle = t.rim;
    c.fill();
    c.restore();
    line(c, x, y, u, v, "#063f4fba", 4);
    line(c, x + nx * 3, y + ny * 3, u + nx * 3, v + ny * 3, "#ffffff61", 1.6);
  }
  for (const p of pockets) {
    disc(c, p.x, p.y, drop + 5, "#0c0b12");
    disc(c, p.x, p.y, drop + 3, "#433832");
    disc(
      c,
      p.x,
      p.y,
      drop,
      grad(c.createRadialGradient(p.x, p.y + 7, 6, p.x, p.y, drop), [
        "#010408",
        "#030508",
        "#100f16",
        "#332526",
      ]),
    );
    disc(c, p.x, p.y, drop - 4, "#020308");
  }
  return el;
}
export function cue(c: C, x: number, y: number, angle: number, power: number) {
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  c.translate(-R - 13 - 38 * power, 0);
  rect(
    c,
    -275,
    -5,
    275,
    10,
    3,
    grad(c.createLinearGradient(0, -5, 0, 5), [
      "#a6743f",
      "#fff3b2",
      "#b96834",
    ]),
  );
  rect(c, -13, -5, 13, 10, 1, "#fff3cf");
  rect(c, -3, -5, 5, 10, 1, "#50c2fa");
  rect(c, -260, -6, 67, 12, 2, "#230e14");
  for (const x of [-255, -249, -204, -198]) rect(c, x, -6, 3, 12, 0, "#ffb849");
  c.restore();
}
export class View {
  scale = 1;
  cx = 0;
  cy = 0;
  vertical = false;
  dpr = 1;
  cache?: HTMLCanvasElement;
  constructor(
    private canvas: HTMLCanvasElement,
    private c = canvas.getContext("2d")!,
  ) {}
  resize(area: HTMLElement, dpr: number, theme: number) {
    this.dpr = dpr;
    const { left, top, width, height } = area.getBoundingClientRect();
    this.canvas.width = this.canvas.clientWidth * dpr;
    this.canvas.height = this.canvas.clientHeight * dpr;
    this.cx = left + width / 2;
    this.cy = top + height / 2;
    const vertical = height > width;
    this.scale = Math.min(
      width / (vertical ? th : tw),
      height / (vertical ? tw : th),
    );
    if (!this.cache || vertical !== this.vertical)
      this.cache = cloth(theme, vertical);
    this.vertical = vertical;
    const bg = grad(
      this.c.createLinearGradient(0, 0, this.canvas.width, this.canvas.height),
      ["#1c2b3c", "#0d1623", "#13101f"],
    );
    this.c.fillStyle = bg;
    this.c.fillRect(0, 0, this.canvas.width, this.canvas.height);
  }
  point(x: number, y: number) {
    const a = (x - this.cx) / this.scale,
      b = (y - this.cy) / this.scale;
    return {
      x: W / 2 + (this.vertical ? -b : a),
      y: H / 2 + (this.vertical ? a : b),
    };
  }
  paint(m: Match, angle: number, power: number, placing: boolean) {
    const { c, dpr, scale, vertical } = this;
    c.save();
    c.setTransform(dpr, 0, 0, dpr, 0, 0);
    c.translate(this.cx, this.cy);
    if (vertical) c.rotate(-Math.PI / 2);
    c.scale(scale, scale);
    c.translate(-W / 2, -H / 2);
    c.beginPath();
    c.roundRect(-border, -border, tw, th, 52);
    c.clip();
    c.drawImage(this.cache!, -border, -border, tw, th);
    const q = m.balls[0];
    if (!m.table.rolling && !m.ended) {
      if (placing) {
        disc(c, q.x, q.y, R * 2.1, "#e9ff9899");
      } else {
        const target = trace(m.balls, angle),
          b = target.hit;
        const ok = !b || m.legal().includes(b),
          tone = ok ? "#feffff" : "#ff6454";
        c.save();
        c.beginPath();
        c.rect(0, 0, W, H);
        c.clip();
        c.setLineDash([9, 6]);
        line(c, q.x, q.y, target.x, target.y, tone, 2.2);
        c.setLineDash([]);
        disc(c, target.x, target.y, R, "#ffffff35");
        c.strokeStyle = tone;
        c.lineWidth = 2;
        c.stroke();
        if (b) {
          const ux = (b.x - target.x) / (2 * R),
            uy = (b.y - target.y) / (2 * R);
          const dx = Math.cos(angle),
            dy = Math.sin(angle),
            dot = dx * ux + dy * uy;
          line(
            c,
            b.x,
            b.y,
            b.x + ux * 95,
            b.y + uy * 95,
            ok ? "#ffe48f" : tone,
            3.4,
          );
          c.beginPath();
          c.arc(b.x, b.y, R + 2, 0, Math.PI * 2);
          c.strokeStyle = ok ? "#fff39d" : tone;
          c.lineWidth = 2.5;
          c.stroke();
          line(
            c,
            target.x,
            target.y,
            target.x + 100 * (dx - dot * ux),
            target.y + 100 * (dy - dot * uy),
            tone,
            2.6,
          );
        }
        c.restore();
        c.save();
        c.beginPath();
        c.rect(-border, -border, tw, th);
        c.clip();
        cue(c, q.x, q.y, angle, power);
        c.restore();
      }
    }
    for (const b of m.balls)
      if (!b.down) sphere(c, b.id, b.x, b.y, R, b.angle, vertical);
    c.restore();
  }
}
