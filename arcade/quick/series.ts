import { Round, clamp, dirs, dx, dy, type Touch } from "./model";
import { colors, box, dot, halo, type Pen } from "./art";
import { mount } from "./runtime";
import type { GameContext } from "../kit/core";
export type Point = { x: number; y: number };
export type Ball = Point & { vx: number; vy: number };
export const pos = (x: number, y: number) => ({ x, y });
export const ball = (x: number, y: number, vx = 0, vy = 0) => ({
  x,
  y,
  vx,
  vy,
});
export const dist = (a: Point, b: Point) => Math.hypot(a.x - b.x, a.y - b.y);
export const polar = (x: number, y: number, r: number, a: number) =>
  pos(x + r * Math.cos(a), y + r * Math.sin(a));
export function move(p: Ball, dt: number) {
  p.x += p.vx * dt;
  p.y += p.vy * dt;
}
export function bounce(
  p: Ball,
  x: number,
  y: number,
  r: number,
  e = 0.92,
  vx = 0,
  vy = 0,
) {
  const dx = p.x - x,
    dy = p.y - y,
    d = Math.hypot(dx, dy);
  if (d >= r || !d) return false;
  const nx = dx / d,
    ny = dy / d,
    dot = (p.vx - vx) * nx + (p.vy - vy) * ny;
  p.x = x + r * nx;
  p.y = y + r * ny;
  if (dot >= 0) return false;
  p.vx -= (1 + e) * dot * nx;
  p.vy -= (1 + e) * dot * ny;
  return true;
}
export function bumper(
  p: Ball,
  a: Point,
  b: Point,
  r: number,
  e = 0.92,
  vx = 0,
  vy = 0,
) {
  const x = b.x - a.x,
    y = b.y - a.y,
    u = clamp(((p.x - a.x) * x + (p.y - a.y) * y) / (x * x + y * y || 1), 0, 1);
  return bounce(p, a.x + x * u, a.y + y * u, r, e, vx, vy);
}
export const action = (a: string) => a === "boost" || a === "ok";
export function control(...pairs: [string, string][]) {
  return pairs;
}
export function path(c: Pen, points: Point[], color: string, width = 3) {
  c.lineCap = "round";
  c.lineJoin = "round";
  c.beginPath();
  for (const p of points) c.lineTo(p.x, p.y);
  c.strokeStyle = color;
  c.lineWidth = width;
  c.stroke();
}
export function aim(
  c: Pen,
  x: number,
  y: number,
  angle: number,
  length: number,
  hue = "#ffffffa0",
) {
  for (let r = 12; r < length; r += 12)
    dot(c, x + Math.cos(angle) * r, y + Math.sin(angle) * r, 2, hue);
}
export function arrow(
  c: Pen,
  x: number,
  y: number,
  a: number,
  color: string,
  s = 1,
) {
  c.save();
  c.translate(x, y);
  c.scale(s, s);
  c.rotate(a);
  path(c, [pos(-5, -8), pos(4, 0), pos(-5, 8)], color, 3);
  c.restore();
}
export function stars(c: Pen, clock: number, hue: string) {
  halo(c, 65, 75, 185, hue + "35");
  for (let i = 0; i < 60; i++) {
    const x = (i * 193) % 360,
      y = (i * i * 23 + clock * (9 + (i % 22))) % 408;
    dot(c, x, y, i % 4 === 0 ? 1.5 : 0.7, i % 3 ? "#ffffff80" : hue);
  }
}
export function field(c: Pen, top: string, bottom: string) {
  const g = c.createLinearGradient(0, 0, 0, 408);
  g.addColorStop(0, top);
  g.addColorStop(1, bottom);
  c.fillStyle = g;
  c.fillRect(0, 0, 360, 408);
}
export function meter(c: Pen, value: number, y = 382) {
  box(c, 32, y, 296, 10, 5, "#ffffff30");
  box(c, 32, y, Math.max(1, 296 * clamp(value, 0, 1)), 10, 5, colors[0]);
}
export function shuffle<T>(items: T[], rand: () => number) {
  for (let i = items.length - 1; i > 0; i--) {
    const k = Math.floor(rand() * (i + 1));
    [items[i], items[k]] = [items[k], items[i]];
  }
  return items;
}
export abstract class Stage extends Round {
  updateCount = 0;
  round = 1;
  play() {
    this.active = true;
    this.updateCount++;
  }
  next(max: number) {
    if (this.round >= max) {
      this.end(true);
      return false;
    }
    this.round++;
    return true;
  }
  main(en: string, es: string) {
    return control(["boost", this.t(en, es)]);
  }
  pointer(type: Touch, x: number, y: number) {
    if (type === "start") this.key("boost");
  }
  snapshot() {
    return { round: this.round, moves: this.updateCount, status: this.status };
  }
}
export function entry(
  Model: new (seed: number, t: GameContext["t"], color: string) => Stage,
  color: number,
  hints: string[],
) {
  return async (ctx: GameContext) => {
    const run = new Model(ctx.seed, ctx.t, colors[color]);
    run.hint = ctx.t(hints[0], hints[1]);
    return mount(ctx, run);
  };
}
export abstract class Board extends Stage {
  cols = 5;
  rows = 5;
  cursor = 0;
  top = 36;
  left = 12;
  side = 67;
  center(i: number) {
    return pos(
      this.left + ((i % this.cols) + 0.5) * this.side,
      this.top + (Math.floor(i / this.cols) + 0.5) * this.side,
    );
  }
  cell(x: number, y: number) {
    const i = Math.floor((x - this.left) / this.side),
      j = Math.floor((y - this.top) / this.side);
    return i < 0 || j < 0 || i >= this.cols || j >= this.rows
      ? -1
      : i + j * this.cols;
  }
  adjacent(i: number, j: number) {
    return (
      Math.abs((i % this.cols) - (j % this.cols)) +
        Math.abs(Math.floor(i / this.cols) - Math.floor(j / this.cols)) ===
      1
    );
  }
  key(a: string) {
    const d = dirs.indexOf(a);
    if (d >= 0) {
      const next = this.cursor + dx[d] + dy[d] * this.cols;
      if (
        next >= 0 &&
        next < this.cols * this.rows &&
        this.adjacent(next, this.cursor)
      )
        this.cursor = next;
    }
    if (action(a)) this.choose(this.cursor);
  }
  abstract choose(i: number): void;
  pointer(type: Touch, x: number, y: number) {
    const i = this.cell(x, y);
    if (i >= 0 && type === "start") {
      this.cursor = i;
      this.choose(i);
    }
  }
  focus(c: Pen) {
    const { x, y } = this.center(this.cursor);
    c.strokeStyle = "#fff9";
    c.lineWidth = 2;
    c.beginPath();
    c.roundRect(
      x - this.side / 2 + 2,
      y - this.side / 2 + 2,
      this.side - 4,
      this.side - 4,
      9,
    );
    c.stroke();
  }
  reward(i: number, points: number) {
    const { x, y } = this.center(i);
    this.hit(points, x, y);
  }
}
