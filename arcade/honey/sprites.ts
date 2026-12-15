import { outfits } from "./routes";
import { type World } from "./worlds";

// Paint once on a native pixel grid. The scene and the outfit picker share frames.
export type Sprite = HTMLCanvasElement;
const ink = "#421f24",
  cream = "#fff6db";
function tile(w: number, h: number, paint: (p: Brush) => void) {
  const canvas = document.createElement("canvas");
  canvas.width = w;
  canvas.height = h;
  const context = canvas.getContext("2d")!;
  function rect(color: string, x: number, y: number, width = 1, height = 1) {
    context.fillStyle = color;
    context.fillRect(Math.round(x), Math.round(y), width, height);
  }
  function oval(
    color: string,
    x: number,
    y: number,
    rx: number,
    ry: number,
    lean = 0,
  ) {
    for (let j = -ry; j <= ry; j++) {
      const r = Math.floor((rx + 0.4) * Math.sqrt(1 - (j / (ry + 0.35)) ** 2));
      rect(color, x - r + j * lean, y + j, 2 * r + 1);
    }
  }
  function line(
    color: string,
    x: number,
    y: number,
    u: number,
    v: number,
    size = 1,
  ) {
    const n = Math.max(1, Math.abs(u - x), Math.abs(v - y));
    for (let j = 0; j <= n; j++)
      rect(color, x + ((u - x) * j) / n, y + ((v - y) * j) / n, size, size);
  }
  paint({ rect, oval, line });
  return canvas;
}
type Brush = {
  rect: (c: string, x: number, y: number, w?: number, h?: number) => void;
  oval: (
    c: string,
    x: number,
    y: number,
    w: number,
    h: number,
    lean?: number,
  ) => void;
  line: (
    c: string,
    x: number,
    y: number,
    u: number,
    v: number,
    size?: number,
  ) => void;
};

function flower(
  p: Brush,
  x: number,
  y: number,
  shade = cream,
  outline = ink,
  r = 2,
) {
  for (const layer of [1, 0])
    for (const d of [-1, 1]) {
      const radius = r + layer,
        c = layer ? outline : shade;
      p.oval(c, x + d * (r + 1), y, radius, radius);
      p.oval(c, x, y + d * (r + 1), radius, radius);
    }
  p.oval("#ee8832", x, y, r, r);
  p.oval("#ffcf28", x, y - 1, r - 1, r - 1);
  p.rect("#fffaca", x - 1, y - 1);
}

