import { type Point, type Ball, move } from "./series";
export function gravitate(p: Ball, mass: Point, strength: number, dt: number) {
  const x = mass.x - p.x,
    y = mass.y - p.y;
  const acceleration = (strength * dt) / (x * x + y * y + 420) ** 1.5;
  p.vx += x * acceleration;
  p.vy += y * acceleration;
  move(p, dt);
}
