import { box, dot, line, type Pen } from "../quick/art";
import { random } from "../quick/model";
import { airlines, gates } from "./data";
import type { Airport, Receipt } from "./sim";
export const width = 720,
  height = 450;
const center = (i: number) => (width * (i + 0.5)) / gates.length;
const tar = "#41536a",
  gold = "#ffd26a",
  paper = "#fff8df",
  teal = "#084b66";
function shape(c: Pen, hue: string, ...points: number[]) {
  c.beginPath();
  for (let i = 0; i < points.length; i += 2) c.lineTo(points[i], points[i + 1]);
  c.closePath();
  c.fillStyle = hue;
  c.fill();
}
function text(c: Pen, s: string, x: number, y: number, n: number, ink = paper) {
  c.fillStyle = ink;
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.font = "bold " + n + "px Space, sans-serif";
  c.fillText(s, x, y);
}
function palm(c: Pen, x: number, y: number, k: number) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  dot(c, 7, 0, 10, "#123f4b42");
  line(c, 0, 0, 1, -16, "#8c6039", 4);
  c.translate(0, -17);
  for (let i = 0; i < 7; i++) {
    c.rotate(0.91);
    shape(c, i % 2 ? "#167e60" : "#21a564", 0, 0, 4, -8, 14, -7, 18, 0, 10, -3);
    line(c, 0, 0, 9, -5, "#89cc55", 1.8);
  }
  c.restore();
}
// The fixed airport artwork is cached. Only the traffic and service activity move.
export function landscape(a: Airport) {
  const b = document.createElement("canvas");
  b.width = width * 2;
  b.height = height * 2;
  const c = b.getContext("2d")!;
  c.scale(2, 2);
  const rand = random(881);
  const sea = c.createLinearGradient(0, 0, 0, 103);
  sea.addColorStop(0, "#138ec2");
  sea.addColorStop(0.76, "#45e2cd");
  sea.addColorStop(1, "#aaf3dd");
  box(c, 0, 0, width, 110, 0, sea);
  for (let i = 0; i < 118; i++)
    box(
      c,
      rand() * width,
      rand() * 90,
      rand() * 23 + 3,
      rand() * 2 + 1,
      2,
      "#e4ffff55",
    );
  for (const [x, y, r] of [
    [34, 2, 93],
    [620, -6, 98],
    [519, -11, 44],
  ]) {
    for (const [k, hue] of [
      [1.25, "#b5fff490"],
      [1.15, "#fffff480"],
      [1, "#ffe6a9"],
      [0.86, "#a4d855"],
    ] as const) {
      c.beginPath();
      c.ellipse(x, y, r * k, r * k * 0.42, 0, 0, 2 * Math.PI);
      c.fillStyle = hue;
      c.fill();
    }
    for (let j = 0; j < 5; j++)
      palm(
        c,
        x + (rand() - 0.5) * r * 1.22,
        y + rand() * r * 0.3,
        0.5 + rand() * 0.5,
      );
  }
  box(c, 0, 81, width, 132, 0, "#6fbd76");
  box(c, 0, 76, width, 6, 0, "#ffe4ad");
  for (let i = 0; i < width; i += 27) box(c, i, 77, 25, 3, 1, "#c79e72");
  for (let j = 0; j < 92; j++)
    dot(c, rand() * width, 86 + rand() * 96, rand() * 3, "#40926555");
  for (let i = 0; i < 3; i++) {
    const x = center(i);
    box(c, x - 42, 137, 83, 124, 13, "#afbbb5");
    box(c, x - 31, 137, 62, 120, 13, "#677b85");
    line(c, x, 151, x, 220, gold, 2);
  }
  box(c, -6, 99, 732, 68, 0, "#c3d1c4");
  box(c, -6, 103, 732, 60, 0, tar);
  for (let i = 0; i < width; i += 32) {
    box(c, i, 131, 19, 3, 1, "#dee9ef");
    for (const y of [102, 163]) {
      dot(c, i + 10, y, 3, "#214257");
      dot(c, i + 10, y, 1.9, "#ffffc9");
    }
  }
  for (const x of [21, 665])
    for (let j = 0; j < 6; j++) box(c, x, 109 + j * 9, 32, 4, 0, paper);
  for (const [x, v] of [
    [78, "09"],
    [642, "27"],
  ] as const) {
    box(c, x - 19, 117, 38, 30, 0, tar);
    text(c, v, x, 133, 21);
  }
  box(c, 0, 193, width, 185, 0, "#91aab0");
  for (let i = 0; i < width; i += 30)
    box(c, i, 193, 27, 4, 0, i % 60 ? "#eff6ed" : "#ec7658");
  for (let i = 0; i < width; i += 40) line(c, i, 198, i, 356, "#677f8d55", 1);
  for (let j = 0; j < 4; j++)
    line(c, 0, 198 + j * 40, width, 198 + j * 40, "#677f8d55", 1);
  for (let i = 0; i < 3; i++) {
    const x = center(i);
    if (i >= a.capacity) {
      box(c, x - 95, 207, 190, 119, 14, "#76b581");
      box(c, x - 87, 215, 174, 103, 10, "#8cc77c");
      for (let k = 0; k < 5; k++)
        palm(
          c,
          x + (k - 2) * 31,
          264 + Math.sin(k * 5) * 29,
          0.68 + rand() * 0.44,
        );
      for (let k = -3; k <= 3; k++) {
        box(c, x + k * 23 - 11, 318, 22, 6, 1, k % 2 ? paper : "#df7041");
      }
      continue;
    }
    box(c, x - 89, 210, 178, 118, 10, "#aec2c1");
    box(c, x - 86, 213, 172, 112, 8, "#839ba6");
    line(c, x, 197, x, 296, gold, 3);
    line(c, x - 16, 296, x + 16, 296, gold, 3);
    for (const u of [-1, 1])
      for (let k = 0; k < 7; k++)
        box(c, x + u * 76, 222 + k * 14, 3, 8, 0, "#f9eee1");
    for (const u of [-1, 1]) {
      box(c, x + u * 48 - 13, 303, 26, 42, 4, "#627985");
      box(c, x + u * 48 - 13, 299, 26, 42, 4, paper);
      for (let j = 0; j < 4; j++)
        box(c, x + u * 48 - 11, 306 + j * 7, 22, 2, 0, "#cdcaba");
    }
    box(c, x - 21, 307, 42, 24, 5, tar);
    text(c, gates[i], x, 320, 17, gold);
  }
  // Terminal, roof lights, observation tower, arrivals road.
  box(c, 0, 394, width, 56, 0, "#374b64");
  for (let x = 0; x < width; x += 40) box(c, x, 423, 24, 2, 1, "#d0e4e9");
  box(c, 0, 337, width, 67, 7, "#263948");
  box(c, 0, 332, width, 61, 6, "#145471");
  for (let x = 0; x < width; x += 18) {
    box(c, x, 364, 15, 26, 1, "#50bbcc");
    shape(c, "#a9eff76e", x, 364, x + 15, 364, x, 386);
  }
  box(c, 0, 331, width, 36, 5, "#c59f74");
  box(c, 0, 329, width, 32, 5, paper);
  for (let x = 0; x < width; x += 54) {
    box(c, x + 5, 334, 42, 18, 3, "#88a7b4");
    box(c, x + 6, 334, 39, 12, 2, "#4c96ac");
    line(c, x + 24, 335, x + 24, 350, paper);
  }
  box(c, 235, 340, 250, 53, 6, "#13647c");
  box(c, 232, 333, 256, 43, 6, "#11364e");
  box(c, 237, 337, 246, 3, 1, "#ff9b47");
  text(c, "I S L A   B R I S A", 360, 357, 21);
  for (let i = 0; i < 6; i++) box(c, 283 + i * 27, 377, 22, 16, 1, "#55bacc");
  for (const x of [79, 201, 515, 622, 697]) palm(c, x, 400, 0.76);
  box(c, 24, 270, 24, 114, 5, "#d5d7c6");
  box(c, 25, 270, 8, 112, 3, paper);
  for (let y = 292; y < 360; y += 24) box(c, 24, y, 24, 10, 0, "#ff835c");
  line(c, 36, 258, 36, 222, tar, 3);
  dot(c, 36, 221, 4, "#fa6047");
  box(c, 8, 253, 56, 30, 7, "#173e5b");
  box(c, 10, 256, 52, 14, 4, "#49c4df");
  for (let x = 19; x < 62; x += 13) line(c, x, 255, x, 273, teal, 3);
  box(c, 4, 248, 64, 9, 4, paper);
  box(c, 12, 242, 48, 6, 3, "#e86d45");
  if (a.has("cafe")) {
    box(c, 105, 360, 76, 34, 4, "#733e36");
    text(c, "CAFÉ", 143, 379, 17);
    for (let i = 0; i < 8; i++)
      box(c, 99 + i * 11, 348, 11, 17, 3, i % 2 ? paper : "#ff7150");
  }
  if (a.has("lounge")) {
    box(c, 515, 334, 146, 58, 6, "#207086");
    box(c, 507, 332, 162, 29, 4, "#fec15a");
    text(c, "LOUNGE", 588, 348, 17, tar);
    for (let i = 0; i < 6; i++) box(c, 518 + i * 24, 364, 20, 23, 2, "#7cdde6");
  }
  if (a.has("roof"))
    for (let i = 0; i < 3; i++)
      box(c, center(i) - 84, 324, 168, 11, 5, "#67eff2");
  return b;
}
export function jet(
  c: Pen,
  x: number,
  y: number,
  angle: number,
  type: number,
  scale = 1,
) {
  const hue = airlines[type].color;
  c.save();
  c.translate(x, y);
  c.rotate(angle);
  const k = scale * (0.83 + type * 0.095);
  c.scale(k, k);
  c.shadowColor = "#18304180";
  c.shadowOffsetY = 5;
  c.shadowOffsetX = 2;
  c.shadowBlur = 4;
  for (const side of [-1, 1]) {
    c.save();
    c.scale(1, side);
    shape(c, "#dfebf5", 14, 5, -12, 55, -19, 55, -8, 6);
    shape(c, hue, -12, 55, -19, 55, -17, 48, -9, 48);
    box(c, -4, 24, 18, 9, 4, hue);
    box(c, 8, 24, 5, 9, 3, "#28506a");
    shape(c, hue, -34, 1, -47, 22, -53, 21, -48, 1);
    c.restore();
  }
  c.shadowColor = "transparent";
  box(c, -48, -10, 99, 20, 10, "#c2d3e2");
  box(c, -48, -10, 99, 16, 9, "#fffcf5");
  box(c, -52, -4, 22, 8, 4, hue);
  box(c, -26, -10, 8, 20, 1, hue);
  for (let u = -10; u < 33; u += 6) {
    dot(c, u, -6, 1.5, teal);
    dot(c, u, 6, 1.5, teal);
  }
  shape(c, "#173954", 36, -7, 42, -5, 45, 0, 42, 5, 36, 7, 39, 0);
  c.restore();
}
function car(c: Pen, x: number, y: number, hue: string, k = 1) {
  c.save();
  c.translate(x, y);
  c.scale(k, k);
  box(c, -13, -3, 28, 13, 4, "#27445680");
  box(c, -14, -6, 28, 13, 4, hue);
  box(c, -8, -5, 16, 11, 2, tar);
  box(c, -6, -5, 10, 11, 1, hue);
  c.restore();
}
export const taxi = 1.15;
export class Scene {
  bg?: HTMLCanvasElement;
  key = -1;
  motion = 0;
  incoming = -1;
  exits: Receipt["out"] = [];
  clock = 0;
  arrive(i: number) {
    this.incoming = i;
    this.exits = [];
    this.motion = taxi;
  }
  depart(out: Receipt["out"]) {
    this.incoming = -1;
    this.exits = out;
    this.motion = out.length ? taxi + (out.length - 1) * 0.34 : 0;
  }
  step(dt: number) {
    this.clock += dt;
    this.motion = Math.max(0, this.motion - dt);
  }
  paint(c: Pen, a: Airport, reduced: boolean) {
    if (this.key !== a.s.built || !this.bg) {
      this.key = a.s.built;
      this.bg = landscape(a);
    }
    c.drawImage(this.bg, 0, 0, width, height);
    const t = reduced ? 0 : this.clock;
    const boat = ((t * 15 + 263) % 830) - 50;
    for (const d of [-1, 1])
      line(c, boat, 42, boat - 45, 42 + d * 9, "#d0ffffaa", 2);
    box(c, boat - 12, 37, 32, 10, 5, paper);
    box(c, boat - 9, 38, 16, 8, 4, "#2385a5");
    for (let i = 0; i < 4; i++)
      car(c, ((t * 57 + i * 201) % 807) - 30, 412, i % 2 ? gold : "#f6fcfd");
    for (let i = 0; i < 3; i++)
      car(
        c,
        760 - ((t * 67 + i * 247) % 815),
        437,
        i === 1 ? "#fc8e68" : "#79e7de",
      );
    car(c, ((t * 24 + 355) % 820) - 45, 183, gold, 0.7);
    if (!a.working && !this.motion && !a.done)
      jet(c, 166 + Math.sin(t * 0.52) * 24, 133, 0, 0, 1.12);
    for (let i = 0; i < gates.length; i++) {
      const j = a.jobs[i],
        x = center(i);
      if (!j) continue;
      if (i === this.incoming && this.motion) {
        const p = 1 - this.motion / taxi;
        if (p < 0.55) jet(c, -55 + ((x + 55) * p) / 0.55, 133, 0, j.line);
        else {
          const u = (p - 0.55) / 0.45;
          jet(c, x, 133 + 122 * u, (Math.PI / 2) * Math.min(1, u * 4), j.line);
        }
      } else {
        jet(c, x, 255, Math.PI / 2, j.line);
        car(
          c,
          x + 54,
          286 + Math.sin(t * 1.7) * 8,
          j.express ? gold : paper,
          0.78,
        );
        if (a.has("crew")) car(c, x + 56, 226, "#fc7f55", 0.65);
        for (let k = 0; k < 5; k++) {
          const y = 306 - ((t * 11 + k * 6) % 31);
          dot(c, x - 25, y, 3.5, k % 2 ? "#174572" : gold);
          dot(c, x - 25, y - 3, 2.4, "#ffdab1");
        }
      }
    }
    if (this.motion > 0)
      this.exits.forEach(({ gate, flight }, i) => {
        const p =
          (taxi + (this.exits.length - 1 - i) * 0.34 - this.motion) / taxi;
        const x = center(gate);
        if (p < 0.38)
          jet(
            c,
            x,
            255 - (122 * Math.max(0, p)) / 0.38,
            Math.PI / 2 + (Math.PI * Math.max(0, p)) / 0.38,
            flight.line,
          );
        else if (p < 1) {
          const u = (p - 0.38) / 0.62;
          jet(
            c,
            x + (width + 100 - x) * u,
            133 - u * u * 68,
            (-Math.max(0, 1 - u * 5) * Math.PI) / 2,
            flight.line,
            1 + u * 0.48,
          );
        }
      });
    const night = a.now >= 19 || a.now < 7,
      sunset = a.now >= 17 && a.now < 19;
    if (night || sunset || a.rainy) {
      box(
        c,
        0,
        0,
        width,
        height,
        0,
        night ? "#0c185e87" : a.rainy ? "#32558448" : "#ef733542",
      );
      for (let x = 8; x < width; x += 22)
        for (const y of [102, 163, 367])
          dot(c, x, y, 2.2, y === 367 ? gold : "#beffff");
      if (night)
        for (let x = 10; x < width; x += 18) box(c, x, 379, 6, 6, 1, "#ffd879");
    }
    if (a.rainy && !reduced)
      for (let i = 0; i < 96; i++) {
        const y = (t * 258 + 977 * i) % height,
          x = (i * 179 + width - y * 0.2) % width;
        line(c, x, y, x - 2, y + 10, "#d6edffb0", 1.6);
      }
  }
}
