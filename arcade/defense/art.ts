import {
  maps,
  point,
  range,
  runes,
  types,
  Valley,
  type V,
  type Pulse,
} from "./sim";
type C = CanvasRenderingContext2D;
const palette = [
  ["#227887", "#41c4c3", "#429455", "#87c451", "#ddeb6a", "#247452", "#275638"],
  ["#773d69", "#cf7880", "#b26b34", "#dca349", "#ffe392", "#ab4140", "#7b392d"],
  ["#434b93", "#6daed8", "#8fb6d8", "#d0eff2", "#ffffff", "#287d92", "#254774"],
  ["#151443", "#443080", "#454699", "#6a5dc1", "#9181e6", "#4bc1ac", "#184b70"],
];
const disk = (
  c: C,
  x: number,
  y: number,
  r: number,
  h: number,
  col: string,
) => {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, r, h, 0, 0, Math.PI * 2);
  c.fill();
};
function polygon(c: C, color: string, ...pts: number[]) {
  c.fillStyle = color;
  c.beginPath();
  for (let j = 0; j < pts.length; j += 2) c.lineTo(pts[j], pts[j + 1]);
  c.closePath();
  c.fill();
}
function track(c: C, list: V[], color: string, width: number) {
  c.lineCap = "round";
  c.lineJoin = "round";
  c.strokeStyle = color;
  c.lineWidth = width;
  c.beginPath();
  for (const p of list) c.lineTo(p.x, p.y);
  c.stroke();
}
function block(
  c: C,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number,
  color: string,
) {
  c.beginPath();
  c.roundRect(x - w / 2, y, w, h, r);
  c.fillStyle = color;
  c.fill();
}
function keep(c: C, x: number, y: number, flag: string) {
  disk(c, x, y + 0.15, 0.58, 0.25, "#19303955");
  for (const d of [-0.34, 0.34, 0]) {
    const h = d ? 0.61 : 0.86;
    block(c, x + d, y - h, 0.36, h + 0.22, 0.045, "#a76953");
    block(c, x + d - 0.03, y - h, 0.27, h + 0.18, 0.03, "#ffdc99");
    block(c, x + d - 0.02, y - h + 0.13, 0.1, 0.17, 0.045, "#543653");
    polygon(
      c,
      "#a12945",
      x + d - 0.28,
      y - h + 0.05,
      x + d,
      y - h - 0.39,
      x + d + 0.28,
      y - h + 0.05,
    );
    polygon(
      c,
      flag,
      x + d - 0.28,
      y - h + 0.05,
      x + d,
      y - h - 0.39,
      x + d + 0.03,
      y - h + 0.05,
    );
  }
  block(c, x, y - 0.16, 0.24, 0.37, 0.1, "#532d39");
}
export class ValleyView {
  painted = document.createElement("canvas");
  scale = 1;
  left = 0;
  top = 0;
  portrait = false;
  constructor(private c: C) {}
  pos(p: V) {
    return this.portrait ? { x: 6 - p.y, y: p.x } : p;
  }
  locate(p: V) {
    const { x, y } = this.pos(p);
    return { x: this.left + x * this.scale, y: this.top + y * this.scale };
  }
  resize(
    w: number,
    h: number,
    x: number,
    y: number,
    game: Valley,
    dpr: number,
  ) {
    this.portrait = h > w * 1.08;
    const wide = this.portrait ? 7 : 10,
      tall = 17 - wide;
    this.scale = Math.min(w / (wide + 0.15), h / (tall + 0.52));
    this.left = x + (w - (wide - 1) * this.scale) / 2;
    this.top = y + (h - (tall - 1) * this.scale) / 2 + 0.15 * this.scale;
    const layer = this.painted;
    layer.width = this.c.canvas.width;
    layer.height = this.c.canvas.height;
    const c = layer.getContext("2d")!,
      s = this.scale;
    const cols = palette[game.map.biome];
    const grad = c.createLinearGradient(0, 0, 0, layer.height);
    grad.addColorStop(0, cols[0]);
    grad.addColorStop(1, cols[1]);
    c.fillStyle = grad;
    c.fillRect(0, 0, layer.width, layer.height);
    c.setTransform(s * dpr, 0, 0, s * dpr, this.left * dpr, this.top * dpr);
    for (let i = 0; i < 140; i++)
      disk(
        c,
        ((i * 137) % 197) / 10 - 5,
        ((i * 177) % 157) / 10 - 3,
        0.06 + (i % 7) * 0.04,
        0.017,
        "#ffffff47",
      );
    const field = (y: number, color: string) =>
      block(c, (wide - 1) / 2, y, wide, tall, 0.55, color);
    field(-0.22, "#ecffffaa");
    field(-0.26, "#674a48");
    field(-0.35, cols[2]);
    field(-0.5, cols[3]);
    for (let i = 0; i < 420; i++)
      disk(
        c,
        (((i * 89) % 419) / 419) * (wide - 0.6) - 0.2,
        (((i * 123) % 431) / 431) * (tall - 0.6) - 0.2,
        (i % 4) * 0.038 + 0.014,
        0.04,
        i % 3 ? "#19392311" : cols[4] + "55",
      );
    const routes = game.map.paths.map((path) => path.map((p) => this.pos(p)));
    for (const [color, width] of [
      ["#59413966", 0.84],
      ["#b98a56", 0.74],
      ["#f5cd83", 0.65],
    ] as const)
      for (const path of routes) track(c, path, color, width);
    for (const path of routes) {
      for (const { x, y } of path) {
        disk(c, x - 0.16, y + 0.1, 0.066, 0.043, "#be875e88");
        disk(c, x + 0.15, y - 0.08, 0.085, 0.046, "#ffe5a8");
      }
      const gate = path[0];
      disk(c, gate.x, gate.y, 0.36, 0.31, "#7f3f64");
      disk(c, gate.x, gate.y, 0.25, 0.22, "#442650");
    }
    for (let j = 0; j < 70; j++) {
      const { x, y } = this.pos(point(j));
      if (game.map.road.has(j)) continue;
      if (game.map.pads.includes(j)) {
        disk(c, x, y + 0.055, 0.32, 0.257, "#385d4eaa");
        disk(c, x, y, 0.305, 0.245, "#ffffdfda");
        disk(c, x, y, 0.268, 0.211, cols[2]);
        block(c, x, y - 0.024, 0.22, 0.055, 0.02, "#fffce5");
        block(c, x, y - 0.106, 0.055, 0.217, 0.02, "#fffce5");
      } else {
        for (const d of [-0.18, 0.13]) {
          const k = 0.45 + ((j * 31) % 7) * 0.048 + d;
          disk(c, x + d, y + 0.16, 0.29, 0.14, "#19293236");
          block(c, x + d, y - 0.29, 0.12, 0.54, 0.03, "#764538");
          for (let l = 0; l < 2; l++) {
            const v = y + 0.1 - l * 0.23;
            polygon(
              c,
              cols[6],
              x + d - 0.32,
              v,
              x + d,
              v - k * 0.81,
              x + d + 0.32,
              v,
            );
            polygon(
              c,
              cols[5],
              x + d - 0.32,
              v - 0.06,
              x + d,
              v - k * 0.82,
              x + d + 0.26,
              v - 0.06,
            );
            polygon(
              c,
              cols[4] + "99",
              x + d - 0.32,
              v - 0.06,
              x + d,
              v - k * 0.82,
              x + d - 0.1,
              v - 0.06,
            );
          }
        }
      }
    }
    const gate = routes[0].at(-1)!;
    keep(c, gate.x, gate.y, "#ff6652");
  }
  draw(
    v: Valley,
    selected: number,
    chosen: number,
    clock: number,
    effects: (Pulse & { age: number })[],
  ) {
    const c = this.c;
    c.save();
    c.resetTransform();
    c.drawImage(this.painted, 0, 0);
    c.restore();
    c.save();
    c.translate(this.left, this.top);
    c.scale(this.scale, this.scale);
    if (selected >= 0) {
      const loc = this.pos(point(selected)),
        u = v.towers.find((t) => t.cell === selected);
      const r = u ? range(u) : runes[chosen].range;
      disk(c, loc.x, loc.y, r, r, "#ffffd226");
      c.lineWidth = 0.025;
      c.strokeStyle = "#fffbc0b0";
      c.stroke();
      disk(c, loc.x, loc.y, 0.43, 0.38, "#fff299");
      disk(c, loc.x, loc.y, 0.37, 0.33, "#907147");
    }
    for (const u of v.towers) {
      const { x, y } = this.pos(u),
        r = runes[u.kind],
        col = r.color,
        k = 0.48 + 0.08 * u.level;
      disk(c, x, y + 0.16, 0.43, 0.2, "#31354250");
      block(c, x, y - k + 0.22, 0.55, k, 0.08, "#575474");
      block(c, x - 0.058, y - k + 0.21, 0.39, k - 0.04, 0.05, "#c6bcd2");
      block(c, x, y - 0.06, 0.17, 0.27, 0.07, "#353455");
      disk(c, x, y - k + 0.18, 0.38, 0.15, "#5b4354");
      disk(c, x, y - k + 0.12, 0.39, 0.13, col);
      const b = y - k - 0.08 + Math.sin(clock * 3 + u.cell) * 0.038;
      polygon(
        c,
        "#393056",
        x - 0.216,
        b,
        x,
        b - 0.34,
        x + 0.216,
        b,
        x,
        b + 0.24,
      );
      polygon(c, col, x - 0.17, b, x, b - 0.27, x + 0.17, b, x, b + 0.18);
      polygon(c, "#ffffffcc", x - 0.17, b, x, b - 0.27, x - 0.03, b + 0.03);
      for (let i = 0; i < u.level; i++)
        disk(c, x - 0.16 + i * 0.32, y + 0.06, 0.062, 0.06, "#fff685");
    }
    for (const m of v.mobs) {
      const { x, y } = this.pos(m),
        type = types[m.type],
        fly = type.trait === "air",
        boss = type.trait === "king";
      const bob = Math.sin(clock * 11 + m.travel * 2);
      disk(c, x, y + 0.13, boss ? 0.38 : 0.25, 0.1, "#39304055");
      c.save();
      c.translate(x, y - 0.06 - (fly ? 0.24 : 0.03) - 0.045 * bob);
      if (boss) c.scale(1.53, 1.53);
      const col = m.flash > 0 ? "#fff" : m.chill ? "#98ebff" : type.color;
      for (const d of [-1, 1]) {
        if (fly) disk(c, 0.24 * d, -0.1, 0.14, 0.14 + bob * 0.08, "#fff5db");
        if (m.type === 5 || m.type === 1)
          polygon(c, col, 0.2 * d, -0.04, 0.26 * d, -0.37, 0.045 * d, -0.15);
        disk(c, 0.13 * d, 0.157 + 0.03 * bob * d, 0.09, 0.073, "#50385c");
      }
      disk(c, 0, 0, 0.265, 0.225, "#4d395c");
      disk(c, 0, -0.034, 0.245, 0.21, col);
      disk(c, 0, -0.005, 0.183, 0.12, "#352442");
      for (const d of [-1, 1]) disk(c, 0.072 * d, -0.01, 0.029, 0.052, "#fff");
      if (boss)
        polygon(
          c,
          "#ffcf33",
          -0.18,
          -0.18,
          -0.23,
          -0.42,
          -0.09,
          -0.32,
          0,
          -0.48,
          0.09,
          -0.32,
          0.23,
          -0.42,
          0.18,
          -0.18,
        );
      if (type.trait === "heal") {
        block(c, 0, -0.39, 0.065, 0.21, 0.01, "#ed4052");
        block(c, 0, -0.32, 0.2, 0.065, 0.01, "#ed4052");
      }
      if (type.trait === "shell")
        block(c, 0, -0.255, 0.5, 0.17, 0.05, "#72699c");
      if (m.life < m.max) {
        block(c, 0, 0.245, 0.49, 0.057, 0.025, "#54344d");
        const w = (0.47 * m.life) / m.max;
        block(c, (w - 0.47) / 2, 0.25, w, 0.048, 0.02, "#96fe89");
      }
      c.restore();
    }
    for (const fx of effects) {
      const a = this.pos(fx.from),
        b = this.pos(fx.to);
      c.globalAlpha = Math.max(0, 1 - fx.age / 0.23);
      track(c, [{ x: a.x, y: a.y - 0.47 }, b], fx.color, 0.074);
      disk(
        c,
        b.x,
        b.y,
        fx.radius * fx.age * 5,
        fx.radius * fx.age * 5,
        fx.color + "77",
      );
    }
    c.restore();
  }
}
