import type { Play } from "./run";
import { colors, core, outer } from "./sequence";
import { random } from "../quick/model";

type Pen = CanvasRenderingContext2D;
type Paint = string | CanvasGradient;
const tau = Math.PI * 2;
const worlds = [
  ["#252361", "#8649d5", "#ff977e", "#b6b6ff"],
  ["#0d3e57", "#1594b7", "#59ffd2", "#9ae3ff"],
  ["#4d1636", "#b35445", "#ffcc77", "#e8afff"],
  ["#221952", "#7732b4", "#ff65a8", "#82daff"],
];
function disc(c: Pen, x: number, y: number, r: number, h: Paint) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = h;
  c.fill();
}
function arc(
  c: Pen,
  x: number,
  y: number,
  r: number,
  h: Paint,
  w = 1,
  from = 0,
  to = tau,
) {
  c.beginPath();
  c.arc(x, y, r, from, to);
  c.strokeStyle = h;
  c.lineWidth = w;
  c.stroke();
}
function flare(c: Pen, x: number, y: number, r: number, h: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, h);
  g.addColorStop(1, h.slice(0, 7) + "00");
  disc(c, x, y, r, g);
}
function path(c: Pen, h: Paint, w: number, ...ps: number[]) {
  c.beginPath();
  for (let i = 0; i < ps.length; i += 2) c.lineTo(ps[i], ps[i + 1]);
  c.strokeStyle = h;
  c.lineWidth = w;
  c.stroke();
}
function gem(c: Pen, x: number, y: number, r: number, k: number, h: Paint) {
  if (!k) {
    disc(c, x, y, r, h);
    return;
  }
  c.beginPath();
  c.moveTo(x, y - r);
  c.lineTo(x + r, y);
  c.lineTo(x, y + r);
  c.lineTo(x - r, y);
  c.closePath();
  c.fillStyle = h;
  c.fill();
}
export function symbol(c: Pen, x: number, y: number, r: number, k: number) {
  const ink = colors[k],
    d = k ? r * 1.19 : r;
  flare(c, x, y, 2.5 * r, ink + "b0");
  gem(c, x, y, d + 2.5, k, "#03061a");
  gem(c, x, y, d + 1, k, "#fff");
  const g = c.createLinearGradient(x - d * 0.56, y - d, x + d * 0.4, y + d);
  g.addColorStop(0, "#ffffff");
  g.addColorStop(0.35, ink);
  g.addColorStop(1, k ? "#e63d1b" : "#0070ee");
  gem(c, x, y, d, k, g);
  if (k) {
    c.fillStyle = "#ffedadad";
    c.beginPath();
    c.moveTo(x, y - d);
    c.lineTo(x + d, y);
    c.lineTo(x, y + 0.16 * d);
    c.fill();
    gem(c, x, y, d * 0.37, k, "#fff6cb");
  } else {
    disc(c, x, y, r * 0.54, "#05274e");
    arc(c, x, y, r * 0.73, "#ccffff", 1.5, 3.5, 5);
  }
}
export function sky(c: Pen, world: number) {
  const [deep, hue, light, accent] = worlds[world],
    rnd = random(72 + world);
  c.fillStyle = "#030515";
  c.fillRect(0, 0, 360, 408);
  c.save();
  c.translate(180, 204);
  c.rotate(-0.36 + world * 0.14);
  flare(c, 0, 0, 290, deep);
  for (let i = 0; i < 230; i++) {
    const a = rnd() * tau,
      d = 80 + rnd() * 165,
      x = Math.cos(a) * d,
      y = Math.sin(a) * d * 0.64;
    flare(c, x, y, 12 + 95 * rnd(), (i % 3 ? hue : accent) + "11");
  }
  for (let i = 0; i < 1450; i++) {
    const x = rnd() * 610 - 305,
      y = rnd() * 560 - 280;
    if (i % 95 === 0) {
      flare(c, x, y, 11, accent + "91");
      path(c, "#c0f9ff94", 0.54, x - 5, y, x + 5, y);
      path(c, "#edffffbd", 0.7, x, y - 4, x, y + 4);
    }
    disc(c, x, y, 0.12 + rnd() ** 5 * 0.7, i % 3 ? "#e8ecff94" : accent + "80");
  }
  // Warp the far side of the disk around the shadow. Bake fine filaments
  // once per chapter instead of blending thousands of strokes on every frame.
  flare(c, 0, 0, 175, hue + "8c");
  c.save();
  c.scale(1, 0.24);
  flare(c, 0, 0, 244, light + "90");
  c.restore();
  for (let i = 0; i < 460; i++) {
    const r = 55 + Math.pow(rnd(), 1.9) * 130;
    const y = 0.11 * r + rnd() * 3;
    const opacity = Math.floor(18 + (1 - (r - 55) / 130) * 58)
      .toString(16)
      .padStart(2, "0");
    c.strokeStyle = (i % 5 === 0 ? "#fff8ed" : i % 3 ? hue : light) + opacity;
    c.lineWidth = 0.28 + rnd() * 0.87;
    c.beginPath();
    const start = rnd() * tau;
    for (let n = 0; n <= 55; n++) {
      const a = start + n * 0.035,
        x = r * Math.cos(a);
      const bend = Math.exp(-(x * x) / 5500);
      const height = Math.sin(a) * y;
      c.lineTo(x, height - (height < 0 ? 1 : -0.38) * bend * (74 - r * 0.16));
    }
    c.stroke();
  }
  disc(c, 0, 0, 55, "#06071c");
  for (let i = 0; i < 5; i++) arc(c, 0, 0, 55 + i * 1.6, accent + "29", 1);
  c.restore();
  const fade = c.createLinearGradient(0, 0, 0, 408);
  fade.addColorStop(0, "#030416e8");
  fade.addColorStop(0.3, "#03041648");
  fade.addColorStop(0.72, "#04041850");
  fade.addColorStop(1, "#030416e8");
  c.fillStyle = fade;
  c.fillRect(0, 0, 360, 408);
}
function mirror(c: Pen, x: number, y: number, r: number) {
  for (const d of [0, Math.PI]) {
    c.save();
    c.translate(x, y);
    c.rotate(d);
    arc(c, 0, 0, r, "#ffc0ff", 2, -1.3, 0.95);
    const a = r * 0.56,
      b = r * 0.83;
    path(c, "#ffc0ff", 2, a + 6, b, a, b, a + 1, b - 6);
    c.restore();
  }
}
function text(
  c: Pen,
  label: string,
  x: number,
  y: number,
  ink: string,
  size: number,
) {
  c.font = "bold " + size + "px Inter,sans-serif";
  c.fillStyle = ink;
  c.textAlign = "center";
  c.lineWidth = 4;
  c.strokeStyle = "#08091c";
  c.strokeText(label, x, y);
  c.fillText(label, x, y);
}
export function reactor(
  c: Pen,
  x: number,
  y: number,
  k: number,
  t: number,
  ready: boolean,
  armor: boolean,
) {
  const hue = colors[k];
  flare(c, x, y, 84, hue + "7d");
  disc(c, x, y, core, "#010310");
  arc(c, x, y, core, hue, ready ? 4 : 2);
  for (let i = 0; i < 12; i++) {
    const a = t * 0.18 + (i * tau) / 12;
    arc(
      c,
      x,
      y,
      core - 6,
      i % 3 === 0 ? "#fcffff" : hue + "80",
      i % 3 === 0 ? 2 : 1,
      a,
      a + 0.29,
    );
  }
  if (armor)
    for (let i = 0; i < 6; i++)
      arc(
        c,
        x,
        y,
        core + 5,
        "#ffe899",
        2.2,
        (i * tau) / 6 + 0.05,
        ((i + 1) * tau) / 6 - 0.05,
      );
  symbol(c, x, y, 20, k);
}
export function paint(c: Pen, p: Play) {
  const t = p.lowMotion ? 0 : p.time,
    ink = colors[p.polarity],
    note = p.current;
  const window = core + (note.window * (outer - core)) / note.lead;
  c.save();
  c.translate(180, 204);
  c.lineCap = "round";
  for (let i = 0; i < 48; i++) {
    const a = i * 2.4 + t * ((i % 4) + 1) * 0.046,
      r = 82 + ((i * 13) % 111);
    disc(c, Math.cos(a) * r, Math.sin(a) * r, 0.65, "#ffffff87");
  }
  for (const r of [102, 134, 160]) arc(c, 0, 0, r, "#d1e1ff28", 0.82);
  for (let i = 0; i < 48; i++) {
    const a = (i * tau) / 48;
    arc(
      c,
      0,
      0,
      160,
      i % 4 ? "#d5d9ff63" : "#f4ffffb3",
      1.3,
      a,
      a + (i % 4 ? 0.009 : 0.037),
    );
  }
  c.beginPath();
  c.arc(0, 0, window, 0, tau);
  c.arc(0, 0, core, 0, tau, true);
  c.fillStyle = p.inRing ? "#fff2a12f" : "#ffffff0c";
  c.fill();
  c.setLineDash([3, 5]);
  arc(c, 0, 0, window, p.inRing ? "#ffe480" : "#fff6cfb0", p.inRing ? 2 : 1);
  c.setLineDash([]);
  reactor(c, 0, 0, p.polarity, t, p.inRing, p.armor);
  for (let i = p.particles.length - 1; i >= 0; i--) {
    const n = p.particles[i];
    if (n.due > n.lead && i) continue;
    const hue = colors[n.k],
      x = Math.cos(n.a),
      y = Math.sin(n.a);
    const a = x * n.r,
      b = y * n.r;
    c.globalAlpha = i ? 0.7 : 1;
    const head = Math.min(169, n.r + 38);
    const g = c.createLinearGradient(a, b, x * head, y * head);
    g.addColorStop(0, hue);
    g.addColorStop(1, hue + "00");
    path(c, g, i ? 4 : 7, a, b, x * head, y * head);
    if (!i) {
      path(c, hue + "84", 1.6, x * core, y * core, a, b);
      arc(c, 0, 0, core, hue, 5, n.a - 0.24, n.a + 0.24);
    }
    symbol(c, a, b, i ? 8 : 11, n.k);
    if (n.flip) mirror(c, a, b, 19);
    c.globalAlpha = 1;
  }
  if (p.flash > 0) {
    const f = 1 - p.flash / 0.44;
    const hue = p.wrong ? "#ff617e" : p.last === "match" ? ink : "#ffe38b";
    if (!p.lowMotion) {
      c.globalAlpha = (1 - f) * 0.84;
      arc(c, 0, 0, core + f * 45, hue, 1.7);
      for (let i = 0; i < 16; i++) {
        const a = i * 2.4,
          r = core + f * (30 + (i % 4) * 14);
        path(
          c,
          hue,
          2,
          r * Math.cos(a),
          r * Math.sin(a),
          (r + 4) * Math.cos(a),
          (r + 4) * Math.sin(a),
        );
      }
      c.globalAlpha = 1;
    }
  }
  c.restore();
  // The queue remains readable even when the incoming paths overlap.
  const left = 180 - (p.particles.length - 1) * 18;
  for (let i = 0; i < p.particles.length; i++) {
    const n = p.particles[i],
      x = left + i * 36;
    disc(c, x, 23, 16, "#070819");
    if (!i) arc(c, x, 23, 16, "#ffffffbc", 1.2);
    symbol(c, x, 23, i ? 6 : 8, n.k);
    if (n.flip) mirror(c, x, 23, 13);
  }
  if (p.flash > 0) {
    const words = {
      start: "",
      miss: p.t("Miss", "Fallo"),
      save: p.t("Shield used", "Escudo usado"),
      shield: p.t("Shield", "Escudo"),
      repair: "+1 ♥",
      mirror: p.t("Mirror", "Espejo"),
      perfect: p.t("Perfect", "Perfecto"),
      match: "",
    };
    text(
      c,
      words[p.last] + (p.points ? "  +" + p.points : ""),
      180,
      391,
      p.wrong ? "#ff95ab" : "#fff2b8",
      15,
    );
  }
}
