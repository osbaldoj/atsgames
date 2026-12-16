import { Round, dirs, clamp, W, H, type Touch, random } from "../quick/model";
import type { Copy } from "../kit/core";
import { paintFlight } from "./scene";
import type { Cue } from "./sound";

export const rules = {
  pulse: 4.5,
  guard: 0.68,
  radius: 76,
  warning: 1.35,
  strike: 46,
  chain: 1.55,
  intermission: 2.45,
  maxHull: 3,
  invincible: 1.6,
  rapid: 3.2,
  charge: 1.15,
  turnSpeed: 218,
  fire: 0.295,
};
export const sectors = [
  {
    name: ["Blue drift", "Deriva azul"],
    sky: "#14547b",
    rim: "#74eeff",
    planet: "#17779c",
  },
  {
    name: ["Ember reef", "Arrecife solar"],
    sky: "#842d31",
    rim: "#ffbe6a",
    planet: "#c55532",
  },
  {
    name: ["Violet belt", "Cinturón violeta"],
    sky: "#512e86",
    rim: "#d5adff",
    planet: "#6b4dcd",
  },
  {
    name: ["Jade storm", "Tormenta de jade"],
    sky: "#126058",
    rim: "#63ffe2",
    planet: "#1d827d",
  },
] as const;
type Point = { x: number; y: number };
type Body = Point & { r: number; vx: number; vy: number };
export type Rock = Body & {
  id: number;
  kind: "stone" | "core" | "comet" | "chip";
  hp: number;
  flash: number;
};
type Loot = Point & { kind: "gem" | "repair" | "rapid"; life: number };
const distance = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
const move = (a: Point, b: Point, amount: number) => {
  const k = Math.min(1, amount / Math.max(0.001, distance(a, b)));
  a.x += (b.x - a.x) * k;
  a.y += (b.y - a.y) * k;
};
// A perimeter lattice keeps even the largest silhouettes apart. Each edge
// supplies four or five slots, leaving spare sites if the ship is near a wall.
const slots: Point[] = [];
for (const x of [32, 106, 180, 254, 328])
  for (const y of [32, H - 32]) slots.push({ x, y });
for (const x of [32, W - 32])
  for (const y of [101, 170, 239, 308]) slots.push({ x, y });

export function formation(seed: number, wave: number, p: Point) {
  const rand = random((seed ^ Math.imul(0x9e3779b9, wave)) >>> 0);
  const count = Math.min(10, wave + 3),
    pattern = wave === 1 ? 0 : 1 + Math.floor(rand() * 3);
  const choices = slots.filter((s) => distance(s, p) > 123);
  const speed = 40 + Math.min(63, (wave - 1) * 4.5);
  return Array.from({ length: count }, (_, i): Rock => {
    const [{ x, y }] = choices.splice(Math.floor(rand() * choices.length), 1);
    const kind =
      wave >= 3 && i % 5 === 1
        ? "comet"
        : wave >= 2 && i % 4 === 0
          ? "core"
          : "stone";
    const r = kind === "comet" ? 16 : 23 + Math.floor(rand() * 7);
    const base = Math.atan2(p.y - y, p.x - x);
    const skew =
      pattern === 1
        ? 0.58
        : pattern === 2
          ? -0.62
          : pattern === 3
            ? i % 2
              ? 0.42
              : -0.42
            : 0;
    const a = base + skew + (rand() - 0.5) * 0.65;
    const v = speed * (0.88 + rand() * 0.32) * (kind === "comet" ? 1.48 : 1);
    return {
      x,
      y,
      r,
      kind,
      id: Math.floor(rand() * 65536),
      hp: kind === "core" ? 2 : 1,
      flash: 0,
      vx: Math.cos(a) * v,
      vy: Math.sin(a) * v,
    };
  });
}
function drift(b: Body, dt: number) {
  b.x += b.vx * dt;
  b.y += b.vy * dt;
  if (b.x < b.r || b.x > W - b.r) {
    b.x = clamp(b.x, b.r, W - b.r);
    b.vx = b.x === b.r ? Math.abs(b.vx) : -Math.abs(b.vx);
  }
  if (b.y < b.r || b.y > H - b.r) {
    b.y = clamp(b.y, b.r, H - b.r);
    b.vy = b.y === b.r ? Math.abs(b.vy) : -Math.abs(b.vy);
  }
}

