import { orchard as O, type Basket, type Effect } from "./sim";
type C = CanvasRenderingContext2D;
const tau = Math.PI * 2;
const ink = "#442239";
// Skin, flesh, bloom, outline. Never rely on colour alone to distinguish levels.
export const fruitColors = [
  ["#8cacff", "#6870e9", "#4544a7", "#322d7b"],
  ["#ff9394", "#fe475d", "#c72449", "#9a1946"],
  ["#fff9a0", "#ffdc43", "#f29a19", "#b95d18"],
  ["#e3ff99", "#9be653", "#4ab942", "#247e48"],
  ["#ffe484", "#ff9a34", "#f56130", "#b84427"],
  ["#ffe1c1", "#ff9993", "#ef587b", "#ae3e66"],
  ["#e8c3ff", "#b277f6", "#8150c6", "#562e89"],
  ["#ffa4ec", "#fe58ae", "#d9388d", "#922558"],
  ["#fbffad", "#cddf4c", "#86ba43", "#467942"],
  ["#fff5a0", "#ffbc33", "#e77125", "#ad4933"],
  ["#b9f697", "#4bce83", "#189271", "#176655"],
];
export const fruitNames = [
  ["Blueberry", "Arándano"],
  ["Cherry", "Cereza"],
  ["Lemon", "Limón"],
  ["Lime", "Lima"],
  ["Orange", "Naranja"],
  ["Peach", "Durazno"],
  ["Plum", "Ciruela"],
  ["Dragon fruit", "Pitahaya"],
  ["Pear", "Pera"],
  ["Pineapple", "Piña"],
  ["Watermelon", "Sandía"],
] as const;
const worlds = [
  [
    "#55bede",
    "#ffde98",
    "#82bdd4",
    "#418998",
    "#357b70",
    "#1d5850",
    "#173d47",
    "#ffb950",
    "#fff6cd",
  ],
  [
    "#a380dc",
    "#ffb58f",
    "#cb87b2",
    "#915999",
    "#854881",
    "#642f6d",
    "#462457",
    "#ff935f",
    "#fff7bf",
  ],
  [
    "#192657",
    "#5268b8",
    "#414c9c",
    "#373f84",
    "#275b7c",
    "#19395f",
    "#121d46",
    "#52dfd1",
    "#fcf4c7",
  ],
];
export function circle(
  c: C,
  x: number,
  y: number,
  r: number,
  color: string,
  ry = r,
  angle = 0,
) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, r, ry, angle, 0, tau);
  c.fill();
}
function line(c: C, color: string, w: number, ...p: number[]) {
  c.beginPath();
  c.strokeStyle = color;
  c.lineWidth = w;
  c.moveTo(p[0], p[1]);
  for (let j = 2; j < p.length; j += 2) c.lineTo(p[j], p[j + 1]);
  c.stroke();
}
function box(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(x, y, w, h, r);
  c.fill();
}
function leaf(
  c: C,
  x: number,
  y: number,
  size: number,
  ang: number,
  bright = "#78d342",
  shade = "#19995d",
) {
  c.save();
  c.translate(x, y);
  c.rotate(ang);
  c.scale(size / 20, size / 20);
  c.fillStyle = shade;
  c.beginPath();
  c.moveTo(0, 1);
  c.quadraticCurveTo(6, -15, 22, -2);
  c.quadraticCurveTo(10, 11, 0, 1);
  c.fill();
  c.fillStyle = bright;
  c.beginPath();
  c.moveTo(0, 1);
  c.quadraticCurveTo(6, -15, 22, -2);
  c.quadraticCurveTo(12, -4, 0, 1);
  c.fill();
  c.restore();
}
function star(c: C, x: number, y: number, r: number, color: string, arms = 4) {
  c.fillStyle = color;
  c.beginPath();
  for (let k = 0; k < arms * 2; k++) {
    const v = k % 2 ? r * 0.39 : r;
    c.lineTo(
      x + Math.sin((k * Math.PI) / arms) * v,
      y - Math.cos((k * Math.PI) / arms) * v,
    );
  }
  c.closePath();
  c.fill();
}
function face(c: C, tier: number, blink: boolean) {
  c.lineCap = "round";
  c.lineJoin = "round";
  for (const sign of [-1, 1]) {
    const x = 16 * sign;
    circle(
      c,
      sign * 25,
      11,
      9,
      tier === 1 || tier === 5 ? "#c42d592e" : "#f95c6675",
      4.5,
    );
    if (blink || tier === 5 || tier === 7) {
      c.beginPath();
      c.moveTo(x - 5, 1);
      c.quadraticCurveTo(x, -6, x + 5, 1);
      c.strokeStyle = ink;
      c.lineWidth = 3.5;
      c.stroke();
    } else if (tier === 9) {
      star(c, x, -1, 8, ink, 5);
    } else {
      circle(c, x, 0, 4.6, ink, 7);
      circle(c, x - 1.3, -2.5, 1.8, "#fffdf4");
      if (tier === 3 || tier === 6)
        line(c, ink, 2.7, x - 4, -12 - sign, x + 4, -12 + sign);
    }
  }
  if (tier === 0 || tier === 6) circle(c, 0, 9, 3.8, ink, 4.8);
  else if ([1, 4, 8, 10].includes(tier)) {
    c.beginPath();
    c.moveTo(-8, 6);
    c.quadraticCurveTo(0, 9, 8, 6);
    c.bezierCurveTo(7, 23, -7, 23, -8, 6);
    c.fillStyle = ink;
    c.fill();
    circle(c, 0, 14, 4.1, "#ff8695", 2.2);
  } else {
    c.beginPath();
    c.moveTo(-6, 7);
    c.quadraticCurveTo(0, 15, 6, 7);
    c.strokeStyle = ink;
    c.lineWidth = 3;
    c.stroke();
  }
}
function paintFruit(c: C, tier: number, blink: boolean) {
  const [a, b, d, edge] = fruitColors[tier];
  c.lineCap = "round";
  const gradient = c.createRadialGradient(-15, -22, 1, 0, 0, 51);
  gradient.addColorStop(0, a);
  gradient.addColorStop(0.54, b);
  gradient.addColorStop(0.94, d);
  gradient.addColorStop(1, edge);
  c.beginPath();
  c.arc(0, 0, 48.7, 0, tau);
  c.fillStyle = gradient;
  c.fill();
  c.strokeStyle = edge;
  c.lineWidth = 2.5;
  c.stroke();
  c.save();
  c.clip();
  if (tier === 10) {
    for (let j = -2; j <= 2; j++) {
      c.beginPath();
      c.moveTo(j * 13, -50);
      c.quadraticCurveTo(j * 27, 0, j * 13, 50);
      c.strokeStyle = "#156b5599";
      c.lineWidth = 8;
      c.stroke();
    }
  } else if (tier === 9) {
    for (let j = -4; j < 5; j++)
      for (const sign of [-1, 1])
        line(
          c,
          "#cf681b6e",
          2,
          -50,
          j * 20 + sign * 50,
          50,
          j * 20 - sign * 50,
        );
  } else if (tier === 3 || tier === 2 || tier === 4) {
    for (let j = 0; j < 15; j++) {
      const v = (j * tau) / 15;
      circle(c, Math.cos(v) * 38, Math.sin(v) * 38, 1.7, edge + "50", 2, v);
    }
  } else if (tier === 7) {
    for (let j = 0; j < 13; j++) {
      const v = (j * tau) / 13;
      leaf(c, 34 * Math.cos(v), 34 * Math.sin(v), 16, v, "#dfed5f", "#78b54d");
    }
  } else if (tier === 5 || tier === 6 || tier === 8) {
    c.beginPath();
    c.moveTo(-6, -47);
    c.quadraticCurveTo(10, -39, 6, -21);
    c.strokeStyle = edge + "70";
    c.lineWidth = 3;
    c.stroke();
    c.beginPath();
    c.moveTo(8, 29);
    c.quadraticCurveTo(10, 42, 0, 48);
    c.stroke();
  }
  c.restore();
  circle(c, -24, -25, 10, "#ffffff88", 5.8, -0.72);
  circle(c, -33, -13, 3, "#ffffff8c");
  if (tier === 0) star(c, 0, -33, 14, "#39348b", 5);
  else if (tier === 9) {
    for (let i = -2; i <= 2; i++) leaf(c, 0, -39, 25, -Math.PI / 2 + i * 0.55);
  } else if (tier !== 10) {
    line(c, "#814234", 4, 0, -41, 4, -55);
    leaf(c, 3, -47, 19, -0.38);
    if (tier === 1 || tier === 8) leaf(c, 1, -45, 14, -2.65);
  }
  face(c, tier, blink);
}
function makeCanvas(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
const sprites = new Map<number, HTMLCanvasElement>();
export function fruit(
  c: C,
  tier: number,
  x: number,
  y: number,
  r: number,
  rotation = 0,
  bounce = 0,
  blink = false,
) {
  const oversize = r >= 130;
  const key = tier * 2 + Number(blink) + (oversize ? 64 : 0);
  let sprite = sprites.get(key);
  if (!sprite) {
    const size = oversize ? 768 : 256;
    sprite = makeCanvas(size, size);
    const p = sprite.getContext("2d")!;
    p.translate(size / 2, size / 2);
    p.scale((size * 1.94) / 256, (size * 1.94) / 256);
    paintFruit(p, tier, blink);
    sprites.set(key, sprite);
  }
  c.save();
  c.translate(x, y);
  c.rotate(rotation);
  const squash = 1 + bounce * 0.15;
  c.scale(squash, 1 / squash);
  circle(c, 0, r * 0.14, r * 0.97, "#3d153831", r * 0.97);
  const a = (r * 128) / 97;
  c.drawImage(sprite, -a, -a, 2 * a, 2 * a);
  c.restore();
}
function citrusTree(
  c: C,
  x: number,
  y: number,
  r: number,
  p: string[],
  front: boolean,
) {
  c.save();
  c.translate(x, y);
  c.scale(r / 100, r / 100);
  c.lineCap = "round";
  line(c, "#61392d", 14, 0, 70, 0, -3);
  for (let i = 0; i < 10; i++) {
    const a = (i * tau) / 10;
    circle(
      c,
      53 * Math.cos(a),
      45 * Math.sin(a) - 15,
      39 + (i % 3) * 5,
      front ? p[6] : p[5],
    );
  }
  circle(c, 0, -22, 65, p[5]);
  for (let i = 0; i < 13; i++) {
    const a = (i * tau) / 13,
      x = 56 * Math.cos(a),
      y = 52 * Math.sin(a) - 24;
    circle(c, x, y, 18 + (i % 4) * 5, p[4]);
    leaf(c, x, y, 19, a + 0.4, p[5], p[4]);
    if (i % 2) {
      circle(c, x, y + 8, 9, p[7]);
      circle(c, x - 2, y + 5, 3, p[8]);
      leaf(c, x - 2, y, 10, -1.8);
    }
  }
  c.restore();
}
export function backdrop(c: C, w: number, h: number, theme: number) {
  const p = worlds[theme],
    sky = c.createLinearGradient(0, 0, 0, h * 0.79);
  sky.addColorStop(0, p[0]);
  sky.addColorStop(1, p[1]);
  c.fillStyle = sky;
  c.fillRect(0, 0, w, h);
  c.lineJoin = c.lineCap = "round";
  const sunX = w * 0.77,
    sunY = h * 0.32;
  for (const m of [1.8, 1.4, 1])
    circle(c, sunX, sunY, h * 0.096 * m, p[8] + (m === 1 ? "" : "3a"));
  if (theme === 2) {
    circle(c, sunX + h * 0.032, sunY - h * 0.02, h * 0.08, p[0]);
    for (let i = 0; i < 80; i++)
      star(
        c,
        ((i * 0.617) % 1) * w,
        ((i * 0.789) % 1) * h * 0.52,
        h * ((i % 7) + 2) * 0.00083,
        p[8],
      );
  } else
    for (let j = 0; j < 8; j++) {
      const x = w * ((j * 0.38) % 1),
        y = h * (0.2 + 0.07 * (j % 4));
      for (let k = -2; k <= 2; k++)
        circle(
          c,
          x + k * h * 0.046,
          y,
          h * 0.075,
          "#fff7da91",
          h * (0.052 - 0.015 * Math.abs(k)),
        );
    }
  for (let j = 0; j < 4; j++) {
    c.fillStyle = p[2 + j];
    c.beginPath();
    c.moveTo(0, h);
    for (let x = 0; x <= w + 5; x += 4) {
      let v = x / h;
      c.lineTo(
        x,
        h *
          (0.5 +
            j * 0.092 +
            0.06 * Math.sin(v * 6 + j * 2) +
            0.013 * Math.sin(17 * v - j)),
      );
    }
    c.lineTo(w, h);
    c.fill();
  }
  for (let j = 0; j < 10; j++)
    citrusTree(
      c,
      (w * j) / 9,
      h * (0.74 + 0.06 * Math.sin(j * 3.6)),
      h * 0.12,
      p,
      false,
    );
  // Sunlit orchard fence.
  for (let j = 0; j < 2; j++)
    box(c, 0, h * (0.8 + 0.09 * j), w, h * 0.025, 2, "#ffc580");
  for (let x = 0; x < w; x += h * 0.108) {
    box(c, x, h * 0.766, h * 0.047, h * 0.2, h * 0.016, "#c67745");
    box(c, x, h * 0.756, h * 0.042, h * 0.2, h * 0.016, "#ffdc91");
  }
  for (const sign of [-1, 1]) {
    const x = sign < 0 ? 0 : w;
    citrusTree(c, x, h * 0.65, h * 0.35, p, true);
    for (let j = 0; j < 7; j++) {
      const r = h * (0.07 + 0.05 * Math.sin(j * 4) ** 2);
      const cx = x - sign * j * w * 0.078,
        cy = h * (1 + 0.032 * Math.sin(j * 5));
      circle(c, cx, cy, r, p[6]);
      leaf(c, cx, cy - r * 0.43, h * 0.042, -1.85 + (j % 3), p[4], p[5]);
      for (let i = 0; i < 5; i++)
        circle(
          c,
          cx + Math.cos((i * tau) / 5) * r * 0.12,
          cy - r * 0.56 + Math.sin((i * tau) / 5) * r * 0.12,
          r * 0.1,
          p[8],
        );
      circle(c, cx, cy - r * 0.56, r * 0.097, p[7]);
    }
    for (let j = 0; j < 8; j++) {
      const cx = x - sign * j * w * 0.044,
        cy = -h * 0.04;
      circle(c, cx, cy, h * (0.165 - 0.011 * j), p[6]);
      leaf(
        c,
        cx,
        h * (0.068 - 0.01 * j),
        h * 0.062,
        1.1 + (j % 3) * 0.45,
        p[4],
        p[5],
      );
    }
  }
}
export function layout(w: number, h: number, top: number, bottom: number) {
  const wide = w > h * 1.17 && w >= 620;
  const hi = wide ? Math.max(19, top - 39) : top + 56;
  const lo = wide ? 24 : bottom + 27;
  const scale = Math.min(
    (w - (wide ? 335 : 35)) / O.width,
    (h - hi - lo) / (O.floor + 24),
    2.35,
  );
  return {
    wide,
    scale,
    left: (w - O.width * scale) / 2,
    top: hi + (h - hi - lo - scale * (O.floor + 24)) / 2,
  };
}
export type Layout = ReturnType<typeof layout>;
function trough(c: C, b: Basket, theme: number) {
  const w = O.width,
    h = O.floor;
  const bg = c.createLinearGradient(0, 0, 0, h);
  bg.addColorStop(0, theme === 2 ? "#25205fde" : "#fff4cecf");
  bg.addColorStop(1, theme === 2 ? "#352140e8" : "#ffdf98e8");
  c.beginPath();
  c.roundRect(-4, O.limit - 18, w + 8, h - O.limit + 22, 13);
  c.fillStyle = bg;
  c.fill();
  c.save();
  c.clip();
  for (let x = -64; x < w; x += 42) line(c, "#ffffff1a", 15, x, 68, x + 76, h);
  c.restore();
  const hot = b.danger > 0,
    warning = hot ? "#ed3447" : theme === 2 ? "#ffc678" : "#ba5c38";
  c.setLineDash([7, 8]);
  line(c, warning, 2.8, 0, O.limit, w, O.limit);
  c.setLineDash([]);
  if (hot)
    line(c, warning, 7, 0, O.limit, w * (1 - b.danger / O.grace), O.limit);
  for (const x of [0, w]) {
    box(c, x - 7, O.limit - 22, 14, h - O.limit + 36, 7, "#8e4629");
    box(c, x - 5, O.limit - 21, 10, h - O.limit + 27, 5, "#f5a450");
    box(c, x - 4, O.limit - 20, 4, h - O.limit + 19, 2, "#ffdc79");
    box(c, x - 13, O.limit - 17, 26, 17, 6, "#7f493b");
    box(c, x - 11, O.limit - 16, 22, 13, 5, "#ffbe57");
    circle(c, x, O.limit - 10, 3.5, warning);
  }
  box(c, -12, h - 4, w + 24, 28, 10, "#763e37");
  box(c, -11, h - 4, w + 22, 21, 9, "#db7c37");
  box(c, -8, h - 4, w + 16, 7, 4, "#ffbf6f");
  for (let x = 6; x < w; x += w - 12) circle(c, x, h + 7, 4, "#714236");
  for (let i = 0; i < 15; i++) {
    const x = 16 + i * 25;
    line(c, "#a052333d", 2, x, h + 9, x + 5 + (i % 5), h + 9);
  }
}
type Pop = Effect & { life: number };
export class View {
  private bg = makeCanvas(1, 1);
  private theme = -1;
  private pops: Pop[] = [];
  constructor(
    private ctx: C,
    private reduced: boolean,
  ) {}
  add(e: Effect) {
    if (e.type === "merge" || e.type === "sun")
      this.pops.push({ ...e, life: 0 });
  }
  advance(dt: number) {
    for (let i = this.pops.length - 1; i >= 0; i--)
      if ((this.pops[i].life += dt) > 0.8) this.pops.splice(i, 1);
  }
  draw(
    b: Basket,
    w: number,
    h: number,
    layout: Layout,
    theme: number,
    clock: number,
    es: boolean,
  ) {
    const c = this.ctx,
      { wide, left, top, scale } = layout;
    if (this.theme !== theme || this.bg.width !== w || this.bg.height !== h) {
      this.bg.width = w;
      this.bg.height = h;
      backdrop(this.bg.getContext("2d")!, w, h, theme);
      this.theme = theme;
    }
    c.drawImage(this.bg, 0, 0, w, h);
    c.lineCap = c.lineJoin = "round";
    if (!this.reduced)
      for (let i = 0; i < 14; i++)
        star(
          c,
          w * ((0.233 * i + 0.014 * clock) % 1),
          h * (0.08 + 0.81 * ((0.17 * i) % 1) + 0.02 * Math.sin(clock + i)),
          3 + Math.sin(i + clock) * 2,
          "#fffacaaf",
        );
    c.save();
    c.translate(left, top);
    c.scale(scale, scale);
    trough(c, b, theme);
    for (const f of b.fruits)
      fruit(
        c,
        f.tier,
        f.x,
        f.y,
        f.r,
        this.reduced ? 0 : f.angle,
        this.reduced ? 0 : f.bounce,
        !this.reduced && (clock + f.id * 1.07) % 4.7 < 0.11,
      );
    if (!b.daily || b.drops < O.dailyDrops) {
      const y = b.landing(),
        r = O.radii[b.active],
        x = b.aim;
      if (b.ready) {
        c.setLineDash([4, 9]);
        line(
          c,
          theme === 2 ? "#fff6dd99" : "#7d40339d",
          2.3,
          x,
          O.release + r,
          x,
          y,
        );
        c.setLineDash([]);
        c.beginPath();
        c.arc(x, y, r, 0, tau);
        c.fillStyle = fruitColors[b.active][1] + "50";
        c.fill();
        c.lineWidth = 2;
        c.strokeStyle = fruitColors[b.active][3];
        c.stroke();
      }
      c.globalAlpha = b.ready ? 1 : 0.58;
      fruit(
        c,
        b.active,
        x,
        O.release + (this.reduced ? 0 : 2 * Math.sin(4 * clock)),
        r,
      );
      c.globalAlpha = 1;
    }
    for (const e of this.pops) {
      const t = e.life / 0.8,
        y = Math.max(16, e.y - 35 - (this.reduced ? 0 : t * 68));
      c.globalAlpha = Math.min(1, (1 - t) * 3);
      if (!this.reduced && t < 0.62)
        for (let k = 0; k < 11; k++) {
          const phi = (tau * k) / 11,
            reach = (22 + 72 * t) * (1 + 0.24 * Math.sin(k));
          star(
            c,
            e.x + Math.cos(phi) * reach,
            e.y + Math.sin(phi) * reach,
            8 * (1 - t / 0.64),
            k % 2 ? "#fffab3" : fruitColors[e.tier][1],
          );
        }
      if (e.points) {
        const label = "+" + e.points + (e.combo > 1 ? " ×" + e.combo : "");
        c.font = "bold 24px Space, sans-serif";
        c.textAlign = "center";
        c.textBaseline = "middle";
        const x = Math.max(61, Math.min(O.width - 61, e.x));
        c.strokeStyle = ink;
        c.lineWidth = 5;
        c.strokeText(label, x, y);
        c.fillStyle = "#fff799";
        c.fillText(label, x, y);
      }
      c.globalAlpha = 1;
    }
    c.restore();
    const px = wide ? left * 0.5 : w * 0.5;
    const py = wide ? Math.max(100, top + O.floor * scale * 0.4) : top - 27;
    const bar = wide ? Math.min(186, left - 24) : 182;
    box(c, px - bar * 0.5, py - 22, bar, 45, 22, "#42233efa");
    c.font = "bold 14px Space, sans-serif";
    c.fillStyle = "#fff6d6";
    c.textAlign = "center";
    c.textBaseline = "middle";
    c.fillText(es ? "Sig." : "Next", px - bar * 0.29, py);
    for (const [i, tier] of b.queued.entries())
      fruit(c, tier, px + bar * (-0.035 + i * 0.19), py + 1, 14 - i);
    if (wide && left > 220 && h >= 470) {
      const tx = w - left * 0.5,
        ty = top + O.floor * scale * 0.41;
      box(c, tx - 91, ty - 67, 182, 134, 26, "#42233eed");
      c.font = "bold 15px Space, sans-serif";
      c.fillStyle = "#ffe5ab";
      c.fillText(es ? "Evolución" : "Growth", tx, ty - 45);
      for (let i = 0; i < O.radii.length; i++)
        fruit(
          c,
          i,
          tx - 71 + (i % 6) * 28 + (i > 5 ? 14 : 0),
          ty - 9 + Math.floor(i / 6) * 37,
          13,
        );
    }
  }
  dispose() {
    this.bg.width = this.bg.height = 1;
    this.pops = [];
  }
}
