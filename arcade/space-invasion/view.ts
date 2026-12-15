import { box, dot, halo, label, line, ring, tau, type Pen } from "../quick/art";
import { random, W, H } from "../quick/model";
import { sectors, tuning as tune } from "./fleet";
import type { Play, Drop } from "./rules";

// Half silhouettes, reflected across the centre line. The palette runs
// from dark hull through edge highlights to the illuminated cockpit.
const hulls = [
  [
    ".......6",
    ".......6",
    "......54",
    "......54",
    "......53",
    ".....543",
    "..6..587",
    "..5.4587",
    "..534587",
    ".6534454",
    ".5443343",
    "65434333",
    "54332222",
    "53211771",
    "2..11881",
    ".....77.",
  ],
  [
    "....4...",
    ".3..43..",
    "..345544",
    "..455555",
    ".4542222",
    "34321111",
    "43211888",
    "32.21111",
    "2..34333",
    "..43..2.",
    ".32.....",
  ],
  [
    ".5....44",
    ".433.455",
    ".3435555",
    "54344333",
    "54331111",
    "43221888",
    "43231111",
    "34345444",
    ".23.3332",
    "..2..22.",
    "......7.",
  ],
  [
    "5.......",
    "43.....5",
    ".43...54",
    ".5433455",
    "..345544",
    "..443111",
    ".4332188",
    "34332211",
    "32..3433",
    "2...23..",
    "...2....",
  ],
  [
    "...3....",
    "..54.355",
    ".4334554",
    ".3244443",
    "54332211",
    "43211888",
    "34222111",
    ".2344333",
    ".33.222.",
    ".2...4..",
    ".....3..",
  ],
  [
    "...............54..33",
    ".....5........4533455",
    ".....53......45345555",
    "..3..443...3453455444",
    "..43..443345534333333",
    "..54..355553332222222",
    ".34334544432221445555",
    ".45445433322114533333",
    "454333321112145327777",
    "543322211772253278888",
    "432177771112253278888",
    "322211122332145327777",
    ".23333443332114533333",
    "..3444322.34321445555",
    "..34322...23432222222",
    "..32...4..12344333333",
    ".32....34..1223444555",
    ".2.....234....2222333",
    ".........2......77...",
    "................88...",
  ],
];
const paints = [
  ["#29487c", "#5b8bbf", "#badbf7", "#ffffff"],
  ["#884237", "#ff8334", "#ffb443", "#fff493"],
  ["#81234a", "#e52e68", "#ff6287", "#ffd4bd"],
  ["#4631a7", "#8655ee", "#c18aff", "#ffd9ff"],
  ["#1362a2", "#139ede", "#49e2f7", "#d4fdff"],
];
function surface(w: number, h: number) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  return canvas;
}
const sprites = new Map<string, HTMLCanvasElement>();
function sprite(kind: number, zone: number) {
  const key = kind === 5 ? "boss" + zone : String(kind);
  let canvas = sprites.get(key);
  if (canvas) return canvas;
  const shape = hulls[kind],
    half = shape[0].length;
  canvas = surface(half * 2, shape.length);
  const p = canvas.getContext("2d")!,
    colors = [
      "",
      "#0b1433",
      ...paints[kind === 5 ? [2, 4, 1, 3][zone] : kind],
      "#ff7349",
      kind === 0 ? "#17bcff" : kind === 5 ? "#ff3b6e" : "#c2f8ff",
      "#fffef0",
    ];
  shape.forEach((row, y) =>
    [...row].forEach((n, x) => {
      if (n === ".") return;
      p.fillStyle = colors[Number(n)];
      p.fillRect(x, y, 1, 1);
      p.fillRect(half * 2 - x - 1, y, 1, 1);
    }),
  );
  sprites.set(key, canvas);
  return canvas;
}
export function craft(
  c: Pen,
  kind: number,
  x: number,
  y: number,
  size: number,
  zone = 0,
  flash = false,
) {
  const image = sprite(kind, zone),
    w = image.width * size,
    h = image.height * size;
  c.save();
  c.translate(x, y);
  c.imageSmoothingEnabled = false;
  c.globalAlpha = 0.28;
  c.drawImage(image, -w / 2, -h / 2 + size, w, h);
  c.globalAlpha = 1;

  if (flash) c.globalAlpha = 0.55;
  c.drawImage(image, -w / 2, -h / 2, w, h);
  c.restore();
}
function orbit(
  c: Pen,
  x: number,
  y: number,
  r: number,
  front: boolean,
  tone: string,
) {
  c.save();
  c.translate(x, y);
  c.rotate(-0.32);
  for (const [size, width, alpha] of [
    [1.64, 2, 0.58],
    [1.51, 6, 0.45],
    [1.39, 2, 0.67],
    [1.76, 1, 0.52],
  ]) {
    c.beginPath();
    c.ellipse(
      0,
      0,
      r * size,
      r * size * 0.19,
      0,
      front ? 0 : Math.PI,
      front ? Math.PI : tau,
    );
    c.strokeStyle = tone;
    c.lineWidth = width;
    c.globalAlpha = alpha;
    c.stroke();
  }
  c.restore();
}
export function cosmos(c: Pen, zone: number) {
  const { sky, planet } = sectors[zone],
    rnd = random(29 + zone);
  const bg = c.createLinearGradient(0, 0, 0, H);
  bg.addColorStop(0, "#06091e");
  bg.addColorStop(0.47, sky[0]);
  bg.addColorStop(0.76, sky[1]);
  bg.addColorStop(0.935, sky[2]);
  bg.addColorStop(1, "#130e36");
  c.fillStyle = bg;
  c.fillRect(0, 0, W, H);
  for (let i = 0; i < 36; i++) {
    const x = rnd() * W,
      y = 295 - x * 0.6 + rnd() * 90;
    halo(c, x, y, rnd() * 92 + 43, sky[2] + "12");
  }
  for (let i = 0; i < 252; i++) {
    const x = Math.floor(rnd() * W),
      y = Math.floor(rnd() * H);
    c.fillStyle = i % 7 ? "#c7d6ff69" : "#fff1d4cb";
    c.fillRect(x, y, 1, 1);
    if (i % 27 === 0) {
      c.fillRect(x - 2, y, 5, 1);
      c.fillRect(x, y - 2, 1, 5);
      halo(c, x, y, 7, "#f7deff8a");
    }
  }
  const x = [262, 91, 249, 112][zone],
    y = 260,
    r = [56, 62, 69, 58][zone];
  halo(c, x, y, r * 1.9, planet[1] + "69");
  orbit(c, x, y, r, false, planet[0]);
  c.save();
  c.translate(x, y);
  c.rotate(-0.32);
  const glow = c.createLinearGradient(0, -r, 0, r);
  planet.forEach((color, i) =>
    glow.addColorStop(i / (planet.length - 1), color),
  );
  c.beginPath();
  c.arc(0, 0, r, 0, tau);
  c.fillStyle = glow;
  c.fill();
  c.clip();
  for (let i = 0; i < 24; i++) {
    const yy = rnd() * r * 2 - r;
    c.strokeStyle = i % 2 ? planet[0] + "49" : planet[3] + "5b";
    c.lineWidth = rnd() * 5 + 0.5;
    c.beginPath();
    c.moveTo(-r, yy);
    c.quadraticCurveTo(0, yy + 17, r, yy);
    c.stroke();
  }
  const shade = c.createRadialGradient(
    -r * 0.65,
    -r * 0.77,
    0,
    -r * 0.65,
    -r * 0.77,
    r * 1.73,
  );
  shade.addColorStop(0, "#fff3ba38");
  shade.addColorStop(0.56, "#38104a1a");
  shade.addColorStop(0.6, "#150e4594");
  shade.addColorStop(1, "#080a2ce8");
  c.fillStyle = shade;
  c.fillRect(-r, -r, 2 * r, 2 * r);
  c.restore();
  orbit(c, x, y, r, true, planet[0]);
  dot(c, x > 180 ? 63 : 298, 216, 10, planet[1]);
  dot(c, x > 180 ? 66 : 301, 218, 10, sky[0]);
  for (let layer = 0; layer < 3; layer++) {
    let height = 310 + layer * 22;
    for (let i = 0; i < W; i += 3) {
      const target =
        315 +
        layer * 22 +
        Math.sin(i * 0.053 + layer * 7) * 13 +
        Math.cos(i * 0.09) * 7;
      height += (target - height) * 0.24 + (rnd() - 0.49) * 8;
      c.fillStyle = [sky[1], "#19163b", "#090e26"][layer];
      c.fillRect(i, Math.floor(height), 3, H);
    }
  }
  for (let i = 0; i < 94; i++) {
    const x = Math.floor(rnd() * W),
      y = Math.floor(341 + rnd() * 48);
    c.fillStyle = "#080e22";
    c.fillRect(x, y, 8, 68);
    if (i % 4 === 0) c.fillRect(x + 3, y - 9, 1, 10);
    c.fillStyle = i % 2 ? planet[0] + "ae" : "#79dafaac";
    c.fillRect(x + 3, y - 9, 1, 2);
    c.fillRect(x + 2, y + 4, 3, 1);
  }
  c.fillStyle = "#090e2d51";
  c.fillRect(0, 0, W, H);
}
const backdrops = new Map<number, HTMLCanvasElement>();
function background(c: Pen, zone: number) {
  let sky = backdrops.get(zone);
  if (!sky) {
    sky = surface(W * 2, H * 2);
    const b = sky.getContext("2d")!;
    b.scale(2, 2);
    cosmos(b, zone);
    backdrops.set(zone, sky);
  }
  c.drawImage(sky, 0, 0, W, H);
}
export const pickupColor = {
  shield: "#44ffee",
  split: "#ffcb42",
  pulse: "#c694ff",
};
export function capsule(c: Pen, d: Drop) {
  const { x, y, kind } = d,
    hue = pickupColor[kind];
  halo(c, x, y, 20, hue + "96");
  dot(c, x, y, 11, "#141635");
  ring(c, x, y, 10, hue, 1.8);
  if (kind === "shield") {
    c.beginPath();
    c.moveTo(x - 5, y - 4);
    c.lineTo(x, y - 6);
    c.lineTo(x + 5, y - 4);
    c.lineTo(x + 4, y + 2);
    c.lineTo(x, y + 6);
    c.lineTo(x - 4, y + 2);
    c.closePath();
    c.fillStyle = hue;
    c.fill();
  } else if (kind === "pulse") {
    ring(c, x, y, 5, hue, 1.5);
    dot(c, x, y, 2, hue);
  } else
    for (const sign of [-1, 0, 1])
      line(c, x + sign * 2, y + 5, x + sign * 5, y - 5, hue, 2);
}
export function draw(c: Pen, g: Play) {
  const now = g.reduced ? 0 : g.time,
    zone = g.zone;
  background(c, zone);
  for (let i = 0; i < 40; i++) {
    const x = (i * 97.1) % W,
      y = (i * 58 + now * (5 + (i % 4) * 6)) % H;
    c.fillStyle = i % 3 ? "#d6ecff9a" : "#ffefeece";
    c.fillRect(x, y, 1, 1.7);
  }
  if (g.drop > 85) {
    c.setLineDash([5, 6]);
    line(c, 0, tune.breach + 11, W, tune.breach + 11, "#ff7592", 1);
    c.setLineDash([]);
  }
  for (const f of g.foes) {
    const { x, y } = g.pos(f),
      big = f.kind === 5;
    if (big) {
      halo(c, x, y, 87, "#ff307767");
      for (const s of [-1, 1]) {
        const scale = 1 + zone * 0.18;
        craft(
          c,
          [3, 1, 4, 2][zone],
          x + s * 54,
          y - 14 + Math.sin(now * 3) * 6,
          scale,
        );
      }
      box(c, 70, 16, 220, 6, 3, "#ffffff33");
      box(c, 70, 16, (220 * f.hp) / g.bossHP, 6, 3, "#ff567b");
    }
    const bob = Math.sin(now * 4 + f.x * 0.05) * 1.5;
    craft(c, f.kind, x, y + bob, big ? 2.5 : 1.92, zone, f.flash > 0);
    if (f.hp === 2 && !big)
      line(c, x - 11, y - 12, x + 11, y - 12, "#b0faff", 2);
    if (f.flash > 0) halo(c, x, y, big ? 38 : 18, "#ffffffdd");
  }
  for (const a of g.incoming) {
    const x = a.x + (a.vx / a.vy) * (tune.playerY - a.y);
    if (g.boss) {
      c.setLineDash([5, 5]);
      line(c, a.x, a.y, x, tune.playerY, "#3a082cbe", 3);
      line(c, a.x, a.y, x, tune.playerY, "#ff8799e6", 1.5);
      c.setLineDash([]);
    }
    ring(c, a.x, a.y, 4 + g.warning * 10, "#ff667f", 1.6);
    dot(c, a.x, a.y, 2, "#ffd3c6");
  }
  for (const b of g.shots) {
    const foe = b.vy > 0;
    if (foe) {
      halo(c, b.x, b.y, 13, "#ff104abf");
      line(c, b.x - b.vx * 0.048, b.y - b.vy * 0.048, b.x, b.y, "#fa2554", 6);
      dot(c, b.x, b.y, 4.8, "#ff315c");
      dot(c, b.x, b.y, 2.65, "#fff9d8");
    } else {
      line(c, b.x, b.y + 10, b.x, b.y, "#08cdee", 3.8);
      line(c, b.x, b.y + 7, b.x, b.y, "#fbffff", 1.75);
    }
  }
  for (const d of g.drops) capsule(c, d);
  if (g.life) {
    c.save();
    c.translate(g.x, tune.playerY);
    c.rotate(g.reduced ? 0 : g.tilt * 0.12);
    const burn = 17 + Math.sin(now * 37) * 3;
    halo(c, 0, 13, 26, g.firing ? "#ff842ca1" : "#16eaff91");
    for (const s of [-1, 1]) {
      line(c, 5 * s, 8, 5 * s, burn + 5, g.firing ? "#ff7840" : "#40dcff", 4);
      line(c, 5 * s, 10, 5 * s, burn, "#fffad9", 2);
    }
    craft(c, 0, 0, 0, 2.18);
    if (g.safe > 0 || g.shield) {
      ring(c, 0, 0, 24, g.shield ? "#54ffdf" : "#ffd292", 2);
      ring(c, 0, 0, 21, "#ffffff9c");
    }
    c.restore();
  }
  if (g.cleared > 0) {
    box(c, 50, 178, 260, 49, 10, "#0c1238ed");
    label(
      c,
      180,
      202,
      g.boss
        ? g.t("Guardian down", "Guardián vencido")
        : g.t("Wave clear", "Oleada superada"),
      19,
      "#9affea",
    );
  }
}
