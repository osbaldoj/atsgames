import { flightRules as rules, type Route, outfits, lanterns } from "./routes";
export const clamp = (v: number, min: number, max: number) =>
  Math.max(min, Math.min(max, v));
export const tuning = { speed: 330, drag: 7, pulse: 210 };
export const paths = [
  [0, -1, 0, 1],
  [1, 1, 0, -1],
  [-1, 0, 1, 0],
  [0, 0, 1, 1],
  [1, 0, -1, -1],
  [0, 1, 1, 0],
  [0, -1, -1, 0],
  [-1, 0, 0, -1],
];
// Side trails trade the easy center line for a cosmetic. The original score,
// seeded obstacle stream and challenge physics stay independent of these pickups.
export const petalTrail = {
  period: 4,
  first: 2,
  edge: 55,
  radius: 30,
  unlock: outfits[3].cost,
};
export function petalOffset(index: number, half: number) {
  const step = (index - petalTrail.first) / petalTrail.period;
  return Number.isInteger(step) && step >= 0
    ? (step % 2 ? -1 : 1) * (half - petalTrail.edge)
    : 0;
}
export type Signal =
  | "light"
  | "shield"
  | "block"
  | "phase"
  | "trio"
  | "petal"
  | "take"
  | "hit"
  | "power"
  | "gate"
  | "secret";
