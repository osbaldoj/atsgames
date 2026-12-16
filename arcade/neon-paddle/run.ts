import type { Copy } from "../kit/core";
import { clamp, type Touch } from "../quick/model";
import { Stage, action, ball } from "../quick/series";
import {
  bracketSeed,
  bumpers,
  classic,
  rivals,
  rules as R,
  type Bumper,
} from "./courts";
import type { Cue } from "./sound";
import { paint } from "./art";
const tau = Math.PI * 2;
const lower = R.bottom - R.contact,
  upper = R.top + R.contact;
const center = (R.left + R.right) / 2;
const half = R.half;
const bound = (x: number) => clamp(x, R.left + half - 7, R.right - half + 7);
const approach = (x: number, next: number, step: number) =>
  x + clamp(next - x, -step, step);
// Reflect the forecast into the court, without granting the rival a preview
// of future bumper collisions or changes in the player's position.
function fold(x: number) {
  const w = R.right - R.left;
  const phase = (((x - R.left) % (2 * w)) + 2 * w) % (2 * w);
  return R.left + Math.min(phase, 2 * w - phase);
}
export class Play extends Stage {
  stationary = 0;
  x = center;
  goal = center;
  cpu = center;
  chase = center;
  p = ball(center, lower);
  wins = 0;
  ai = 0;
  rally = 0;
  longest = 0;
  returns = 0;
  elapsed = 0;
  charge = 1;
  primed = 0;
  smashes = 0;
  powerPoints = 0;
  missed = 0;
  delay = 0;
  moved = false;
  ricochet = false;
  struck = false;
  energy = 0;
  last: "none" | "player" | "rival" = "none";
  slice = false;
  enemyPower = false;
  trail: { x: number; y: number }[] = [];
  flashes: { x: number; y: number; hue: string; age: number; size: number }[] =
    [];
  lowMotion = false;
  cue = (event: Cue, x: number, hit: number) => {};
  bumpers: Bumper[] = [];
  phase = 0;
  constructor(
    seed: number,
    t: Copy,
    color: string,
    readonly level = 0,
  ) {
    super(level ? bracketSeed(level) : seed, t, color);
    this.phase = this.random() * tau;
    this.layout();
  }
  get rival() {
    return this.level ? rivals[this.level - 1] : classic;
  }
  get chapter() {
    return this.rival.venue;
  }
  get target() {
    return this.level ? R.circuitGoal : R.goal;
  }
  get started() {
    return this.active || this.wins + this.ai > 0;
  }
  get passed() {
    return this.active && this.p.vy > 0 && this.p.y >= lower;
  }
  get canSmash() {
    return (
      this.active && !this.passed && !this.primed && this.charge >= R.charge
    );
  }
  get ready() {
    return (
      this.canSmash &&
      this.p.vy > 0 &&
      (lower - this.p.y) * R.hz <= R.window * this.p.vy
    );
  }
  get stars() {
    return this.won
      ? 1 + Number(this.ai <= this.rival.limit) + Number(this.powerPoints > 0)
      : 0;
  }
  get winding() {
    return (
      this.active &&
      this.rival.attack > 0 &&
      this.p.vy < 0 &&
      this.rally > 0 &&
      this.rally % this.rival.attack === 0
    );
  }
  get heat() {
    return clamp((this.rally - R.heatAt + 1) / R.heatSpan, 0, 1);
  }
  get cpuHalf() {
    return R.half - 13 * this.heat;
  }
  get serveX() {
    return (center - this.x) * 1.18;
  }
  layout() {
    bumpers(
      this.rival,
      this.phase + (this.elapsed * this.rival.tempo) / R.hz,
      this.bumpers,
    );
  }
  key(a: string) {
    if (this.over) return;
    if (a === "left" || a === "right")
      this.goal = bound(this.x + (a === "left" ? -24 : 24));
    if (!action(a)) return;
    if (!this.active) {
      if (this.delay > 0) return;
      this.play();
      this.slice = false;
      this.enemyPower = false;
      this.ricochet = false;
      this.last = "none";
      this.p = ball(this.x, lower, this.serveX, -R.launch);
      this.struck = false;
      this.energy = 0;
      this.cue("serve", this.x, 0);
    } else if (this.canSmash) {
      this.primed = R.window;
      this.charge = 0;
      this.cue("arm", this.x, 0);
    }
  }
  pointer(k: Touch, x: number) {
    if (k === "move" || k === "hover" || k === "start") this.goal = bound(x);
    if (k === "cancel") this.goal = this.x;
  }
  private flash(x: number, y: number, hue: string, size: number) {
    if (this.flashes.length < 14)
      this.flashes.push({ x, y, hue, age: 0, size });
  }
  private opponent(dt: number) {
    const { p, rival } = this;
    const predictable = this.stationary > R.hz * R.readAfter;
    if (this.elapsed % rival.reaction === 0) {
      const pressure = this.struck ? 0.16 : this.slice ? 0.67 : 1;
      const lead =
        p.vy < 0
          ? clamp(
              (p.y - upper) / -p.vy,
              0,
              (rival.anticipation + (predictable ? R.readLead : 0)) *
                pressure *
                (1 - this.heat),
            )
          : 0;
      this.chase = p.vy < 0 ? bound(fold(p.x + p.vx * lead)) : center;
    }
    this.cpu = approach(
      this.cpu,
      this.chase,
      dt *
        rival.speed *
        (predictable ? R.readSpeed : 1) *
        (this.struck ? 0.64 : this.slice ? 0.84 : 1) *
        (1 - this.heat * (1 - R.minSpeed)),
    );
  }
  private collide(b: Bumper) {
    const p = this.p,
      dx = p.x - b.x,
      dy = p.y - b.y;
    const d = Math.hypot(dx, dy),
      gap = b.r + 8;
    if (d >= gap) return;
    const nx = d ? dx / d : 0,
      ny = d ? dy / d : 1;
    p.x = b.x + gap * nx;
    p.y = b.y + gap * ny;
    const closing = (p.vx - b.vx) * nx + (p.vy - b.vy) * ny;
    if (closing >= 0) return;
    // The moving field transfers part of its momentum. Bound the vertical
    // component to avoid horizontal orbits and preserve time to react.
    const speed = clamp(Math.hypot(p.vx, p.vy), R.launch, R.ceiling + 22);
    const impact = (p.vx - b.vx * 0.32) * nx + (p.vy - b.vy * 0.32) * ny;
    const u = p.vx - 2 * impact * nx,
      v = p.vy - 2 * impact * ny;
    const norm = Math.max(1, Math.hypot(u, v));
    p.vx = clamp((u / norm) * speed, -speed * 0.79, speed * 0.79);
    p.vy = (Math.sign(v) || 1) * Math.sqrt(speed * speed - p.vx * p.vx);
    this.ricochet = true;
    this.cue("bump", b.x, this.rally);
    this.flash(p.x, p.y, "#d894ff", 21);
  }
  private paddle(player: boolean) {
    const p = this.p,
      bat = player ? this.x : this.cpu;
    if (Math.abs(p.x - bat) > (player ? R.reach : this.cpuHalf + 6)) return;
    const edge = clamp((p.x - bat) / (player ? half : this.cpuHalf), -1, 1);
    const attack = !player && this.winding;
    this.rally++;
    if (this.rally === R.heatAt) this.cue("heat", center, this.rally);
    this.longest = Math.max(this.longest, this.rally);
    const smash = player && this.primed > 0;
    const speed = attack
      ? R.ceiling + 40
      : smash
        ? R.smashSpeed
        : Math.min(R.ceiling, R.rallySpeed + R.accel * this.rally);
    let aim = edge;
    if (!player) {
      const rival = this.rival,
        dir = this.x < center ? 1 : -1;
      const style =
        rival.style === "mix"
          ? ["bank", "chase", "angle"][(this.rally + this.ai + this.wins) % 3]
          : rival.style;
      const target =
        style === "angle"
          ? dir
          : style === "chase"
            ? (this.x - center) / 150
            : -dir;
      // A predictable, stationary receiver leaves the opposite side open.
      aim = attack
        ? dir * 0.89
        : this.stationary > R.hz
          ? clamp((center + dir * 107 - p.x) / 260, -0.82, 0.82)
          : edge * (1 - rival.bias) + target * rival.bias;
    }
    p.y = player ? lower : upper;
    p.vx = speed * aim * 0.84;
    p.vy = (player ? -1 : 1) * speed * Math.sqrt(1 - (aim * 0.65) ** 2);
    this.slice = player && Math.abs(edge) > 0.55;
    this.enemyPower = attack;
    this.struck = smash;
    this.ricochet = false;
    if (player) {
      this.returns++;
      if (smash) {
        this.primed = 0;
        this.smashes++;
        this.energy = 1;
      } else this.charge = Math.min(R.charge, this.charge + 1);
      this.score += smash ? 25 : 10;
    } else this.energy = attack ? 1 : 0;
    this.flash(
      p.x,
      p.y,
      smash ? "#ffe677" : player ? "#52fff0" : "#ff5998",
      smash ? 34 : 19,
    );
    this.cue(smash || attack ? "smash" : "paddle", p.x, this.rally);
  }
  private point(scored: boolean) {
    this.last = scored ? "player" : "rival";
    if (scored) {
      this.wins++;
      this.score += 100 + (this.struck ? 50 : 0) + (this.ricochet ? 25 : 0);
      if (this.struck) this.powerPoints++;
    } else {
      this.ai++;
      this.charge = Math.min(R.charge, this.charge + 1);
    }
    this.flash(this.p.x, scored ? 22 : 386, scored ? "#62fff2" : "#ff588d", 48);
    this.cue(scored ? "point" : "miss", this.p.x, this.rally);
    this.rally = 0;
    this.slice = false;
    this.enemyPower = false;
    this.active = false;
    this.delay = R.delay;
    this.primed = 0;
    this.energy = 0;
    this.p = ball(this.x, lower);
    this.trail.length = 0;
    if (Math.max(this.wins, this.ai) === this.target)
      this.end(this.wins === this.target);
  }
  step(dt: number, h = 0) {
    for (let i = this.flashes.length - 1; i >= 0; i--)
      if ((this.flashes[i].age += dt) > 0.38) this.flashes.splice(i, 1);
    if (this.over) return;
    if (this.delay) this.delay--;
    if (this.missed) this.missed--;
    if (h) this.goal = bound(this.x + h * R.stride * dt);
    const prev = this.x;
    this.x = bound(approach(this.x, this.goal, dt * R.stride));
    if (this.x !== prev) {
      this.moved = true;
      this.stationary = 0;
    } else if (this.active) this.stationary++;
    if (!this.active) {
      this.p.x = this.x;
      return;
    }
    this.elapsed++;
    this.layout();
    this.opponent(dt);
    const p = this.p;
    if (!this.lowMotion) {
      const trail = this.trail;
      const end = trail.length < 11 ? { x: p.x, y: p.y } : trail.shift()!;
      end.x = p.x;
      end.y = p.y;
      trail.push(end);
    }
    // Each tick travels less than a ball diameter. Cross each paddle face
    // once, so moving behind an already missed ball cannot rescue the point.
    const oldY = p.y;
    p.x += p.vx * dt;
    p.y += p.vy * dt;
    if ((p.x < R.left && p.vx < 0) || (p.x > R.right && p.vx > 0)) {
      p.x = fold(p.x);
      p.vx = -p.vx;
      this.ricochet = true;
      this.cue("wall", p.x, this.rally);
      this.flash(p.x, p.y, "#90abff", 13);
    }
    for (const b of this.bumpers) this.collide(b);
    if (p.vy > 0 && oldY < lower && p.y >= lower) this.paddle(true);
    else if (p.vy < 0 && oldY > upper && p.y <= upper) this.paddle(false);
    if (this.passed) this.primed = 0;
    if (this.primed && !--this.primed) {
      this.missed = 46;
      this.cue("fade", this.x, 0);
    }
    if (p.y < -8 || p.y > 416) this.point(p.y < 0);
  }
  paint(c: CanvasRenderingContext2D) {
    paint(c, this);
  }
  snapshot() {
    return {
      ...super.snapshot(),
      level: this.level,
      x: this.x,
      cpu: this.cpu,
      ball: { ...this.p },
      wins: this.wins,
      ai: this.ai,
      elapsed: this.elapsed,
      rally: this.rally,
      longest: this.longest,
      returns: this.returns,
      target: this.target,
      charge: this.charge,
      primed: this.primed,
      smashes: this.smashes,
      powerPoints: this.powerPoints,
      ready: this.ready,
      delay: this.delay,
      stars: this.stars,
    };
  }
}
