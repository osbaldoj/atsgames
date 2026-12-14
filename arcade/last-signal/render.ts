import { box, dot, halo, label, line, ring, tau, type Pen } from "../quick/art";
import { random, W, H } from "../quick/model";
import { center, grid } from "./optics";
import { signals } from "./levels";
import type { Play } from "./game";

const cyan = "#52f6eb",
  gold = "#ffca55",
  white = "#f4ffff";
const skies = ["#347bcd", "#a360ef", "#2ab6bc", "#ef8560", "#6687ff"];
const wash = (c: Pen, y: number, h: number, top: string, bottom: string) => {
  const g = c.createLinearGradient(0, y, 0, y + h);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  return g;
};
function arc(
  c: Pen,
  x: number,
  y: number,
  r: number,
  a: number,
  b: number,
  color: string,
  width: number,
) {
  c.beginPath();
  c.arc(x, y, r, a, b);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
// Etched traces and the orbital horizon are rasterized once per board / scale.
function plate(c: Pen, round: number) {
  const accent = skies[(round - 1) % skies.length];
  c.fillStyle = wash(c, 0, H, "#0e1936", "#070d22");
  c.fillRect(0, 0, W, H);
  const rng = random(round * 971);
  for (let j = 0; j < 175; j++)
    dot(c, rng() * W, rng() * H, 0.2 + rng() * 0.7, "#d5f6ff89");
  halo(c, 250, 45, 136, accent + "ad");
  dot(c, 255, 193, 175, wash(c, 17, 45, accent, "#151c3c"));
  ring(c, 255, 193, 175, "#d6ffffc4", 1.2);
  ring(c, 255, 193, 178, accent + "91", 1);
  for (let i = 0; i < 4; i++)
    line(
      c,
      213 + i * 28,
      38 - i * 2,
      242 + i * 28,
      35 - i * 2,
      "#b3efff55",
      0.8,
    );
  box(c, 12, 42, 336, 324, 17, wash(c, 42, 324, "#4a688a", "#26365b"));
  box(c, 13, 43, 334, 321, 16, "#0b162d");
  box(c, 24, 48, 312, 312, 10, "#030a1f");
  for (let i = 0; i < grid.cols * grid.rows; i++) {
    const { x, y } = center(i);
    box(
      c,
      x - 29,
      y - 29,
      58,
      58,
      6,
      wash(c, y - 29, 58, "#263957", "#13233c"),
    );
    box(
      c,
      x - 28,
      y - 28,
      56,
      55,
      5,
      wash(c, y - 28, 55, "#152944", "#101b33"),
    );
    c.save();
    c.translate(x, y);
    c.rotate((Math.floor(rng() * 4) * tau) / 4);
    for (let j = -1; j <= 1; j += 2) {
      line(c, -28, 11 * j, -17, 11 * j, "#213653", 0.8);
      line(c, -17, 11 * j, -10, 18 * j, "#213653", 0.8);
      line(c, -10, 18 * j, 5, 18 * j, "#213653", 0.8);
      dot(c, 5, 18 * j, 1.4, "#354d70");
    }
    line(c, -3, 0, 3, 0, "#3d5675", 1);
    line(c, 0, -3, 0, 3, "#3d5675", 1);
    c.restore();
  }
  for (const x of [18, 342]) {
    for (let j = 0; j < 24; j++)
      box(c, x - 2, 54 + j * 13, 4, 6, 1, j % 5 ? "#1c324d" : "#7092b3");
  }
  for (let j = 0; j < signals.length; j++) {
    const x = 180 + (j - (signals.length - 1) / 2) * 29;
    box(
      c,
      x - 12,
      381,
      24,
      4,
      2,
      j < round - 1 ? cyan : j === round - 1 ? white : "#344969",
    );
  }
}
function mirror(
  c: Pen,
  x: number,
  y: number,
  angle: number,
  lift: number,
  lit: boolean,
  focus: boolean,
) {
  c.save();
  c.translate(x, y - 2 * lift);
  const k = 1 + 0.07 * lift;
  c.scale(k, k);
  dot(c, 0, 3, 27, "#02091b");
  dot(c, 0, 0, 26, wash(c, -26, 52, "#9bbedc", "#3b5275"));
  dot(c, 0, 0, 24.5, "#0d1930");
  ring(c, 0, 0, 22.5, "#405986", 2);
  if (focus || lift > 0) ring(c, 0, 0, 27.7, focus ? white : cyan, 1.5);
  for (let j = 0; j < 4; j++) {
    const a = (j * tau) / 4;
    arc(c, 0, 0, 22.6, a - 0.31, a + 0.31, lit ? cyan : "#9dbafb", 2.4);
  }
  dot(c, 0, 0, 19, lit ? "#134455" : "#263667");
  ring(c, 0, 0, 18, lit ? "#39b9bc" : "#5a74ae");
  c.rotate(angle);
  box(c, -23, -3, 46, 10, 3, "#030f23");
  box(c, -22, -5, 44, 10, 2, wash(c, -5, 10, "#ffffff", "#699bc8"));
  box(c, -21, -4, 42, 3, 1, "#edfcff");
  box(c, -18, 1, 36, 2, 1, lit ? "#164d63" : "#5567a9");
  for (const sign of [-1, 1]) {
    const h = sign * 21;
    box(c, h - 3, -7, 6, 14, 2, "#101930");
    box(c, h - 2, -6, 4, 11, 1, "#93abdc");
    box(c, h - 1, -3, 2, 6, 1, white);
  }
  c.restore();
}
function ports(c: Pen, g: Play, clock: number) {
  const y = center(g.level.start).y,
    z = center(g.level.exit).y;
  const charge = g.charge;
  const glow = g.award ? Math.max(0, 1 - Math.abs(g.elapsed - 0.33) * 4) : 0;
  halo(c, 16, y, 34 + glow * 22, "#37ffff9e");
  box(c, 2, y - 17, 22, 34, 6, "#07152a");
  box(c, 4, y - 15, 17, 30, 4, "#287285");
  for (let j = -1; j <= 1; j++) box(c, 6, y + j * 9 - 1.5, 12, 3, 1, cyan);
  box(c, 11, y - 11, 14, 22, 3, "#0d364c");
  box(c, 22, y - 6, 5, 12, 1, white);
  line(c, 14, y - 5, 20, y, cyan, 2.5);
  line(c, 20, y, 14, y + 5, cyan, 2.5);
  const x = W - grid.port;
  halo(c, x, z, 29 + 15 * charge, charge ? "#ffc244c9" : "#ffad3042");
  dot(c, x, z, 14.7, "#110e20");
  ring(c, x, z, 13, gold, 2);
  dot(c, x, z, 10, charge === 1 ? gold : "#5d3924");
  if (charge < 1) {
    ring(c, x, z, 6, "#ffbf50", 1.6);
    dot(c, x, z, 2.6, gold);
    if (charge > 0)
      arc(c, x, z, 11, -tau / 4, -tau / 4 + charge * tau, white, 3);
  } else {
    line(c, x - 5, z, x - 1, z + 4, "#291623", 2.5);
    line(c, x - 1, z + 4, x + 6, z - 4, "#291623", 2.5);
    ring(c, x, z, 13.7, white, 1 + 0.5 * Math.cos(4 * clock));
  }
  if (charge > 0 && charge < 1 && !g.reduced) {
    ring(c, x, z, 14 + 13 * charge, "#ffe8a9", 1);
    sparks(c, x, z, charge, gold);
  }
}
// Analytic particles reuse the impact time and cannot outlive the current path.
function sparks(c: Pen, x: number, y: number, t: number, hue: string) {
  c.save();
  c.globalAlpha = 1 - t;
  for (let j = 0; j < 9; j++) {
    const a = (tau * j) / 9,
      r = 6 + ((j % 3) + 1) * 11 * t;
    dot(c, x + Math.cos(a) * r, y + Math.sin(a) * r, 1.5 - t, hue);
  }
  c.restore();
}
function beam(c: Pen, g: Play, clock: number) {
  const { vertices, length, hit } = g.route;
  const distance = g.travel;
  if (!distance) return;
  const flow = clock * 104;
  c.beginPath();
  c.moveTo(vertices[0].x, vertices[0].y);
  let x = 0,
    y = 0;
  for (let j = 1; j < vertices.length; j++) {
    const a = vertices[j - 1],
      b = vertices[j];
    const f = Math.min(1, (distance - a.distance) / (b.distance - a.distance));
    x = a.x + (b.x - a.x) * f;
    y = a.y + (b.y - a.y) * f;
    c.lineTo(x, y);
    if (f < 1) break;
  }
  c.strokeStyle = "#00fff212";
  c.lineWidth = 17;
  c.stroke();
  c.strokeStyle = "#00fff53f";
  c.lineWidth = 9;
  c.stroke();
  c.strokeStyle = cyan;
  c.lineWidth = 4.1;
  c.stroke();
  c.strokeStyle = white;
  c.lineWidth = 1.65;
  c.stroke();
  for (let j = 1; j < vertices.length; j++) {
    const a = vertices[j - 1],
      b = vertices[j];
    if (a.distance >= distance) break;
    const span = b.distance - a.distance;
    const dx = (b.x - a.x) / span,
      dy = (b.y - a.y) / span;
    const spacing = 84;
    for (
      let r =
        (flow % spacing) +
        Math.ceil((a.distance - (flow % spacing)) / spacing) * spacing;
      r < Math.min(distance, b.distance);
      r += spacing
    ) {
      const px = a.x + (r - a.distance) * dx,
        py = a.y + (r - a.distance) * dy;
      if (r - a.distance < 9 || b.distance - r < 8) continue;
      for (const s of [-1, 1])
        line(
          c,
          px - dx * 5 + s * dy * 4,
          py - dy * 5 - s * dx * 4,
          px,
          py,
          white,
          1.7,
        );
    }
    if (b.cell >= 0 && distance >= b.distance) {
      halo(c, b.x, b.y, 18, "#2efffcb0");
      dot(c, b.x, b.y, 3.3, white);
      const t = (distance - b.distance) / 120;
      if (t < 1 && distance < length && !g.reduced)
        sparks(c, b.x, b.y, t, cyan);
    }
  }
  if (distance < length) {
    halo(c, x, y, 24, "#58fffef0");
    dot(c, x, y, 5, white);
  } else if (!hit) {
    halo(c, x, y, 14, "#ff7954ac");
    for (const s of [-1, 1])
      line(c, x - 3, y - 3 * s, x + 3, y + 3 * s, "#ffa379", 2);
  }
}
export class ConsoleArt {
  private cache?: HTMLCanvasElement;
  private round = 0;
  draw(c: Pen, g: Play) {
    const scale = Math.min(3, Math.max(1, Math.ceil(c.getTransform().a)));
    const cache = (this.cache ??= document.createElement("canvas"));
    if (this.round !== g.round || cache.width !== W * scale) {
      this.round = g.round;
      cache.width = W * scale;
      cache.height = H * scale;
      const bg = cache.getContext("2d")!;
      bg.scale(scale, scale);
      plate(bg, g.round);
    }
    if (!g.reduced && g.round > 1 && g.clock < 0.26) {
      const t = (1 - g.clock / 0.26) ** 3;
      c.globalAlpha = 1 - 0.45 * t;
      c.translate(0, 6 * t);
    }
    c.drawImage(cache, 0, 0, W, H);
    c.lineCap = c.lineJoin = "round";
    const clock = g.reduced ? 0 : g.clock;
    for (let j = 0; j < 12; j++)
      dot(c, (j * 83 + clock * 3) % W, 6 + ((j * 7) % 34), 0.8, "#cceaffaa");
    if (g.keyboard && !g.award) g.focus(c);
    if (g.miss >= 0) {
      const p = center(g.miss);
      ring(c, p.x, p.y, 12, "#ff926e", 1.4);
      line(c, p.x - 4, p.y - 4, p.x + 4, p.y + 4, "#ff926e");
      line(c, p.x + 4, p.y - 4, p.x - 4, p.y + 4, "#ff926e");
    }
    for (const [i, r] of g.rotors) {
      const p = center(i);
      let lit = false;
      for (const v of g.route.vertices)
        if (v.cell === i && v.distance <= g.travel) lit = true;
      mirror(
        c,
        p.x,
        p.y,
        r.angle,
        g.reduced ? 0 : Math.max(0, 1 - r.age / 0.25),
        lit,
        g.hover === i && !g.award,
      );
    }
    beam(c, g, clock);
    ports(c, g, clock);
    if (!g.reduced && g.charge > 0 && g.charge < 1) {
      const t = g.charge;
      c.save();
      c.globalAlpha = 1 - t;
      ring(c, W - grid.port, center(g.level.exit).y, 25 + t * H, gold, 2);
      c.restore();
    }
    if (g.award && g.charge === 1) {
      label(c, 180, 25, "+ " + g.counted, 19, gold);
    } else {
      for (let j = 0; j < signals.length; j++)
        box(
          c,
          18 + j * 6,
          32 - 3 * j,
          3,
          4 + j * 3,
          1,
          j < g.round ? cyan : "#445877",
        );
    }
  }
}