export type Gate = {
  track?: boolean;
  light?: number;
  pulse?: number;
  shield?: number;
  petal: number;
  secret: number;
  index: number;
  x: number;
  base: number;
  sway: number;
  half: number;
  passed: boolean;
  trail: { x: number; y: number; taken: boolean }[];
};
export function center(g: Gate, t: number) {
  return g.base + g.sway * Math.sin(t * 2.7 + g.index);
}
export function opening(g: Gate, t: number) {
  return g.half - ((g.pulse || 0) * (1 + Math.sin(t * 3 + g.index))) / 2;
}
export function secretReach(g: Gate, t: number, campaign: boolean) {
  return campaign ? opening(g, t) - rules.beeRadius : 44;
}
export function dropY(g: Gate, d: Gate["trail"][number], t: number) {
  return d.y + (g.sway && g.track ? center(g, t) - g.base : 0);
}
export class Flight {
  gates: Gate[] = [];
  lift = 0;
  time = 0;
  x = 0;
  y = 360;
  speed = 0;
  life: number = rules.lives;
  shield = false;
  lights = 0;
  guards = 0;
  blooms = 0;
  perfect = 0;
  get finishX() {
    return this.route
      ? rules.first +
          (this.route.path.length - 1) * rules.spacing +
          rules.approach
      : Infinity;
  }
  get won() {
    return this.life > 0 && this.x >= this.finishX;
  }
  get stars() {
    return this.won && this.route
      ? 1 +
          Number(this[this.route.goal] >= this.route.target) +
          Number(this.life === rules.lives)
      : 0;
  }
  nectar = 0;
  chain = 0;
  power = 0;
  cool = 0;
  points = 0;
  honey = 0;
  petals = 0;
  passed = 0;
  active = false;
  index = 0;
  next = 400;
  pattern = 0;
  readonly startSeed: number;
  constructor(
    public seed: number,
    public emit: (s: Signal) => void = () => {},
    public setup = tuning,
    public route?: Route,
  ) {
    this.startSeed = seed;
    if (route) this.next = rules.first;
    this.populate();
  }
  get zone() {
    return this.route?.zone ?? Math.floor(this.passed / 8) % 5;
  }
  get pace() {
    return this.route?.pace ?? Math.min(235, 153 + this.passed * 1.5);
  }
  get score() {
    return Math.floor(this.x / 10) + this.points;
  }
  populate() {
    while (this.next < this.x + 1600) {
      if (this.route) {
        const seg = this.route.path[this.index];
        if (!seg) break;
        const index = this.index++;
        const half = seg.fork ? rules.forkHalf : this.route.half;
        const sign = index % 2 ? 1 : -1;
        const base = 360 + (seg.fork ? sign * rules.forkOffset : seg.height);
        const prev = this.gates.at(-1)?.base ?? 360;
        const from = seg.fork || this.gates.at(-1)?.shield ? 360 : prev;
        const trail = [0, 1, 2].map((j) => ({
          x: this.next - (2 - j) * 62 - (seg.fork ? 76 : 0),
          y: base + (from - base) * (2 - j) * 0.17,
          taken: false,
        }));
        this.gates.push({
          index,
          x: this.next,
          base,
          half,
          trail,
          secret: seg.fork ? 360 - sign * rules.forkOffset : 0,
          shield: seg.fork ? base : 0,
          petal: (seg.petal || 0) * (half - rules.petalInset),
          track: true,
          light: seg.light,
          passed: false,
          sway: seg.sway || 0,
          pulse: seg.pulse || 0,
        });
        this.next += rules.spacing;
        continue;
      }
      const i = this.index++;
      if (i % 4 === 0) {
        this.seed = (Math.imul(this.seed, 1664525) + 1013904223) >>> 0;
        this.pattern = i === 0 ? 0 : (this.seed >>> 16) % paths.length;
      }
      const level = paths[this.pattern][i % 4];
      const zone = Math.floor(i / 8) % 5;
      const target = 360 + level * [85, 104, 95, 88, 116][zone];
      const prior = this.gates.at(-1)?.base ?? 360;
      const base = clamp(target, prior - 112, prior + 112);
      const secret = i % 8 === 5 ? (base > 360 ? 132 : 586) : 0;
      const prev = this.gates.at(-1);
      const trail = [0, 1, 2].map((j) => ({
        x: this.next - 100 + j * 50,
        y: base + ((prev?.base ?? base) - base) * (2 - j) * 0.16,
        taken: false,
      }));
      const half = Math.max(111, 142 - i * 1.4);
      this.gates.push({
        petal: petalOffset(i, half),
        secret,
        index: i,
        x: this.next,
        base,
        sway: secret ? 0 : i % 3 === 2 || zone === 2 ? 26 : 0,
        half,
        passed: false,
        trail,
      });
      this.next += [267, 246, 294, 239, 270][zone];
    }
  }
  step(hold: boolean, tap = false) {
    const dt = 1 / 60;
    if (hold || tap) this.active = true;
    if (!this.active || !this.life || this.won) return;
    const { pulse, speed, drag } = this.setup;
    this.time += dt;
    this.power = Math.max(0, this.power - dt);
    this.cool = Math.max(0, this.cool - dt);
    if (this.route && this.passed === this.route.path.length) {
      // After the final gate glide to the hive, regardless of held input.
      const frames = Math.max(1, (this.finishX - this.x) / this.pace / dt);
      this.y += (360 - this.y) / frames;
      this.speed *= 0.9;
      this.x += this.pace * dt;
      return;
    }
    if (tap) {
      this.speed = Math.min(this.speed, -pulse);
      this.lift = 0.11;
    }
    this.lift -= dt;
    this.speed +=
      ((hold || this.lift > 0 ? -speed : speed) - this.speed) *
      (1 - Math.exp(-drag * dt));
    this.y = clamp(this.y + this.speed * dt, 84, 654);
    this.x += this.pace * dt;
    for (const g of this.gates) {
      const dx = g.x - this.x;
      if (this.route && g.passed) continue;
      for (const dot of g.trail) {
        if (
          !dot.taken &&
          Math.hypot(dot.x - this.x, dropY(g, dot, this.time) - this.y) <
            (this.power ? 132 : 38)
        ) {
          dot.taken = true;
          this.honey++;
          this.chain++;
          this.points += 10 * Math.min(5, 1 + Math.floor(this.chain / 5));
          this.emit("take");
          if (!this.power && ++this.nectar === rules.charge) {
            this.nectar = 0;
            this.power = rules.comet;
            this.emit("power");
          }
        }
      }
      if (!g.passed && dx <= 0) {
        g.passed = true;
        if (
          g.petal &&
          Math.abs(this.y - center(g, this.time) - g.petal) <= petalTrail.radius
        ) {
          this.petals++;
          this.emit("petal");
        }
        if (
          g.light &&
          Math.abs(this.y - center(g, this.time) - g.light) <= lanterns.reach
        ) {
          this.lights++;
          this.points += lanterns.bonus;
          this.emit("light");
          if (this.lights % lanterns.chain === 0 && !this.shield) {
            this.shield = true;
            this.emit("shield");
          }
        }
        this.passed++;
        const safe = opening(g, this.time) - rules.beeRadius;
        if (this.route && g.trail.every((d) => d.taken)) {
          this.perfect++;
          this.points += rules.perfectBonus;
          this.emit("trio");
        }
        if (
          g.secret &&
          Math.abs(this.y - g.secret) < secretReach(g, this.time, !!this.route)
        ) {
          this.points += rules.bloomPoints;
          this.blooms++;
          this.power = this.route
            ? Math.max(this.power, rules.bloom)
            : rules.bloom;
          this.emit("secret");
        } else if (g.shield && Math.abs(this.y - g.shield) <= safe) {
          this.guards++;
          this.shield = true;
          this.points += 20;
          this.emit("shield");
        } else if (
          !this.power &&
          !this.cool &&
          Math.abs(this.y - center(g, this.time)) > safe
        ) {
          this.cool = 1;
          if (this.shield) {
            this.shield = false;
            this.emit("block");
          } else {
            this.life--;
            this.chain = 0;
            this.emit("hit");
          }
        } else {
          this.points += 20;
          if (this.power && Math.abs(this.y - center(g, this.time)) > safe)
            this.emit("phase");
          this.emit("gate");
        }
      }
    }
    if (this.gates.length && this.gates[0].x < this.x - 340) this.gates.shift();
    this.populate();
  }
}