const frames = new Map<World, Sprite[][]>();
export function beeFrame(world: World, skin: number, phase = 0, hurt = false) {
  let suits = frames.get(world);
  if (!suits) {
    suits = outfits.map(() => []);
    frames.set(world, suits);
  }
  return (suits[skin][phase + (hurt ? 3 : 0)] ??= tile(46, 38, (p) => {
    const { rect, oval, line } = p;
    const gold = outfits[skin].color,
      shine = skin ? "#ffffff68" : "#ffe575";
    const wing = (x: number, y: number, r: number, lean: number) => {
      oval(ink, x, y, 5, r, lean);
      oval("#f6d6aa", x, y, 4, r - 1, lean);
      oval(cream, x, y - 1, 4, r - 2, lean);
      line("#ecbd9e", x - 2, y - 2, x + 3, y + r - 1);
      line("#ecbd9e", x + 1, y, x + 1, y + 3);
      rect("white", x - 2, y - r + 3, 3, 2);
    };
    wing(18 - phase, 10 + phase * 2, 8 - phase, 0.42);
    wing(11 - phase, 14 + phase * 2, 6 - phase, 0.86);
    for (const x of [24, 36]) {
      const dx = x === 24 ? -1 : 1;
      line(ink, x, 16, x + dx * 3, 10, 2);
      oval(ink, x + dx * 4, 10, 1, 1);
    }
    for (const x of [16, 25, 31]) {
      line(ink, x, 30, x - 1, 34, 2);
      rect(ink, x - 2, 34, 3, 2);
    }
    line(ink, 3, 24, 11, 22, 2);
    line(ink, 4, 24, 10, 26, 2);
    oval(ink, 21, 23, 15, 10);
    oval(gold, 21, 23, 13, 9);
    oval(shine, 20, 20, 11, 6);
    for (let y = -8; y <= 8; y++) {
      const bend = Math.round((y * y) / 19);
      for (const x of [12, 20]) rect(ink, x + bend, 23 + y, 4);
    }
    oval("#9f381c4a", 21, 29, 10, 3);
    if (world.scarf) {
      for (const j of [0, 1]) {
        const x = 4 + j * 5,
          y = 30 + j * 5 - phase;
        line(ink, x, y, 23, 28, 4);
        line(world.scarf, x + 1, y + 1, 23, 29, 2);
      }
      oval(ink, 24, 27, 4, 6);
      oval(world.scarf, 24, 27, 3, 5);
    }
    oval(ink, 32, 23, 10, 10);
    oval("#ffaf45", 32, 23, 9, 8);
    oval(hurt ? "#ff9e79" : "#ffdc79", 33, 22, 8, 7);
    rect("#ffef9a", 30, 16, 5, 1);
    if (hurt) {
      for (const [x, dx] of [
        [27, 1],
        [39, -1],
      ]) {
        line(ink, x, 19, x + dx * 2, 21, 2);
        line(ink, x + dx * 2, 21, x, 23, 2);
      }
      oval(ink, 34, 26, 2, 2);
      rect("#fe7086", 33, 27, 3, 1);
    } else {
      for (const x of [29, 38]) {
        oval("#29161b", x, 22, 1, 2);
        rect("white", x, 21);
        oval("#ff9491", x + (x === 29 ? -1 : 1), 25, 1, 1);
      }
      rect(ink, 32, 25, 1, 2);
      rect(ink, 36, 25, 1, 2);
      rect(ink, 33, 27, 3);
    }
    if (skin === 5) {
      rect(ink, 20, 8, 13, 8);
      rect("#ffd945", 21, 10, 11, 5);
      for (const x of [20, 25, 30]) {
        rect(ink, x, 5, 3, 5);
        rect("#fff785", x + 1, 6, 1, 5);
      }
      rect("#df3255", 25, 11, 3, 3);
    } else if (!world.scarf || skin === 1 || skin === 3 || skin === 6)
      flower(p, 26, 12, skin ? gold : cream);
  }));
}
export function sprig(w: World) {
  return tile(27, 36, ({ rect, line }) => {
    const [border, shade, bark, rim, leaf, green, light] = w.vine;
    for (let y = 0; y < 36; y++) {
      const x = 13 + Math.round(2 * Math.sin((y * Math.PI) / 18));
      rect(border, x - 5, y, 11);
      rect(shade, x - 3, y, 8);
      rect(bark, x - 2, y, 5);
      rect(rim, x - 2, y, 2);
    }
    for (const [y, d] of [
      [3, 1],
      [21, -1],
    ]) {
      const at = (v: number) => 13 + d * v;
      for (const k of [1, 0]) {
        for (let i = 0; i <= 12; i++) {
          const r = Math.max(0, Math.round(Math.sin(i * 0.26) * 4));
          const h = y + Math.round((12 - i) * 0.63);
          rect(
            k ? border : leaf,
            at(i) - k,
            h - r - k,
            1 + 2 * k,
            1 + 2 * (r + k),
          );
          if (!k && r > 1) {
            rect(green, at(i), h - r, 1, r + 1);
            rect(light, at(i), h - r, 1, 1);
          }
        }
      }
      line(border, at(-4), y + 13, at(4), y + 8, 2);
      line(w.id === "strawberry" ? leaf : rim, at(-4), y + 12, at(4), y + 7, 2);
    }
  });
}
export function berry(w: World) {
  return tile(31, 31, ({ oval, rect }) => {
    const border = w.id === "forest" ? "#200e30" : "#521929";
    for (let k = 0; k < 8; k++) {
      const rad = (k * Math.PI) / 4;
      for (let i = 0; i <= 5; i++) {
        const x = 15 + Math.cos(rad) * (15 - i),
          y = 15 + Math.sin(rad) * (15 - i),
          r = Math.round(i * 0.56);
        oval(border, x, y, r + 1, r + 1);
        if (i > 0) oval("#e22544", x, y, r - 1, r - 1);
      }
    }
    oval(border, 15, 15, 11, 11);
    oval("#b21d47", 15, 15, 9, 9);
    oval(w.id === "forest" ? "#db3363" : "#f53350", 15, 14, 9, 8);
    oval("#ff7971", 13, 12, 5, 4);
    rect("#fff4c4", 10, 11, 2, 3);
    rect("#fff4c4", 11, 10, 3, 2);
    rect("#ff9987", 16, 14, 2, 2);
    rect("#c61945", 9, 16, 2, 2);
    rect("#ff8477", 13, 19, 2);
  });
}
export const icons = {
  hazard: tile(19, 18, ({ rect }) => {
    for (let j = 0; j < 16; j++) {
      const span = Math.floor(j * 0.55);
      rect(ink, 8 - span, j, 3 + span * 2, 2);
      if (j > 1 && j < 15) rect("#ffcc3e", 9 - span, j, 1 + span * 2);
    }
    rect(ink, 8, 5, 3, 6);
    rect(ink, 8, 12, 3, 2);
  }),
  spark: tile(19, 19, ({ rect }) => {
    for (const k of [1, 0])
      for (let j = -8; j <= 8; j++) {
        const span = Math.round(8 * Math.pow(1 - Math.abs(j) / 8, 3));
        rect(
          k ? ink : "#ffbd19",
          9 - span - k,
          9 + j - k,
          1 + 2 * (span + k),
          1 + 2 * k,
        );
      }
    rect(cream, 8, 5, 2, 7);
    rect(cream, 6, 8, 7, 2);
  }),
  lost: tile(31, 15, ({ rect, line }) => {
    // A split heart and a large minus one stay readable without a font.
    for (const [y, row] of [
      ".###..###.....",
      "#rrr##rrr##...",
      "#rwwrr#rrr##..",
      "#rwrr#..#rrr#.",
      "#rrr#..#rrrr#.",
      "#rr#..#rrrrr#.",
      ".#rr#..#rrrd#.",
      "..#rr#..#rd#..",
      "...#r#.#rd#...",
      "....#..#d#....",
      ".......##.....",
    ].entries()) {
      for (let i = 0; i < row.length; i++) {
        const color = (
          { "#": "#ffdbba", r: "#ff4753", w: cream, d: "#c81f44" } as Record<
            string,
            string
          >
        )[row[i]];
        if (color) rect(color, 17 + i, 2 + y);
      }
    }
    for (const outline of [1, 0]) {
      const col = outline ? ink : cream;
      rect(col, 1 - outline, 7 - outline, 6 + 2 * outline, 2 + 2 * outline);
      line(
        col,
        9 - outline,
        5 - outline,
        12 - outline,
        2 - outline,
        2 + 2 * outline,
      );
      rect(col, 12 - outline, 3 - outline, 2 + 2 * outline, 9 + 2 * outline);
      rect(col, 10 - outline, 11 - outline, 6 + 2 * outline, 2 + 2 * outline);
    }
  }),

  coin: tile(13, 13, ({ rect, oval }) => {
    oval("#6c3019", 6, 6, 6, 6);
    oval("#e88018", 6, 6, 5, 5);
    oval("#ffbd15", 6, 5, 5, 4);
    oval("#ffdf31", 5, 5, 4, 4);
    rect("white", 3, 3, 2, 3);
    rect("white", 4, 2, 3, 2);
    rect("#ffcb39", 5, 10, 4);
  }),
  heart: tile(13, 12, ({ rect, oval }) => {
    for (const k of [1, 0]) {
      const c = k ? ink : "#ec2446";
      for (const x of [3, 9]) oval(c, x, 3, 2 + k, 2 + k);
      for (let i = 0; i < 7; i++)
        rect(c, i + 1 - k, 4 + i, 11 - 2 * i + 2 * k, 1 + k);
    }
    rect("#ff6470", 2, 2, 3, 2);
    rect(cream, 2, 3, 2);
    rect("#ff8984", 8, 2, 3);
  }),
  daisy: tile(15, 15, (p) => flower(p, 7, 7)),
  strawberry: tile(18, 18, ({ rect, oval, line }) => {
    oval(ink, 8, 10, 7, 6, -0.46);
    oval("#c72844", 8, 10, 6, 5, -0.46);
    oval("#ff4760", 8, 9, 5, 4, -0.46);
    for (const x of [5, 9]) {
      rect("#ffe78b", x, 9, 1, 2);
      rect(cream, x - 1, 12);
    }
    line(ink, 9, 4, 14, 1, 4);
    line("#a0ba36", 10, 5, 14, 2, 2);
    line(ink, 12, 5, 14, 8, 3);
    line("#91aa31", 13, 6, 15, 8);
    rect("white", 6, 6, 2, 2);
  }),
  violet: tile(19, 19, (p) => flower(p, 9, 9, "#cc8aff", "#50246d", 3)),
  bloom: tile(19, 19, (p) => flower(p, 9, 9, "#ff8cba", "#822051", 3)),
  shield: tile(17, 19, ({ rect, line }) => {
    for (let i = 0; i < 8; i++) {
      const y = Math.round(i * 0.5);
      rect("#182f65", i, y, 17 - 2 * i, 12 + i - y);
      if (i > 0) rect("#64ddff", i, y + 1, 17 - 2 * i, 9 + i - y);
    }
    line("white", 4, 8, 7, 11, 2);
    line("white", 7, 11, 12, 5, 2);
  }),
  fly: tile(23, 19, ({ line, oval, rect }) => {
    for (const d of [-1, 1]) {
      line(ink, 11, 7, 11 + d * 4, 1, 2);
      oval(ink, 11 + d * 7, 8, 4, 3, d * -0.5);
      oval(cream, 11 + d * 7, 8, 3, 2, d * -0.5);
    }
    oval("#233439", 11, 10, 5, 7);
    oval("#badf37", 11, 13, 4, 4);
    oval("#ffff98", 11, 13, 3, 3);
    rect("white", 10, 12, 3, 3);
    rect(cream, 9, 6);
    rect(cream, 13, 6);
  }),
  hive: tile(43, 49, ({ oval, rect }) => {
    for (let i = 0; i < 5; i++) {
      const r = 18 - Math.abs(i - 3) * 3,
        y = 10 + 7 * i;
      oval(ink, 21, y, r + 2, 6);
      oval("#ed8222", 21, y, r, 5);
      oval("#ffc847", 21, y - 1, r, 3);
      rect("#fff085", 24 - r, y - 2, 5, 2);
    }
    oval(ink, 21, 31, 6, 8);
    rect(ink, 15, 31, 13, 10);
    rect("#ffefa5", 14, 6, 5, 2);
  }),
};
export function copySprite(s: Sprite) {
  const c = document.createElement("canvas");
  c.width = s.width;
  c.height = s.height;
  c.getContext("2d")!.drawImage(s, 0, 0);
  c.setAttribute("aria-hidden", "true");
  return c;
}
