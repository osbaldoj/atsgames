import { box, dot, line, type Pen } from "../quick/art";
import { poly, pine } from "../studio/paint";
import { random } from "../quick/model";
import {
  trains,
  priority,
  type Dispatch,
  type Run,
  type Side,
} from "./dispatch";
export const width = 720,
  height = 480;
const ink = "#1a3240";
const smooth = (v: number) => (v <= 0 ? 0 : v >= 1 ? 1 : v * v * (3 - 2 * v));
// Both the ties and every carriage follow the same centerline. Westbound trains
// can use the lower relief bridge while the main bridge is occupied.
function level(x: number, side: Side, loop = false) {
  const edge = smooth((Math.abs(x - 360) - 115) / 110);
  return (
    252 + (side ? 1 : -1) * 75 * edge + (side && loop ? 62 * (1 - edge) : 0)
  );
}
function follow(c: Pen, x: number, side: Side, loop: boolean) {
  c.translate(x, level(x, side, loop));
  c.rotate(
    Math.atan((level(x + 1, side, loop) - level(x - 1, side, loop)) / 2),
  );
}
function rails(c: Pen, side: Side, loop = false) {
  c.beginPath();
  for (let x = 0; x <= width; x += 3) c.lineTo(x, level(x, side, loop));
  for (const [color, w] of [
    ["#223b41", 34],
    ["#8c7d70", 28],
    ["#524740", 22],
  ] as const) {
    c.lineWidth = w;
    c.strokeStyle = color;
    c.stroke();
  }
  for (let x = 0; x < width; x += 12) {
    c.save();
    follow(c, x, side, loop);
    box(c, -3, -14, 6, 28, 1, "#a77e5c");
    c.restore();
  }
  for (const off of [-8, 8]) {
    c.beginPath();
    for (let x = 0; x <= width; x += 3) c.lineTo(x, level(x, side, loop) + off);
    c.strokeStyle = "#273b46";
    c.lineWidth = 6;
    c.stroke();
    c.strokeStyle = "#d8e5df";
    c.lineWidth = 2.5;
    c.stroke();
  }
}
function station(c: Pen, x: number, y: number, roof: string) {
  box(c, x - 55, y - 9, 110, 19, 3, "#45514d");
  box(c, x - 51, y - 43, 102, 42, 2, "#ffdc94");
  for (let i = -2; i <= 2; i++)
    box(c, x - 6 + i * 20, y - 28, 12, i === 0 ? 28 : 18, 2, "#32465a");
  poly(c, roof, x - 62, y - 35, x - 43, y - 60, x + 43, y - 60, x + 62, y - 35);
  box(c, x - 62, y - 39, 124, 6, 2, "#633d37");
  box(c, x - 15, y - 54, 30, 19, 2, "#fff0bf");
  poly(c, roof, x - 22, y - 54, x, y - 73, x + 22, y - 54);
  dot(c, x, y - 47, 10, ink);
  dot(c, x, y - 47, 8, "#ffecc0");
  line(c, x, y - 47, x, y - 53, ink, 2);
  line(c, x, y - 47, x + 4, y - 45, ink, 2);
}
function scenery(c: Pen, d: Dispatch) {
  const rnd = random(618 + d.index),
    night = d.shift.start >= 21,
    sunset = d.shift.start === 18;
  const sky = c.createLinearGradient(0, 0, 0, 160);
  sky.addColorStop(0, night ? "#233c66" : sunset ? "#ed8471" : "#64c7d7");
  sky.addColorStop(1, night ? "#6478a0" : sunset ? "#ffdf83" : "#ffe9a5");
  c.fillStyle = sky;
  c.fillRect(0, 0, width, height);
  dot(c, 420, 45, 29, night ? "#fffdea" : "#fff4ba");
  if (night)
    for (let i = 0; i < 48; i++)
      dot(c, rnd() * 720, rnd() * 96, 1.35, "#fffcc8");
  for (const [x, y, size] of [
    [30, 22, 136],
    [156, 11, 153],
    [270, 56, 100],
    [540, 34, 130],
    [656, 5, 181],
  ]) {
    poly(c, "#507b84", x - size, 132, x, y, x + size, 132);
    poly(c, "#315a68", x, y, x + size, 132, x + 19, 132, x - 7, y + 39);
    poly(
      c,
      "#ddf0d8",
      x - size * 0.28,
      y + (132 - y) * 0.28,
      x,
      y,
      x + size * 0.32,
      y + (132 - y) * 0.32,
      x + 9,
      y + 23,
      x - 3,
      y + 35,
      x - 14,
      y + 23,
    );
  }
  for (let i = 0; i < 12; i++) dot(c, i * 71, 159, 58 + rnd() * 30, "#477755");
  box(c, 0, 133, width, 360, 0, "#7baf61");
  for (let i = 0; i < 48; i++)
    dot(
      c,
      rnd() * 720,
      140 + rnd() * 350,
      15 + rnd() * 42,
      i % 2 ? "#89b866" : "#77a55a",
    );
  const river = new Path2D(
    "M339 98 C430 160 282 156 315 254 S402 328 255 490 L443 490 C598 303 361 280 409 209 Q469 140 370 98 Z",
  );
  c.strokeStyle = "#52734e";
  c.lineWidth = 30;
  c.stroke(river);
  c.strokeStyle = "#d4c583";
  c.lineWidth = 17;
  c.stroke(river);
  c.fillStyle = "#39a7ba";
  c.fill(river);
  c.save();
  c.clip(river);
  for (let i = 0; i < 170; i++)
    box(
      c,
      274 + rnd() * 225,
      106 + rnd() * 385,
      4 + rnd() * 28,
      2 + rnd() * 3,
      2,
      "#8ce2d4",
    );
  c.restore();
  for (let i = 0; i < 145; i++) {
    const x = rnd() * 720,
      y = 119 + rnd() * 389;
    if (
      (x > 283 && x < 476) ||
      (y > 159 && y < 350) ||
      (y > 389 && x > 70 && x < 215)
    )
      continue;
    pine(c, x, y, 1 + rnd() * 1.26);
  }
  for (let j = 0; j < 2; j++) {
    const x = j ? 510 : 32;
    box(c, x, 127, 178, 34, 4, "#e4d3a5");
    box(c, x, 155, 178, 5, 1, "#e59b49");
    station(c, x + 89, 146, j ? "#3385a4" : "#e55b3c");
  }
  for (let i = 0; i < 9; i++) {
    const x = 22 + i * 20;
    box(c, x, 400, 18, 48, 2, i % 2 ? "#ad7d48" : "#d5994a");
    dot(c, x + 9, 405, 7, "#ffe29d");
    dot(c, x + 9, 405, 3, "#a17549");
  }
  for (let i = 0; i < 4; i++) {
    const x = 503 + i * 50;
    box(c, x, 386, 46, 42, 2, ["#965944", "#d59745", "#3d7892", "#d46247"][i]);
    for (let k = 0; k < 5; k++)
      box(c, x + 6 + k * 8, 391, 3, 30, 1, "#12253544");
  }
  for (const y of d.shift.tokens ? [252, 314] : [252]) {
    box(c, 247, y - 26, 232, 61, 4, "#1b344967");
    box(c, 245, y - 24, 232, 48, 4, "#304451");
    for (let i = 0; i < 13; i++)
      box(c, 247 + i * 18, y - 23, 14, 46, 1, "#a97149");
    for (const v of [-23, 22]) {
      box(c, 241, y + v - 2, 239, 5, 1, "#ffd472");
      for (let j = 0; j < 13; j++)
        box(c, 243 + j * 19, y + v - 2, 7, 5, 0, ink);
    }
  }
  rails(c, 1);
  rails(c, 0);
  if (d.shift.tokens) rails(c, 1, true);
  if (night || sunset)
    box(c, 0, 0, width, height, 0, night ? "#10184288" : "#ff832728");
}
export function train(c: Pen, r: Run, x: number, loop = false) {
  const col = trains[r.type].color,
    dir = r.side ? -1 : 1,
    freight = r.type === "F" || r.type === "C";
  for (let i = 2; i >= 0; i--) {
    const v = x - i * dir * 49;
    c.save();
    follow(c, v, r.side, loop);
    c.scale(dir, 1);
    box(c, -26, -12, 52, 32, 7, "#0005");
    box(c, -25, -13, 50, 26, 5, ink);
    box(c, -22, -17, 44, 31, 5, col);
    box(c, -19, -15, 38, 5, 2, "#ffffff70");
    if (i && freight) {
      box(c, -19, -12, 38, 22, 3, "#945632");
      for (let j = 0; j < 4; j++) box(c, -17, -10 + j * 5, 34, 3, 1, "#e0a662");
    } else if (i) {
      for (let j = 0; j < 4; j++) box(c, -18 + 10 * j, -9, 7, 14, 2, "#233c4b");
    } else {
      box(c, 5, -13, 11, 22, 2, "#183849");
      box(c, -17, -9, 16, 15, 3, ink);
      for (let j = 0; j < 3; j++) box(c, -14 + j * 5, -6, 2, 9, 1, "#98b2af");
      for (const k of [-8, 6]) dot(c, 21, k, 3.6, "#fffaba");
    }
    c.restore();
  }
}
// Draw the actual diverging track rather than a second straight hint line.
function highlightLoop(c: Pen, active: boolean) {
  c.save();
  c.lineWidth = active ? 9 : 6;
  c.strokeStyle = active ? "#96ffde" : "#7eebff";
  if (!active) c.setLineDash([11, 9]);
  c.beginPath();
  for (let x = 160; x <= 560; x += 4) c.lineTo(x, level(x, 1, true));
  c.stroke();
  for (const x of [220, 500]) {
    const y = level(x, 1, true);
    dot(c, x, y, 13, ink);
    dot(c, x, y, 8, active ? "#96ffde" : "#7eebff");
  }
  c.restore();
}
function signal(c: Pen, side: Side, go: boolean, urgent: boolean) {
  const dir = side ? -1 : 1;
  const x = side ? 494 : 226,
    y = side ? 382 : 145;
  const color = go ? "#67ffb7" : urgent ? "#ffcf50" : "#ff705a";
  box(c, x - 4, side ? y - 44 : y, 8, 45, 3, ink);
  box(c, x - 21, y - 26, 42, 52, 12, "#fff2cb");
  box(c, x - 18, y - 23, 36, 46, 10, "#071d2c");
  dot(c, x, y, 15, color + "48");
  dot(c, x, y, 12, color);
  if (go) {
    for (const k of [-1, 1])
      line(c, x - dir * 4, y + k * 6, x + dir * 4, y, ink, 4);
  } else if (urgent) {
    line(c, x, y - 7, x, y + 1, ink, 4);
    dot(c, x, y + 6, 2.4, ink);
  } else line(c, x - 6, y, x + 6, y, ink, 4);
}
const duration = { approach: 0.52, express: 0.72, crossing: 0.94 };
export class Valley {
  bg?: HTMLCanvasElement;
  index = -1;
  sequence: Run[] = [];
  approach = false;
  elapsed = 0;
  clock = 0;
  play(d: Dispatch, approach: boolean) {
    this.approach = approach;
    this.sequence = approach ? [d.head(0)!] : d.last;
    this.elapsed = 0;
  }
  step(dt: number) {
    this.clock += dt;
    if (!this.sequence.length) return;
    this.elapsed += dt;
    if (this.elapsed >= (this.approach ? duration.approach : duration.crossing))
      this.sequence = [];
  }
  paint(c: Pen, d: Dispatch) {
    if (!this.bg || this.index !== d.index) {
      this.index = d.index;
      this.bg = document.createElement("canvas");
      this.bg.width = width * 2;
      this.bg.height = height * 2;
      const g = this.bg.getContext("2d")!;
      g.scale(2, 2);
      scenery(g, d);
    }
    c.drawImage(this.bg, 0, 0, width, height);
    for (let j = 0; j < 5; j++) {
      const phase = (this.clock * 0.32 + j * 0.2) % 1;
      const x = 354 + Math.sin(phase * 5) * 13;
      line(c, x, 110 + phase * 86, x + 14, 110 + phase * 86, "#d9fff7a9", 3);
    }
    const pair = this.sequence.length > 1;
    if (
      pair ||
      (!this.sequence.length && d.available && d.head(0) && d.head(1))
    )
      highlightLoop(c, pair);
    for (const side of [0, 1] as const) {
      const active = this.sequence.find((r) => r.side === side);
      const r = active ?? d.head(side);
      const x = side ? 525 : 195;
      if (
        !r ||
        (!active &&
          side &&
          (!d.launched || (this.approach && this.sequence.length)))
      )
        continue;
      signal(
        c,
        side,
        !!active && !this.approach,
        d.launched && !active && priority(r) === "now",
      );
      const dir = side ? -1 : 1;
      let front = x;
      if (!d.launched) front = 112;
      if (active) {
        const p = smooth(
          this.elapsed /
            (this.approach
              ? duration.approach
              : pair && r.type === "E"
                ? duration.express
                : duration.crossing),
        );
        front = this.approach ? 112 + p * (x - 112) : x + dir * 680 * p;
      }
      train(c, r, front, pair && side === 1);
    }
  }
}
