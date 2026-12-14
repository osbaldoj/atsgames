import { size, dx, dy, portals, type Play } from "./rules";
type Pen = CanvasRenderingContext2D;
// The arcade stores numeric keys. Keep them stable when reordering the gallery.
export const skins = [
  {
    key: 0,
    id: "leaf",
    name: ["Clover", "Trébol"],
    color: "#15ba83",
    dark: "#075c45",
    light: "#baff87",
    spots: "#76ed9a",
    need: 0,
  },
  {
    key: 1,
    id: "berry",
    name: ["Berry", "Mora"],
    color: "#ba77f3",
    dark: "#59266c",
    light: "#ffd4ff",
    spots: "#f9a4f0",
    need: 0,
  },
  {
    key: 2,
    id: "tiger",
    name: ["Tiger", "Tigre"],
    color: "#ff982e",
    dark: "#7d371d",
    light: "#ffec8a",
    spots: "#ae4921",
    need: 3,
  },
  {
    key: 3,
    id: "wave",
    name: ["Wave", "Ola"],
    color: "#31bde6",
    dark: "#134879",
    light: "#d7fffb",
    spots: "#2981ce",
    need: 8,
  },
  {
    key: 4,
    id: "rose",
    name: ["Peony", "Peonía"],
    color: "#ff6587",
    dark: "#912556",
    light: "#ffdeb0",
    spots: "#fff0bd",
    need: 15,
  },
  {
    key: 5,
    id: "eclipse",
    name: ["Eclipse", "Eclipse"],
    color: "#494989",
    dark: "#1e1e44",
    light: "#fbda7c",
    spots: "#ffd553",
    need: 25,
  },
] as const;
export type Skin = (typeof skins)[number];
export function portrait(s: Skin) {
  return `<svg aria-hidden="true" viewBox="0 0 100 80" fill="none" stroke-linecap="round"><path d="M10 60 Q19 35 41 55 T77 47" stroke="${s.dark}" stroke-width="26"/><path d="M10 58 Q19 33 41 53 T77 45" stroke="${s.color}" stroke-width="20"/><path d="M21 43l3 7M38 47l-3 5" stroke="${s.spots}" stroke-width="6"/><g transform="rotate(9 65 35)"><rect x="38" y="10" width="55" height="52" rx="22" fill="${s.color}" stroke="${s.dark}" stroke-width="3"/><ellipse cx="66" cy="49" rx="21" ry="11" fill="${s.light}"/><path d="M49 22q5-7 15-6" stroke="#fff" opacity=".38" stroke-width="5"/>${[55, 79].map((x) => `<ellipse cx="${x}" cy="31" rx="9" ry="11" fill="white"/><ellipse cx="${x + 2}" cy="32" rx="5.2" ry="7" fill="#142e36"/><circle cx="${x + 3}" cy="29" r="2.1" fill="white"/><ellipse cx="${x}" cy="43" rx="4" ry="2.5" fill="#fa9678"/>`).join("")}<path d="M62 47q6 9 12 0" stroke="${s.dark}" stroke-width="3"/></g></svg>`;
}
function oval(
  c: Pen,
  x: number,
  y: number,
  a: number,
  b: number,
  color: string,
  rot = 0,
) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(x, y, a, b, rot, 0, Math.PI * 2);
  c.fill();
}
function rect(
  c: Pen,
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
function line(
  c: Pen,
  x: number,
  y: number,
  u: number,
  v: number,
  w: number,
  color: string,
) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.lineWidth = w;
  c.strokeStyle = color;
  c.lineCap = "round";
  c.stroke();
}
function leaf(
  c: Pen,
  x: number,
  y: number,
  r: number,
  a: number,
  fill: string,
) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  c.fillStyle = fill;
  c.beginPath();
  c.moveTo(0, 0);
  c.bezierCurveTo(-0.36 * r, -r * 0.5, -r * 0.15, -r * 0.75, 0, -r);
  c.quadraticCurveTo(r * 0.49, -r * 0.44, 0, 0);
  c.fill();
  line(c, 0, 0, 0, -r * 0.69, r * 0.024, "#b3ffac36");
  c.restore();
}
const themes = [
  [
    "#77ddc8",
    "#ffdc83",
    "#559f87",
    "#1b766a",
    "#11584c",
    "#0a3c3a",
    "#d6ee98",
    "#c9e789",
  ],
  [
    "#faaa85",
    "#ffefaf",
    "#ce846b",
    "#9f5f4e",
    "#6a4642",
    "#413742",
    "#fce4a6",
    "#f6d895",
  ],
  [
    "#a0caba",
    "#feea84",
    "#8c9949",
    "#507043",
    "#334f3d",
    "#213e34",
    "#dae886",
    "#cedf7a",
  ],
  [
    "#ff93a9",
    "#ffcd91",
    "#cd6870",
    "#8e4865",
    "#612e57",
    "#3b2247",
    "#ffe1ab",
    "#ffd69d",
  ],
  [
    "#60559b",
    "#f8aabb",
    "#805f9d",
    "#4d4171",
    "#302950",
    "#191e3c",
    "#564989",
    "#504480",
  ],
  [
    "#ffbf79",
    "#ffefa3",
    "#9fb45c",
    "#4c8653",
    "#296151",
    "#144542",
    "#e9ef9c",
    "#d9e987",
  ],
  [
    "#6cdfea",
    "#c6fbe6",
    "#38aabc",
    "#188095",
    "#075365",
    "#063d56",
    "#aeefde",
    "#9de6d6",
  ],
];
const cell = 40,
  side = cell * size;
