import { W, H, random, clamp } from "../quick/model";
import { rules, sectors, type Play, type Rock } from "./flight";
type Pen = CanvasRenderingContext2D;
const tau = Math.PI * 2;
type Ink = string | CanvasGradient;
function disc(c: Pen, x: number, y: number, r: number, fill: Ink) {
  c.beginPath();
  c.arc(x, y, r, 0, tau);
  c.fillStyle = fill;
  c.fill();
}
function arc(
  c: Pen,
  x: number,
  y: number,
  r: number,
  ink: string,
  w = 1,
  f = 1,
) {
  c.beginPath();
  c.arc(x, y, r, -Math.PI / 2, tau * f - Math.PI / 2);
  c.lineWidth = w;
  c.strokeStyle = ink;
  c.stroke();
}
function line(
  c: Pen,
  x: number,
  y: number,
  u: number,
  v: number,
  ink: Ink,
  w: number,
) {
  c.beginPath();
  c.moveTo(x, y);
  c.lineTo(u, v);
  c.strokeStyle = ink;
  c.lineWidth = w;
  c.stroke();
}
function poly(c: Pen, ink: Ink, ...pts: number[]) {
  c.beginPath();
  for (let i = 0; i < pts.length; i += 2) c.lineTo(pts[i], pts[i + 1]);
  c.closePath();
  c.fillStyle = ink;
  c.fill();
}
function glow(c: Pen, x: number, y: number, r: number, ink: string) {
  const g = c.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, ink);
  g.addColorStop(1, ink.slice(0, 7) + "00");
  disc(c, x, y, r, g);
}
function label(
  c: Pen,
  x: number,
  y: number,
  text: string,
  ink: string,
  size = 12,
) {
  c.textAlign = "center";
  c.font = "800 " + size + "px Inter, sans-serif";
  c.lineWidth = 3;
  c.strokeStyle = "#040b1e";
  c.strokeText(text, x, y);
  c.fillStyle = ink;
  c.fillText(text, x, y);
}
export function sky(c: Pen, sector: number) {
  const palette = sectors[sector],
    rand = random(877 + sector);
  c.fillStyle = "#040919";
  c.fillRect(0, 0, W, H);
  c.save();
  c.translate(165, 172);
  c.rotate(-0.68);
  c.scale(1, 0.42);
  for (let i = 0; i < 70; i++)
    glow(
      c,
      rand() * 570 - 285,
      rand() * 310 - 155,
      38 + rand() * 133,
      palette.sky + "30",
    );
  for (let i = 0; i < 110; i++)
    glow(
      c,
      rand() * 590 - 295,
      rand() * 86 - 43,
      8 + rand() * 52,
      palette.rim + "0e",
    );
  c.restore();
  for (let i = 0; i < 520; i++) {
    const x = rand() * W,
      y = rand() * H;
    if (i % 59 === 0) {
      glow(c, x, y, 8, "#9eeaff90");
      line(c, x - 3, y, x + 3, y, "#bbebff96", 0.6);
      line(c, x, y - 4, x, y + 4, "#bbebff96", 0.6);
    }
    disc(c, x, y, 0.15 + rand() ** 4 * 0.81, i % 3 ? "#c7e8ff73" : "#fff2ddac");
  }
  c.save();
  c.translate(sector % 2 ? 66 : 286, 96);
  c.rotate(sector % 2 ? 0.39 : -0.36);
  const r = 61;
  glow(c, 0, 0, 98, palette.rim + "77");
  const ring = (front: boolean) => {
    for (let i = 0; i < 32; i++) {
      c.beginPath();
      c.ellipse(
        0,
        0,
        82 + i,
        16 + i * 0.18,
        0,
        front ? 0 : Math.PI,
        front ? Math.PI : tau,
      );
      c.strokeStyle =
        palette.rim + (i > 18 && i < 24 ? "10" : i % 3 ? "32" : "60");
      c.lineWidth = 0.65;
      c.stroke();
    }
  };
  ring(false);
  const g = c.createRadialGradient(-35, -48, 1, 0, 0, 72);
  g.addColorStop(0, palette.rim);
  g.addColorStop(0.31, palette.planet);
  g.addColorStop(0.72, "#0d1937");
  g.addColorStop(1, "#060c21");
  disc(c, 0, 0, r, g);
  c.save();
  c.clip();
  for (let i = 0; i < 48; i++) {
    const y = rand() * 122 - 61;
    c.beginPath();
    c.moveTo(-65, y - 12);
    c.bezierCurveTo(-22, y + 4, 40, y + 10, 65, y - 10);
    c.strokeStyle = i % 2 ? "#0a142931" : "#fff0d513";
    c.lineWidth = rand() * 4;
    c.stroke();
  }
  c.restore();
  arc(c, 0, 0, r, palette.rim + "55", 1.2);
  ring(true);
  c.restore();
  c.fillStyle = "#040b214e";
  c.fillRect(0, 0, W, H);
}
function asteroid(c: Pen, r: Rock, t: number) {
  const hot = r.kind === "core",
    ice = r.kind === "comet",
    rim = hot ? "#ffbd60" : ice ? "#a5ffff" : "#cbddff";
  if (ice) {
    const g = c.createLinearGradient(
      r.x,
      r.y,
      r.x - r.vx * 0.53,
      r.y - r.vy * 0.53,
    );
    g.addColorStop(0, "#76faffb8");
    g.addColorStop(1, "#00bfff00");
    line(c, r.x, r.y, r.x - r.vx * 0.53, r.y - r.vy * 0.53, g, 12);
  }
  c.save();
  c.translate(r.x, r.y);
  c.scale(r.r, r.r);
  c.rotate(r.id + t * (r.id % 2 ? 1 : -1) * 0.34);
  const rand = random(r.id),
    n = 9;
  const coords: number[] = [];
  for (let i = 0; i < n; i++) {
    const a = (tau * (i + rand() * 0.33)) / n,
      d = 0.88 + rand() * 0.18;
    coords.push(Math.cos(a) * d, Math.sin(a) * d);
  }
  poly(c, "#1e263f", ...coords);
  c.lineWidth = 0.08;
  c.strokeStyle = "#02091c";
  c.stroke();
  const faces = hot
    ? ["#6a362d", "#ac5933", "#70373a", "#d0773b"]
    : ice
      ? ["#3675a3", "#41a6bf", "#1f5477", "#9bddea"]
      : ["#465578", "#7e92af", "#374564", "#96adc7"];
  for (let i = 0; i < n; i++) {
    const j = i * 2,
      k = (j + 2) % (2 * n);
    poly(
      c,
      faces[(i + r.id) % 4],
      coords[j],
      coords[j + 1],
      coords[k],
      coords[k + 1],
      0.22,
      -0.06,
    );
  }
  poly(
    c,
    hot ? "#8b4936" : ice ? "#48a8c1" : "#5b7093",
    ...coords.map((v, i) => v * 0.73 + (i % 2 ? -0.09 : 0.08)),
  );
  poly(c, r.flash ? "#fff5cb" : rim + "25", ...coords);
  c.strokeStyle = rim;
  c.lineWidth = 0.048;
  c.stroke();
  if (!hot && r.id % 3 === 0)
    poly(
      c,
      "#273854",
      -0.84,
      -0.25,
      -0.22,
      -0.18,
      -0.05,
      0.25,
      0.38,
      0.6,
      -0.13,
      0.29,
      -0.24,
      -0.09,
    );
  if (hot) {
    const lit = r.hp > 1 ? "#ffbb36" : "#fff3a2";
    poly(
      c,
      lit,
      -0.82,
      -0.39,
      -0.16,
      -0.33,
      0.14,
      -0.82,
      0.09,
      -0.19,
      0.78,
      0.17,
      0.22,
      0.18,
      -0.12,
      0.73,
      -0.15,
      0.12,
    );
    disc(c, 0, 0, 0.21, "#fff4a1");
  } else
    for (let i = 0; i < 3; i++) {
      const x = (i === 0 ? -0.19 : 0.39) + (rand() - 0.5) * 0.26,
        y = (i === 0 ? 0.16 : i === 1 ? -0.38 : 0.35) + (rand() - 0.5) * 0.21,
        s = i === 0 ? 0.21 + rand() * 0.11 : 0.09 + rand() * 0.085;
      disc(c, x, y + 0.045, s, rim + "9a");
      disc(c, x, y, s, "#263653");
      disc(c, x + 0.036, y + 0.046, s * 0.77, ice ? "#3297bc" : "#41516f");
    }
  c.restore();
}
export function ship(
  c: Pen,
  x: number,
  y: number,
  a: number,
  t: number,
  rapid: boolean,
) {
  c.save();
  c.translate(x, y);
  c.rotate(a);
  const fire = rapid ? "#ff983d" : "#32ceff";
  glow(c, -13, 0, 21, fire + "aa");
  for (const s of [-1, 1]) {
    c.save();
    c.scale(1, s);
    poly(c, fire, -8, 1, -22 - Math.sin(t * 29) * 4, 3, -9, 5);
    poly(c, "#fff9d9", -9, 1, -17, 3, -8, 4);
    poly(c, "#06142f", 19, 0, -13, 15, -10, 1);
    poly(c, "#ff6c32", 6, 4, -12, 13, -9, 5, -3, 2);
    poly(c, "#ffc570", 6, 4, -12, 13, -5, 8);
    poly(c, "#a9cce5", 17, 0, -11, 7, -7, 0);
    poly(c, "#fff", 17, 0, -5, 4, -3, 0);
    poly(c, "#102945", 8, 0, 0, 3, -5, 2, -6, 0);
    poly(c, "#51d7ff", 6, 0, 0, 1.8, -4, 0);
    c.restore();
  }
  c.restore();
}
export function paintFlight(c: Pen, p: Play) {
  const t = p.reduced ? 0 : p.time;
  for (let i = 0; i < 34; i++)
    disc(
      c,
      (i * 59.7) % W,
      (i * 109 + t * (3 + (i % 6))) % H,
      0.64,
      "#e4efff88",
    );
  const m = p.impact;
  if (m.remaining > 0) {
    const k = m.remaining / rules.warning;
    disc(c, m.x, m.y, rules.strike, "#ff304242");
    arc(c, m.x, m.y, rules.strike, "#ff6372", 2);
    arc(c, m.x, m.y, k * rules.strike, "#ffe0c8", 1.5);
    for (let i = 0; i < 4; i++) {
      const a = (i * tau) / 4,
        x = Math.cos(a),
        y = Math.sin(a);
      line(
        c,
        m.x + x * 38,
        m.y + y * 38,
        m.x + x * 52,
        m.y + y * 52,
        "#fff2e3",
        2,
      );
    }
  }
  for (const g of p.loot) {
    const { x, y, kind } = g;
    const ink =
      kind === "gem" ? "#54ffed" : kind === "repair" ? "#ff7388" : "#ffcc47";
    glow(c, x, y, kind === "gem" ? 19 : 29, ink + "80");
    if (kind === "gem") {
      const w = 5 + Math.sin(t * 5);
      poly(c, ink, x, y - 9, x + w, y, x, y + 9, x - w, y);
      poly(c, "#fff", x, y - 9, x, y, x - w, y);
      poly(c, "#0396ba", x, y, x + w, y, x, y + 9);
    } else {
      disc(c, x, y, 16, "#07182c");
      arc(c, x, y, 16, ink, 2, Math.min(1, g.life / rules.intermission));
      label(c, x, y + 6, kind === "repair" ? "+" : "»", ink, 20);
      label(
        c,
        x,
        y + 33,
        kind === "repair" ? p.t("REPAIR", "REPARAR") : p.t("RAPID", "RÁFAGA"),
        "#ffffff",
        11,
      );
    }
  }
  for (const r of p.rocks) asteroid(c, r, t);
  for (const b of p.bolts) {
    line(
      c,
      b.x,
      b.y,
      b.x - b.vx * 0.03,
      b.y - b.vy * 0.03,
      p.rapid ? "#ffb340" : "#4dffff",
      3,
    );
    disc(c, b.x, b.y, 2.5, "#fff");
  }
  const { x, y } = p;
  if (p.guard || p.safe) {
    const ink = p.guard ? "#56ffec" : "#ffae91";
    disc(c, x, y, 23, ink + "30");
    arc(c, x, y, 23, ink, 1.7);
    if (p.guard && !p.reduced)
      arc(
        c,
        x,
        y,
        23 + (1 - p.guard / rules.guard) * 53,
        "#80fff4ac",
        (2 * p.guard) / rules.guard,
      );
  }
  if (!p.over) ship(c, x, y, p.angle, t, p.rapid > 0);
  for (const b of p.bursts) {
    const k = b.age / 0.58;
    c.globalAlpha = 1 - k * k;
    if (!p.reduced) {
      const d = (b.value ? 25 : 46) * Math.sqrt(k);
      arc(c, b.x, b.y, d, b.color, 1.3 * (1 - k));
      for (let i = 0; i < 8; i++) {
        const a = i * 2.4 + b.x,
          dx = Math.cos(a) * d,
          dy = Math.sin(a) * d;
        line(
          c,
          b.x + dx,
          b.y + dy,
          b.x + 0.67 * dx,
          b.y + 0.67 * dy,
          i % 2 ? b.color : "#fff3d9",
          2 * (1 - k),
        );
      }
    }
    if (b.value)
      label(
        c,
        clamp(b.x, 24, W - 24),
        clamp(b.y - 12 - (p.reduced ? 0 : k * 21), 15, H - 8),
        "+" + b.value,
        b.color,
      );
    c.globalAlpha = 1;
  }
  if (m.remaining > 0)
    label(
      c,
      clamp(m.x, 31, W - 31),
      m.y > 72 ? m.y - 55 : m.y + 65,
      "! " + m.remaining.toFixed(1),
      "#ffafb2",
      14,
    );
  if (p.breakTime)
    label(c, 180, 197, p.t("WAVE ", "OLEADA ") + p.wave + "  ✓", "#dcfff9", 18);
}
