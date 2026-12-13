import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, clamp, W, H, type Touch } from "../quick/model";
import {
  line,
  dot,
  label,
  colors,
  tile,
  jewel,
  halo,
  type Pen,
} from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[1]));
}
export class Play extends Round {
  pad = 180;
  x = 180;
  y = 353;
  vx = 112;
  vy = -211;
  life = 3;
  level = 1;
  wide = 0;
  target = 180;
  chain = 0;
  bricks = this.wall();
  drops: { x: number; y: number }[] = [];
  controls: [string, string][] = [
    ["left", "←"],
    ["boost", this.t("Launch", "Lanzar")],
    ["right", "→"],
  ];
  hint = this.t(
    "Tap to serve. Drag to steer. Catch gold for a wider paddle.",
    "Toca para lanzar. Arrastra para mover. El oro amplía la pala.",
  );
  status = "♥♥♥ · 1";
  wall() {
    return Array.from({ length: 48 }, (_, i) =>
      i % 8 === 0 || i % 8 === 7 ? 1 : this.pick(7) === 0 ? 2 : 1,
    );
  }
  get half() {
    return this.wide > 0 ? 58 : 37;
  }
  key(a: string) {
    if (a === "boost" || a === "ok") {
      this.active = true;
      this.sound(380);
    }
    if (a === "left" || a === "right")
      this.target = this.pad + (a === "left" ? -16 : 16);
  }
  pointer(type: Touch, x: number) {
    if (type === "move" || type === "start" || type === "hover") {
      this.target = x;
      if (type === "start") this.key("boost");
    }
  }
  reset() {
    this.active = false;
    this.x = this.pad;
    this.y = 353;
    this.chain = 0;
    this.vx = 112;
    this.vy = -211 - this.level * 12;
  }
  step(dt: number, h: number) {
    if (h) this.target = this.pad + h * dt * 340;
    this.pad = clamp(
      this.pad + clamp(this.target - this.pad, -550 * dt, 550 * dt),
      this.half,
      W - this.half,
    );
    this.wide -= dt;
    this.status =
      "♥".repeat(this.life) + " · " + this.t("Wave ", "Ronda ") + this.level;
    if (!this.active) {
      this.x = this.pad;
      return;
    }
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.y += 130 * dt;
      if (d.y > 357 && d.y < 380 && Math.abs(d.x - this.pad) < this.half) {
        this.wide = 9;
        this.sound(800);
        this.drops.splice(i, 1);
      } else if (d.y > H) this.drops.splice(i, 1);
    }
    const prevY = this.y;
    this.x += this.vx * dt;
    this.y += this.vy * dt;
    if (this.x < 6 || this.x > 354) {
      this.vx *= -1;
      this.x = clamp(this.x, 6, 354);
    }
    if (this.y < 6) {
      this.vy = Math.abs(this.vy);
      this.y = 6;
    }
    if (
      this.y >= 356 &&
      prevY < 356 &&
      Math.abs(this.x - this.pad) <= this.half + 5
    ) {
      const angle = clamp((this.x - this.pad) / this.half, -1, 1) * 1.03,
        speed = Math.min(385, Math.hypot(this.vx, this.vy) + 5);
      this.vx = Math.sin(angle) * speed;
      this.vy = -Math.cos(angle) * speed;
      this.y = 355;
      this.chain = 0;
      this.sound(305);
    }
    if (this.y > H) {
      this.reset();
      if (--this.life <= 0) this.end();
      return;
    }
    for (let i = 0; i < this.bricks.length; i++) {
      if (!this.bricks[i]) continue;
      const x = 10 + (i % 8) * 43,
        y = 31 + Math.floor(i / 8) * 24;
      if (
        this.x < x - 6 ||
        this.x > x + 44 ||
        this.y < y - 6 ||
        this.y > y + 25
      )
        continue;
      if (prevY <= y - 6 || prevY >= y + 25) {
        this.y = prevY;
        this.vy *= -1;
      } else {
        this.x -= this.vx * dt;
        this.vx *= -1;
      }
      if (!--this.bricks[i]) {
        this.hit(
          10 * Math.min(5, ++this.chain),
          x + 19,
          y + 10,
          colors[Math.floor(i / 8)],
        );
        if (this.pick(7) === 0) this.drops.push({ x: x + 19, y });
      } else this.sound(210);
      if (!this.bricks.some(Boolean)) {
        this.level++;
        this.bricks = this.wall();
        this.drops = [];
        this.reset();
      }
      break;
    }
  }
  paint(c: Pen) {
    this.bricks.forEach((b, i) => {
      if (!b) return;
      const x = 10 + (i % 8) * 43,
        y = 31 + Math.floor(i / 8) * 24;
      tile(c, x, y, 38, 19, colors[Math.floor(i / 8)]);
      if (b === 2) label(c, x + 19, y + 10, "◆", 12, "#222942");
    });
    for (const d of this.drops) jewel(c, d.x, d.y, 9, colors[3]);
    if (!this.active) {
      c.setLineDash([3, 6]);
      line(
        c,
        this.x,
        this.y,
        this.x + this.vx * 0.42,
        this.y + this.vy * 0.42,
        "#ffffff80",
      );
      c.setLineDash([]);
    }
    halo(c, this.x, this.y, 25, "#75daffbb");
    dot(c, this.x, this.y, 6, "#fff");
    tile(
      c,
      this.pad - this.half,
      362,
      2 * this.half,
      13,
      this.wide > 0 ? colors[3] : colors[2],
      7,
    );
  }
  snapshot() {
    return {
      life: this.life,
      level: this.level,
      x: this.x,
      y: this.y,
      pad: this.pad,
      bricks: this.bricks,
    };
  }
}
