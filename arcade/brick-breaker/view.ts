import { line, dot, box, label, halo, ring, tau, type Pen } from "../quick/art";
import { W, H, random } from "../quick/model";
import { Block, left, top, grid, region } from "./walls";
import { type Play, palette, powers, paddleY, radius } from "./rules";
const stars = (() => {
  const r = random(71);
  return Array.from({ length: 110 }, () => [r() * W, r() * 300, r() * 1.2]);
})();
function gradient(c: Pen, y: number, h: number, ...colors: string[]) {
  const g = c.createLinearGradient(0, y, 0, y + h);
  colors.forEach((x, i) => g.addColorStop(i / (colors.length - 1), x));
  return g;
}
function landscape(c: Pen, g: Play) {
  const world = region(g.level),
    time = g.reduced ? 0 : g.time;
  c.fillStyle = gradient(c, 0, H, "#090d27", world.sky, "#151327", "#070e22");
  c.fillRect(0, 0, W, H);
  for (const [x, y, r] of stars)
    dot(c, (x + time * r * 2) % W, y, r * 0.7, "#d6dfff85");
  const cx = 265 + Math.sin(time * 0.11) * 6,
    cy = 242;
  halo(c, cx, cy, 153, world.glow + "70");
  c.save();
  c.translate(cx, cy);
  c.rotate(-0.29);
  c.beginPath();
  c.ellipse(0, 0, 93, 16, 0, 0, tau);
  c.strokeStyle = world.sun + "57";
  c.lineWidth = 3;
  c.stroke();
  dot(c, 0, 0, 53, gradient(c, -53, 111, world.sun, world.glow, world.sky));
  c.save();
  c.beginPath();
  c.arc(0, 0, 53, 0, tau);
  c.clip();
  for (let i = 0; i < 10; i++)
    line(c, -56, -13 + i * 7, 56, -13 + i * 7, world.sky + "94", 1 + i * 0.57);
  c.restore();
  c.beginPath();
  c.ellipse(0, 0, 93, 16, 0, 0, Math.PI);
  c.strokeStyle = world.sun + "a1";
  c.lineWidth = 2;
  c.stroke();
  c.restore();
  for (let j = 0; j < 2; j++) {
    const shift = (time * (j + 1) * 2) % 24;
    c.fillStyle = j ? "#080e24" : "#211734";
    c.beginPath();
    c.moveTo(0, 301);
    for (let i = 0; i < 20; i++) {
      const x = i * 24 - shift,
        y =
          270 +
          j * 15 -
          Math.abs(
            Math.sin((i + Math.floor((time * (j + 1) * 2) / 24)) * 2.2 + j),
          ) *
            28;
      c.lineTo(x, y);
      c.lineTo(x + 8, y + 8);
    }
    c.lineTo(W, 310);
    c.lineTo(0, 310);
    c.fill();
  }
  c.fillStyle = gradient(c, 290, 118, "#14142f", "#081227", "#090d21");
  c.fillRect(0, 290, W, 118);
  line(c, 0, 290, W, 290, world.glow + "88", 1);
  for (let i = -11; i <= 11; i++)
    line(c, 180 + i * 9, 291, 180 + i * 38, H, "#777bff27", 0.72);
  for (let i = 0; i < 10; i++) {
    const y = 291 + ((i + time * 0.71) % 10) ** 2 * 1.17;
    line(c, 0, y, W, y, "#777bff27", 0.78);
  }
  for (const s of [0, W - 4]) {
    box(c, s, 0, 4, H, 2, "#30426c");
    for (let i = 0; i < 4; i++)
      box(c, s + 1, 18 + i * 99, 2, 67, 1, world.rail + "aa");
  }
}
function brick(c: Pen, i: number, kind: number) {
  const x = left(i),
    y = top(i),
    color = palette[Math.floor(i / grid.columns)],
    w = grid.w,
    h = grid.h;
  box(c, x, y + 2, w, h, 4, "#030b1f");
  box(c, x, y, w, h, 4, color);
  box(c, x, y + 4, w, h - 4, [0, 0, 4, 4], "#120e3642");
  box(c, x + 2, y + 1, w - 4, h - 5, 3, color);
  line(c, x + 4, y + 2, x + w - 5, y + 2, "#ffffffa5", 1.4);
  line(c, x + 5, y + 4, x + 12, y + 4, "#ffffff66", 1);
  if (kind === Block.Armor) {
    box(c, x + 2, y + 1, w - 4, 14, 3, "#24325a");
    for (const s of [-1, 1]) {
      const k = x + w / 2 + s * 3;
      line(c, k, y + 4, k, y + 12, color, 2.5);
    }
    for (const v of [x + 5, x + w - 5]) dot(c, v, y + 8, 1.25, "#cfeaff");
  } else if (kind === Block.Blast) {
    box(c, x + 2, y + 1, w - 4, 14, 3, "#622954");
    for (let j = 0; j < 4; j++) {
      const a = (j * Math.PI) / 4,
        dx = Math.sin(a) * 5,
        dy = Math.cos(a) * 5;
      line(
        c,
        x + w / 2 - dx,
        y + 8 - dy,
        x + w / 2 + dx,
        y + 8 + dy,
        "#ffe48c",
        1.7,
      );
    }
    dot(c, x + w / 2, y + 8, 2.6, "#fff");
  } else {
    c.beginPath();
    c.moveTo(x + w - 12, y + 3);
    c.lineTo(x + w - 4, y + 3);
    c.lineTo(x + w - 11, y + 13);
    c.lineTo(x + w - 19, y + 13);
    c.fillStyle = "#ffffff24";
    c.fill();
  }
}
function guide(c: Pen, g: Play) {
  const b = g.balls[0];
  let x = b.x,
    vx = Math.sin(g.angle),
    y = b.y;
  const vy = -Math.cos(g.angle);
  for (let i = 0; i < 27; i++) {
    x += vx * 7;
    y += vy * 7;
    if (x < radius || x > W - radius) {
      vx = -vx;
      x = x < radius ? radius : W - radius;
    }
    if (
      y < grid.y + grid.rows * grid.dy + radius &&
      g.bricks.some(
        (v, j) =>
          v &&
          Math.abs(x - left(j) - grid.w / 2) < grid.w / 2 + radius &&
          y > top(j) - radius &&
          y < top(j) + grid.h + radius,
      )
    )
      break;
    dot(c, x, y, i % 3 === 0 ? 1.8 : 1.1, i < 15 ? "#f9ffffe8" : "#d3faffaa");
  }
}
export function paint(c: Pen, g: Play) {
  landscape(c, g);
  for (let i = 0; i < g.bricks.length; i++)
    if (g.bricks[i]) brick(c, i, g.bricks[i]);
  const rail = region(g.level).rail;
  box(c, 10, 10, W - 20, 5, 2, "#ffffff1e");
  const initial = g.bricks.length;
  for (let i = 0; i < initial; i++)
    if (g.bricks[i]) box(c, 10 + (i * (W - 20)) / initial, 10, 4, 5, 1, rail);
  if (!g.active && !g.over) guide(c, g);
  if (g.shield) {
    box(c, 6, H - 14, W - 12, 4, 2, powers[2].color);
    for (let j = 0; j < 14; j++)
      line(c, 8 + j * 25, H - 9, 20 + j * 25, H - 9, "#62ffaf88", 1.4);
  }
  for (const d of g.drops) {
    const p = powers[d.kind];
    halo(c, d.x, d.y, 24, p.color + "a8");
    box(c, d.x - 12, d.y - 8, 24, 16, 8, p.color);
    box(c, d.x - 10, d.y - 6, 20, 12, 6, "#171430");
    label(c, d.x, d.y, p.icon, 11, p.color);
  }
  const width = g.half * 2,
    x = g.pad - g.half,
    y = paddleY + (g.reduced ? 0 : Math.sin((g.bounce / 0.16) * Math.PI) * 2);
  const beam = g.wide > 0 ? powers[0].color : rail;
  box(c, x, y, width, 14, 7, "#090b19");
  box(c, x, y, width, 11, 6, gradient(c, y, 11, "#fff", beam, "#1966af"));
  box(c, x + 10, y + 3, width - 20, 6, 3, "#152243");
  for (let k = -1; k <= 1; k++) box(c, g.pad + k * 7 - 2, y + 4, 4, 4, 1, beam);
  for (const s of [x + 3, x + width - 10]) box(c, s, y, 7, 12, 3, "#f5feff");
  if (g.fire || g.wide)
    box(
      c,
      x,
      y + 16,
      width * (g.fire ? g.fire / 6 : g.wide / 10),
      2,
      1,
      g.fire ? powers[3].color : beam,
    );
  for (const b of g.balls) {
    const color = g.fire ? powers[3].color : "#71eaff";
    for (let i = b.trail.length - 1; i >= 0; i--) {
      const p = b.trail[i];
      c.globalAlpha = (1 - i / 11) * 0.71;
      dot(c, p.x, p.y, radius * (1 - i / 12), color);
    }
    c.globalAlpha = 1;
    halo(c, b.x, b.y, 23, color + "cb");
    ring(c, b.x, b.y, radius + 0.4, color, 1.3);
    dot(c, b.x, b.y, radius, "#fff");
  }
  if (g.flash > 0 || g.chain > 1) {
    const s = g.flash > 0 ? g.banner : "×" + Math.min(5, g.chain) + " COMBO";
    box(c, 111, 382, 138, 21, 10, "#071021d0");
    label(c, 180, 392, s, 12, "#ffda74");
  }
}
