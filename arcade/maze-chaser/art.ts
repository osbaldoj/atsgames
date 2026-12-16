import { N, cells, column, row, chapter, Play, awake } from "./maze";
import { random, dx, dy } from "../quick/model";
type C = CanvasRenderingContext2D;
const palettes = [
  [
    "#0a1a25",
    "#14414c",
    "#215061",
    "#286279",
    "#649188",
    "#a1e07a",
    "#388873",
    "#ffe681",
  ],
  [
    "#171733",
    "#29306c",
    "#333c76",
    "#4b4e9c",
    "#838ac8",
    "#89ebff",
    "#5481be",
    "#ffb6ef",
  ],
  [
    "#281424",
    "#512641",
    "#6a3747",
    "#995054",
    "#d48a68",
    "#ffc453",
    "#c75746",
    "#fff2a6",
  ],
];
const tile = 72,
  size = N * tile,
  tau = Math.PI * 2;
const x = (p: number) => (column(p) + 0.5) * tile,
  y = (p: number) => (row(p) + 0.5) * tile;
function pill(
  c: C,
  l: number,
  t: number,
  w: number,
  h: number,
  r: number,
  color: string | CanvasGradient,
) {
  c.fillStyle = color;
  c.beginPath();
  c.roundRect(l, t, w, h, r);
  c.fill();
}
function oval(
  c: C,
  l: number,
  t: number,
  w: number,
  h: number,
  color: string | CanvasGradient,
) {
  c.fillStyle = color;
  c.beginPath();
  c.ellipse(l, t, w, h, 0, 0, tau);
  c.fill();
}
function glow(c: C, l: number, t: number, r: number, color: string) {
  const g = c.createRadialGradient(l, t, 0, l, t, r);
  g.addColorStop(0, color);
  g.addColorStop(1, color.slice(0, 7) + "00");
  oval(c, l, t, r, r, g);
}
const paths = new Map<string, Path2D>();
function shape(c: C, color: string, data: string, outline = "", line = 2) {
  if (!paths.has(data)) paths.set(data, new Path2D(data));
  const p = paths.get(data)!;
  if (outline) {
    c.strokeStyle = outline;
    c.lineJoin = "round";
    c.lineWidth = line;
    c.stroke(p);
  }
  c.fillStyle = color;
  c.fill(p);
}
export function star(c: C, l: number, t: number, r: number, col = "#fffddb") {
  c.save();
  c.translate(l, t);
  c.scale(r, r);
  shape(
    c,
    col,
    "M0 -1Q.13 -.14 .88 0Q.12 .13 0 1Q-.12 .13 -.88 0Q-.12 -.14 0 -1",
  );
  c.restore();
}
export function crystal(c: C, t: number) {
  glow(c, 0, 0, 38, "#ffb61470");
  shape(c, "#ffab22", "M0 -23L16 -5L0 22L-16 -5Z", "#642d1f", 5);
  shape(c, "#fff592", "M0 -23L16 -5H-16Z");
  shape(c, "#ed641a", "M16 -5L0 22L6 -5Z");
  shape(c, "#ffe555", "M0 -23L6 -5L0 22L-7 -5Z");
  shape(c, "#ffffef", "M0 -23L-7 -5H-16Z");
  star(c, 10, -13, 5 + 3 * Math.cos(t * 4));
}
export function fox(c: C, t: number) {
  const ink = "#152237";
  c.save();
  c.translate(-13, 10);
  c.rotate(0.14 * Math.sin(4 * t));
  shape(c, "#ff863a", "M5 9Q-21 13 -21 -16Q-14 -9 -7 -10Q4 -8 5 9Z", ink, 4);
  shape(
    c,
    "#fff9e7",
    "M-21 -16Q-16 -10 -8 -10L-13 -6L-10 -2L-17 -3Q-21 -9 -21 -16",
  );
  c.restore();
  for (const sign of [-1, 1]) oval(c, sign * 10, 21, 6, 6, ink);
  oval(c, 1, 14, 15, 11, "#cbdbec");
  shape(
    c,
    "#e94e24",
    "M-15 10Q-24 6 -33 13L-26 16L-29 21L-9 13Z",
    "#542843",
    3,
  );
  pill(c, -17, 8, 37, 11, 5, "#f36527");
  pill(c, -17, 9, 36, 5, 3, "#ffc135");
  shape(
    c,
    "#fffbeb",
    "M-20 -9Q-25 -25 -20 -31L-6 -20Q0 -22 8 -20L23 -31Q26 -22 22 -9L27 2L22 2L25 7Q1 22 -23 7L-20 2L-25 1Z",
    ink,
    4,
  );
  shape(c, "#ff9b74", "M-19 -25L-10 -18L-18 -14ZM20 -25L19 -14L12 -18Z");
  shape(c, "#d6e2f8", "M-23 6Q-2 13 24 5Q1 22 -23 6");
  for (const s of [-1, 1]) {
    oval(c, s * 15 + 1, 2, 4, 2, "#ffb6a1");
    oval(c, s * 10 + 2, -5, 3.5, t % 4 > 3.86 ? 1 : 6, ink);
    if (t % 4 < 3.86) oval(c, s * 10 + 3, -8, 1.4, 1.6, "#ffffff");
  }
  shape(c, ink, "M0 1Q3 -1 6 1L3 5Z");
  shape(c, "#ffbb39", "M1 -19L5 -14L1 -10L-3 -14Z");
}
export function bat(c: C, t: number, ice = false) {
  const ink = "#190f2c",
    rim = ice ? "#73edff" : "#ff577d";
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    c.translate(15, 1);
    c.rotate(0.35 * Math.sin(7 * t));
    shape(
      c,
      "#622555",
      "M-6 1Q1 -15 19 -15Q14 -8 21 3Q9 1 10 10Q5 5 -5 13Z",
      ink,
      4,
    );
    shape(c, rim, "M-5 2Q3 -16 19 -15L15 -10Q6 -11 -5 2");
    c.restore();
  }
  shape(
    c,
    "#48204f",
    "M-20 -4L-22 -26L-9 -15Q0 -19 9 -15L22 -26L20 -4Q30 15 0 23Q-30 15 -20 -4Z",
    rim,
    3,
  );
  oval(c, 0, 4, 20, 15, ink);
  for (const s of [-1, 1]) {
    c.save();
    c.scale(s, 1);
    shape(c, rim, "M3 2L17 -5Q17 11 4 7Z");
    shape(c, "#fff4aa", "M6 3L13 0L11 5Z");
    shape(c, "#fff", "M3 12H8L6 17Z");
    c.restore();
  }
  if (ice) {
    pill(c, -25, -25, 50, 50, 10, "#75ebff73");
    star(c, -18, -18, 11);
  }
}
function terrain(run: Play, ratio: number) {
  const surface = document.createElement("canvas");
  surface.width = surface.height = Math.round(size * ratio);
  const c = surface.getContext("2d")!,
    rng = random(run.seed),
    a = palettes[chapter(run.level, run.seed)];
  c.scale(surface.width / size, surface.width / size);
  pill(c, 0, 0, size, size, 16, a[0]);
  for (let p = 0; p < cells; p++) {
    c.save();
    c.translate(x(p), y(p));
    pill(c, -35, -35, 70, 70, 7, rng() < 0.5 ? "#98eeff0a" : "#98eeff11");
    if (run.board.walls.has(p)) {
      pill(c, -34, -25, 68, 63, 11, "#050f1bac");
      pill(c, -34, -31, 68, 63, 10, a[2]);
      pill(c, -34, -35, 68, 58, 10, a[4]);
      pill(c, -34, -30, 68, 55, 9, a[3]);
      pill(c, -27, -23, 54, 43, 6, a[2]);
      pill(c, -25, -20, 50, 39, 5, a[3]);
      if (rng() < 0.42) {
        shape(c, a[2], "M-3 -34L-11 -18L1 -10L-4 4L6 -12L-6 -19Z");
      } else {
        shape(c, a[2], "M0 -16L15 0L0 14L-15 0Z");
        shape(c, a[4], "M0 -10L7 0L0 7L-7 0Z");
      }
      c.scale(rng() < 0.5 ? -1 : 1, 1);
      for (let j = 0; j < 6; j++) {
        const l = -25 + rng() * 25,
          h = -28 + 12 * rng();
        oval(c, l, h, 9, 6, a[6]);
        oval(c, l, h - 4, 7, 4, a[5]);
      }
      if (rng() < 0.42)
        for (let j = 0; j < 3; j++)
          oval(c, -26 + 8 * j, -24 - rng() * 7, 3, 3, a[7]);
    } else {
      oval(c, 0, 0, 2.4, 2.4, "#c8f1ff36");
      for (let j = 0; j < 4; j++)
        oval(c, rng() * 56 - 28, rng() * 56 - 28, 2, 1, "#93dbfe16");
    }
    c.restore();
  }
  return surface;
}
// Keep static scenery out of the animation loop.
function skyline(w: number, h: number, world: number, top: number) {
  const sky = document.createElement("canvas");
  sky.width = w;
  sky.height = h;
  const c = sky.getContext("2d")!,
    a = palettes[world];
  c.fillStyle = a[0];
  c.fillRect(0, 0, w, h);
  glow(c, w / 2, top, Math.max(h, w) * 0.85, a[1]);
  const rng = random(427 + world);
  const r = Math.min(w * 0.057, h * 0.034);
  if (h > w && top > r * 7.6) {
    const cy = top * 0.43;
    glow(c, w * 0.5, cy, 5 * r, a[5] + "60");
    oval(c, w * 0.5, cy, r, r, "#fff4c7");
    oval(c, w * 0.5 + r * 0.42, cy - r * 0.26, r * 0.95, r * 0.95, a[1]);
    for (let i = 0; i < 38; i++) {
      const x = rng() * w,
        y = rng() * top * 0.62;
      star(c, x, y, 1 + rng() * 4, "#ffe997ab");
    }
  }
  for (let layer = 0; layer < 3; layer++) {
    const bottom = h * (0.99 + layer * 0.02);
    for (let i = 0; i < 32; i++) {
      const at = (w * i) / 31;
      const tall =
        r *
        (1 +
          Math.pow(Math.abs(0.5 - i / 31) * 2, 2) * 3 +
          rng() * 1.8 -
          layer * 0.7);
      c.save();
      c.translate(at, bottom);
      c.scale(r * 0.65, tall / 3);
      shape(
        c,
        [a[1], a[0], "#060e1c"][layer],
        "M-1 0L-.45 -1H-.8L-.35 -2H-.55L0 -3L.55 -2H.35L.8 -1H.45L1 0Z",
      );
      c.restore();
    }
  }
  return sky;
}
type Effect = ReturnType<Play["key"]>;
export function painter(
  canvas: HTMLCanvasElement,
  well: HTMLElement,
  reduced: boolean,
) {
  const c = canvas.getContext("2d")!;
  let floor: HTMLCanvasElement,
    sky: HTMLCanvasElement,
    scale = 1,
    left = 0,
    top = 0,
    age = 1,
    time = 0,
    face = 1,
    effect: Effect,
    from: Play["pos"],
    toward = 0;
  let hints: ReturnType<Play["preview"]>[] = [];
  function refresh(run: Play) {
    hints = dx.map((_, i) => run.preview(i));
  }
  return {
    fit(run: Play, dpr: number) {
      const b = well.getBoundingClientRect(),
        view = canvas.getBoundingClientRect();
      canvas.width = view.width * dpr;
      canvas.height = view.height * dpr;
      left = b.left * dpr;
      top = b.top * dpr;
      scale = (b.width * dpr) / size;
      sky = skyline(
        canvas.width,
        canvas.height,
        chapter(run.level, run.seed),
        top,
      );
      floor = terrain(run, Math.max(1, scale));
      refresh(run);
    },
    start() {
      effect = undefined;
      age = 1;
      face = 1;
    },
    action(run: Play, old: Play["pos"], d: number, kind: Effect) {
      age = 0;
      effect = kind;
      from = old;
      toward = d;
      refresh(run);
      if (dx[d]) face = dx[d];
    },
    draw(run: Play, dt: number) {
      age += dt;
      time += reduced ? 0 : dt;
      const a = palettes[chapter(run.level, run.seed)],
        w = canvas.width,
        h = canvas.height;
      c.setTransform(1, 0, 0, 1, 0, 0);
      c.drawImage(sky, 0, 0);
      for (let i = 0; i < 42; i++) {
        const l = ((i * 0.618) % 1) * w,
          v = ((((i * 0.31 + 1 - time * 0.013) % 1) + 1) % 1) * h;
        star(c, l, v, 2 + 1.4 * Math.cos(i + time), a[5] + "92");
      }
      c.setTransform(scale, 0, 0, scale, left, top);
      pill(c, -9, -8, size + 18, size + 22, 23, "#060f1c");
      pill(c, -6, -6, size + 12, size + 12, 21, a[4]);
      pill(c, -4, -4, size + 8, size + 8, 20, a[2]);
      c.drawImage(floor, 0, 0, size, size);
      const { at, hunters, ice } = run.pos;
      for (const p of run.board.gates) {
        c.save();
        c.translate(x(p), y(p));
        glow(c, 0, 0, 35, "#61faff99");
        c.rotate(time * 2);
        for (let j = 0; j < 3; j++) {
          c.rotate(tau / 3);
          c.strokeStyle = "#82ffff";
          c.lineWidth = 5;
          c.beginPath();
          c.arc(0, 0, 22, 0, 1.7);
          c.stroke();
          star(c, 22, 0, 6);
        }
        c.restore();
      }
      for (const p of run.gems) {
        c.save();
        c.translate(x(p), y(p));
        oval(c, 0, 22, 13, 4, "#040a1b82");
        c.translate(0, Math.sin(time * 3 + p) * 3);
        crystal(c, time + p);
        c.restore();
      }
      if (!run.over)
        hints.forEach((s, d) => {
          if (!s) return;
          c.save();
          c.translate(x(at) + dx[d] * 39, y(at) + dy[d] * 39);
          c.rotate((d * tau) / 4);
          if (s.caught)
            shape(
              c,
              "#ff5577",
              "M-8 -5L-5 -8L0 -3L5 -8L8 -5L3 0L8 5L5 8L0 3L-5 8L-8 5L-3 0Z",
              "#34162b",
              4,
            );
          else shape(c, "#abffe3", "M-4 -8L5 0L-4 8Z", "#07314a", 3);
          c.restore();
        });
      const instant = reduced || !effect,
        blend = instant ? 1 : Math.min(1, age / 0.15);
      const hop = (p: number, prev = p, f = blend) => {
        const warp =
          Math.abs(column(p) - column(prev)) + Math.abs(row(p) - row(prev)) > 1;
        c.save();
        c.translate(
          x(p) + (warp ? 0 : (x(prev) - x(p)) * (1 - f)),
          y(p) + (warp ? 0 : (y(prev) - y(p)) * (1 - f)),
        );
        oval(c, 0, 24, 21, 6, "#04081797");
        if (!reduced) c.translate(0, -6 * Math.sin(f * Math.PI));
        if (warp) c.scale(f, f);
      };
      hop(at, from?.at);
      if (effect === "blocked" && blend < 1)
        c.translate(
          10 * dx[toward] * Math.sin(blend * 3.14),
          10 * dy[toward] * Math.sin(blend * 3.14),
        );
      glow(c, 0, 0, 47, "#61ffbb66");
      c.scale(face, 1);
      fox(c, time);
      c.restore();
      hunters.forEach((p, i) => {
        const moving = awake(run.board, run.pos, i);
        hop(
          p,
          from?.hunters[i],
          instant ? 1 : Math.min(1, Math.max(0, (age - 0.065) / 0.15)),
        );
        glow(c, 0, 0, 48, ice ? "#70e9ff66" : "#ff325966");
        c.translate(0, Math.sin(time * 4 + i) * 3);
        if (hunters.length > 1 && hunters[0] === hunters[1]) {
          c.translate(i ? 15 : -15, i ? 10 : -10);
          c.scale(0.64, 0.64);
        }
        bat(c, time + i, !!ice);
        if (run.gems.has(p)) {
          c.save();
          c.translate(-18, 17);
          c.scale(0.59, 0.59);
          crystal(c, time);
          c.restore();
        }
        if (!run.over) {
          pill(c, 9, -34, 24, 23, 8, moving ? "#d0244c" : "#256998");
          c.fillStyle = "white";
          c.font = "bold 20px sans-serif";
          c.textAlign = "center";
          c.fillText(ice ? String(ice) : moving ? "!" : "Ⅱ", 21, -15);
        }
        c.restore();
      });
      if (effect && effect !== "step" && age < 0.65 && !reduced) {
        const color =
          effect === "lost" || effect === "blocked"
            ? "#ff607c"
            : ice || effect === "gate"
              ? "#72faff"
              : "#ffda63";
        const f = age / 0.65;
        c.globalAlpha = 1 - f;
        for (let i = 0; i < 16; i++) {
          const r =
            22 +
            Math.sqrt(f) *
              (effect === "freeze" ? size : effect === "blocked" ? 18 : 68) *
              (1 + (i % 3) * 0.2);
          star(
            c,
            x(at) + r * Math.sin(i * 2.4),
            y(at) + r * Math.cos(i * 2.4),
            8 - f * 5,
            color,
          );
        }
        c.globalAlpha = 1;
      }
    },
  };
}
