import { ball, bumper, bounce, move, pos, type Point } from "../quick/series";
import { clamp } from "../quick/model";
import { table, posts, targets, rails, slings } from "./table";
export const marble = (speed: number) => ({
  ...ball(table.launchX, table.launchY, 0, -speed),
  inLane: true,
  slingDelay: 0,
  slingCount: 0,
  stalled: 0,
  trail: [] as Point[],
});
export type Marble = ReturnType<typeof marble>;
export type Contact = "post" | "target" | "sling" | "bat";
export type Impact = (kind: Contact, index: number, p: Marble) => void;
const bat = table.bat;
export class Flipper {
  a: Point;
  b = pos(0, 0);
  height = 0;
  pulse = 0;
  held = false;
  speed = 0;
  power = 1;
  constructor(public sign: number) {
    this.a = pos(table.center + (bat.pivot - table.center) * sign, bat.y);
    this.step(0);
  }
  step(dt: number) {
    const up = this.held || this.pulse > 0,
      old = this.height;
    if (up && this.speed === 0) this.power = 1 - old;
    this.pulse = Math.max(0, this.pulse - dt);
    this.height = clamp(old + dt * (up ? bat.rise : -bat.fall), 0, 1);
    const angle = bat.rest - this.height * bat.lift;
    this.b.x = this.a.x + this.sign * bat.length * Math.cos(angle);
    this.b.y = this.a.y + bat.length * Math.sin(angle);
    this.speed = dt ? (Math.max(0, this.height - old) * bat.lift) / dt : 0;
  }
  collide(p: Marble) {
    const { a, b } = this,
      dx = b.x - a.x,
      dy = b.y - a.y;
    const u = clamp(
      ((p.x - a.x) * dx + (p.y - a.y) * dy) / bat.length ** 2,
      0,
      1,
    );
    // Velocity at the point of contact on the rotating bat, not a fixed vertical boost.
    const angular = -this.sign * this.speed * u * 0.53 * this.power;
    const rising = this.speed > 0 && this.power > 0.1;
    const contact = bumper(
      p,
      a,
      b,
      table.radius + bat.radius,
      rising ? 0.68 : this.height > 0.98 ? 0.13 : 0.32,
      -dy * angular,
      dx * angular,
    );
    if (!contact) return false;
    if (rising && p.y < a.y + dy * u) {
      p.vy = Math.min(p.vy, -(375 + u * 270) * this.power);
      p.vx += this.sign * (0.58 - u) * 220;
      p.slingCount = 0;
      return true;
    }
    if (this.height > 0.98 && Math.abs(p.vy) < 60) p.vx *= 0.94;
    return false;
  }
}
function speedLimit(p: Marble, min = 0) {
  const v = Math.hypot(p.vx, p.vy);
  if (v > 0 && (v < min || v > table.maxSpeed)) {
    const ratio = clamp(v, min, table.maxSpeed) / v;
    p.vx *= ratio;
    p.vy *= ratio;
  }
}
export function advance(
  p: Marble,
  dt: number,
  flippers: Flipper[],
  contact: Impact,
) {
  p.slingDelay = Math.max(0, p.slingDelay - dt);
  p.vy += table.gravity * dt;
  move(p, dt);
  if (p.inLane) {
    if (p.y >= table.gate) return;
    p.inLane = false;
  }
  const r = table.radius + table.rail;
  // One-way gate closes once the ball has cleared the launcher.
  if (p.x > table.divider && p.y > table.gate - r && p.vy > 0) {
    p.y = table.gate - r;
    p.vy *= -0.6;
    p.vx = Math.min(p.vx, -135);
  }
  for (const [a, b] of rails) bumper(p, a, b, r, 0.79);
  for (let i = 0; i < slings.length; i++) {
    const [a, b, c] = slings[i];
    if (
      bumper(p, a, b, r, 0.91) &&
      p.slingDelay <= 0 &&
      p.slingCount < table.sling.limit
    ) {
      p.slingCount++;
      speedLimit(p, table.sling.kick);
      p.slingDelay = table.sling.cooldown;
      contact("sling", i, p);
    }
    bumper(p, b, c, r, 0.72);
    bumper(p, c, a, r, 0.72);
    if (flippers[i].collide(p)) contact("bat", i, p);
  }
  for (let i = 0; i < posts.length; i++) {
    const o = posts[i];
    if (
      bounce(
        p,
        o.x,
        o.y,
        table.post.radius + table.radius,
        table.post.restitution,
      )
    ) {
      speedLimit(p, table.post.kick);
      contact("post", i, p);
    }
  }
  for (let i = 0; i < targets.length; i++) {
    const o = targets[i];
    if (bounce(p, o.x, o.y, table.target.radius + table.radius, 1.04)) {
      speedLimit(p, table.target.kick);
      contact("target", i, p);
    }
  }
  speedLimit(p);
}
export function collidePair(a: Marble, b: Marble) {
  if (a.inLane || b.inLane) return;
  const x = b.x - a.x,
    y = b.y - a.y,
    d = Math.hypot(x, y);
  if (d >= 2 * table.radius || d === 0) return;
  const nx = x / d,
    ny = y / d,
    overlap = table.radius - d / 2;
  a.x -= nx * overlap;
  a.y -= ny * overlap;
  b.x += nx * overlap;
  b.y += ny * overlap;
  const v = ((a.vx - b.vx) * nx + (a.vy - b.vy) * ny) * 0.96;
  if (v <= 0) return;
  a.vx -= nx * v;
  a.vy -= ny * v;
  b.vx += nx * v;
  b.vy += ny * v;
}
