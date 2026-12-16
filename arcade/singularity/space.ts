export const rules = {
  hz: 60,
  seconds: 60,
  hearts: 3,
  speed: 212,
  grace: 98,
  shield: 66,
  pulse: 32,
  cost: 6,
  reach: 162,
  base: 12,
  max: 32,
  chain: 102,
  combo: 8,
  flare: 27,
  warning: 96,
  break: 28,
  tries: 12,
};
export type Zone = {
  name: string;
  sky: number;
  seconds: number;
  lock: number;
  suns: number;
  fuel: number;
  combo: number;
  giants: number;
  speed: number;
  storm: number;
  radius: number;
  twins: boolean;
  spin: number;
};
export const zones: Zone[] = [
  {
    name: "Lyra",
    sky: 0,
    seconds: 36,
    suns: 2,
    fuel: 4,
    lock: 0,
    combo: 4,
    giants: 2,
    speed: 17,
    storm: 0,
    radius: 0,
    twins: false,
    spin: 0,
  },
  {
    name: "Vega",
    sky: 0,
    seconds: 40,
    suns: 4,
    fuel: 5,
    lock: 0,
    combo: 5,
    giants: 3,
    speed: 20,
    storm: 0,
    radius: 0,
    twins: false,
    spin: 0.24,
  },
  {
    name: "Iris",
    sky: 1,
    seconds: 42,
    suns: 4,
    fuel: 5,
    lock: 40,
    combo: 6,
    giants: 3,
    speed: 24,
    storm: 7,
    radius: 52,
    twins: false,
    spin: 0,
  },
  {
    name: "Mira",
    sky: 1,
    seconds: 44,
    suns: 5,
    fuel: 6,
    lock: 46,
    combo: 6,
    giants: 4,
    speed: 25,
    storm: 6,
    radius: 62,
    twins: false,
    spin: -0.32,
  },
  {
    name: "Rigel",
    sky: 2,
    seconds: 45,
    suns: 5,
    fuel: 7,
    lock: 50,
    combo: 7,
    giants: 4,
    speed: 28,
    storm: 5,
    radius: 62,
    twins: true,
    spin: 0.23,
  },
  {
    name: "Altair",
    sky: 2,
    seconds: 48,
    suns: 6,
    fuel: 7,
    lock: 54,
    combo: 7,
    giants: 5,
    speed: 32,
    storm: 5,
    radius: 68,
    twins: true,
    spin: 0,
  },
  {
    name: "Delta",
    sky: 3,
    seconds: 50,
    suns: 7,
    fuel: 8,
    lock: 58,
    combo: 8,
    giants: 5,
    speed: 34,
    storm: 4,
    radius: 72,
    twins: true,
    spin: -0.4,
  },
  {
    name: "Orion",
    sky: 3,
    seconds: 52,
    suns: 8,
    fuel: 8,
    lock: 60,
    combo: 8,
    giants: 5,
    speed: 38,
    storm: 4,
    radius: 78,
    twins: true,
    spin: 0.46,
  },
];
export const classic: Zone = {
  ...zones[2],
  name: "60 s",
  sky: 0,
  seconds: rules.seconds,
  suns: 0,
  lock: 0,
  fuel: 8,
  giants: 3,
  speed: 23,
  storm: 6,
  radius: 58,
};
export const seedFor = (level: number) =>
  (Math.imul(level, 2654435761) ^ 0x298bc11) >>> 0;
export type Point = { x: number; y: number };
export type Body = Point & {
  vx: number;
  vy: number;
  r: number;
  color: string;
  giant?: boolean;
  skin?: number;
};
export type Flare = Point & { r: number; age: number };
export const colors = [
  "#53ddff",
  "#ffa654",
  "#b4fc86",
  "#b999ff",
  "#5bf1c7",
  "#ff8db4",
];
export const fixed = (n: number) => Math.round(n * 1000) / 1000;
export function distance(a: Point, b: Point) {
  return Math.hypot(a.x - b.x, a.y - b.y);
}
// Keep generator state separate from rendering and audio. A checkpoint restores
// the exact next sample, including after a spawn exhausts its placement budget.
export class Field {
  state: number;
  constructor(seed: number) {
    this.state = seedFor(seed);
  }
  pick(n: number) {
    this.state = (Math.imul(this.state, 1664525) + 1013904223) >>> 0;
    return Math.floor((n * this.state) / 4294967296);
  }
  body(giant: boolean, radius: number, pace: number): Body {
    const r = giant
      ? Math.min(39, Math.max(17, radius + 3) + this.pick(10))
      : 5 + this.pick(6);
    const skin = this.pick(colors.length);
    const a = (this.pick(360) * Math.PI) / 180;
    const speed = (pace + this.pick(19)) * (giant ? 0.81 : 1);
    return {
      x: 0,
      y: 0,
      vx: fixed(speed * Math.cos(a)),
      vy: fixed(speed * Math.sin(a)),
      r,
      color: colors[skin],
      skin,
      giant,
    };
  }
  // Pick the clearest of a bounded set, with a deterministic far-side fallback.
  place(origin: Point, others: Body[], radius: number, space: number) {
    const pad = radius + 9;
    let best = {
        x: origin.x > 180 ? pad : 360 - pad,
        y: origin.y > 204 ? pad : 408 - pad,
      },
      max = -Infinity;
    for (let i = 0; i < rules.tries; i++) {
      const pt = {
        x: pad + this.pick(360 - 2 * pad),
        y: pad + this.pick(408 - 2 * pad),
      };
      if (distance(pt, origin) < space) continue;
      let gap = Infinity;
      for (const b of others)
        gap = Math.min(gap, distance(b, pt) - b.r - radius);
      if (gap > max) {
        max = gap;
        best = pt;
      }
      if (gap >= 14) break;
    }
    return best;
  }
}