const cx = (p: number) => ((p % size) + 0.5) * cell,
  cy = (p: number) => (Math.floor(p / size) + 0.5) * cell;
function obstacle(c: Pen, x: number, y: number, m: number) {
  const hedge = m === 5,
    reef = m === 6;
  rect(c, x - 19, y - 17, 38, 38, 8, "#183c4390");
  if (reef) {
    for (let k = -1; k <= 1; k++) {
      line(c, x, y + 12, x + 12 * k, y - 5, 10, "#a73754");
      line(c, x + 12 * k, y - 5, x + 12 * k, y - (k ? 10 : 15), 10, "#f16c64");
      oval(c, x + 12 * k, y - (k ? 12 : 17), 4, 3, "#ffbc83");
    }
  } else if (hedge) {
    rect(c, x - 20, y - 20, 40, 39, 6, "#1e6044");
    for (const a of [-1, 1])
      for (const b of [-1, 1])
        oval(
          c,
          x + a * 8,
          y + b * 8,
          11,
          10,
          b < 0 ? "#489e4c" : "#33814c",
          a * 0.7,
        );
    leaf(c, x, y, 14, 0.6, "#a0d855");
  } else {
    rect(c, x - 19, y - 19, 38, 36, 9, "#535a67");
    rect(c, x - 17, y - 17, 34, 26, 8, "#85849a");
    line(c, x - 10, y - 11, x + 1, y - 11, 5, "#bcbbc3");
    line(c, x + 4, y - 1, x + 10, y + 4, 3, "#66667b");
  }
}
export function backdrop(
  c: Pen,
  w: number,
  h: number,
  b: { x: number; y: number; n: number },
  g: Play,
) {
  const rnd = landscape(c, w, h, g.mode);
  const m = g.mode,
    p = themes[m];
  c.save();
  c.translate(b.x, b.y);
  c.scale(b.n / side, b.n / side);
  rect(c, -18, -12, side + 36, side + 40, 33, "#041f2c6b");
  rect(c, -15, -15, side + 30, side + 37, 30, "#193e38");
  rect(c, -12, -13, side + 24, side + 28, 27, "#995639");
  rect(c, -12, -14, side + 24, side + 22, 27, "#f7bd64");
  rect(c, -7, -6, side + 14, side + 14, 22, "#704729");
  rect(c, 0, 0, side, side, 17, p[6]);
  c.save();
  c.beginPath();
  c.roundRect(0, 0, side, side, 17);
  c.clip();
  for (let i = 0; i < size * size; i++) {
    const x = cx(i),
      y = cy(i);
    if (i % 2) rect(c, x - 20, y - 20, 40.25, 40.25, 0, p[7]);
    if (rnd() < 0.16) {
      line(c, x, y + 4, x - 3, y - 2, 3, "#20553414");
      line(c, x + 1, y + 4, x + 4, y, 3, "#20553414");
    }
  }
  for (const i of g.board.walls) obstacle(c, cx(i), cy(i), m);
  c.restore();
  for (let i = 0; i < 4; i++) {
    c.save();
    c.translate(i % 2 ? side + 3 : -3, i > 1 ? side + 3 : -3);
    c.scale(i % 2 ? -1 : 1, i > 1 ? -1 : 1);
    for (let j = 0; j < 3; j++)
      leaf(
        c,
        0,
        0,
        33 + j * 5,
        1.1 - j * 0.77,
        j === 1 ? "#5ebe64" : "#218256",
      );
    oval(c, 0, 0, 7, 7, "#ffdf7a");
    c.restore();
  }
  if (m === 1 || m === 6)
    for (const i of m === 1 ? [0, 1, 2, 3] : [0, 2]) {
      c.save();
      c.translate(side / 2, side / 2);
      c.rotate((i * Math.PI) / 2);
      for (let j = -1; j <= 1; j++) {
        line(c, side / 2 - 13, j * 22 - 7, side / 2 - 5, j * 22, 5, "#1e8c96");
        line(c, side / 2 - 13, j * 22 + 7, side / 2 - 5, j * 22, 5, "#1e8c96");
      }
      c.restore();
    }
  c.restore();
}
export function landscape(c: Pen, w: number, h: number, m: number) {
  const p = themes[m],
    grad = c.createLinearGradient(0, 0, 0, h);
  grad.addColorStop(0, p[0]);
  grad.addColorStop(0.31, p[1]);
  grad.addColorStop(0.7, p[3]);
  grad.addColorStop(1, p[5]);
  c.fillStyle = grad;
  c.fillRect(0, 0, w, h);
  let seed = 576;
  const rnd = () =>
    (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
  const unit = Math.min(w, h);
  oval(c, w * 0.74, h * 0.19, unit * 0.14, unit * 0.14, "#fffae841");
  oval(c, w * 0.74, h * 0.19, unit * 0.11, unit * 0.11, "#fff8cfdf");
  for (let i = 0; i < 12; i++) {
    const x = rnd() * w,
      y = rnd() * h * 0.28;
    oval(c, x, y, unit * 0.11, unit * 0.012, "#fffed993");
    oval(c, x + 10, y - 5, unit * 0.052, unit * 0.018, "#fffed993");
  }
  for (let k = 0; k < 4; k++) {
    const base = h * (0.34 + k * 0.155);
    for (let j = -1; j <= 10; j++)
      oval(
        c,
        (j * w) / 9,
        base + (0.25 - rnd()) * unit * 0.16,
        w * 0.175,
        unit * 0.18,
        p[k + 2],
      );
    c.fillStyle = p[k + 2];
    c.fillRect(0, base, w, h - base);
    for (let j = 0; j < 16; j++) {
      const x = rnd() * w,
        y = base + unit * 0.05,
        l = unit * (0.14 + rnd() * 0.2);
      line(c, x, y, x - l * 0.08, y - l, l * 0.07, p[k + 2]);
      for (let q = -2; q <= 2; q++)
        leaf(c, x - l * 0.08, y - l, l * 0.42, q * 0.88, p[k + 2]);
    }
  }
  for (const s of [-1, 1])
    for (let j = 0; j < 36; j++) {
      const y = h * rnd();
      leaf(
        c,
        s < 0 ? -4 : w + 4,
        y,
        unit * (0.08 + rnd() * 0.26),
        -s * (0.4 + rnd() * 1.7),
        [p[4], p[5], p[3]][j % 3],
      );
    }
  const shade = c.createLinearGradient(0, 0, 0, h);
  shade.addColorStop(0, "#062e39a6");
  shade.addColorStop(0.25, "#08273108");
  shade.addColorStop(1, "#05293866");
  c.fillStyle = shade;
  c.fillRect(0, 0, w, h);
  return rnd;
}
function apple(c: Pen, x: number, y: number, time: number) {
  oval(c, x, y + 14, 14, 4, "#42622d42");
  c.save();
  c.translate(x, y + Math.sin(time * 3) * 2);
  line(c, -1, -9, 2, -19, 4, "#733928");
  leaf(c, 2, -14, 15, 1, "#258449");
  oval(c, 0, 2, 16, 15, "#ad3534");
  oval(c, 0, -1, 15, 13, "#fd503a");
  oval(c, -5, -6, 6, 3.7, "#ffab75", -0.55);
  oval(c, -6, -7, 3, 2, "#fff8d7", -0.55);
  c.restore();
}
export function draw(
  c: Pen,
  g: Play,
  s: Skin,
  clock: number,
  quiet: boolean,
  eat: number,
  impact: number,
) {
  if (g.mode === 4)
    for (const p of portals) {
      c.save();
      c.translate(cx(p), cy(p));
      c.rotate(clock * 2);
      oval(c, 0, 0, 19, 19, "#291d68");
      for (let i = 0; i < 3; i++) {
        c.rotate((Math.PI * 2) / 3);
        oval(c, 0, -12, 10, 4, "#e49aff", 0.4);
      }
      c.restore();
    }
  if (g.food !== g.body[0]) apple(c, cx(g.food), cy(g.food), clock);
  const mix =
    quiet || !g.period || g.over
      ? 0
      : Math.min(1, Math.max(0, g.timer / g.period));
  let x = 0,
    y = 0;
  for (let i = g.body.length - 1; i >= 0; i--) {
    const p = g.body[i],
      old = g.previous[i] ?? p;
    const nx = cx(p),
      ny = cy(p),
      near = Math.abs(cx(old) - nx) + Math.abs(cy(old) - ny) <= cell;
    const a = nx + (near ? (cx(old) - nx) * mix : 0),
      b = ny + (near ? (cy(old) - ny) * mix : 0);
    const r =
      (i === 0 ? 21 : i === g.body.length - 1 ? 13 : 17) +
      (quiet ? 0 : Math.max(0, 1 - Math.abs(eat * 7 - i)) * 3);
    if (i < g.body.length - 1 && Math.hypot(x - a, y - b) < 64) {
      line(c, x, y + 3, a, b + 3, 34, s.dark);
      line(c, x, y, a, b, 30, s.color);
    }
    oval(c, a, b + 3, r + 1, r + 1, s.dark);
    oval(c, a, b, r, r, s.color);
    if (i < g.body.length - 1) {
      oval(c, x, y - 2, 9, 8, s.spots);
      oval(c, x - 3, y - 7, 4, 2.5, "#ffffff70", -0.5);
    }
    x = a;
    y = b;
  }
  c.save();
  c.translate(x, y);
  c.rotate((g.dir * Math.PI) / 2);
  if (!g.over && Math.sin(clock * 3) > 0.45) {
    const l = 29 + Math.sin(clock * 9) * 3;
    line(c, 18, 0, l, 0, 4, "#e93859");
    for (const a of [-1, 1]) line(c, l, 0, l + 4, 4 * a, 2.5, "#e93859");
  }
  for (const a of [-1, 1]) {
    oval(c, 3, a * 10, 10, 8, "#fffef0");
    if (g.over && !g.won) {
      for (const u of [-1, 1])
        line(c, 0, a * 10 - u * 3, 7, a * 10 + u * 3, 2.8, s.dark);
    } else {
      const blink = !quiet && clock % 4 > 3.88;
      oval(c, 6, a * 10, blink ? 1 : 6, 5.5, "#142b32");
      if (!blink) oval(c, 8, a * 10 - 1, 2, 2, "white");
    }
    oval(c, -6, a * 14, 4, 2.4, "#ffae88");
  }
  oval(c, -11, 0, 4, 7, s.light);
  c.restore();
  if (!quiet && eat >= 0 && eat < 0.48) {
    c.save();
    c.globalAlpha = 1 - eat / 0.48;
    for (let i = 0; i < 12; i++) {
      const angle = (i * Math.PI) / 6,
        r = 22 + eat * 87;
      oval(
        c,
        cx(g.previous[0] ?? g.body[0]) + Math.cos(angle) * r,
        cy(g.previous[0] ?? g.body[0]) + Math.sin(angle) * r,
        4,
        6,
        i % 2 ? "#ff9735" : "#fffbe5",
        angle,
      );
    }
    c.restore();
  }
  if (g.over) {
    c.strokeStyle = g.won ? "#ffe582" : "#dd3844";
    c.lineWidth = 8;
    c.beginPath();
    c.roundRect(3, 3, side - 6, side - 6, 15);
    c.stroke();
    const crash = g.crash >= 0 ? g.crash : g.body[0];
    c.beginPath();
    c.arc(cx(crash), cy(crash), 28 + (quiet ? 0 : impact * 25), 0, Math.PI * 2);
    c.stroke();
    if (g.won && !quiet)
      for (let i = 0; i < 52; i++)
        rect(
          c,
          (i * 97) % side,
          (i * 73 + impact * 510) % side,
          7,
          12,
          2,
          ["#ef6851", "#ffe397", "#30af95"][i % 3],
        );
  }
}
export const boardSide = side;
