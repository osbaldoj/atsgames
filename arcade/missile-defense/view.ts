import { box, dot, ring, line, label, halo, tau, type Pen } from "../quick/art";
import { W, H, clamp } from "../quick/model";
import {
  cityX,
  choices,
  opening,
  prompt,
  rules as r,
  tint,
  size,
  waves,
} from "./balance";
import { extent, type Defense } from "./rules";
import { colony } from "./sky";

const mint = "#60f9da",
  gold = "#ffe18c";
function aim(c: Pen, x: number, y: number, r: number, color: string) {
  c.strokeStyle = color;
  c.lineWidth = 2.4;
  for (let j = 0; j < 4; j++) {
    c.beginPath();
    c.arc(x, y, r, (j * tau) / 4 + 0.24, ((j + 1) * tau) / 4 - 0.24);
    c.stroke();
  }
  dot(c, x, y, 2.5, color);
}
export function plasma(c: Pen, b: Defense["drops"][number], reduced: boolean) {
  const { x, y, vx, vy, kind } = b;
  const color = tint[kind],
    s = size[kind];
  c.save();
  c.translate(x, y);
  halo(c, 0, 0, s * 2.6, color + "69");
  if (kind === "star") {
    ring(c, 0, 0, 16, color, 1.6);
    c.beginPath();
    for (let i = 0; i < 10; i++) {
      const a = (i * tau) / 10 - Math.PI / 2,
        r = i % 2 ? 6 : 13;
      c.lineTo(Math.cos(a) * r, Math.sin(a) * r);
    }
    c.closePath();
    c.fillStyle = color;
    c.fill();
    dot(c, 0, 0, 3, "#fffadc");
  } else if (kind === "ice") {
    box(c, -13, -13, 26, 26, 7, "#126994");
    ring(c, 0, 0, 16, color, 1);
    for (let i = 0; i < 6; i++) {
      line(c, 0, 0, 0, -10, "#c1ffff", 2);
      line(c, -3, -6, 0, -4, "#c1ffff", 1.6);
      line(c, 3, -6, 0, -4, "#c1ffff", 1.6);
      c.rotate(tau / 6);
    }
  } else {
    c.rotate(-Math.atan2(vx, vy));
    if (!reduced) {
      const g = c.createLinearGradient(0, 0, 0, -54);
      g.addColorStop(0, color);
      g.addColorStop(1, color + "00");
      c.beginPath();
      c.moveTo(-s, 0);
      c.lineTo(0, -54);
      c.lineTo(s, 0);
      c.fillStyle = g;
      c.fill();
    }
    dot(c, 0, 0, s, "#241832");
    dot(c, 0, 0, s - 1, color);
    if (kind === "twin") {
      ring(c, 0, 0, 16, color, 1.4);
      for (const u of [-5, 5]) dot(c, u, 0, 3.7, "#fff");
    } else {
      dot(c, 0, 0, s * 0.66, "#ffd885");
      dot(c, 0, 1, s * 0.4, "#fffceb");
    }
  }
  c.restore();
}
function meters(c: Pen, p: Defense) {
  box(c, 0, 0, W, 33, 0, "#070e22ed");
  label(c, 41, 17, p.t("Shield", "Escudo"), 13, mint);
  for (let j = 0; j < r.capacity; j++) {
    const x = 77 + j * 32,
      f = clamp(p.energy - j, 0, 1);
    box(c, x, 12, 28, 10, 3, "#2e3d60");
    if (f) box(c, x, 12, 28 * f, 10, 3, f === 1 ? mint : "#7cabcd");
  }
  if (p.energy < 1) {
    label(
      c,
      262,
      17,
      p.t("Charging", "Recarga") +
        " · " +
        (Math.ceil((10 * (1 - p.energy)) / p.rate) / 10).toFixed(1) +
        " s",
      14,
      p.empty ? "#ff956a" : gold,
    );
  } else if (p.starTime)
    label(
      c,
      262,
      17,
      p.repaired >= 0
        ? p.t("City +1", "Ciudad +1")
        : p.t("Full charge", "Carga completa"),
      14,
      gold,
    );
  else if (p.chill)
    label(
      c,
      262,
      17,
      p.t("Slow ", "Freno ") + Math.ceil(p.chill) + " s",
      15,
      tint.ice,
    );
  else if (p.comboTime)
    label(c, 262, 17, p.t("Chain", "Cadena") + " ×" + p.combo, 15, gold);
  else {
    label(
      c,
      272,
      13,
      p.t("Groups ", "Grupos ") + p.beat + "/" + p.wave.groups.length,
      12,
      "#bed8ff",
    );
    const width = 139 / p.wave.groups.length;
    for (let j = 0; j < p.wave.groups.length; j++)
      box(
        c,
        200 + j * width,
        23,
        width - 2,
        4,
        2,
        j < p.beat ? "#9ebfff" : "#36466c",
      );
  }
}
function upgrades(c: Pen, p: Defense) {
  const t = p.t;
  box(c, 0, 0, W, 316, 0, "#060e20ee");
  label(
    c,
    180,
    25,
    t("Wave ", "Oleada ") +
      p.round +
      "/" +
      waves.length +
      t(" complete", " superada"),
    21,
    mint,
  );
  label(
    c,
    180,
    52,
    t("Cities ", "Ciudades ") +
      p.alive +
      "/" +
      r.cities +
      "   +" +
      p.bonus +
      "    ·    " +
      t("Best chain ", "Mejor cadena ") +
      p.bestChain,
    14,
    gold,
  );
  label(c, 180, 79, t("Choose your upgrade", "Elige una mejora"), 16);
  p.rewards.forEach(({ title, desc, icon }, i) => {
    const y = choices.top + i * choices.stride,
      selected = p.choice === i;
    const { x, width, height } = choices;
    box(c, x, y, width, height, 11, selected ? mint : "#3a5171");
    box(
      c,
      x + 1.6,
      y + 1.6,
      width - 3.2,
      height - 3.2,
      10,
      selected ? "#133650" : "#111e35",
    );
    label(c, x + 27, y + 34, icon, 28, mint);
    label(c, x + width / 2 + 10, y + 23, title, 17);
    label(c, x + width / 2 + 10, y + 46, desc, 13, "#c7e3fc");
  });
}
export function draw(
  c: Pen,
  p: Defense,
  sky: HTMLCanvasElement,
  reduced: boolean,
) {
  c.drawImage(sky, 0, 0, W, H);
  if (!reduced && p.active) {
    for (let i = 0; i < 14; i++) {
      const x = (53 * i + p.time * ((i % 3) + 1) * 2) % W;
      dot(c, x, 61 + i * 17, 1, "#abf8ff8a");
    }
  }
  p.cities.forEach((hp, i) => colony(c, cityX(i), i, hp, p.damage[i]));
  if (p.starTime > 0 && p.repaired >= 0)
    label(c, cityX(p.repaired), 306, "+1", 18, gold);
  if (p.transition) {
    box(c, 40, 136, 280, 113, 16, "#07142eef");
    label(c, 180, 169, p.progress, 24, mint);
    label(
      c,
      180,
      202,
      p.t("Cities ", "Ciudades ") + p.alive + " · +" + p.bonus,
      16,
      gold,
    );
    label(c, 180, 226, p.t("Shields ready", "Escudos listos"), 14);
    return;
  }
  if (p.phase === "choice" && p.delay <= 0) {
    upgrades(c, p);
    return;
  }
  if (p.chill) box(c, 0, 0, W, r.floor, 0, "#48deff19");
  for (const f of p.fields) {
    const radius = extent(f);
    c.globalAlpha = Math.min(1, (f.duration - f.age) * 5);
    const color = f.echo ? "#ffe097" : mint;
    dot(c, f.x, f.y, radius, color + "29");
    ring(c, f.x, f.y, radius, color, f.echo ? 1.6 : 2.5);
    if (!f.echo) {
      ring(c, f.x, f.y, radius * 0.87, "#93fff48a", 1);
      for (let i = 0; i < 8; i++) {
        const a = (tau * i) / 8 + (reduced ? 0 : f.age);
        dot(
          c,
          f.x + Math.cos(a) * radius,
          f.y + Math.sin(a) * radius,
          2.6,
          "#efffff",
        );
      }
    }
    c.globalAlpha = 1;
  }
  for (const b of p.drops) plasma(c, b, reduced);
  meters(c, p);
  if (p.phase === "ready") {
    const { x, y } = opening;
    if (!p.keyboard) {
      aim(c, x, y, 48, mint);
      line(c, x, y + 52, x, y + 68, mint);
      box(c, prompt.x, prompt.y, prompt.width, prompt.height, 18, mint);
      label(c, x, y + 85, p.t("Tap here", "Toca aquí"), 17, "#051e2e");
    }
    label(
      c,
      180,
      274,
      p.t("One shield can catch both", "Atrapa las dos esferas con un escudo"),
      15,
    );
  }
  if (p.keyboard) aim(c, p.cursor.x, p.cursor.y, 16, "#fff");
}
