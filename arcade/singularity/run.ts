import type { Copy } from "../kit/core";
import { Round, clamp, dirs, dx, dy, type Touch } from "../quick/model";
import {
  Field,
  classic,
  distance,
  fixed,
  seedFor,
  zones,
  rules as R,
  type Body,
  type Flare,
  type Point,
} from "./space";
import { paint } from "./art";
import type { Cue } from "./sound";
export class Play extends Round {
  x = 180;
  y = 204;
  targetX = 180;
  targetY = 204;
  elapsed = 0;
  life = R.hearts;
  charge = 2;
  safe = 0;
  wave = 0;
  mass = 0;
  chain = 0;
  peak = 0;
  last = -R.chain;
  food = 0;
  suns = 0;
  fuel = 0;
  pulses = 0;
  giants = 0;
  lock = 0;
  hits = 0;
  sun: Point | null = null;
  flares: Flare[] = [];
  bodies: Body[] = [];
  nextStorm = 0;
  lastHurt: "giant" | "storm" | "none" = "none";
  field: Field;
  trail: Point[] = [];
  sparks: { x: number; y: number; age: number; ink: string; size: number }[] =
    [];
  lowMotion = false;
  cue = (event: Cue, x: number, chain: number) => {};
  constructor(
    seed: number,
    t: Copy,
    color: string,
    readonly level = 0,
  ) {
    super(level ? seedFor(level) : seed, t, color);
    this.field = new Field(this.seed);
    this.nextStorm = this.zone.storm * R.hz;
    for (let i = 0; i < this.zone.giants + 17; i++)
      this.bodies.push(this.spawn(i < this.zone.giants, true));
  }
  get zone() {
    return this.level ? zones[this.level - 1] : classic;
  }
  get chapter() {
    return this.level
      ? this.zone.sky
      : Math.min(3, Math.floor(this.elapsed / (15 * R.hz)));
  }
  get radius() {
    return Math.min(R.max, R.base + Math.sqrt(this.mass) * 1.85);
  }
  get remaining() {
    return Math.max(0, this.zone.seconds - Math.floor(this.elapsed / R.hz));
  }
  get started() {
    return this.active || this.over;
  }
  get ready() {
    return this.charge >= R.cost && !this.wave;
  }
  get stars() {
    return this.won
      ? 1 + Number(!this.hits) + Number(this.peak >= this.zone.combo)
      : 0;
  }
  get tilt() {
    return this.level ? this.zone.spin : [0, 0.22, -0.31, 0.38][this.chapter];
  }
  get near() {
    return !!this.sun && distance(this.sun, this) < this.radius + 15;
  }
  get danger() {
    return this.flares.find((f) => distance(this, f) < f.r + this.radius * 0.6);
  }
  get warning() {
    return !!this.danger;
  }
  private spawn(giant: boolean, initial = false) {
    const b = this.field.body(
      giant,
      Math.floor(this.radius),
      this.zone.speed + (this.level ? 0 : this.chapter * 4),
    );
    const pos = this.field.place(
      this,
      this.bodies,
      b.r,
      giant
        ? Math.max(124, this.radius + b.r + 70)
        : initial
          ? 40
          : this.radius + 54,
    );
    return Object.assign(b, pos);
  }
  private burst(at: Point, ink: string, size: number) {
    if (this.sparks.length < 16)
      this.sparks.push({ x: at.x, y: at.y, age: 0, ink, size });
  }
  private signal(event: Cue) {
    this.cue(event, this.x, this.chain);
  }
  key(a: string) {
    if (this.over) return;
    const i = dirs.indexOf(a);
    if (i >= 0) {
      this.active = true;
      this.targetX = this.x + dx[i] * 22;
      this.targetY = this.y + dy[i] * 22;
    } else if (a === "boost" || a === "ok") {
      if (!this.active) {
        this.active = true;
        this.signal("start");
        return;
      }
      if (!this.ready) return;
      this.charge = 0;
      this.pulses++;
      this.wave = R.pulse;
      this.safe = Math.max(this.safe, R.shield);
      this.signal("pulse");
    }
  }
  pointer(kind: Touch, x: number, y: number) {
    if (this.over) return;
    if (kind === "start" || kind === "move") {
      if (!this.active) this.signal("start");
      this.active = true;
      this.targetX = clamp(x, 0, 360);
      this.targetY = clamp(y, 0, 408);
    } else if (kind === "cancel") {
      this.targetX = this.x;
      this.targetY = this.y;
    }
  }
  private hurt(cause: "giant" | "storm") {
    if (this.safe || !this.life) return;
    this.life--;
    this.hits++;
    this.lastHurt = cause;
    this.safe = R.grace;
    this.chain = 0;
    this.charge = Math.min(R.cost, this.charge + 2);
    this.signal("hurt");
    this.burst(this, "#ff4572", 48);
  }
  private eat(b: Body) {
    this.food++;
    this.chain =
      this.elapsed - this.last < R.chain
        ? Math.min(R.combo, this.chain + 1)
        : 1;
    this.last = this.elapsed;
    this.peak = Math.max(this.peak, this.chain);
    this.mass += b.r / 5;
    const giant = !!b.giant;
    if (giant) this.giants++;
    this.score += Math.ceil((this.chain * b.r) / 2);
    const was = this.charge;
    if (!this.wave) this.charge = Math.min(R.cost, was + (giant ? 2 : 1));
    this.burst(b, b.color, b.r + 9);
    this.signal(giant ? "giant" : "eat");
    if (was < R.cost && this.charge === R.cost) this.signal("ready");
    if (!this.sun && ++this.fuel >= this.zone.fuel) {
      this.sun = this.field.place(this, this.bodies, 13, 145);
      this.signal("appear");
    }
  }
  private storms() {
    if (this.nextStorm && this.elapsed >= this.nextStorm) {
      const zone = this.zone,
        r = zone.radius + (this.level ? 0 : this.chapter * 4);
      this.flares.push({ x: this.x, y: this.y, age: 0, r });
      if (zone.twins || (!this.level && this.chapter >= 2)) {
        const x = 360 - this.x,
          y = 408 - this.y;
        if (distance({ x, y }, this) > r * 2)
          this.flares.push({ x, y, age: 0, r });
      }
      this.signal("warn");
      this.nextStorm +=
        R.hz * (zone.storm - (this.level ? 0 : this.chapter * 0.5));
    }
    for (let i = this.flares.length - 1; i >= 0; i--) {
      const f = this.flares[i];
      f.age++;
      if (f.age === R.warning) {
        this.cue("blast", f.x, 0);
        this.burst(f, "#ff764d", f.r);
      }
      if (f.age >= R.warning && distance(f, this) < f.r + this.radius * 0.6)
        this.hurt("storm");
      if (f.age >= R.warning + R.flare) this.flares.splice(i, 1);
    }
  }
  private move(b: Body, dt: number) {
    const d = Math.max(1, distance(this, b)),
      small = b.r < this.radius;
    const ax = (this.x - b.x) / d,
      ay = (this.y - b.y) / d;
    const pull =
      this.wave && d < R.reach
        ? small
          ? 860
          : -910
        : small && d < this.radius * 2.5
          ? 230
          : 0;
    const ox = b.vx,
      spin = this.tilt * dt;
    b.vx += pull * ax * dt - b.vy * spin;
    b.vy += pull * ay * dt + ox * spin;
    const cap = this.wave
      ? 234
      : small && pull
        ? 157
        : this.zone.speed + 24 + (this.level ? 0 : this.chapter * 4);
    const brake = Math.min(1, cap / Math.max(1, Math.hypot(b.vx, b.vy)));
    b.vx = fixed(b.vx * brake);
    b.vy = fixed(b.vy * brake);
    b.x = fixed(b.x + dt * b.vx);
    b.y = fixed(b.y + dt * b.vy);
    if (b.x < b.r || b.x > 360 - b.r) {
      b.x = clamp(b.x, b.r, 360 - b.r);
      b.vx *= -1;
    }
    if (b.y < b.r || b.y > 408 - b.r) {
      b.y = clamp(b.y, b.r, 408 - b.r);
      b.vy *= -1;
    }
  }
  step(dt: number, h = 0, v = 0) {
    for (let i = this.sparks.length - 1; i >= 0; i--)
      if (++this.sparks[i].age > R.break) this.sparks.splice(i, 1);
    if (!this.active || this.over) return;
    this.elapsed++;
    this.time = this.elapsed / R.hz;
    if (this.safe) this.safe--;
    if (this.elapsed - this.last >= R.chain) this.chain = 0;
    if (!this.lowMotion) {
      if (this.trail.length === 10) this.trail.shift();
      this.trail.push({ x: this.x, y: this.y });
    }
    const stride = R.speed * dt;
    if (h || v) {
      this.targetX = this.x + h * stride;
      this.targetY = this.y + v * stride;
    }
    const dx = this.targetX - this.x,
      dy = this.targetY - this.y;
    const k = Math.min(1, stride / Math.max(1, Math.hypot(dx, dy))),
      r = this.radius;
    this.x = fixed(clamp(this.x + dx * k, r, 360 - r));
    this.y = fixed(clamp(this.y + dy * k, r, 408 - r));
    this.storms();
    for (let i = 0; i < this.bodies.length && this.life; i++) {
      const b = this.bodies[i];
      this.move(b, dt);
      if (distance(b, this) >= this.radius + b.r * 0.72) continue;
      if (b.r < this.radius) this.eat(b);
      else this.hurt("giant");
      this.bodies[i] = this.spawn(!!b.giant);
    }
    if (this.wave) this.wave--;
    if (this.near) this.lock++;
    else this.lock = Math.max(0, this.lock - 2);
    if (this.life && this.sun && this.near && this.lock >= this.zone.lock) {
      this.lock = 0;
      this.burst(this.sun, "#ffdd69", 42);
      this.suns++;
      this.score += 100 + this.chain * 10;
      this.fuel = 0;
      this.sun = null;
      if (this.suns % 3 === 0) this.life = Math.min(R.hearts, this.life + 1);
      this.charge = Math.min(R.cost, this.charge + 3);
      this.signal("sun");
    }
    const goal = this.level
      ? this.suns >= this.zone.suns
      : this.remaining === 0;
    if (!this.life || goal || !this.remaining) {
      this.end(!!this.life && goal);
      this.active = false;
    }
  }
  paint(c: CanvasRenderingContext2D) {
    paint(c, this);
  }
  snapshot() {
    return {
      level: this.level,
      x: this.x,
      y: this.y,
      mass: this.mass,
      life: this.life,
      elapsed: this.elapsed,
      chain: this.chain,
      peak: this.peak,
      food: this.food,
      suns: this.suns,
      sun: this.sun ?? undefined,
      charge: this.charge,
      pulses: this.pulses,
      warning: this.warning,
      ready: this.ready,
      remaining: this.remaining,
      stars: this.stars,
    };
  }
}
