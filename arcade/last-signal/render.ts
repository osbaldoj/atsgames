import { box, dot, halo, label, line, ring, tau, type Pen } from "../quick/art";
import { random, W, H } from "../quick/model";
import { center, grid } from "./optics";
import { chapters, span } from "./chapters";
import type { Part } from "./optics";
import type { Play } from "./game";

const cyan = "#52f6eb",
  gold = "#ffca55",
  white = "#f4ffff";
const hues = [cyan, "#ff566b", "#47aaff", "#d591ff"];
const marks = ["", "▲", "■", "◆"];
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
function plate(c: Pen, theme: number, n: number) {
  const accent = chapters[theme][4],
    round = theme + 1;
  c.fillStyle = wash(c, 0, H, "#0e1936", "#070d22");
  c.fillRect(0, 0, W, H);
  const rng = random(round * 971);
  for (let j = 0; j < 175; j++)
    dot(c, rng() * W, rng() * H, 0.2 + rng() * 0.7, "#d5f6ff89");
  halo(c, 250, 45, 136, accent + "ad");
  const origin = 254 + ((theme % 3) - 1) * 12;
  if ([0, 4, 6, 11].includes(theme)) {
    const r = theme === 0 ? 175 : theme === 4 ? 108 : 36;
    dot(c, origin, 18 + r, r, wash(c, 17, 45, accent, "#151c3c"));
    for (let i = 0; i <= theme / 2; i++)
      ring(c, origin, 18 + r, r + 3 * i, i ? accent + "91" : "#d6ffffc4", 1.2);
  } else if ([1, 5, 10].includes(theme)) {
    for (let i = 0; i < 15; i++) {
      const x = 210 + i * 10,
        y = 5 + rng() * 32;
      c.fillStyle = wash(c, y, 38, accent + "c0", "#1b3056");
      c.beginPath();
      c.moveTo(x - 13, 45);
      c.lineTo(x, y);
      c.lineTo(x + 9, 45);
      c.fill();
      line(c, x, y, x + 2, 42, "#f3f8ff88");
    }
  } else if ([2, 3, 9].includes(theme)) {
    for (let i = 0; i < (theme === 3 ? 3 : 2); i++) {
      const x = 232 + i * (theme === 3 ? 42 : 74);
      halo(c, x, 29, 31, accent);
      ring(c, x, 29, 17, accent, 2);
      ring(c, x, 29, 12, white);
      dot(c, x, 29, 6, accent);
      line(c, x, 29, 336, 29, accent);
    }
  } else {
    for (let i = 0; i < 7; i++) {
      const x = 207 + i * 19,
        y = 6 + rng() * 27;
      line(c, x, y, x + 12, y + 9, accent);
      line(c, x + 12, y + 9, x + 12, 42, accent);
      dot(c, x, y, 2.6, white);
    }
  }
  box(c, 12, 42, 336, 324, 17, wash(c, 42, 324, "#4a688a", "#26365b"));
  box(c, 13, 43, 334, 321, 16, "#0b162d");
  box(c, 24, 48, 312, 312, 10, "#030a1f");
  for (let i = 0; i < n * n; i++) {
    const loc = center(i, n),
      x = 0,
      y = 0;
    c.save();
    c.translate(loc.x, loc.y);
    c.scale(5 / n, 5 / n);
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
    box(c, -28, -28, 56, 55, 5, accent + "10");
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
}
function socket(c: Pen, part: Part, active: boolean, clock: number) {
  const v = part.value;
  const hue = active ? cyan : "#ecae70",
    ink = active ? white : "#bed5f4";
  if (active) halo(c, 0, 0, 39, "#4affff7a");
  box(c, -22, -22, 44, 44, 8, "#091526");
  c.strokeStyle = hue;
  c.lineWidth = 2;
  c.beginPath();
  c.roundRect(-21, -21, 42, 42, 7);
  c.stroke();
  if (active) arc(c, 0, 0, 24, clock * 2, clock * 2 + 1.5, hue, 2);
  switch (part.kind) {
    case "fixed":
      c.rotate(v ? -tau / 8 : tau / 8);
      box(c, -22, -4, 44, 8, 2, "#edb87c");
      for (const x of [-17, 17]) {
        dot(c, x, 0, 3, "#512910");
        line(c, x - 2, 0, x + 2, 0, white);
      }
      break;
    case "portal":
      for (let i = 0; i < 3; i++) {
        const a = clock * 1.8 + (i * tau) / 3;
        arc(c, 0, 0, 16, a, a + 1.6, "#c2acff", 3);
        arc(c, 0, 0, 10, a + 0.45, a + 2, "#9e75ff", 3);
      }
      dot(c, 0, 0, 5, active ? white : "#7545bb");
      break;
    case "prism":
    case "split": {
      const prism = part.kind === "prism",
        dir = v === 1 ? 1 : -1;
      line(c, -18, 0, 0, 0, prism ? hues[3] : ink, 4);
      line(c, 0, 0, 17, 0, prism ? hues[1] : ink, 4);
      line(c, 0, 0, 0, dir * 17, prism ? hues[2] : ink, 4);
      if (prism) label(c, 0, 0, "▲", 20);
      else dot(c, 0, 0, 5, hue);
      break;
    }
    case "sync":
    case "mix":
      for (const d of [-1, 1]) {
        line(c, -11, d * 10, 0, 0, hues[d < 0 ? 1 : 2], 4);
        ring(c, -11, d * 10, 5, hues[d < 0 ? 1 : 2], 3);
      }
      line(c, 0, 0, 16, 0, hues[3], 4);
      if (part.kind === "sync") ring(c, 7, 0, 10, ink, 2);
      break;
    case "filter":
      label(c, 0, 0, marks[v], 22, hues[v]);
      break;
    case "flip":
      label(c, 0, 0, "◇", 35, ink);
      dot(c, -9, 0, 4, hues[1]);
      dot(c, 9, 0, 4, hues[2]);
      break;
    case "gate":
      for (const x of [-12, -4, 4, 12])
        for (const y of [-1, 1])
          line(c, x, y * 15, x, y * (active ? 11 : 0), hue, 4);
      break;
    case "switch":
      box(c, -16, -9, 32, 18, 9, active ? "#259985" : "#596983");
      dot(c, active ? 7 : -7, 0, 7, white);
      break;
    case "stop":
      label(c, 0, 0, "×", 33, "#ff786d");
      break;
    case "diode":
      label(c, 0, 0, "➜", 24, ink);
      break;
    case "amp":
    case "battery":
      label(c, 0, 0, part.kind === "amp" ? "×2" : "+" + v, 19, "#ffda69");
      break;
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
  const { n, sources, targets } = g.board;
  for (const source of sources) {
    const y = center(source.row * n, n).y,
      cyan = hues[source.color];
    const glow = g.solved ? Math.max(0, 1 - Math.abs(g.elapsed - 0.33) * 4) : 0;
    halo(c, 16, y, 34 + glow * 22, cyan + "ad");
    box(c, 2, y - 17, 22, 34, 6, "#07152a");
    box(c, 4, y - 15, 17, 30, 4, "#287285");
    for (let j = -1; j <= 1; j++) box(c, 6, y + j * 9 - 1.5, 12, 3, 1, cyan);
    box(c, 11, y - 11, 14, 22, 3, "#0d364c");
    box(c, 22, y - 6, 5, 12, 1, white);
    line(c, 14, y - 5, 20, y, cyan, 2.5);
    line(c, 20, y, 14, y + 5, cyan, 2.5);

    if (source.color) {
      box(c, 4, y - 10, 19, 20, 4, "#0a142b");
      label(c, 14, y, marks[source.color], 13, cyan);
    }
    if (source.power) {
      box(c, 0, y - 31, 27, 15, 5, "#102238");
      label(c, 13, y - 23, source.power, 13, "#ffda69");
    }
  }
  for (const target of targets) {
    const z = center(target.row * n, n).y,
      gold = target.color ? hues[target.color] : "#ffca55";
    const lit = (g.route.received.get(target.row) ?? Infinity) <= g.travel;
    const charge = lit ? (g.solved ? g.charge : 1) : 0;
    const x = W - grid.port;
    halo(c, x, z, 29 + 15 * charge, gold + (charge ? "c9" : "42"));
    dot(c, x, z, 14.7, "#110e20");
    ring(c, x, z, 13, gold, 2);
    dot(c, x, z, 10, charge === 1 ? gold : "#5d3924");
    if (charge < 1) {
      if (target.color) label(c, x, z, marks[target.color], 13, white);
      else {
        ring(c, x, z, 6, gold, 1.6);
        dot(c, x, z, 2.6, gold);
      }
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
  const { length } = g.route,
    distance = g.travel,
    flow = clock * 104;
  for (const leg of g.route.beams) {
    const [a, b] = leg.vertices,
      cyan = hues[leg.color];
    if (distance <= a.distance) continue;
    const f = Math.min(1, (distance - a.distance) / (b.distance - a.distance)),
      x = a.x + (b.x - a.x) * f,
      y = a.y + (b.y - a.y) * f;
    line(c, a.x, a.y, x, y, cyan + "16", 17);
    line(c, a.x, a.y, x, y, cyan + "45", 9);
    line(c, a.x, a.y, x, y, cyan, 4.3);
    line(c, a.x, a.y, x, y, white, 1.5);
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
      halo(c, b.x, b.y, 18, cyan + "b0");
      dot(c, b.x, b.y, 3.3, white);
      const t = (distance - b.distance) / 120;
      if (t < 1 && distance < length && !g.reduced)
        sparks(c, b.x, b.y, t, cyan);
    }
    if (f < 1) {
      halo(c, x, y, 24, "#58fffef0");
      dot(c, x, y, 5, white);
    } else if (leg.end === "stop") {
      halo(c, x, y, 14, "#ff7954ac");
      for (const s of [-1, 1])
        line(c, x - 3, y - 3 * s, x + 3, y + 3 * s, "#ffa379", 2);
    }
  }
}
export class ConsoleArt {
  private cache?: HTMLCanvasElement;
  private round = 0;
  draw(c: Pen, g: Play) {
    const scale = Math.min(3, Math.max(1, Math.ceil(c.getTransform().a)));
    const cache = (this.cache ??= document.createElement("canvas"));
    const { n, theme } = g.board,
      key = theme * 10 + n;
    if (this.round !== key || cache.width !== W * scale) {
      this.round = key;
      cache.width = W * scale;
      cache.height = H * scale;
      const bg = cache.getContext("2d")!;
      bg.scale(scale, scale);
      plate(bg, theme, n);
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
      const p = center(g.miss, n);
      ring(c, p.x, p.y, 12, "#ff926e", 1.4);
      line(c, p.x - 4, p.y - 4, p.x + 4, p.y + 4, "#ff926e");
      line(c, p.x + 4, p.y - 4, p.x - 4, p.y + 4, "#ff926e");
    }
    function local(cell: number) {
      const p = center(cell, n);
      c.save();
      c.translate(p.x, p.y);
      c.scale(5 / n, 5 / n);
      return (g.route.lit.get(cell) ?? Infinity) <= g.travel;
    }
    for (const part of g.board.parts) {
      socket(c, part, local(part.cell), clock);
      c.restore();
    }
    for (const [i, r] of g.rotors) {
      const lit = local(i);
      mirror(
        c,
        0,
        0,
        r.angle,
        g.reduced ? 0 : Math.max(0, 1 - r.age / 0.25),
        lit,
        g.hover === i && !g.solved,
      );
      if (g.board.links.some((pair) => pair.includes(i))) {
        box(c, 6, -27, 23, 15, 6, "#783da0");
        for (const x of [14, 21]) ring(c, x, -20, 4.6, white, 1.8);
      }
      if (i === g.prompt) {
        ring(c, 0, 0, 28 + Math.sin(clock * 6), gold, 3);
        if (g.assist > 1) {
          dot(c, 20, 18, 13, gold);
          label(c, 20, 18, "↻", 22, "#201628");
        }
      }
      c.restore();
    }
    beam(c, g, clock);
    ports(c, g, clock);
    if (!g.reduced && g.charge > 0 && g.charge < 1) {
      const t = g.charge;
      c.save();
      c.globalAlpha = 1 - t;
      ring(
        c,
        W - grid.port,
        center(g.board.targets[0].row * n, n).y,
        25 + t * H,
        g.chapter[4],
        2,
      );
      c.restore();
    }
    const t = g.t,
      zen = g.journey.mode === "zen";
    const name = t(g.chapter[0], g.chapter[1]);
    label(
      c,
      101,
      23,
      (theme + 1).toString().padStart(2, "0") + "  ·  " + name,
      16,
      white,
    );
    if (g.award && g.charge === 1) {
      box(c, 224, 7, 108, 30, 12, "#101733");
      label(c, 278, 23, "+ " + g.counted, 19, gold);
    }
    if (zen) {
      label(c, 180, 386, "·   ✦   ·", 17, cyan);
      return;
    }
    label(c, 87, 387, t("Turns ", "Giros ") + g.turns, 16, white);
    label(c, 272, 387, t("Optimal ", "Óptimo ") + g.board.par, 16, gold);
    if (g.journey.mode === "campaign")
      for (let i = 0; i < span; i++) {
        const k = g.journey.index % span;
        box(
          c,
          146 + 7 * i,
          384,
          5,
          5,
          2,
          i === k ? white : i < k ? cyan : "#496389",
        );
      }
  }
}
