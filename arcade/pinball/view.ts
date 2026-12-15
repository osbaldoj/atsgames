import { box, dot, halo, label, line, ring, tau, type Pen } from "../quick/art";
import { random } from "../quick/model";
import { arrow, path, type Point } from "../quick/series";
import {
  rules,
  table,
  rails,
  colors,
  posts,
  slings,
  letters,
  targets,
} from "./table";
import type { Play } from "./rules";
const { mint, pink, gold, blue, violet } = colors;
const { width: w, height: h, center: cx, launchX: lane } = table;
function fade(c: Pen, y: number, end: number, ...stops: string[]) {
  const g = c.createLinearGradient(0, y, 0, end);
  stops.forEach((s, i) => g.addColorStop(i / (stops.length - 1), s));
  return g;
}
function polygon(c: Pen, points: Point[], fill: string) {
  c.beginPath();
  for (const pt of points) c.lineTo(pt.x, pt.y);
  c.closePath();
  c.fillStyle = fill;
  c.fill();
}
function spark(c: Pen, x: number, y: number, r: number, color: string) {
  c.fillStyle = color;
  c.beginPath();
  for (let i = 0; i < 8; i++) {
    const a = (i * tau) / 8,
      s = i % 2 ? r * 0.24 : r;
    c.lineTo(x + Math.cos(a) * s, y + Math.sin(a) * s);
  }
  c.fill();
}
function lettering(
  c: Pen,
  x: number,
  y: number,
  text: string,
  size: number,
  fill: string | CanvasGradient,
) {
  c.font = "italic 600 " + size + "px Race, sans-serif";
  c.textAlign = "center";
  c.textBaseline = "middle";
  c.strokeStyle = "#170e30";
  c.lineWidth = size * 0.21;
  c.lineJoin = "round";
  c.strokeText(text, x, y);
  c.fillStyle = fill;
  c.fillText(text, x, y);
}
function horizon(c: Pen, rush: boolean) {
  // The painted sunset sits below the playfield inserts and ball track.
  const y = 334;
  if (rush) {
    const cy = y - 36,
      r = 38;
    halo(c, cx, cy, 123, "#ffa533b0");
    for (let i = 0; i < 48; i++) {
      const a = (tau * i) / 48;
      const ray = (d: number) => ({
        x: cx + Math.cos(a) * d,
        y: cy + Math.sin(a) * d,
      });
      path(
        c,
        [ray(r + 5), ray(r + (i % 4 ? 10 : 21))],
        "#ffe2a8a8",
        i % 4 ? 1 : 2,
      );
    }
    dot(c, cx, cy, r + 3, "#ffad35");
    ring(c, cx, cy, r, "#fff9bc", 4);
    dot(
      c,
      cx - 2,
      cy + 1,
      r - 2,
      fade(c, cy - r, cy + r, "#18254b", "#100e29", "#543172"),
    );
    spark(c, cx + 26, cy - 28, 12, "#fffbe5");
  } else {
    halo(c, cx, y - 28, 137, "#ed3e9280");
    c.save();
    c.beginPath();
    c.arc(cx, y - 12, 57, 0, tau);
    c.clip();
    const sun = fade(
      c,
      y - 69,
      y + 30,
      "#ffe68a",
      "#ff7860",
      "#f13396",
      "#711fb3",
    );
    for (let i = 0; i < 16; i++)
      box(c, cx - 60, y - 70 + i * 7, 120, Math.max(1, 7.8 - i * 0.43), 0, sun);
    c.restore();
  }
  const ridge = [
    { x: 12, y: 320 },
    { x: 37, y: 298 },
    { x: 51, y: 311 },
    { x: 79, y: 282 },
    { x: 103, y: 316 },
    { x: 115, y: 306 },
    { x: 151, y: 334 },
    { x: 175, y: 334 },
    { x: 213, y: 299 },
    { x: 227, y: 311 },
    { x: 259, y: 278 },
    { x: 291, y: 313 },
    { x: 311, y: 296 },
  ];
  polygon(c, [...ridge, { x: 311, y: 358 }, { x: 12, y: 358 }], "#362065");
  path(c, ridge, "#ff8bcb", 1.3);
  ridge.forEach((p, i) => {
    if (i % 2 || i === 0 || i === ridge.length - 1) return;
    polygon(
      c,
      [p, { x: p.x - 12, y: p.y + 23 }, { x: p.x + 13, y: p.y + 31 }],
      "#763f9f",
    );
  });
  const near = [
    { x: 12, y: 325 },
    { x: 60, y: 317 },
    { x: 78, y: 333 },
    { x: 100, y: 323 },
    { x: 146, y: 347 },
    { x: 173, y: 347 },
    { x: 211, y: 323 },
    { x: 229, y: 336 },
    { x: 262, y: 310 },
    { x: 310, y: 334 },
  ];
  polygon(c, [...near, { x: 310, y: 359 }, { x: 12, y: 359 }], "#151844");
  path(c, near, "#aa69f5", 1.4);
  box(
    c,
    11,
    357,
    300,
    180,
    0,
    fade(c, 357, 530, "#301858", "#111737", "#070d22"),
  );
  for (let i = -10; i <= 10; i++)
    line(c, cx + i * 7, 357, cx + i * 66, 540, "#744da980", 1);
  for (const y of [357, 361, 367, 377, 392, 414, 444, 486])
    line(c, 12, y, 310, y, "#b356e067", 1);
  lettering(
    c,
    cx,
    341,
    rush ? "ECLIPSE" : "SUPERNOVA",
    32,
    rush
      ? fade(c, 328, 354, "#fff", "#fff1a3", "#fa7636")
      : fade(c, 328, 354, "#fff", "#c2edff", "#9f9aff", "#fc76c8"),
  );
}
function casing(c: Pen, a: Point, b: Point) {
  const l = (thickness: number, color: string, offset = 0) =>
    line(c, a.x, a.y + offset, b.x, b.y + offset, color, thickness);
  l(12, "#060b1d", 3);
  l(10, "#101532");
  l(8, "#53618c");
  l(5, "#273363");
  l(2.7, "#73d6ff", -0.8);
  l(0.9, "#f1ffff", -1.4);
}
export function landscape(c: Pen, rush = false) {
  c.lineCap = "round";
  c.lineJoin = "round";
  box(
    c,
    0,
    0,
    w,
    h,
    14,
    rush
      ? fade(c, 0, h, "#07182d", "#065368", "#11152d")
      : fade(c, 0, h, "#111636", "#302464", "#11152d"),
  );
  halo(c, 94, 112, 170, rush ? "#12ebd050" : "#7336be69");
  halo(c, 243, 162, 142, "#315ce64a");
  const rnd = random(172);
  for (let i = 0; i < 205; i++) {
    const x = rnd() * 312,
      y = rnd() * 355;
    if (i % 17 === 0) spark(c, x, y, 2 + rnd() * 3, "#fff3c6");
    else dot(c, x, y, 0.4 + rnd() * 0.9, i % 3 ? "#a5befca0" : "#ffe6ffde");
  }
  // Orbital paths and etched guides.
  for (let i = 0; i < 3; i++) {
    c.beginPath();
    c.ellipse(cx, 157, 142 - i * 9, 62 - i * 10, -0.48, 0, tau);
    c.strokeStyle = i === 0 ? "#be96ff60" : "#bcabff28";
    c.lineWidth = i === 0 ? 2 : 1;
    c.stroke();
  }
  for (const x of [67, 253]) {
    line(c, x, 174, x === 67 ? 124 : 196, 245, "#ed69b542", 3);
    line(c, x + 4, 174, x === 67 ? 128 : 200, 245, "#ed69b52c", 1);
  }
  horizon(c, rush);
}
export function playfield(c: Pen, rush = false) {
  landscape(c, rush);
  box(c, 312, 98, 40, h, 2, fade(c, 100, 513, "#121a38", "#070e22", "#132442"));
  for (let i = 0; i < 36; i++)
    line(c, 343, 110 + i * 8, 345, 110 + i * 8, "#6888a2", 1);
  for (const [a, b] of rails) casing(c, a, b);
  for (const x of [19, 301])
    for (let n = 0; n < 8; n++)
      dot(c, x, 136 + n * 10, 1.8, n % 2 ? mint : blue);
  for (const side of slings) {
    const [a, b, d] = side;
    polygon(c, side, "#a32768");
    path(c, [a, b, d, a], "#0c102a", 13);
    path(c, [a, b, d, a], "#b93672", 9);
    path(c, [a, b, d, a], "#ff8fc3", 3);
    for (const p of side) {
      dot(c, p.x, p.y, 5.2, "#281732");
      ring(c, p.x, p.y, 4, "#ffeacb", 1.6);
      dot(c, p.x - 1, p.y - 1, 1.4, "#fff");
    }
  }
  for (const x of [30, 290])
    for (const y of [328, 349, 370])
      arrow(c, x, y, Math.PI / 2, "#62b6e9", 0.65);
  box(c, 131, 45, 58, 26, 13, "#0c1335");
  for (const i of [-1, 1]) {
    for (const n of [0, 1, 2])
      line(
        c,
        cx + i * (37 + n * 11),
        55,
        cx + i * (43 + n * 11),
        61,
        ["#ffb759", "#fd5c90", "#a583ff"][n],
        3,
      );
    for (let n = 0; n < 4; n++)
      dot(c, cx + i * (52 - n * 10), 391 + n * 8, 2, "#da91ff");
  }
  for (let i = 0; i < 50; i++) dot(c, 23 + i * 5.7, 519, 1, "#788cbd55");
  for (const p of [...posts, ...targets])
    dot(c, p.x, p.y + 4, p.x < 36 || p.x > 280 ? 19 : 27, "#070c1dcc");
}
function post(c: Pen, i: number, lit: boolean, flash: boolean) {
  const { x, y } = posts[i],
    r = table.post.radius;
  const hue = flash ? "#ffffff" : lit ? mint : gold;
  halo(c, x, y, 40, hue + "63");
  dot(c, x, y, r + 2, "#0a122b");
  ring(c, x, y, r + 2, hue, 1.3);
  ring(c, x, y, r - 2, hue, 4);
  dot(c, x, y, r - 5, lit ? "#116868" : "#422940");
  ring(c, x, y, r - 7, hue + "88", 1);
  for (let n = 0; n < 8; n++) {
    const a = (n * tau) / 8;
    dot(c, x + 20 * Math.cos(a), y + 20 * Math.sin(a), 1.25, "#fff");
  }
  lettering(c, x, y, letters[i], 23, lit ? "#fff" : hue);
  if (lit) {
    dot(c, x + 16, y - 16, 8, mint);
    label(c, x + 16, y - 16, "✓", 12, "#10213a");
  }
}
function silver(c: Pen, x: number, y: number) {
  const r = table.radius;
  dot(c, x + 2, y + 4, r + 1, "#0405228c");
  dot(c, x, y, r + 1, "#17253e");
  const chrome = c.createRadialGradient(x - 3, y - 4, 0, x, y, r);
  for (const [stop, color] of [
    [0, "#fff"],
    [0.34, "#f7fdff"],
    [0.53, "#9bc7ff"],
    [0.66, "#3c587f"],
    [0.87, "#738ec8"],
    [1, "#eefeff"],
  ] as const)
    chrome.addColorStop(stop, color);
  dot(c, x, y, r, chrome);
  ring(c, x, y, r, "#fff", 1.4);
  dot(c, x - 2, y - 4, 2.2, "#fff");
}
export function paint(
  c: Pen,
  g: Play,
  base?: HTMLCanvasElement,
  reduced = false,
) {
  if (base) c.drawImage(base, 0, 0, w, h);
  else playfield(c, g.rush);
  c.lineCap = "round";
  c.lineJoin = "round";
  const pulse = reduced ? 1 : 0.5 + Math.sin(g.time * 7) * 0.5;
  lettering(c, cx, 57, "×" + g.mult, 21, mint);
  for (let i = 0; i < posts.length; i++)
    post(c, i, g.multi || !!(g.lit & (1 << i)), g.postFlash[i] > 0);
  if (g.rush) {
    const { x, y } = posts[g.bonusPost];
    ring(c, x, y, 29 + 2 * pulse, gold, 2);
    spark(c, x, y - 33, 9, gold);
    spark(c, x, y - 33, 5, "#fff");
  }
  for (let i = 0; i < targets.length; i++) {
    const { x, y } = targets[i],
      on = g.ready || (g.multi && g.armed && g.jackpot === i);
    const hue = g.sideFlash[i] ? "#ffffff" : on ? gold : violet;
    halo(c, x, y, on ? 35 + pulse * 9 : 23, hue + "80");
    dot(c, x, y, table.target.radius, "#352258");
    ring(c, x, y, table.target.radius, hue, 3);
    label(c, x, y, "◆", 19, hue);
    if (on)
      for (let n = 0; n < 2; n++)
        arrow(
          c,
          x + (i ? -1 : 1) * (28 + n * 13),
          y,
          i ? 0 : Math.PI,
          gold,
          0.75,
        );
    if (g.slingFlash[i] > 0) polygon(c, slings[i], "#ffcf94");
  }
  if (g.comboTime > 0 && g.combo >= 2) {
    lettering(c, cx, 382, "COMBO ×" + g.combo, 16, gold);
    line(c, cx - 32, 394, cx + 32, 394, "#604066", 3);
    line(
      c,
      cx - 32,
      394,
      cx - 32 + (64 * g.comboTime) / rules.comboWindow,
      394,
      gold,
      3,
    );
  } else if (g.multi)
    lettering(c, cx, 382, g.t("MULTIBALL", "MULTIBOLA"), 16, gold);
  else
    for (let i = 0; i < posts.length; i++) {
      const x = cx + 22 * (i - 1),
        on = !!(g.lit & (1 << i));
      dot(c, x, 382, 8, on ? mint : "#100f2a");
      label(c, x, 382, letters[i], 11, on ? "#0a1a28" : gold);
    }
  for (const { a, b } of g.bats) {
    line(c, a.x, a.y + 4, b.x, b.y + 4, "#0a0725", 17);
    line(c, a.x, a.y, b.x, b.y, "#ff8dc4", 16);
    line(c, a.x, a.y, b.x, b.y, pink, 12);
    line(c, a.x, a.y - 3, b.x, b.y - 3, "#ffe3d4", 2);
    dot(c, a.x, a.y, 5, "#2e2143");
    dot(c, a.x, a.y, 3, "#fff3eb");
  }
  const y = table.launchY + g.power * table.launch.pull;
  for (let i = 0; i < 7; i++) {
    const yy = y + 18 + (i * (511 - y - 18)) / 7;
    line(c, lane - 7, yy, lane + 7, yy - 3, "#829ac3", 3);
  }
  box(c, lane - 12, y + 10, 24, 7, 3, pink);
  const meter = 204,
    bottom = 406;
  box(c, lane - 6, bottom - meter, 12, meter, 5, "#25345b");
  const [lo, hi] = table.launch.sweet;
  box(c, lane - 9, bottom - meter * hi, 18, meter * (hi - lo), 3, gold);
  if (g.charging) {
    const length = Math.max(2, g.power * meter);
    box(
      c,
      lane - 4,
      bottom - length,
      8,
      length,
      3,
      g.precision ? "#fff" : mint,
    );
    line(c, lane - 10, bottom - length, lane + 10, bottom - length, "#fff", 3);
  }
  for (let n = 0; n < 3; n++)
    arrow(c, lane, 178 - 16 * n, -Math.PI / 2, n === 1 ? mint : blue, 0.72);
  if (!g.active && !g.over) silver(c, lane, y);
  if (g.shield > 0) {
    line(c, cx - 33, 486, cx + 33, 486, "#206778", 5);
    line(c, cx - 32, 486, cx - 32 + (64 * g.shield) / rules.save, 486, mint, 3);
  }
  if (g.eventTime > 0) label(c, cx, 505, g.event, 15, gold);
  else if (g.shield > 0)
    label(
      c,
      cx,
      505,
      g.t("SAVE ", "SEGURO ") + Math.ceil(g.shield) + " s",
      13,
      mint,
    );
  else if (!g.active && !g.over)
    label(c, cx, 503, g.t("LAUNCH", "LANZAR") + "  ↗", 14, blue);
  for (const p of g.live) {
    if (!reduced)
      p.trail.forEach((q, k) => dot(c, q.x, q.y, 2 + k * 0.75, "#78eaff59"));
    silver(c, p.x, p.y);
  }
  for (const flash of g.bursts)
    if (flash.value) {
      c.globalAlpha = Math.max(0, 1 - flash.age * 2);
      label(
        c,
        Math.max(26, Math.min(290, flash.x)),
        Math.max(21, flash.y - 22 - flash.age * (reduced ? 0 : 54)),
        "+" + flash.value,
        14,
      );
    }
  c.globalAlpha = 1;
}
