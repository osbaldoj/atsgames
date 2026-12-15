import { Round, clamp, W, H, random, type Touch } from "../quick/model";
import { Block, grid, left, top, wall, region } from "./walls";
import { paint } from "./view";
import type { Pen } from "../quick/art";
export const paddleY = 362,
  radius = 5.6,
  serveY = paddleY - radius - 2;
export const powers = [
  { icon: "↔", name: ["Wide", "Pala ancha"], color: "#ffc251" },
  { icon: "×3", name: ["Split", "Triple"], color: "#50edff" },
  { icon: "◇", name: ["Shield", "Escudo"], color: "#64ffbe" },
  { icon: "↑", name: ["Pierce", "Perforación"], color: "#ef92ff" },
];
export const palette = [
  "#ff6576",
  "#ff9951",
  "#ffda57",
  "#4bf1b0",
  "#4adeff",
  "#908aff",
  "#e782ff",
];
type Ball = {
  x: number;
  y: number;
  vx: number;
  vy: number;
  trail: { x: number; y: number }[];
};
type Drop = { x: number; y: number; kind: number };
const ball = (x: number): Ball => ({ x, y: serveY, vx: 0, vy: 0, trail: [] });
const duration = 90;
const direction = (b: Ball, angle: number, speed: number) => {
  b.vx = Math.sin(angle) * speed;
  b.vy = -Math.cos(angle) * speed;
};
export class Play extends Round {
  level = 1;
  life = 3;
  chain = 0;
  broken = 0;
  pad = W / 2;
  target = this.pad;
  wide = 0;
  fire = 0;
  shield = false;
  seconds = duration;
  rush = false;
  bricks = wall(this.seed, this.level);
  balls: Ball[] = [ball(this.pad)];
  drops: Drop[] = [];
  held = false;
  started = false;
  locked = false;
  reduced = false;
  banner = "";
  flash = 0;
  bounce = 0;
  emptyHits = 0;
  controls: [string, string][] = [
    ["left", "←"],
    ["boost", this.t("Launch", "Lanzar")],
    ["right", "→"],
  ];
  get half() {
    return this.wide > 0 ? 56 : 38;
  }
  get speed() {
    return Math.min(340, 233 + 8 * (this.level - 1) + (this.rush ? 30 : 0));
  }
  get angle() {
    return (W / 2 - this.pad) * 0.005 + 0.19;
  }
  get record() {
    return this.rush ? "rushBest" : "best";
  }
  get remaining() {
    let n = 0;
    for (const b of this.bricks) if (b) n++;
    return n;
  }
  get zone() {
    const [a, b] = region(this.level).name;
    return this.t(a, b);
  }
  cue(message: string, pitch: number) {
    this.banner = message;
    this.flash = 1.25;
    this.sound(pitch);
  }
  key(a: string) {
    if (this.locked || this.over) return;
    if (a === "left" || a === "right")
      this.target = clamp(
        this.pad + (a === "left" ? -1 : 1) * 19,
        this.half,
        W - this.half,
      );
    if ((a === "boost" || a === "ok") && !this.active) {
      this.started = this.active = true;
      this.held = false;
      this.flash = 0;
      direction(this.balls[0], this.angle, this.speed);
      this.sound(440);
    }
  }
  pointer(type: Touch, x: number) {
    if (this.locked || this.over) return;
    if (type === "cancel") {
      this.held = false;
      return;
    }
    if (type === "start") this.held = true;
    if (type === "hover" && !this.active && !this.held) return;
    if (type === "move" || type === "start" || type === "hover") {
      this.target = clamp(x, this.half, W - this.half);
      if (!this.active) {
        this.pad = this.target;
        this.balls[0].x = this.pad;
      }
    }
    if (type === "end" && this.held) {
      this.held = false;
      this.key("boost");
    }
  }
  park() {
    this.active = false;
    this.held = false;
    this.balls = [ball(this.pad)];
    this.chain = this.emptyHits = 0;
    this.drops = [];
    this.wide = this.fire = 0;
    this.shield = false;
  }
  private next() {
    this.level++;
    this.park();
    this.bricks = wall(this.seed, this.level);
    if (this.rush) this.seconds += 6;
    else if (this.level % 4 === 1) this.life = Math.min(3, this.life + 1);
    this.score += 100;
    this.cue(this.t("Wall clear", "Muro roto") + "  +100", 1000);
  }
  private miss() {
    this.park();
    if (this.rush) this.seconds = Math.max(0, this.seconds - 4);
    else this.life--;
    if (!this.life || this.seconds <= 0) this.end();
    else
      this.cue(this.rush ? "−4 s" : this.t("Ball lost", "Bola perdida"), 150);
  }
  private collect(kind: number) {
    const [a, b] = powers[kind].name;
    if (kind === 0) this.wide = 10;
    if (kind === 1) {
      const origin = this.balls[0],
        speed = Math.hypot(origin.vx, origin.vy);
      for (const s of [-1, 1])
        if (this.balls.length < 3) {
          const extra = { ...origin, trail: [] };
          direction(extra, s * 0.58, speed);
          this.balls.push(extra);
        }
    }
    if (kind === 2) this.shield = true;
    if (kind === 3) this.fire = 6;
    this.cue(this.t(a, b), 850 + kind * 95);
  }
  private damage(i: number) {
    const kind = this.bricks[i];
    if (!kind) return;
    const x = left(i) + grid.w / 2,
      y = top(i) + grid.h / 2;
    this.emptyHits = 0;
    if (kind === Block.Armor && this.fire <= 0) {
      this.bricks[i] = Block.Glass;
      this.hit(5, x, y, "#edfaff");
      this.sound(215);
      return;
    }
    this.bricks[i] = Block.Empty;
    this.hit(
      10 * Math.min(5, ++this.chain),
      x,
      y,
      palette[Math.floor(i / grid.columns)],
    );
    this.broken++;
    if ((this.broken - 3) % 5 === 0) {
      const n = (this.broken - 3) / 5;
      this.drops.push({
        x,
        y,
        kind:
          n === 0
            ? 0
            : (n + Math.floor(random(this.seed)() * 3)) % powers.length,
      });
    }
    if (kind === Block.Blast) {
      for (const offset of [-grid.columns, -1, 1, grid.columns]) {
        const j = i + offset;
        if (Math.abs((i % grid.columns) - (j % grid.columns)) <= 1)
          this.damage(j);
      }
      this.sound(128);
    }
  }
  // Circle against the closest point on each brick. Resolve one contact per
  // substep and separate along the normal before testing the next surface.
  private collide(b: Ball) {
    if (b.y > grid.y + grid.rows * grid.dy + radius) return;
    let best = -1,
      dx = 0,
      dy = 0,
      distance = radius * radius;
    for (let i = 0; i < this.bricks.length; i++) {
      if (!this.bricks[i]) continue;
      const x = left(i),
        y = top(i),
        nx = b.x - clamp(b.x, x, x + grid.w),
        ny = b.y - clamp(b.y, y, y + grid.h),
        d = nx * nx + ny * ny;
      if (d >= distance || nx * b.vx + ny * b.vy >= 0) continue;
      best = i;
      dx = nx;
      dy = ny;
      distance = d;
    }
    if (best < 0) return;
    this.damage(best);
    if (this.fire > 0) return;
    const len = Math.sqrt(distance),
      nx = dx / len,
      ny = dy / len;
    b.x += nx * (radius - len + 0.01);
    b.y += ny * (radius - len + 0.01);
    const speed = Math.hypot(b.vx, b.vy),
      k = 2 * (b.vx * nx + b.vy * ny);
    b.vx -= nx * k;
    b.vy -= ny * k;
    // Avoid long horizontal loops after corner hits.
    if (Math.abs(b.vy) < speed * 0.35) {
      b.vy = (b.vy < 0 ? -1 : 1) * speed * 0.35;
      b.vx = Math.sign(b.vx) * Math.sqrt(speed * speed - b.vy * b.vy);
    }
  }
  private fly(b: Ball, dt: number) {
    const old = b.y;
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < radius || b.x > W - radius) {
      b.x = clamp(b.x, radius, W - radius);
      b.vx *= -1;
      this.sound(265);
    }
    if (b.y < radius) {
      b.y = radius;
      b.vy = Math.abs(b.vy);
      this.sound(330);
    }
    const offset = b.x - this.pad;
    if (
      old <= paddleY - radius &&
      b.y > paddleY - radius &&
      Math.abs(offset) <= this.half + radius * 0.86
    ) {
      let angle = clamp(offset / this.half, -1, 1) * 1.08;
      // Finish sparse walls by returning a centred strike toward a remaining brick.
      if (
        (this.remaining <= 4 || this.emptyHits >= 3) &&
        Math.abs(offset) < this.half * 0.52
      ) {
        let closest = Infinity;
        for (let j = 0; j < this.bricks.length; j++)
          if (this.bricks[j]) {
            const x = left(j) + grid.w / 2 - b.x,
              y = b.y - top(j) - grid.h / 2,
              dist = x * x + y * y;
            if (dist < closest) {
              closest = dist;
              angle = Math.atan2(x, y);
            }
          }
      }
      direction(b, angle, Math.min(388, Math.hypot(b.vx, b.vy) + 5));
      b.y = paddleY - radius - 0.01;
      this.chain = 0;
      this.bounce = 0.16;
      this.emptyHits++;
      this.sound(305);
    }
    if (this.shield && b.y > H - 15 && b.vy > 0) {
      b.y = H - 15;
      b.vy = -b.vy;
      this.shield = false;
      this.cue(this.t("Saved!", "¡Salvada!"), 630);
    }
    this.collide(b);
  }
  step(dt: number, h: number) {
    if (this.over || this.locked) return;
    this.flash = Math.max(0, this.flash - dt);
    this.bounce = Math.max(0, this.bounce - dt);
    if (h)
      this.target = clamp(this.pad + h * dt * 358, this.half, W - this.half);
    this.pad = clamp(
      this.pad + clamp(this.target - this.pad, -785 * dt, 785 * dt),
      this.half,
      W - this.half,
    );
    if (this.rush && this.started) {
      this.seconds = Math.max(0, this.seconds - dt);
      if (!this.seconds) {
        this.end();
        return;
      }
    }
    if (!this.active) {
      this.balls[0].x = this.pad;
      return;
    }
    this.wide = Math.max(0, this.wide - dt);
    this.fire = Math.max(0, this.fire - dt);
    for (let i = this.drops.length - 1; i >= 0; i--) {
      const d = this.drops[i];
      d.y += 123 * dt;
      if (
        d.y >= paddleY - 9 &&
        d.y < paddleY + 15 &&
        Math.abs(d.x - this.pad) <= this.half + 7
      ) {
        this.collect(d.kind);
        this.drops.splice(i, 1);
      } else if (d.y > H + 10) this.drops.splice(i, 1);
    }
    for (let i = this.balls.length - 1; i >= 0; i--) {
      const b = this.balls[i];
      if (!this.reduced) {
        const p = b.trail.length < 11 ? { x: 0, y: 0 } : b.trail.pop()!;
        p.x = b.x;
        p.y = b.y;
        b.trail.unshift(p);
      }
      const count = Math.ceil((Math.hypot(b.vx, b.vy) * dt) / (radius * 0.5));
      for (let j = 0; j < count; j++) this.fly(b, dt / count);
      if (b.y > H + radius) this.balls.splice(i, 1);
    }
    if (!this.remaining) this.next();
    else if (!this.balls.length) this.miss();
  }
  paint(c: Pen) {
    paint(c, this);
  }
  snapshot() {
    const b = this.balls[0];
    return {
      life: this.life,
      level: this.level,
      x: b.x,
      y: b.y,
      pad: this.pad,
      bricks: this.bricks,
      balls: this.balls.length,
      remaining: this.remaining,
      rush: this.rush,
      seconds: this.seconds,
      menu: this.locked,
      combo: this.chain,
      wide: this.wide,
      fire: this.fire,
      shield: this.shield,
    };
  }
}
