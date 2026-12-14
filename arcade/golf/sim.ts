export const shotLimit = 8;
export type Point = [number, number];
export type Obstacle = [
  number,
  number,
  number,
  number,
  ("slide" | "spin" | "water")?,
];
export type Patch = [x: number, z: number, width: number, depth: number];
export type Hole = {
  lantern?: Point;
  sand?: Patch;
  ice?: Patch;
  start: Point;
  goal: Point;
  par: number;
  barriers: Obstacle[];
  ramp?: number;
  portal?: [Point, Point];
  fan?: [x: number, z: number, width: number, depth: number, wind: number];
  ferry?: [z: number, depth: number, width: number];
};
export const holes: Hole[] = [
  { start: [0, 5], goal: [0, -4.8], par: 2, barriers: [] },
  {
    start: [-2.3, 5],
    goal: [2.3, -5],
    par: 3,
    barriers: [[-1.8, 0.1, 4.4, 0.7]],
  },
  { start: [0, 5], goal: [0, -5], par: 3, barriers: [[0, 0, 3, 0.7, "slide"]] },
  {
    start: [2.3, 5],
    goal: [-2.4, -4.5],
    par: 3,
    barriers: [
      [2, -2, 4, 1],
      [-2, 2, 4, 1],
    ],
    ramp: 1.9,
  },
  {
    start: [-1, 5],
    goal: [1, -5],
    par: 3,
    barriers: [[0, 0, 3.9, 0.64, "spin"]],
  },
  {
    start: [-2.5, 5],
    goal: [2.3, -5],
    par: 4,
    barriers: [
      [-2, 0, 4, 2, "water"],
      [3, -2, 2, 0.8],
      [-1, -3, 1, 2],
    ],
  },
  {
    start: [2.4, 5],
    goal: [-2.4, -5],
    par: 4,
    barriers: [
      [1.6, 2, 4.8, 0.65],
      [-1.7, -2, 4.6, 0.65],
      [0, 0, 2, 0.7, "slide"],
    ],
  },
  {
    start: [0, 5],
    goal: [0, -5],
    par: 4,
    barriers: [
      [-2.7, 0, 2.6, 2, "water"],
      [2.7, 0, 2.6, 2, "water"],
      [0, -2.8, 3, 0.5, "spin"],
    ],
    ramp: 1.6,
  },
  {
    start: [-2.5, 5],
    goal: [2.5, -5],
    par: 5,
    barriers: [
      [-2.5, 2.8, 3, 0.8],
      [2.5, -2.8, 3, 0.8],
      [0, 0, 4, 0.6, "spin"],
      [-3, 0, 2, 2, "water"],
      [3, 0, 2, 2, "water"],
    ],
  },

  {
    start: [-2, 5],
    goal: [2, -5],
    par: 3,
    barriers: [[0, 0, 8, 1, "water"]],
    ferry: [0, 1, 3.2],
  },
  {
    start: [3, 4.8],
    goal: [-2, -5],
    par: 3,
    barriers: [[-2, 2.5, 4, 0.6]],
    fan: [0, 0, 8, 3, -10],
  },
  {
    start: [0, 5],
    goal: [0, -5],
    par: 3,
    barriers: [
      [0, 0, 8, 2, "water"],
      [2, -3, 1.3, 0.6],
    ],
    ferry: [0, 2, 2.7],
    fan: [0, 3, 8, 1.5, 8],
  },
  {
    start: [-2, 5],
    goal: [2, -5],
    par: 2,
    barriers: [[0, 0, 8, 1]],
    portal: [
      [-2, 2],
      [2, -2],
    ],
  },
  {
    start: [0, 5],
    goal: [-3, -5],
    par: 3,
    barriers: [
      [0, 0, 8, 1, "water"],
      [0, 3, 2, 0.7, "slide"],
      [-3, -3, 2, 0.38],
    ],
    portal: [
      [2, 1.5],
      [-3, -2],
    ],
  },
  {
    start: [2.5, 5],
    goal: [0, -5],
    par: 4,
    barriers: [
      [-1, 0, 6, 0.75],
      [0, -3, 2.4, 0.54, "spin"],
    ],
    portal: [
      [0, 1],
      [-2.5, -1.5],
    ],
  },
  {
    start: [-2, 5],
    goal: [2, -5],
    par: 4,
    barriers: [
      [0, -1, 8, 1, "water"],
      [-1, 2, 4, 0.6],
    ],
    ferry: [-1, 1, 3.5],
    fan: [0, 1, 8, 1, -9],
  },
  {
    start: [0, 5],
    goal: [-2.4, -5],
    par: 4,
    barriers: [
      [0, 0.2, 8, 0.5],
      [-2, -3, 2, 0.46, "slide"],
    ],
    portal: [
      [-2, 1.4],
      [-2, -1.3],
    ],
    fan: [0, 3, 8, 2.7, -8],
  },
  {
    start: [-2.4, 5],
    goal: [1.5, -5.24],
    par: 5,
    barriers: [
      [0, 2, 8, 1, "water"],
      [0, -2, 8, 0.5],
      [0, 0, 3, 0.48, "spin"],
      [1.6, -3.9, 3.5, 0.42],
    ],
    portal: [
      [2.5, -0.5],
      [2.4, -2.98],
    ],
    ferry: [2, 1, 3],
  },
];
export const ferryX = (t: number) => 2.1 * Math.sin(t * 1.22);
const radius = 0.225;
export const limit = (v: number, min: number, max: number) =>
  Math.min(max, Math.max(min, v));
