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
type Signal = "take" | "hit" | "power" | "gate" | "secret";
export type Gate = {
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
export class Flight {
  gates: Gate[] = [];
  lift = 0;
  time = 0;
  x = 0;
  y = 360;
  speed = 0;
  life = 3;
  nectar = 0;
  chain = 0;
  power = 0;
  cool = 0;
  points = 0;
  honey = 0;
  passed = 0;
  active = false;
  index = 0;
  next = 400;
  pattern = 0;
  constructor(
    public seed: number,
    public emit: (s: Signal) => void = () => {},
    public setup = tuning,
  ) {
    this.populate();
  }
  get zone() {
    return Math.floor(this.passed / 8) % 5;
  }
  get pace() {
    return Math.min(235, 153 + this.passed * 1.5);
  }
  get score() {
    return Math.floor(this.x / 10) + this.points;
  }
  populate() {
    while (this.next < this.x + 1600) {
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
      this.gates.push({
        secret,
        index: i,
        x: this.next,
        base,
        sway: secret ? 0 : i % 3 === 2 || zone === 2 ? 26 : 0,
        half: Math.max(111, 142 - i * 1.4),
        passed: false,
        trail,
      });
      this.next += [267, 246, 294, 239, 270][zone];
    }
  }
  step(hold: boolean, tap = false) {
    const dt = 1 / 60;
    if (hold || tap) this.active = true;
    if (!this.active || !this.life) return;
    const { pulse, speed, drag } = this.setup;
    this.time += dt;
    this.power = Math.max(0, this.power - dt);
    this.cool = Math.max(0, this.cool - dt);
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
      for (const dot of g.trail) {
        if (
          !dot.taken &&
          Math.hypot(dot.x - this.x, dot.y - this.y) < (this.power ? 132 : 38)
        ) {
          dot.taken = true;
          this.honey++;
          this.chain++;
          this.points += 10 * Math.min(5, 1 + Math.floor(this.chain / 5));
          this.emit("take");
          if (!this.power && ++this.nectar === 12) {
            this.nectar = 0;
            this.power = 4;
            this.emit("power");
          }
        }
      }
      if (!g.passed && dx <= 0) {
        g.passed = true;
        this.passed++;
        if (g.secret && Math.abs(this.y - g.secret) < 44) {
          this.points += 300;
          this.power = 3;
          this.emit("secret");
        } else if (
          !this.power &&
          !this.cool &&
          Math.abs(this.y - center(g, this.time)) > g.half - 18
        ) {
          this.life--;
          this.chain = 0;
          this.cool = 1;
          this.emit("hit");
        } else {
          this.points += 20;
          this.emit("gate");
        }
      }
    }
    if (this.gates[0].x < this.x - 340) this.gates.shift();
    this.populate();
  }
}
