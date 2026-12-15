import { random } from "../quick/model";
export const chargeGoal = 12;
export const cols = 10,
  rows = 11,
  count = cols * rows,
  pearl = 6;
export const reefs = [
  {
    name: ["Lagoon", "Laguna"],
    light: "#087794",
    deep: "#092648",
    leaf: "#19cfc5",
  },
  {
    name: ["Coral", "Coral"],
    light: "#6d579d",
    deep: "#2b204e",
    leaf: "#ff727b",
  },
  {
    name: ["Kelp", "Algas"],
    light: "#087e78",
    deep: "#092636",
    leaf: "#8ada64",
  },
  {
    name: ["Abyss", "Abismo"],
    light: "#414795",
    deep: "#101337",
    leaf: "#9671ff",
  },
];
// Column heights keep each initial bubble supported. A pearl replaces
// a bubble in a branch and can only be collected by cutting it loose.
export const stages: [string, number, number[], number][] = [
  ["2234433222", 3, [], 6],
  ["4321221234", 3, [], 6],
  ["1344334431", 3, [2], 6],
  ["3353223533", 3, [2, 7], 6],
  ["4332442334", 4, [], 6],
  ["2454235423", 4, [2, 6], 6],
  ["5432222345", 4, [0, 9], 5],
  ["3355445533", 4, [], 5],
  ["3253253253", 4, [2, 5, 8], 5],
  ["6654223456", 4, [1, 9], 5],
  ["3535353535", 4, [], 5],
  ["3564334653", 4, [2, 7], 5],
  ["3345555433", 5, [], 5],
  ["6333663336", 5, [0, 5, 9], 5],
  ["4546546454", 5, [3, 6], 5],
  ["6553443556", 5, [], 5],
  ["4567543654", 5, [3, 7], 5],
  ["5375346735", 5, [2, 7], 5],
  ["6435665346", 5, [0, 4, 9], 4],
  ["3456776543", 5, [], 4],
  ["6574344756", 5, [2, 7], 4],
  ["7675454767", 5, [0, 2, 7, 9], 4],
  ["4576676543", 5, [], 4],
  ["7656776567", 5, [0, 4, 5, 9], 4],
];
export const reef = (level: number) =>
  reefs[Math.floor(Math.max(0, level - 1) / 6)];
export const pos = (index: number, offset: number) => {
  const row = Math.floor(index / cols);
  return {
    x: 18 + (index % cols) * 34 + ((row + offset) % 2) * 17,
    y: 18 + row * 30,
  };
};
const cells = Array.from({ length: count }, (_, i) => i);
const neighbors = [0, 1].map((offset) =>
  cells.map((i) => {
    const s = (Math.floor(i / cols) + offset) % 2;
    return [
      i - 1,
      i + 1,
      i - cols,
      i + cols,
      i - cols - 1 + s * 2,
      i + cols - 1 + s * 2,
    ].filter(
      (j) => j >= 0 && j < count && Math.abs((j % cols) - (i % cols)) <= 1,
    );
  }),
);
export const near = (i: number, offset: number) => neighbors[offset][i];
export function flood(
  grid: number[],
  offset: number,
  seeds: number[],
  color = 0,
) {
  const connected = new Set(seeds);
  for (const i of connected)
    for (const j of near(i, offset))
      if (grid[j] && (!color || grid[j] === color)) connected.add(j);
  return connected;
}
export function generate(seed: number, level: number) {
  const rnd = random(seed);
  if (!level) return cells.map((i) => (i < 50 ? 1 + Math.floor(rnd() * 4) : 0));
  const [profile, n, pearls] = stages[level - 1],
    flip = rnd() < 0.5;
  const grid: number[] = Array(count).fill(0);
  for (let i = 0; i < cols; i++) {
    const x = flip ? cols - 1 - i : i,
      h = +profile[i];
    for (let y = 0; y < h; y++) {
      const index = y * cols + x,
        adjacent = grid[index + (flip ? 1 : -1)];
      grid[index] =
        pearls.includes(i) &&
        y === h - 1 - (level > 6 ? (level > 12 ? 2 : 1) : 0)
          ? pearl
          : i > 0 &&
              adjacent &&
              adjacent !== pearl &&
              rnd() < (level <= 6 ? 0.28 : 0.13)
            ? adjacent
            : 1 + Math.floor(rnd() * n);
    }
  }
  if (level === 1) {
    grid[34] = grid[33] = grid[24];
    grid[25] = grid[24];
    // Leave two colours to find after the opening tutorial match.
    grid[0] = (grid[24] % n) + 1;
    grid[cols - 1] = ((grid[24] + 1) % n) + 1;
  }
  return grid;
}
export const origin = { x: 180, y: 359 },
  maxAngle = 1.24;
export type Point = typeof origin;
// Intersect each ray segment with the inflated circles, then snap
// once. The guide and the flying bubble consume exactly this path.
export function trace(grid: number[], offset: number, angle: number) {
  let { x, y } = origin,
    dx = Math.sin(angle),
    dy = -Math.cos(angle);
  const path = [origin];
  let length = 0;
  for (;;) {
    const toSide = dx === 0 ? Infinity : ((dx < 0 ? 16 : 344) - x) / dx,
      top = (18 - y) / dy;
    let distance = Math.min(toSide, top),
      hit = -1;
    for (let i = 0; i < count; i++) {
      if (!grid[i]) continue;
      const p = pos(i, offset),
        rx = p.x - x,
        ry = p.y - y,
        projection = dx * rx + dy * ry;
      if (projection <= 0 || projection > distance + 32) continue;
      const cross = rx * dy - ry * dx;
      if (Math.abs(cross) >= 32) continue;
      const entry = projection - Math.sqrt(32 * 32 - cross * cross);
      if (entry < distance) {
        hit = i;
        distance = Math.max(0, entry);
      }
    }
    x += distance * dx;
    y += distance * dy;
    length += distance;
    path.push({ x, y });
    if (hit < 0 && toSide < top) {
      dx = -dx;
      continue;
    }
    const options = hit < 0 ? cells.slice(0, cols) : near(hit, offset);
    let index = -1,
      best = Infinity;
    for (const i of options) {
      if (grid[i]) continue;
      const p = pos(i, offset),
        d = (p.x - x) ** 2 + (p.y - y) ** 2;
      if (d < best) {
        index = i;
        best = d;
      }
    }
    return { path, length, index };
  }
}