export class Play extends Round {
  x = W / 2;
  y = H / 2;
  targetX = this.x;
  targetY = this.y;
  angle = -Math.PI / 2;
  rocks: Rock[] = [];
  bolts: Body[] = [];
  loot: Loot[] = [];
  shield = rules.maxHull;
  safe = 0;
  guard = 0;
  pulse = 0;
  cool = 0;
  rapid = 0;
  combo = 0;
  chain = 0;
  wave = 1;
  breakTime = 0;
  nextStrike = 2.2;
  impact = { x: 0, y: 0, remaining: 0 };
  cause: "strike" | "rock" = "rock";
  collected = 0;
  returns = 0;
  bestChain = 0;
  usedPulse = false;
  engaged = 0;
  moved = false;
  dodged = false;
  cue = (event: Cue, x: number) => {};
  reduced = false;
  get cleared() {
    const count = Math.min(10, this.wave + 3);
    const cometCount = this.wave < 3 ? 0 : Math.ceil((count - 1) / 5);
    const remaining = this.rocks.reduce(
      (n, r) => n + (r.kind === "stone" || r.kind === "core" ? 3 : 1),
      0,
    );
    return 1 - remaining / (3 * count - 2 * cometCount);
  }
  get sector() {
    return Math.floor((this.wave - 1) / 3) % sectors.length;
  }
  get zone() {
    const [en, es] = sectors[this.sector].name;
    return this.t(en, es);
  }
  constructor(seed: number, t: Copy, color: string) {
    super(seed, t, color);
    this.spawn();
  }
  spawn() {
    this.rocks = formation(this.seed, this.wave, this);
    this.breakTime = 0;
  }
  key(action: string) {
    if (
      this.over ||
      !(dirs.includes(action) || action === "boost" || action === "ok")
    )
      return;
    if (!this.active) {
      this.active = true;
      this.cue("start", this.x);
      return;
    }
    if (action !== "boost" || this.pulse > 0) return;
    this.engaged = 2;
    this.usedPulse = true;
    this.guard = rules.guard;
    this.pulse = rules.pulse;
    this.cue("pulse", this.x);
    this.blast(rules.radius);
  }
  pointer(type: Touch, x: number, y: number) {
    if (type === "cancel") {
      this.targetX = this.x;
      this.targetY = this.y;
    }
    if (type === "start" || type === "move") {
      this.key("ok");
      this.targetX = clamp(x, 14, W - 14);
      this.targetY = clamp(y, 14, H - 14);
    }
  }
  blast(radius: number) {
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      if (distance(r, this) < radius + r.r) this.shatter(i, true);
    }
  }
  shatter(i: number, pulse = false) {
    const r = this.rocks[i];
    if (!pulse && --r.hp > 0) {
      r.flash = 0.16;
      this.cue("armor", r.x);
      return;
    }
    this.rocks.splice(i, 1);
    this.chain = rules.chain;
    this.combo = this.engaged ? Math.min(this.combo + 1, 5) : 1;
    this.bestChain = Math.max(this.bestChain, this.combo);
    const large = r.kind === "stone" || r.kind === "core";
    this.hit(
      (large ? 15 : 25) * this.combo,
      r.x,
      r.y,
      r.kind === "core" ? "#ffb654" : "#91eaff",
    );
    this.cue(large ? "rock" : "chip", r.x);
    if (large) {
      this.loot.push({ x: r.x, y: r.y, kind: "gem", life: 4 });
      if (!pulse)
        for (const side of [-1, 1]) {
          const a = Math.atan2(r.vy, r.vx) + side * 1.05,
            v = Math.min(155, 75 + this.wave * 5);
          this.rocks.push({
            ...r,
            id: r.id + side,
            kind: "chip",
            r: r.r * 0.48,
            hp: 1,
            x: r.x + side * 7,
            vx: v * Math.cos(a),
            vy: v * Math.sin(a),
          });
        }
    }
  }
  damage(cause: Play["cause"]) {
    if (this.safe > 0 || this.guard > 0) return;
    this.safe = rules.invincible;
    this.combo = this.chain = 0;
    this.cause = cause;
    this.hit(0, this.x, this.y, "#ff5268");
    this.cue("damage", this.x);
    if (--this.shield === 0) this.end();
  }
  strike(dt: number) {
    const m = this.impact;
    if (m.remaining > 0) {
      m.remaining = Math.max(0, m.remaining - dt);
      if (!m.remaining) {
        this.hit(0, m.x, m.y, "#ff575e");
        if (distance(this, m) >= rules.strike) {
          this.dodged = true;
          this.cue("miss", m.x);
        } else if (this.guard > 0) {
          this.returns++;
          this.hit(250, this.x, this.y, "#ffe178");
          this.blast(rules.radius * 1.78);
          this.cue("return", this.x);
        } else this.damage("strike");
      }
    }
    if ((this.nextStrike -= dt) <= 0) {
      this.impact = { x: this.x, y: this.y, remaining: rules.warning };
      this.nextStrike = Math.max(2.55, 4.65 - this.wave * 0.19);
      this.cue("alert", this.x);
    }
  }
  collect(dt: number) {
    for (let i = this.loot.length - 1; i >= 0; i--) {
      const g = this.loot[i];
      if ((g.life -= dt) <= 0) {
        this.loot.splice(i, 1);
        continue;
      }
      if (g.kind === "gem" && distance(g, this) < 51) move(g, this, 160 * dt);
      if (distance(g, this) > 21) continue;
      this.loot.splice(i, 1);
      if (g.kind === "gem") {
        this.pulse = Math.max(0, this.pulse - rules.charge);
        this.collected++;
        this.rapid = Math.max(this.rapid, rules.rapid);
        this.hit(50, g.x, g.y, "#62ffe6");
      } else {
        if (g.kind === "repair")
          this.shield = Math.min(rules.maxHull, this.shield + 1);
        else {
          this.rapid = 7;
          this.hit(150, g.x, g.y, "#ffcd61");
        }
        this.loot = this.loot.filter((x) => x.kind === "gem");
        this.breakTime = Math.min(0.45, this.breakTime);
        this.cue(g.kind, this.x);
        return;
      }
      this.cue(g.kind, this.x);
    }
  }
  step(dt: number, h: number, v: number) {
    for (let i = this.bursts.length - 1; i >= 0; i--)
      if ((this.bursts[i].age += dt) > 0.58) this.bursts.splice(i, 1);
    if (!this.active || this.over) return;
    if (h || v) {
      this.targetX = clamp(this.x + h * dt * rules.turnSpeed, 14, W - 14);
      this.targetY = clamp(this.y + v * dt * rules.turnSpeed, 14, H - 14);
    }
    if (distance(this, { x: this.targetX, y: this.targetY }) > 1)
      this.engaged = 2;
    move(this, { x: this.targetX, y: this.targetY }, rules.turnSpeed * dt);
    if (Math.hypot(this.x - W / 2, this.y - H / 2) > 19) this.moved = true;
    for (const k of [
      "safe",
      "guard",
      "pulse",
      "rapid",
      "cool",
      "chain",
      "engaged",
    ] as const)
      this[k] = Math.max(0, this[k] - dt);
    if (!this.chain) this.combo = 0;
    this.collect(dt);
    if (this.breakTime > 0) {
      if ((this.breakTime -= dt) <= 0) {
        this.loot = this.loot.filter((g) => g.kind === "gem");
        this.wave++;
        this.spawn();
      }
      return;
    }
    this.strike(dt);
    if (this.over) return;
    const near = this.rocks.reduce<Rock | undefined>(
      (a, b) =>
        !a || distance(b, this) - b.r < distance(a, this) - a.r ? b : a,
      undefined,
    );
    if (near) {
      const lead = Math.min(0.22, distance(this, near) / 445) * 0.7;
      this.angle = Math.atan2(
        near.y + lead * near.vy - this.y,
        near.x + lead * near.vx - this.x,
      );
      if (!this.cool) {
        this.cool = this.rapid ? 0.155 : rules.fire;
        this.bolts.push({
          x: this.x,
          y: this.y,
          r: 3,
          vx: 445 * Math.cos(this.angle),
          vy: 445 * Math.sin(this.angle),
        });
        this.cue("bolt", this.x);
      }
    }
    for (const b of this.bolts) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      drift(r, dt);
      r.flash = Math.max(0, r.flash - dt);
      const b = this.bolts.find((b) => b.r && distance(b, r) < r.r + b.r);
      if (b) {
        b.r = 0;
        this.shatter(i);
      } else if (distance(this, r) < r.r + 7) {
        if (this.guard > 0) this.shatter(i, true);
        else {
          this.damage("rock");
          if (this.over) return;
        }
      }
    }
    this.bolts = this.bolts.filter(
      (b) => b.r && b.x > 0 && b.x < W && b.y > 0 && b.y < H,
    );
    if (!this.rocks.length && this.impact.remaining <= 0) {
      this.bolts = [];
      this.cue("wave", this.x);
      const choice = this.wave % 2 === 0;
      this.breakTime = choice ? rules.intermission : 0.85;
      if (choice) {
        const y = this.y > H / 2 ? H * 0.31 : H * 0.69;
        this.loot.push({
          kind: "rapid",
          x: W * 0.31,
          y,
          life: rules.intermission + 0.1,
        });
        if (this.shield < rules.maxHull)
          this.loot.push({
            kind: "repair",
            x: W * 0.69,
            y,
            life: rules.intermission + 0.1,
          });
      }
      this.nextStrike = Math.max(1.8, this.nextStrike);
    }
  }
  paint(c: CanvasRenderingContext2D) {
    paintFlight(c, this);
  }
  snapshot() {
    return {
      x: this.x,
      y: this.y,
      rocks: this.rocks.length,
      shield: this.shield,
      wave: this.wave,
      combo: this.combo,
      pulse: this.pulse,
      guard: this.guard,
      rapid: this.rapid,
      returns: this.returns,
      impact: this.impact.remaining,
      collected: this.collected,
      breakTime: this.breakTime,
    };
  }
}
