import { canvasLabel } from "../kit/type";
import { W, H, R, pockets, cushions, drop, trace } from "./physics";
import type { Drill } from "./drills";
import type { Signal } from "./physics";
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
    mid: "#198576",
    end: "#043e41",
    rim: "#29a38a",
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
    const k = r * (id > 9 ? 0.54 : 0.5);
    disc(c, 0, 0, k, "#fffdf4");
    c.fillStyle = "#10131d";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.font = canvasLabel(r * (id > 9 ? 0.76 : 0.91));
    c.fillText(String(id), 0, r * 0.05);
    if (id === 9 || id === 6)
      line(c, -r * 0.12, r * 0.39, r * 0.12, r * 0.39, "#0a1231", r * 0.04);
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
    "#a46541",
    "#562929",
    "#35191b",
    "#1c1019",
    "#56252a",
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
    "#ffe7a3",
    "#8c5021",
    "#e2ae60",
    "#985823",
    "#ffe098",
  ]);
  rect(c, -49, -49, tw - 10, th - 10, 48, "#10081238");
  for (const p of pockets) {
    disc(c, p.x, p.y, 68, trim);
    disc(c, p.x, p.y, 61, "#492721");
    disc(c, p.x, p.y, 58, "#19191e");
    disc(c, p.x, p.y, 44, trim);
    for (let i = 0; i < 12; i++) {
      const x = p.x + 52 * Math.cos((i * Math.PI) / 6),
        y = p.y + 52 * Math.sin((i * Math.PI) / 6);
      disc(c, x, y, 2.6, trim);
    }
  }
  c.restore();
  rect(c, -26, -26, W + 52, H + 52, 34, t.end);
  const diamond = (x: number, y: number) => {
    c.save();
    c.translate(x, y);
    c.rotate(Math.PI / 4);
    rect(c, -4, -4, 8, 8, 1, "#fbe4a7");
    rect(c, -2, -2, 4, 4, 1, "#774927");
    c.restore();
  };
  for (let i = 1; i < 8; i++) {
    for (const y of [-36, H + 36]) if (i !== 4) diamond((i * W) / 8, y);
    if (i < 4) for (const x of [-36, W + 36]) diamond(x, (i * H) / 4);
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
  c.strokeStyle = "#f0ffe916";
  c.lineWidth = 2;
  for (const radius of [84, 90]) {
    c.beginPath();
    c.arc(0, 0, radius, 0, Math.PI * 2);
    c.stroke();
  }
  for (const side of [-1, 1]) {
    for (let i = 0; i < 3; i++)
      line(
        c,
        96 * side,
        (i - 1) * 10,
        (146 - 16 * Math.abs(i - 1)) * side,
        (i - 1) * 10,
        "#e7fff01c",
        2,
      );
  }
  c.fillStyle = "#e7fff01d";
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
    disc(c, p.x, p.y, drop + 10, trim);
    disc(c, p.x, p.y, drop + 8, "#271820");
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
  for (let i = 0; i < 3; i++) rect(c, -184 + i * 7, -5, 3, 10, 1, "#26394a");
  rect(c, -13, -5, 13, 10, 1, "#fff3cf");
  rect(c, -3, -5, 5, 10, 1, "#50c2fa");
  rect(c, -260, -6, 67, 12, 2, "#230e14");
  for (const x of [-255, -249, -204, -198]) rect(c, x, -6, 3, 12, 0, "#ffb849");
  c.restore();
}
type Impact = {
  kind: Parameters<Signal>[0];
  x: number;
  y: number;
  id: number;
  age: number;
};
export class View {
  lesson?: Drill;
  hint = false;
  private effects: Impact[] = [];
  impact(kind: Impact["kind"], x: number, y: number, id: number) {
    if (this.effects.length >= 12) this.effects.shift();
    this.effects.push({ kind, x, y, id, age: 0 });
  }
  clear() {
    this.effects.length = 0;
  }
  advance(dt: number) {
    if (!this.effects.length) return false;
    for (let i = this.effects.length - 1; i >= 0; i--) {
      const fx = this.effects[i];
      fx.age += dt;
      if (fx.age >= (fx.kind === "sink" ? 0.44 : 0.18))
        this.effects.splice(i, 1);
    }
    return true;
  }
  private drawEffects(c: C) {
    for (const { kind, x, y, age, id } of this.effects) {
      const sink = kind === "sink",
        t = age / (sink ? 0.44 : 0.18);
      c.save();
      c.globalAlpha = Math.max(0, 1 - t * t);
      if (sink) sphere(c, id, x, y, R * (1 - t), t * 2, this.vertical);
      c.strokeStyle = sink && !id ? "#ff7459" : sink ? "#ffde80" : "#fffbe6";
      c.lineWidth = sink ? 4 : 2;
      c.beginPath();
      c.arc(x, y, (sink ? 24 : 12) + t * (sink ? 34 : 16), 0, Math.PI * 2);
      c.stroke();
      if (sink)
        for (let i = 0; i < 10; i++) {
          const a = (i * Math.PI) / 5,
            r = 32 + t * (i % 2 ? 35 : 44);
          disc(
            c,
            x + Math.cos(a) * r,
            y + Math.sin(a) * r,
            3 * (1 - t),
            "#ffdf87",
          );
        }
      c.restore();
    }
  }
  private teach(c: C, d: Drill, rolling: boolean) {
    c.save();
    const ring = (p: { x: number; y: number }, r: number, color: string) => {
      c.strokeStyle = color;
      c.lineWidth = 4;
      c.beginPath();
      c.arc(p.x, p.y, r, 0, 2 * Math.PI);
      c.stroke();
    };
    const goal = pockets[d.pocket],
      gold = "#ffdb71";
    ring(goal, 34, gold);
    ring(goal, 41, "#fff6c194");
    if (d.zone) {
      disc(c, d.zone.x, d.zone.y, d.radius, "#43ffe735");
      ring(d.zone, d.radius, "#87fff1");
      ring(d.zone, 6, "#87fff1");
    }
    if (d.bank) ring(d.bank, 17, gold);
    if (!rolling && this.hint) {
      const aim = d.bank ?? goal;
      c.setLineDash([7, 6]);
      line(c, d.object.x, d.object.y, aim.x, aim.y, gold, 3);
      if (d.bank) line(c, aim.x, aim.y, goal.x, goal.y, gold, 3);
      line(c, d.cue.x, d.cue.y, d.contact.x, d.contact.y, "#83ffda", 3);
      c.setLineDash([]);
      ring(d.contact, R, "#83ffda");
    }
    c.restore();
  }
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
      ["#142c32", "#060e18", "#101320"],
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
    if (this.lesson) this.teach(c, this.lesson, m.table.rolling);
    if (!m.table.rolling && !m.ended) {
      if (m.variant !== "eight" && m.mode !== "practice" && !m.breaking) {
        const next = m.legal()[0];
        if (next) {
          c.save();
          c.translate(next.x, next.y);
          c.strokeStyle = "#fff7aa";
          c.lineWidth = 3.5;
          for (let i = 0; i < 4; i++) {
            c.beginPath();
            c.arc(0, 0, R + 8, -0.53, 0.53);
            c.stroke();
            c.rotate(Math.PI / 2);
          }
          c.restore();
        }
      }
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
        if (
          !b &&
          target.x > 40 &&
          target.x < W - 40 &&
          Math.abs(target.x - W / 2) > 36
        ) {
          line(
            c,
            target.x,
            target.y,
            target.x + Math.cos(angle) * 100,
            target.y - Math.sin(angle) * 83,
            "#ffffffad",
            3,
          );
        } else if (!b && target.y > 40 && target.y < H - 40) {
          line(
            c,
            target.x,
            target.y,
            target.x - Math.cos(angle) * 83,
            target.y + Math.sin(angle) * 100,
            "#ffffffad",
            3,
          );
        }
        if (b) {
          const ux = (b.x - target.x) / (2 * R),
            uy = (b.y - target.y) / (2 * R);
          const dx = Math.cos(angle),
            dy = Math.sin(angle),
            dot = dx * ux + dy * uy;
          if (!ok)
            for (const k of [-1, 1])
              line(
                c,
                target.x - 9,
                target.y - 9 * k,
                target.x + 9,
                target.y + 9 * k,
                "#ff6d50",
                5,
              );
          const length = this.lesson ? 160 : 105;
          line(
            c,
            b.x,
            b.y,
            b.x + ux * length,
            b.y + uy * length,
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
    this.drawEffects(c);
    c.restore();
  }
}
