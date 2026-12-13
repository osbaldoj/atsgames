import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, dirs, clamp, W, H, type Touch } from "../quick/model";
import {
  halo,
  label,
  line,
  colors,
  ring,
  tau,
  ship,
  rock,
  type Pen,
} from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[2]));
}
export class Play extends Round {
  impact = { x: 0, y: 0, remaining: 0 };
  nextStrike = 2.2;
  x = 180;
  y = 204;
  targetX = 180;
  targetY = 204;
  shield = 3;
  safe = 0;
  wave = 1;
  cool = 0;
  angle = 0;
  rocks: Body[] = [];
  bolts: Body[] = [];
  hint = this.t(
    "Drag or use arrows to dodge. Your ship fires at the nearest rock.",
    "Arrastra o usa flechas para esquivar. Disparas al asteroide más cercano.",
  );
  controls: [string, string][] = [["boost", this.t("Start", "Iniciar")]];
  constructor(seed: number, t: GameContext["t"], color: string) {
    super(seed, t, color);
    this.spawn();
  }
  spawn() {
    for (let i = 0; i < Math.min(9, this.wave + 3); i++) {
      const a = ((i + this.random() * 0.6) * tau) / Math.min(9, this.wave + 3);
      const x = 180 + Math.cos(a) * 150,
        y = 204 + Math.sin(a) * 170;
      this.rocks.push({
        x,
        y,
        r: 24 + this.pick(10),
        vx: -Math.cos(a) * 42 + this.pick(32) - 16,
        vy: -Math.sin(a) * 42 + this.pick(32) - 16,
      });
    }
  }
  key(a: string) {
    if (dirs.includes(a) || a === "boost" || a === "ok") {
      const started = this.active;
      this.active = true;
      this.controls[0][1] = this.t("Pulse", "Pulso");
      if (started && a === "boost" && this.safe <= 0 && this.pulse <= 0) {
        this.safe = 0.65;
        this.sound(250);
        this.pulse = 4;
      }
    }
  }
  pulse = 0;
  pointer(type: Touch, x: number, y: number) {
    if (type === "start" || type === "move") {
      this.key("ok");
      this.targetX = x;
      this.targetY = y;
    }
  }
  step(dt: number, h: number, v: number) {
    this.status =
      "♥".repeat(this.shield) +
      " · " +
      this.t("Wave ", "Ronda ") +
      this.wave +
      (this.active && this.pulse <= 0 ? " ⚡" : "");
    if (!this.active) return;
    if (h || v) {
      this.targetX = this.x + dt * h * 205;
      this.targetY = this.y + dt * v * 205;
    }
    this.x = clamp(
      this.x + clamp(this.targetX - this.x, -dt * 240, dt * 240),
      10,
      350,
    );
    this.y = clamp(
      this.y + clamp(this.targetY - this.y, -dt * 240, dt * 240),
      10,
      398,
    );
    this.safe -= dt;
    this.pulse -= dt;
    this.cool -= dt;
    if ((this.nextStrike -= dt) <= 0) {
      this.impact = { x: this.x, y: this.y, remaining: 1.3 };
      this.nextStrike = Math.max(2.4, 4.6 - this.wave * 0.23);
      this.sound(160);
    }
    const mark = this.impact;
    if (mark.remaining > 0 && (mark.remaining -= dt) <= 0) {
      this.hit(0, mark.x, mark.y, colors[5]);
      if (
        this.safe <= 0 &&
        Math.hypot(this.x - mark.x, this.y - mark.y) < strikeRadius
      ) {
        this.safe = 1.6;
        if (--this.shield <= 0) {
          this.end();
          return;
        }
      }
    }
    this.hint =
      mark.remaining > 0
        ? this.t(
            "Incoming! Leave the red circle.",
            "¡Impacto! Sal del círculo rojo.",
          )
        : this.t(
            "Dodge the rocks. Pulse shields you briefly.",
            "Esquiva los asteroides. Pulso te protege un instante.",
          );

    const dist = (r: Body) => Math.hypot(r.x - this.x, r.y - this.y);
    const nearest = this.rocks.reduce((a, b) => (dist(a) < dist(b) ? a : b));
    this.angle = Math.atan2(nearest.y - this.y, nearest.x - this.x);
    if (this.cool <= 0) {
      this.cool = 0.28;
      this.bolts.push({
        x: this.x,
        y: this.y,
        r: 3,
        vx: 405 * Math.cos(this.angle),
        vy: 405 * Math.sin(this.angle),
      });
    }
    for (const b of this.bolts) {
      b.x += b.vx * dt;
      b.y += b.vy * dt;
    }
    for (let i = this.rocks.length - 1; i >= 0; i--) {
      const r = this.rocks[i];
      r.x = (r.x + r.vx * dt + W) % W;
      r.y = (r.y + r.vy * dt + H) % H;
      const b = this.bolts.find(
        (b) => b.r && Math.hypot(r.x - b.x, r.y - b.y) < r.r + 3,
      );
      if (b) {
        b.r = 0;
        this.rocks.splice(i, 1);
        this.hit(r.r > 19 ? 20 : 40, r.x, r.y);
        if (r.r > 19)
          for (const s of [-1, 1])
            this.rocks.push({
              ...r,
              r: r.r * 0.5,
              vx: r.vx + s * (41 + this.wave * 3),
              vy: r.vy - s * 45,
            });
      } else if (this.safe <= 0 && dist(r) < r.r + 7) {
        this.safe = 1.6;
        this.hit(0, this.x, this.y, colors[5]);
        if (--this.shield <= 0) {
          this.end();
          return;
        }
      }
    }
    this.bolts = this.bolts.filter(
      (b) => b.r && b.x > 0 && b.x < W && b.y > 0 && b.y < H,
    );
    if (!this.rocks.length) {
      this.wave++;
      this.spawn();
    }
  }
  paint(c: Pen) {
    const mark = this.impact;
    if (mark.remaining > 0) {
      halo(c, mark.x, mark.y, strikeRadius * 1.4, "#ff456590");
      ring(c, mark.x, mark.y, strikeRadius, colors[5], 2);
      ring(
        c,
        mark.x,
        mark.y,
        (strikeRadius * mark.remaining) / 1.3,
        "#ff9393",
        2,
      );
      label(
        c,
        clamp(mark.x, 20, 340),
        mark.y < 70 ? mark.y + 60 : mark.y - 60,
        "!",
        24,
        colors[5],
      );
    }
    for (const r of this.rocks) rock(c, r.x, r.y, r.r, r.r + this.time * 0.46);
    for (const b of this.bolts)
      line(c, b.x, b.y, b.x - b.vx * 0.03, b.y - b.vy * 0.03, "#73faff", 4);
    if (this.safe > 0) ring(c, this.x, this.y, 21, this.accent, 2);
    ship(c, this.x, this.y, this.angle + Math.PI / 2);
  }
  snapshot() {
    return {
      x: this.x,
      y: this.y,
      rocks: this.rocks.length,
      shield: this.shield,
      wave: this.wave,
    };
  }
}
type Body = { x: number; y: number; r: number; vx: number; vy: number };

const strikeRadius = 47;