export function height(h: Hole, z: number) {
  return h.ramp ? limit((h.ramp - z) / 2, 0, 1) * 0.65 : 0;
}
export function position([x, z, w, d, type]: Obstacle, t: number) {
  return {
    x: x + (type === "slide" ? Math.sin(t * 1.45) * 2.1 : 0),
    z,
    w,
    d,
    angle: type === "spin" ? t * 1.46 : 0,
  };
}
export function ball([x, z]: Point) {
  return {
    x,
    z,
    vx: 0,
    vz: 0,
    warp: 0,
    lit: false,
    contact: "rail" as "rail" | "stone" | "metal",
  };
}
export type Ball = ReturnType<typeof ball>;
export function hit(b: Ball, angle: number, power: number) {
  b.vx = Math.sin(angle) * power;
  b.vz = -Math.cos(angle) * power;
}
export const friction = { grass: 1, sand: 2.65, ice: 0.26 };
function contains(p: Patch, b: Ball) {
  return Math.abs(b.x - p[0]) < p[2] / 2 && Math.abs(b.z - p[1]) < p[3] / 2;
}
export function surface(h: Hole, b: Ball) {
  if (h.sand && contains(h.sand, b)) return "sand";
  if (h.ice && contains(h.ice, b)) return "ice";
  return "grass";
}
export function advance(h: Hole, b: Ball, time: number) {
  let bounced = false;
  const dt = 1 / 180;
  for (let n = 0; n < 3; n++) {
    if (h.fan) {
      const [x, z, w, d, a] = h.fan;
      if (Math.abs(b.x - x) < w * 0.5 && Math.abs(b.z - z) < d * 0.5)
        b.vx += a * dt;
    }
    if (h.portal) {
      const [from, to] = h.portal;
      if (Math.hypot(b.x - from[0], b.z - from[1]) < 0.56) {
        b.x = to[0];
        b.z = to[1];
        b.warp++;
      }
    }
    const slope = height(h, b.z);
    if (slope > 0 && slope < 0.65) b.vz += 5.8 * dt;
    const speed = Math.hypot(b.vx, b.vz);
    if (speed < 0.12 && (!slope || slope >= 0.65)) return "rest";
    const drag = Math.max(
      0,
      1 -
        ((3.2 + speed * 0.22) * friction[surface(h, b)] * dt) /
          Math.max(0.001, speed),
    );
    b.vx *= drag;
    b.vz *= drag;
    b.x += b.vx * dt;
    b.z += b.vz * dt;
    if (Math.abs(b.x) > 4 - radius) {
      b.x = Math.sign(b.x) * (4 - radius);
      b.vx *= -0.78;
      b.contact = "rail";
      bounced = true;
    }
    if (Math.abs(b.z) > 6 - radius) {
      b.z = Math.sign(b.z) * (6 - radius);
      b.vz *= -0.78;
      b.contact = "rail";
      bounced = true;
    }
    for (const ob of h.barriers) {
      const { x, z, w, d, angle } = position(ob, time + n * dt);
      const c = Math.cos(angle),
        s = Math.sin(angle);
      const u = (b.x - x) * c - (b.z - z) * s,
        v = (b.x - x) * s + (b.z - z) * c;
      if (ob[4] === "water") {
        if (Math.abs(u) < w / 2 && Math.abs(v) < d / 2) {
          if (
            !h.ferry ||
            Math.abs(b.x - ferryX(time + n * dt)) > h.ferry[2] / 2
          )
            return "water";
        }
        continue;
      }
      const dx = u - limit(u, -w / 2, w / 2),
        dz = v - limit(v, -d / 2, d / 2);
      const gap = Math.hypot(dx, dz);
      if (gap >= radius || !gap) continue;
      const nx = (dx * c + dz * s) / gap,
        nz = (-dx * s + dz * c) / gap;
      b.x += nx * (radius - gap);
      b.z += nz * (radius - gap);
      const mx =
        ob[4] === "slide"
          ? 3.045 * Math.cos(time * 1.45)
          : ob[4] === "spin"
            ? 1.46 * (b.z - z)
            : 0;
      const mz = ob[4] === "spin" ? -1.46 * (b.x - x) : 0;
      const dot = (b.vx - mx) * nx + (b.vz - mz) * nz;
      if (dot < 0) {
        b.vx -= 1.76 * dot * nx;
        b.vz -= 1.76 * dot * nz;
        b.contact = ob[4] ? "metal" : "stone";
        bounced = true;
      }
    }
    if (h.lantern && !b.lit) {
      b.lit = Math.hypot(b.x - h.lantern[0], b.z - h.lantern[1]) < 0.62;
      if (!b.lit) continue;
    }
    const dist = Math.hypot(b.x - h.goal[0], b.z - h.goal[1]);
    if (dist < 0.39 && speed < 6.4) return "cup";
    if (dist < 0.67 && speed < 3) {
      b.vx += (h.goal[0] - b.x) * dt * 24;
      b.vz += (h.goal[1] - b.z) * dt * 24;
    }
  }
  return bounced ? "bounce" : "moving";
}
export function turnRate(seconds: number, limitRate = 1.88) {
  return (
    0.46 + (limitRate - 0.46) * (1 - Math.exp(-Math.max(0, seconds - 0.06) * 4))
  );
}
export function shotPower(distance: number, full: number) {
  return distance < 5 ? 0 : 15 * limit(distance / full, 0, 1);
}
