import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, clamp, W, type Touch } from "../quick/model";
import { box, line, dot, colors, tile, halo, type Pen } from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[0]));
}
export class Play extends Round {
  y = 349;
  vy = 0;
  gravity = 1;
  speed = 129;
  passed = 0;
  gates = [
    { x: 280, side: 1, h: 95, counted: false },
    { x: 505, side: -1, h: 100, counted: false },
  ];
  status = "0 ◆";
  hint = this.t(
    "Tap or press Space to flip between the two rails.",
    "Toca o pulsa Espacio para cambiar de carril.",
  );
  controls: [string, string][] = [["boost", this.t("Flip", "Invertir")]];
  key(a: string) {
    if (["boost", "ok", "up", "down"].includes(a)) {
      this.active = true;
      this.gravity *= -1;
      this.vy = 0;
      this.sound(this.gravity < 0 ? 640 : 370);
    }
  }
  pointer(type: Touch) {
    if (type === "start") this.key("boost");
  }
  step(dt: number) {
    if (!this.active) return;
    this.vy += this.gravity * 2040 * dt;
    this.y = clamp(this.y + this.vy * dt, 59, 349);
    if (this.y === 59 || this.y === 349) this.vy = 0;
    for (const g of this.gates) {
      g.x -= this.speed * dt;
      if (
        Math.abs(g.x - 74) < 25 &&
        (g.side === 1 ? this.y > 349 - g.h : this.y < 59 + g.h)
      ) {
        this.end();
        return;
      }
      if (!g.counted && g.x < 47) {
        g.counted = true;
        this.hit(25, 74, this.y);
        this.passed++;
        this.speed = Math.min(290, 129 + this.passed * 5);
        this.status = this.passed + " ◆";
      }
    }
    if (this.gates[0].x < -30) {
      this.gates.shift();
      this.gates.push({
        x: this.gates[0].x + 201 + this.pick(64),
        h: 72 + this.pick(63),
        side: this.pick(2) ? 1 : -1,
        counted: false,
      });
    }
  }
  paint(c: Pen) {
    for (let i = 0; i < 14; i++) {
      const x = 360 - ((i * 32 + this.time * 39) % 448);
      box(c, x, 115 + ((i * 73) % 130), 21, 285, 5, "#15243a88");
    }
    for (const side of [-1, 1]) {
      const y = 204 + side * 156;
      line(c, 0, y, W, y, this.accent, 4);
      for (let i = 0; i < 13; i++) {
        const x = i * 32 - ((this.time * 140) % 32);
        line(c, x, y + side * 8, x - 9, y + side * 20, "#37526a", 5);
      }
    }
    for (const g of this.gates) {
      const y = g.side === 1 ? 360 - g.h : 48;
      tile(c, g.x - 15, y, 30, g.h, colors[5]);
      box(c, g.x - 11, y + 6, 22, g.h - 12, 5, "#592741");
    }
    for (let i = 0; i < 7; i++)
      dot(
        c,
        74 - i * 8,
        this.y - this.vy * i * 0.007,
        10 - i * 1.4,
        this.accent + "40",
      );
    halo(c, 74, this.y, 32, this.accent + "99");
    box(c, 63, this.y - 11, 22, 22, 6, this.accent);
    box(c, 71, this.y - 6, 12, 11, 4, "#0e2434");
    dot(c, 79, this.y - 1, 2, "#fff");
  }
  snapshot() {
    return { y: this.y, gates: this.gates };
  }
}
