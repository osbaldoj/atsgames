import { box, dot, line, ring, halo, type Pen } from "../quick/art";
import {
  districts,
  suits,
  offset,
  warning,
  xAt,
  yAt,
  tuning as cfg,
  type Lane,
} from "./city";
import { W, H } from "../quick/model";
import type { Courier } from "./rules";
const ink = "#172940",
  cream = "#fff3cc",
  shadow = "#14263a55";
const paints = [
  "#ff6c56",
  "#ffd255",
  "#54d5bd",
  "#58a7ff",
  "#df8cec",
  "#f08b42",
];
function oval(c: Pen, x: number, y: number, w: number, h: number, col: string) {
  c.fillStyle = col;
  c.beginPath();
  c.ellipse(x, y, w, h, 0, 0, Math.PI * 2);
  c.fill();
}
function arrow(c: Pen, x: number, y: number, d: number, col: string) {
  line(c, x - d * 4, y - 5, x + d * 2, y, col, 2.5);
  line(c, x + d * 2, y, x - d * 4, y + 5, col, 2.5);
}
// Logical game coordinates never change. Keep the city transform active
// through the shared score effects, inside the renderer's saved canvas state.
const rim = 7,
  headroom = cfg.cell * 0.75;
const zoom = (H - 2 * rim) / (H + headroom);
export const cityFrame = {
  left: (W - W * zoom) / 2,
  top: rim + headroom * zoom,
  zoom,
  headroom,
};
function frame(c: Pen) {
  const { left, top, zoom } = cityFrame;
  box(c, 0, 0, W, H, 11, "#162a40");
  box(c, 1, 1, W - 2, H - 2, 10, "#38566a");
  box(c, 2, 3, W - 4, H - 5, 9, "#192f46");
  for (const x of [left / 2, W - left / 2]) {
    for (const y of [rim + 3, H - rim - 3]) {
      dot(c, x, y, 3.4, "#0b1a30");
      dot(c, x, y - 0.6, 2.2, "#92b3c3");
    }
    box(c, x - 1.5, 24, 3, H - 48, 1.5, "#0e2034");
  }
  box(c, left - 2, rim - 2, W * zoom + 4, H - 2 * rim + 4, 9, "#09192b");
  c.translate(left, top);
  c.scale(zoom, zoom);
}
export function post(c: Pen, x: number, y: number, t: number) {
  c.save();
  c.translate(x, y);
  oval(c, 0, 17, 18, 5, shadow);
  box(c, -4, 0, 8, 18, 2, "#704338");
  box(c, -2, 0, 3, 16, 0, "#f1b474");
  line(c, 15, -7, 15, -24, ink, 3);
  box(c, 14, -25, 11, 8, 2, ink);
  box(c, 15, -24, 9, 6, 1, "#ffda48");
  box(c, -21, -17, 42, 30, 9, ink);
  box(c, -19, -15, 38, 26, 7, "#a52e40");
  box(c, -19, -15, 38, 23, 7, "#ff4748");
  box(c, -14, -14, 28, 3, 1.5, "#ff9480");
  box(c, -13, -10, 26, 4, 2, ink);
  box(c, -10, -5, 20, 12, 2, "#ac3140");
  box(c, -9, -5, 18, 11, 1, "#fffbe1");
  for (const d of [-1, 1]) line(c, d * 8, -4, 0, 1, "#d75644", 1.8);
  c.translate(0, -25 + Math.sin(t * 4) * 1.5);
  c.beginPath();
  c.moveTo(-9, -5);
  c.lineTo(9, -5);
  c.lineTo(0, 4);
  c.closePath();
  c.lineJoin = "round";
  c.lineWidth = 4;
  c.strokeStyle = ink;
  c.stroke();
  c.fillStyle = "#ffdf52";
  c.fill();
  c.restore();
}
export function stamp(c: Pen, x: number, y: number, t: number) {
  c.save();
  c.translate(x, y + Math.sin(t * 4) * 1.4);
  oval(c, 0, 10, 12, 4, shadow);
  ring(c, 0, 0, 14, "#fff4a6", 2);
  dot(c, 0, 0, 12, "#ad5826");
  dot(c, 0, -1, 11, "#ffce38");
  box(c, -8, -6, 16, 11, 2, "#b35426");
  box(c, -7, -5, 14, 9, 1, "#fff6d2");
  line(c, -7, -5, 0, 0, "#db723a", 1.5);
  line(c, 0, 0, 7, -5, "#db723a", 1.5);
  dot(c, 9, -10, 2, "white");
  c.restore();
}
function tree(c: Pen, x: number, y: number, col: string) {
  oval(c, x, y + 10, 16, 8, shadow);
  box(c, x - 14, y, 28, 15, 4, "#975743");
  box(c, x - 16, y - 4, 32, 8, 3, "#ffc496");
  dot(c, x, y - 3, 14, "#174c4c");
  dot(c, x - 7, y - 5, 9, col);
  dot(c, x + 7, y - 4, 9, col);
  dot(c, x, y - 10, 10, col);
  oval(c, x - 4, y - 14, 6, 3, "#ffe99377");
  dot(c, x + 9, y - 5, 2, cream);
}
export function bot(
  c: Pen,
  x: number,
  y: number,
  lift: number,
  t: number,
  hurt = false,
  suit = 0,
) {
  c.save();
  c.translate(x, y);
  oval(c, 0, 11, 14 - lift * 0.24, 5, shadow);
  c.translate(0, -lift);
  c.rotate(hurt ? 0.4 : 0);
  const skin = suits[suit] ?? suits[0];
  if (skin.ears === 1) {
    for (const k of [-1, 1]) {
      line(c, k * 6, -9, k * 10, -20, ink, 6);
      line(c, k * 6, -9, k * 10, -20, skin.body, 3);
    }
  } else if (skin.ears === 2) {
    for (const k of [-1, 1]) {
      c.fillStyle = skin.edge;
      c.beginPath();
      c.moveTo(k * 4, -10);
      c.lineTo(k * 12, -20);
      c.lineTo(k * 13, -9);
      c.fill();
    }
  } else if (skin.ears === 3) {
    oval(c, 0, -17, 12, 3, skin.body);
    oval(c, 0, -17, 9, 1.5, ink);
  } else if (skin.ears === 4) {
    for (const k of [-1, 1]) {
      dot(c, k * 10, -12, 5, ink);
      dot(c, k * 10, -12, 3.5, skin.body);
    }
  }
  for (const d of [-1, 1]) {
    box(c, d * 9 - 4, 7 + (lift ? d * 2 : 0), 8, 7, 2, ink);
    box(c, d * 13 - 3, -2, 6, 10, 3, ink);
    box(c, d * 13 - 2, -2, 4, 6, 2, skin.edge);
  }
  if (!skin.ears) {
    line(c, 0, -12, 0, -18, ink, 2);
    dot(c, 0, -18, 3, ink);
    dot(c, 0, -18, 2, "#7df7f5");
  }
  box(c, -13, -14, 26, 26, 7, ink);
  box(c, -12, -13, 24, 23, 6, hurt ? "#ff745b" : skin.edge);
  box(c, -12, -13, 24, 19, 6, hurt ? "#ff9876" : skin.body);
  box(c, -8, -12, 13, 2, 1, "#fff5ad");
  box(c, -10, -8, 20, 11, 4, ink);
  for (const d of [-1, 1]) {
    if (hurt) {
      line(c, 5 * d - 2, -5, 5 * d + 2, -1, cream, 1.5);
      line(c, 5 * d + 2, -5, 5 * d - 2, -1, cream, 1.5);
    } else
      oval(c, 4 * d, -3, 1.6, Math.sin(t * 3) > 0.992 ? 0.6 : 2.8, "#92fffb");
  }
  box(c, -5, 5, 10, 5, 1, "#fffcdd");
  line(c, -5, 5, 0, 8, "#d96a2f", 1);
  line(c, 0, 8, 5, 5, "#d96a2f", 1);
  c.restore();
}
export function vehicle(
  c: Pen,
  x: number,
  y: number,
  l: Lane,
  col: string,
  night: boolean,
) {
  const w = l.length / 2;
  c.save();
  c.translate(x, y);
  c.scale(Math.sign(l.speed), 1);
  if (l.kind === "raft") {
    box(c, -w, -13, l.length, 30, 6, "#115489");
    for (let i = -1; i <= 1; i++) {
      const top = i * 9 - 5;
      box(c, -w, top, l.length, 10, 4, "#875232");
      box(c, -w, top, l.length, 8, 4, "#cf8441");
      box(c, -w + 3, top, l.length - 6, 3, 1, "#ffbe6a");
      for (let j = 0; j < 3; j++)
        line(
          c,
          -w + 13 + j * 32,
          top + 5,
          -w + 27 + j * 32,
          top + 5,
          "#91472f99",
          1,
        );
    }
    for (const d of [-1, 1]) {
      box(c, d * (w - 12) - 3, -15, 7, 30, 2, "#805536");
      box(c, d * (w - 12) - 2, -15, 4, 29, 1, "#ffe0a3");
    }
    for (let k = 0; k < 3; k++)
      line(c, -w - 4, -7 + k * 8, -w - 12 - k * 2, -7 + k * 8, "#97e8f8", 1.5);
  } else if (l.kind === "train") {
    for (let i = 0; i < 4; i++) {
      const a = -w + (i * l.length) / 4;
      box(c, a, -16, l.length / 4 - 1, 32, 5, ink);
      box(c, a + 1, -15, l.length / 4 - 3, 28, 4, "#ec433f");
      box(c, a + 3, -12, l.length / 4 - 7, 20, 4, "#e9f5ee");
      box(c, a + 10, -9, 21, 14, 3, "#84a2ae");
      for (let j = 0; j < 3; j++)
        box(c, a + 13 + j * 6, -7, 3, 10, 1, "#46677a");
      box(c, a + 49, -12, 13, 20, 3, "#245479");
      box(c, a + 51, -10, 4, 15, 1, "#60c4dc");
    }
    for (const d of [-1, 1]) dot(c, w - 3, d * 8, 3, cream);
  } else {
    box(c, -w, -12, l.length, 29, 7, shadow);
    for (const a of [-w + 6, w - 16])
      for (const d of [-1, 1]) box(c, a, d * 13 - 3, 10, 6, 2, ink);
    box(c, -w, -14, l.length, 28, 7, ink);
    box(c, -w + 1, -13, l.length - 2, 26, 6, col);
    box(c, -w + 6, -12, l.length - 12, 3, 2, "#ffffff66");
    box(c, -w + 4, 9, l.length - 8, 4, 2, "#451c3a55");
    box(c, w - 23, -11, 15, 22, 4, "#183953");
    box(c, w - 17, -9, 6, 18, 2, "#578dab");
    line(c, w - 16, 5, w - 12, -4, "#a5e8fd", 1.5);
    if (l.kind === "truck") {
      box(c, -w + 1, -15, l.length - 28, 30, 3, ink);
      box(c, -w + 2, -14, l.length - 31, 27, 3, "#dce7ec");
      for (let j = -1; j <= 1; j++)
        line(c, -w + 7, j * 7, w - 35, j * 7, "#95afbe", 3);
      box(c, -w + 22, -12, 12, 23, 1, col);
    } else {
      box(c, -w + 7, -10, 13, 20, 4, "#25516b");
      box(c, -w + 9, -8, 6, 14, 2, "#5794aa");
      box(c, -w + 15, -11, 21, 22, 4, col);
      box(c, -w + 17, -9, 17, 3, 1, "#ffffff77");
    }
    for (const d of [-1, 1]) {
      box(c, w - 4, d * 8 - 3, 4, 6, 1, cream);
      box(c, -w, d * 8 - 3, 4, 6, 1, "#fc443f");
      if (night) {
        c.beginPath();
        c.moveTo(w, d * 8);
        c.lineTo(w + 34, d * 8 + 8);
        c.lineTo(w + 34, d * 8 - 8);
        c.fillStyle = "#fff6a73a";
        c.fill();
      }
    }
  }
  c.restore();
}
function strip(c: Pen, g: Courier, l: Lane, i: number, t: number) {
  const y = yAt(i),
    zone = districts[g.route.zone],
    dir = Math.sign(l.speed);
  if (l.kind === "park") {
    box(c, 0, y - 20, 360, 40, 0, zone.edge);
    box(c, 0, y - 17, 360, 33, 0, zone.grass);
    for (let j = 0; j < 9; j++) {
      const x = xAt(j);
      box(c, x - 19, y - 15, 38, 29, 4, j % 2 ? "#fffed50e" : "#fffed522");
      if ((i + j) % 3 === 1) {
        line(c, x - 15, y + 6, x - 13, y + 10, zone.edge);
        line(c, x - 13, y + 10, x - 10, y + 4, zone.edge);
        dot(c, x - 14, y + 3, 1.8, cream);
      }
    }
    if (i === g.goal) {
      if (g.delivery) {
        const goalX = xAt(g.route.goal);
        oval(c, goalX, y + 5, 19, 10, "#fff2a8");
        oval(c, goalX, y + 5, 14, 6, "#f3ba4a");
        for (const j of [0, 8]) tree(c, xAt(j), y, zone.leaves);
        post(c, goalX, y - cfg.cell * 0.4, t);
      } else
        for (let j = 0; j < 30; j++)
          box(c, j * 12, y - 7, 12, 14, 0, j % 2 ? ink : cream);
    } else if (i > 0) {
      for (const [r, col] of g.route.blocks)
        if (i === r) tree(c, xAt(col), y, zone.leaves);
      if (g.delivery && i === g.checkpoint) {
        box(c, 1, y - 16, 4, 31, 2, "#fff36e");
        box(c, 355, y - 16, 4, 31, 2, "#fff36e");
      }
    } else {
      for (const j of [0, 8]) {
        box(c, xAt(j) - 10, y - 12, 20, 24, 4, "#235064");
        box(c, xAt(j) - 9, y - 10, 18, 18, 3, "#67a694");
        box(c, xAt(j) - 6, y - 6, 12, 3, 1, ink);
      }
      for (let j = -1; j <= 1; j++) {
        line(c, 180 + j * 38 - 4, y + 6, 180 + j * 38, y + 1, cream, 2);
        line(c, 180 + j * 38, y + 1, 184 + j * 38, y + 6, cream, 2);
      }
    }
    return;
  }
  if (l.kind === "belt") {
    box(c, 0, y - 20, 360, 40, 0, "#234255");
    for (let x = offset(l, g.clock) - 40; x < 400; x += 40) {
      box(c, x, y - 14, 38, 28, 4, "#306077");
      box(c, x + 2, y - 13, 34, 2, 1, "#71aeae");
      for (const d of [-4, 4]) arrow(c, x + 19 + d, y, dir, "#8dffe0");
    }
    for (let x = 0; x < 360; x += 16)
      for (const d of [-1, 1])
        line(c, x, y + d * 16, x + 7, y + d * 18, "#f7cf65", 3);
    return;
  }
  if (l.kind === "raft") {
    box(c, 0, y - 20, 360, 40, 0, zone.water);
    for (let j = 0; j < 21; j++) {
      const x = (j * 67 + i * 35 + ((t * dir * 14) % 360) + 360) % 360,
        v = y + ((j * 29) % 34) - 17;
      line(c, x, v, x + 7 + (j % 5), v, j % 3 ? "#a1f6ff77" : "#083e7873", 2);
    }
  } else if (l.kind === "train") {
    const warningColor = warning(l, g.clock) ? "#ff5353" : "#fec354";
    box(c, 0, y - 20, 360, 40, 0, "#29223c");
    for (let x = 0; x < 360; x += 13) box(c, x, y - 15, 7, 30, 1, "#8f7369");
    for (const d of [-1, 1]) {
      box(c, 0, y + d * 9 - 2, 360, 4, 0, "#c4cfcd");
      for (let x = 0; x < 360; x += 20)
        line(c, x, y + d * 18, x + 8, y + d * 18, warningColor, 3);
    }
  } else {
    box(c, 0, y - 20, 360, 40, 0, zone.street);
    box(c, 0, y - 20, 360, 3, 0, "#1b27375e");
    for (let x = 0; x < 360; x += 33)
      box(c, x, y - 20, 17, 2, 0, zone.mark + "a0");
    for (let x = 30; x < 360; x += 100) arrow(c, x, y, dir, "#c8ecff3b");
  }
  const base = offset(l, g.clock);
  for (
    let x = base - Math.ceil((base + l.length / 2) / l.spacing) * l.spacing;
    x < 360 + l.length / 2 + 40;
    x += l.spacing
  )
    if (x >= -l.length / 2 - 40)
      vehicle(
        c,
        x,
        y,
        l,
        paints[(i + g.route.id) % paints.length],
        "headlights" in zone && zone.headlights,
      );
  if (l.kind === "train") {
    const stop = warning(l, g.clock);
    for (const x of [10, 350]) {
      box(c, x - 9, y - 15, 18, 30, 5, ink);
      const col = stop ? "#ff4747" : "#6bffad";
      if (stop) halo(c, x, y, 22, "#ff3131ac");
      dot(c, x, y - 6, 5, col);
      arrow(c, x, y + 6, dir, col);
    }
  }
}
export function paintCity(c: Pen, g: Courier, reduced: boolean) {
  const t = reduced ? 0 : g.clock;
  const district = districts[g.route.zone];
  frame(c);
  // Clip traffic at the curb but let the robot and feedback extend into the rim.
  c.save();
  c.beginPath();
  c.roundRect(0, -headroom, W, H + headroom, 8);
  c.clip();
  box(c, 0, -headroom, W, H + headroom, 0, district.edge);
  box(c, 0, -headroom, W, headroom, 0, district.leaves);
  for (let x = 0; x < W; x += cfg.cell / 2) {
    dot(c, x, -headroom + 6, 12, district.edge);
    dot(c, x, -headroom + 2, 10, district.leaves);
    oval(c, x + 3, -headroom + 5, 4, 2, "#ffffff33");
  }
  box(c, 0, -7, W, 6, 0, district.mark);
  for (let x = 0; x < W; x += cfg.cell) box(c, x, -7, 2, 6, 0, district.edge);

  g.lanes.forEach((l, i) => strip(c, g, l, i, t));
  if ("weather" in district) {
    for (let n = 0; n < 27; n++) {
      const snow = district.weather === "snow",
        x = (n * 97 + 22 * Math.sin(n + t * 0.8) + 360) % 360,
        y = (n * 61 + t * (snow ? 19 : 12)) % 408;
      oval(c, x, y, snow ? 1.35 : 2.6, 1.25, snow ? "#ecffffae" : "#ffb0d9db");
    }
  }
  if (g.delivery)
    g.route.stamps.forEach(([row, col], i) => {
      if (!(g.collected & (1 << i))) {
        if (g.hazard(row, xAt(col), g.clock)) c.globalAlpha = 0.36;
        stamp(c, xAt(col), yAt(row), t);
        c.globalAlpha = 1;
      }
    });
  c.restore();
  const hop = g.hop,
    f = hop ? hop.ticks / cfg.hop : 0;
  const x = g.x + ((hop?.x ?? g.x) - g.x) * f,
    y = yAt(g.row + (hop ? hop.row - g.row : 0) * f);
  if (g.delay || (g.over && !g.won)) {
    ring(c, x, y, 18, "#ff706b", 3);
    halo(c, x, y, 40, "#ff4d5688");
  }
  // The mailbox is already a safe-landing marker. Don't cover its envelope.
  const atTarget =
    g.delivery && g.row + 1 === g.goal && g.column === g.route.goal;
  if (!hop && !g.delay && !g.over && g.row < g.goal && !atTarget) {
    const next = g.row + 1;
    const bad = g.unsafeAhead();
    const landingX = g.lanes[next].kind === "park" ? xAt(g.column) : x;
    c.save();
    c.translate(landingX, yAt(next));
    const color = bad ? "#ff685d" : "#9bffb3";
    ring(c, 0, 0, 13, ink, 4);
    ring(c, 0, 0, 13, color, 2.4);
    if (bad) {
      line(c, -4, -4, 4, 4, color, 3);
      line(c, -4, 4, 4, -4, color, 3);
    } else {
      for (const d of [-1, 1]) line(c, d * 5, 3, 0, -3, "#185643", 4);
      for (const d of [-1, 1]) line(c, d * 5, 3, 0, -3, cream, 2);
    }
    c.restore();
  }
  bot(
    c,
    x,
    y,
    reduced ? 0 : Math.sin(f * Math.PI) * 9,
    t,
    !!g.delay || (g.over && !g.won),
    g.suit,
  );
}
