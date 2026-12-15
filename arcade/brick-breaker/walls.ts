import { random } from "../quick/model";
export const grid = {
  columns: 8,
  rows: 7,
  x: 10,
  y: 28,
  dx: 43,
  dy: 23,
  w: 39,
  h: 18,
};
export const left = (i: number) => grid.x + (i % grid.columns) * grid.dx;
export const top = (i: number) =>
  grid.y + Math.floor(i / grid.columns) * grid.dy;
export const regions = [
  {
    name: ["Dawn", "Alba"],
    sky: "#352057",
    sun: "#ff9259",
    glow: "#ff5486",
    rail: "#71f6ff",
  },
  {
    name: ["Lagoon", "Laguna"],
    sky: "#0d3853",
    sun: "#9bffe4",
    glow: "#199ed1",
    rail: "#65ffcc",
  },
  {
    name: ["Eclipse", "Eclipse"],
    sky: "#261451",
    sun: "#f794ff",
    glow: "#8947ef",
    rail: "#eca0ff",
  },
  {
    name: ["Inferno", "Infierno"],
    sky: "#501836",
    sun: "#ffdf76",
    glow: "#ed4c32",
    rail: "#ffca6c",
  },
];
// A row is an eight-bit silhouette. Gaps are routes, never indestructible walls.
export const patterns = [
  [0x3c, 0x7e, 0xff, 0xff, 0x66],
  [0xc3, 0xe7, 0x7e, 0x3c, 0x18],
  [0x18, 0x3c, 0x7e, 0xdb, 0xff, 0x81],
  [0xff, 0xa5, 0xff, 0x5a, 0x7e, 0x24],
  [0x81, 0xc3, 0xe7, 0xff, 0x5a, 0x18],
  [0x66, 0xff, 0xff, 0xff, 0x7e, 0x3c, 0x18],
  [0xf0, 0x78, 0x3c, 0x1e, 0x0f, 0xe7, 0xc3],
  [0x3c, 0x7e, 0xe7, 0xc3, 0xe7, 0x7e, 0x3c],
  [0xff, 0x99, 0xdb, 0x42, 0xdb, 0x99, 0xff],
  [0xa5, 0xe7, 0x7e, 0xff, 0x18, 0xff, 0x66],
  [0xf7, 0x91, 0xbd, 0xa5, 0xbd, 0x81, 0xef],
  [0x18, 0xdb, 0x7e, 0xff, 0x7e, 0xdb, 0x18],
  [0xff, 0x55, 0xff, 0xaa, 0xff, 0x55, 0xaa],
  [0x99, 0xff, 0x7e, 0xe7, 0xbd, 0x99, 0xff],
  [0xf9, 0x9f, 0xf9, 0x9f, 0xf9, 0x9f, 0xf9],
  [0xff, 0xff, 0xe7, 0xdb, 0xe7, 0xff, 0xff],
];
export const region = (level: number) =>
  regions[Math.floor((level - 1) / 4) % regions.length];
export const enum Block {
  Empty,
  Glass,
  Armor,
  Blast,
}
export function wall(seed: number, level: number) {
  const rand = random(seed ^ Math.imul(level, 0x9e3779b1)),
    rows = patterns[(level - 1) % patterns.length];
  const mirrored = rand() < 0.5,
    armor = Math.min(0.29, (level - 1) * 0.038);
  const blocks = Array.from({ length: grid.columns * grid.rows }, (_, i) => {
    const y = Math.floor(i / grid.columns),
      x = i % grid.columns;
    if (!(rows[y] & (1 << (mirrored ? 7 - x : x)))) return Block.Empty;
    return rand() < armor ? Block.Armor : Block.Glass;
  }) as Block[];
  // One exposed fuse, then extra fuses deeper in harder formations.
  for (let row = rows.length - 2; row >= 0; row -= level < 4 ? 5 : 3) {
    const candidates = blocks.flatMap((b, i) =>
      b && Math.floor(i / grid.columns) === row ? [i] : [],
    );
    if (candidates.length)
      blocks[candidates[Math.floor(rand() * candidates.length)]] = Block.Blast;
  }
  return blocks;
}
