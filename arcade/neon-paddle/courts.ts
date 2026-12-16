export const rules = {
  hz: 60,
  left: 16,
  right: 344,
  top: 42,
  bottom: 366,
  contact: 14,
  half: 37,
  reach: 43,
  stride: 420,
  launch: 259,
  rallySpeed: 280,
  accel: 11,
  ceiling: 422,
  smashSpeed: 538,
  charge: 2,
  window: 23,
  delay: 32,
  readAfter: 4,
  readSpeed: 1.35,
  readLead: 0.25,
  heatAt: 6,
  heatSpan: 9,
  minSpeed: 0.36,
  goal: 7,
  circuitGoal: 5,
};
export type Pattern = "slide" | "arc" | "pair" | "gate" | "orbit" | "split";
export type Rival = {
  name: string;
  venue: number;
  pattern: Pattern;
  tempo: number;
  speed: number;
  anticipation: number;
  reaction: number;
  bias: number;
  attack: number;
  style: "angle" | "chase" | "bank" | "mix";
  limit: number;
};
export const rivals: Rival[] = [
  {
    name: "Pip",
    venue: 0,
    attack: 0,
    pattern: "slide",
    tempo: 1.1,
    speed: 139,
    anticipation: 0.05,
    reaction: 11,
    bias: 0.25,
    style: "angle",
    limit: 3,
  },
  {
    name: "Volt",
    venue: 0,
    attack: 0,
    pattern: "arc",
    tempo: 1.3,
    speed: 163,
    anticipation: 0.11,
    reaction: 10,
    bias: 0.34,
    style: "chase",
    limit: 3,
  },
  {
    name: "Skye",
    venue: 1,
    attack: 8,
    pattern: "pair",
    tempo: 1.35,
    speed: 188,
    anticipation: 0.14,
    reaction: 9,
    bias: 0.42,
    style: "bank",
    limit: 3,
  },
  {
    name: "Lux",
    venue: 1,
    attack: 6,
    pattern: "slide",
    tempo: 2.05,
    speed: 206,
    anticipation: 0.17,
    reaction: 8,
    bias: 0.52,
    style: "angle",
    limit: 2,
  },
  {
    name: "Rio",
    venue: 2,
    attack: 6,
    pattern: "gate",
    tempo: 1.65,
    speed: 226,
    anticipation: 0.21,
    reaction: 7,
    bias: 0.59,
    style: "chase",
    limit: 2,
  },
  {
    name: "Flux",
    venue: 2,
    attack: 4,
    pattern: "orbit",
    tempo: 1.76,
    speed: 247,
    anticipation: 0.24,
    reaction: 6,
    bias: 0.63,
    style: "bank",
    limit: 2,
  },
  {
    name: "Jade",
    venue: 3,
    attack: 4,
    pattern: "split",
    tempo: 1.9,
    speed: 267,
    anticipation: 0.27,
    reaction: 5,
    bias: 0.68,
    style: "mix",
    limit: 1,
  },
  {
    name: "Nova",
    venue: 3,
    attack: 4,
    pattern: "gate",
    tempo: 2.18,
    speed: 284,
    anticipation: 0.31,
    reaction: 4,
    bias: 0.73,
    style: "mix",
    limit: 1,
  },
];
export const classic: Rival = {
  ...rivals[2],
  name: "Echo",
  attack: 6,
  tempo: 1.64,
  pattern: "slide",
  venue: 0,
  style: "mix",
};
export function bracketSeed(n: number) {
  return (0x102413 ^ Math.imul(n, 0x9e3779b1)) >>> 0;
}
export type Bumper = {
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
};
export function bumpers(rival: Rival, phase: number, out: Bumper[]) {
  const a = phase,
    rate = rival.tempo;
  let index = 0;
  function add(x: number, y: number, r: number, vx: number, vy: number) {
    const b = out[index] ?? (out[index] = { x, y, r, vx, vy });
    b.x = x;
    b.y = y;
    b.r = r;
    b.vx = vx * rate;
    b.vy = vy * rate;
    index++;
  }
  const sin = Math.sin(a),
    cos = Math.cos(a);
  switch (rival.pattern) {
    case "slide":
      add(180 + 88 * sin, 204, 18, 88 * cos, 0);
      break;
    case "arc":
      add(180 + 104 * sin, 204 + 35 * cos, 18, 104 * cos, -35 * sin);
      break;
    case "pair":
      for (const d of [-1, 1])
        add(180 + d * 76 + 43 * sin, 204 + d * 23, 15, 43 * cos, 0);
      break;
    case "gate":
      for (const d of [-1, 1])
        add(
          180 + d * (86 + 43 * cos),
          204 + d * 29 * sin,
          15,
          -d * 43 * sin,
          d * 29 * cos,
        );
      break;
    case "orbit":
      for (const d of [-1, 1])
        add(
          180 + d * 86 * cos,
          204 + d * 58 * sin,
          15,
          -d * 86 * sin,
          d * 58 * cos,
        );
      break;
    case "split":
      for (const d of [-1, 1])
        add(180 + d * 94 * sin, 204 + d * 48, 15, d * 94 * cos, 0);
  }
  out.length = index;
}
