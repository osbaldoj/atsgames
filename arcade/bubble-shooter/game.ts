import type { GameContext } from "../kit/core";
import { mount } from "../quick/runtime";
import { Round, clamp, type Touch } from "../quick/model";
import { line, dot, label, colors, jewel, ring, type Pen } from "../quick/art";
export async function create(ctx: GameContext) {
  return mount(ctx, new Play(ctx.seed, ctx.t, colors[0]));
}
export class Play extends Round {
  grid = Array.from({ length: 110 }, (_, i) => (i < 50 ? 1 + this.pick(4) : 0));
  angle = 0;
  current = 1;
  next = 2;
  misses = 0;
  combo = 0;
  offset = 0;
  shot?: { x: number; y: number; vx: number; vy: number };
  controls: [string, string][] = [
    ["left", "←"],
    ["boost", this.t("Shoot", "Lanzar")],
    ["right", "→"],
  ];
  hint = this.t(
    "Aim and release. Match three. Five misses add a row.",
    "Apunta y suelta. Junta tres. Cinco fallos añaden una fila.",
  );
  status = this.t("Misses ", "Fallos ") + "0/5";
  pos(i: number) {
    const row = Math.floor(i / 10);
    return {
      x: 18 + (i % 10) * 34 + ((row + this.offset) % 2) * 17,
      y: 18 + row * 30,
    };
  }
  near(i: number) {
    const s = (Math.floor(i / 10) + this.offset) % 2;
    return [i - 1, i + 1, i - 10, i + 10, i - 11 + s * 2, i + 9 + s * 2].filter(
      (j) => j >= 0 && j < 110 && Math.abs((j % 10) - (i % 10)) <= 1,
    );
  }
  flood(seed: number[], color = 0) {
    const group = new Set(seed);
    for (const i of group)
      for (const j of this.near(i))
        if (this.grid[j] && (!color || this.grid[j] === color)) group.add(j);
    return group;
  }
  connect(index: number) {
    this.shot = undefined;
    if (index < 0 || this.grid[index]) {
      this.end();
      return;
    }
    this.grid[index] = this.current;
    const { x, y } = this.pos(index),
      match = this.flood([index], this.current);
    if (match.size >= 3) {
      for (const i of match) this.grid[i] = 0;
      const supported = this.flood(
        this.grid.slice(0, 10).flatMap((v, i) => (v ? [i] : [])),
      );
      let dropped = 0;
      this.grid.forEach((v, i) => {
        if (v && !supported.has(i)) {
          this.grid[i] = 0;
          dropped++;
        }
      });
      this.hit(
        (match.size + 2 * dropped) * 10 * Math.min(4, ++this.combo),
        x,
        y,
        colors[this.current - 1],
      );
    } else {
      this.combo = 0;
      this.sound(240);
      if (++this.misses === 5) {
        if (this.grid.slice(90).some(Boolean)) {
          this.end();
          return;
        }
        this.offset = 1 - this.offset;
        this.misses = 0;
        this.grid.splice(100, 10);
        this.grid.unshift(
          ...Array.from({ length: 10 }, () => 1 + this.pick(4)),
        );
      }
    }
    this.status =
      this.t("Misses ", "Fallos ") +
      this.misses +
      "/5" +
      (this.combo > 1 ? " ×" + Math.min(4, this.combo) : "");
    if (!this.grid.some(Boolean)) {
      this.status = this.t("Cleared", "Despejado");
      this.end(true);
      return;
    }
    if (this.grid.slice(100).some(Boolean)) {
      this.end();
      return;
    }
    const pool = [...new Set(this.grid.filter(Boolean))];
    this.current = pool.includes(this.next)
      ? this.next
      : pool[this.pick(pool.length)];
    this.next = pool[this.pick(pool.length)];
  }
  key(a: string) {
    if (this.shot) return;
    if (a === "left" || a === "right")
      this.angle = clamp(
        this.angle + (a === "left" ? -0.025 : 0.025),
        -1.24,
        1.24,
      );
    if (a === "boost" || a === "ok") {
      this.active = true;
      this.sound(455);
      this.shot = {
        x: 180,
        y: 359,
        vx: 510 * Math.sin(this.angle),
        vy: -510 * Math.cos(this.angle),
      };
    }
  }
  pointer(kind: Touch, x: number, y: number) {
    if (kind === "cancel" || this.shot) return;
    this.angle = clamp(Math.atan2(x - 180, Math.max(8, 359 - y)), -1.24, 1.24);
    if (kind === "end" && y < 393) this.key("boost");
  }
  step(dt: number, h: number) {
    const b = this.shot;
    if (!b) {
      this.angle = clamp(this.angle + h * dt * 1.35, -1.24, 1.24);
      return;
    }
    b.x += b.vx * dt;
    b.y += b.vy * dt;
    if (b.x < 16 || b.x > 344) {
      b.vx *= -1;
      b.x = clamp(b.x, 16, 344);
    }
    const distance = (i: number) => {
      const p = this.pos(i);
      return Math.hypot(p.x - b.x, p.y - b.y);
    };
    let hit = -1;
    for (let i = 0; i < 110; i++)
      if (
        this.grid[i] &&
        distance(i) < 32 &&
        (hit < 0 || distance(i) < distance(hit))
      )
        hit = i;
    if (hit >= 0 || b.y <= 18) {
      const options =
        hit >= 0 ? this.near(hit) : Array.from({ length: 10 }, (_, i) => i);
      const closest = options
        .filter((i) => !this.grid[i])
        .sort((a, d) => distance(a) - distance(d))[0];
      this.connect(closest ?? -1);
    }
  }
  paint(c: Pen) {
    line(c, 0, 306, 360, 306, "#ff566666", 1);
    if (!this.shot)
      for (let i = 2; i <= 23; i++) {
        const x = 180 + Math.sin(this.angle) * i * 15;
        dot(
          c,
          x < 16 ? 32 - x : x > 344 ? 688 - x : x,
          359 - Math.cos(this.angle) * i * 15,
          2.4,
          colors[this.current - 1],
        );
      }
    this.grid.forEach((v, i) => {
      if (v) {
        const p = this.pos(i);
        jewel(c, p.x, p.y, 16, colors[v - 1]);
        label(c, p.x, p.y + 2, ["●", "◆", "▲", "■"][v - 1], 12, "#13172f9c");
      }
    });
    ring(c, 180, 359, 23, "#ffffff75", 2);
    jewel(
      c,
      this.shot?.x ?? 180,
      this.shot?.y ?? 359,
      16,
      colors[this.current - 1],
    );
    label(c, 288, 350, this.t("NEXT", "SIGUE"), 11);
    jewel(c, 288, 374, 12, colors[this.next - 1]);
  }
  snapshot() {
    return { grid: this.grid, angle: this.angle, flight: !!this.shot };
  }
}
