import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import {
  Round,
  dirs,
  dx,
  dy,
  clamp,
  buttons,
  W,
  H,
  type Touch,
} from "../quick/model";
import { colors, jewel, ring, tau, hole, type Pen } from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[1]));
}
export class Play extends Round {
  x = 180;
  y = 204;
  targetX = 180;
  targetY = 204;
  mass = 0;
  life = 3;
  safe = 0;
  chain = 0;
  last = -5;
  bodies = Array.from({ length: 23 }, (_, i) => this.spawn(i < 17, true));
  get radius() {
    return Math.min(37, 12 + Math.sqrt(this.mass) * 1.5);
  }
  spawn(small: boolean, initial = false) {
    const a = this.random() * tau,
      r = small ? 4 + this.pick(7) : 17 + this.pick(23),
      d = initial ? 104 + this.pick(72) : 225,
      speed = 15 + this.pick(30),
      course = a + this.random() * 1.55 - 0.775;
    return {
      x: 180 + Math.cos(a) * d,
      y: 204 + Math.sin(a) * d,
      r,
      vx: -speed * Math.cos(course),
      vy: -speed * Math.sin(course),
      color: colors[this.pick(7)],
    };
  }
  hint = this.t(
    "Drag to absorb smaller planets. Avoid red rings. Survive 60 seconds.",
    "Arrastra para absorber planetas pequeños. Evita los aros rojos durante 60 s.",
  );
  controls = buttons;
  status = "♥♥♥ · 60 s";
  key(a: string) {
    this.active = true;
    const d = dirs.indexOf(a);
    if (d >= 0) {
      this.targetX = this.x + dx[d] * 12;
      this.targetY = this.y + dy[d] * 12;
    }
  }
  pointer(kind: Touch, x: number, y: number) {
    if (kind === "start" || kind === "move") {
      this.active = true;
      this.targetX = x;
      this.targetY = y;
    }
  }
  step(dt: number, h: number, v: number) {
    if (!this.active) return;
    this.safe -= dt;
    if (h || v) {
      this.targetX = this.x + dt * 196 * h;
      this.targetY = this.y + dt * 196 * v;
    }
    const R = this.radius;
    this.x = clamp(
      this.x + clamp(this.targetX - this.x, -210 * dt, 210 * dt),
      R,
      W - R,
    );
    this.y = clamp(
      this.y + clamp(this.targetY - this.y, -210 * dt, 210 * dt),
      R,
      H - R,
    );
    for (let i = 0; i < this.bodies.length; i++) {
      const p = this.bodies[i],
        x = this.x - p.x,
        y = this.y - p.y,
        d = Math.hypot(x, y),
        small = p.r < R;
      if (d < R + p.r * 0.72) {
        if (small) {
          this.chain =
            this.time - this.last < 1.65 ? Math.min(5, this.chain + 1) : 1;
          this.last = this.time;
          this.mass += p.r / 5;
          this.hit(this.chain * p.r * 2, p.x, p.y, p.color);
        } else if (this.safe <= 0) {
          this.safe = 1.6;
          this.life--;
          this.hit(0, this.x, this.y, colors[5]);
        }
        this.bodies[i] = this.spawn(this.random() < 0.6);
      } else {
        if (small && d < 3.3 * R) {
          p.vx += (dt * 230 * x) / d;
          p.vy += (dt * 230 * y) / d;
        }
        p.x += dt * p.vx;
        p.y += dt * p.vy;
        if (p.x < -55 || p.x > 415 || p.y < -55 || p.y > 463)
          this.bodies[i] = this.spawn(this.random() < 0.66);
      }
    }
    this.status =
      "♥".repeat(this.life) +
      " · " +
      Math.max(0, Math.ceil(60 - this.time)) +
      " s" +
      (this.chain > 1 && this.time - this.last < 1.65 ? " ×" + this.chain : "");
    if (!this.life || this.time >= 60) this.end(this.life > 0);
  }
  paint(c: Pen) {
    for (const p of this.bodies) {
      jewel(c, p.x, p.y, p.r, p.color);
      if (p.r >= this.radius) ring(c, p.x, p.y, p.r + 3, "#ff5069", 2);
    }
    if (this.safe > 0) ring(c, this.x, this.y, this.radius + 7, "#fff");
    hole(c, this.x, this.y, this.radius);
  }
  snapshot() {
    return { x: this.x, y: this.y, mass: this.mass, life: this.life };
  }
}
