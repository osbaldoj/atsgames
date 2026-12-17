export const W = 960,
  H = 480,
  R = 15,
  D = 2 * R;
export type Point = { x: number; y: number };
export type Ball = Point & {
  id: number;
  vx: number;
  vy: number;
  angle: number;
  down: boolean;
};
export const pockets = [
  { x: 0, y: 0 },
  { x: W / 2, y: -6 },
  { x: W, y: 0 },
  { x: 0, y: H },
  { x: W / 2, y: H + 6 },
  { x: W, y: H },
];
export const jaws = 39,
  throat = 32,
  drop = 27;
export const cushions: [number, number, number, number][] = [0, H]
  .flatMap(
    (y) =>
      [
        [jaws, y, W / 2 - throat, y],
        [W / 2 + throat, y, W - jaws, y],
      ] as [number, number, number, number][],
  )
  .concat([
    [0, jaws, 0, H - jaws],
    [W, jaws, W, H - jaws],
  ]);
export type Shot = {
  first: number;
  rails: Set<number>;
  railAfter: boolean;
  sunk: number[];
};
export type Signal = (
  kind: "clack" | "rail" | "sink" | "strike",
  speed: number,
  x: number,
  y: number,
  id: number,
) => void;
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export const clamp = (x: number, min: number, max: number) =>
  Math.min(max, Math.max(min, x));
export function ball(id: number, x: number, y: number): Ball {
  return { id, x, y, vx: 0, vy: 0, down: false, angle: 0 };
}
export function rack(seed: number) {
  const ids = [1, 2, 3, 4, 5, 6, 7, 9, 10, 11, 12, 13, 14, 15];
  let n = seed >>> 0;
  for (let i = ids.length - 1; i > 0; i--) {
    n = (Math.imul(n, 1664525) + 1013904223) >>> 0;
    const j = Math.floor((n / 4294967296) * (i + 1));
    [ids[i], ids[j]] = [ids[j], ids[i]];
  }
  const balls: Ball[] = [ball(0, W / 4, H / 2)];
  const near = ids.splice(
      ids.findIndex((v) => v < 8),
      1,
    )[0],
    far = ids.splice(
      ids.findIndex((v) => v > 8),
      1,
    )[0];
  for (let col = 0; col < 5; col++)
    for (let row = 0; row <= col; row++) {
      const id =
        col === 2 && row === 1
          ? 8
          : col === 4 && row === 0
            ? near
            : col === 4 && row === 4
              ? far
              : ids.pop()!;
      balls.push(
        ball(
          id,
          (3 * W) / 4 + Math.sqrt(3) * (R + 0.03) * col,
          H / 2 + (row - col / 2) * (D + 0.06),
        ),
      );
    }
  return balls;
}
export function fits(balls: Ball[], p: Point, skip = 0) {
  return (
    p.x >= R &&
    p.x <= W - R &&
    p.y >= R &&
    p.y <= H - R &&
    pockets.every((c) => distance(p, c) > drop + 2) &&
    balls.every((b) => b.id === skip || b.down || distance(b, p) >= D + 0.05)
  );
}
export function respot(balls: Ball[], id: number) {
  const b = balls.find((v) => v.id === id)!;
  for (let i = 0; i < 25; i++)
    for (const d of [0, 1, -1, 2, -2, 3, -3]) {
      const p = {
        x: (id === 0 ? W / 4 : (3 * W) / 4) + (id === 0 ? 1 : -1) * (D + 1) * i,
        y: H / 2 + d * (D + 1),
      };
      if (fits(balls, p, id)) {
        Object.assign(b, ball(id, p.x, p.y));
        return;
      }
    }
  throw Error("No free ball position");
}
export function trace(balls: Ball[], angle: number) {
  const q = balls[0],
    dx = Math.cos(angle),
    dy = Math.sin(angle);
  let t = Math.min(
    dx === 0 ? Infinity : ((dx > 0 ? W - R : R) - q.x) / dx,
    dy === 0 ? Infinity : ((dy > 0 ? H - R : R) - q.y) / dy,
  );
  let hit: Ball | undefined;
  for (const b of balls) {
    if (!b.id || b.down) continue;
    const x = b.x - q.x,
      y = b.y - q.y,
      dot = x * dx + y * dy,
      det = D * D - (x * dy - y * dx) ** 2;
    if (dot > 0 && det >= 0 && dot - Math.sqrt(det) < t) {
      t = Math.max(0, dot - Math.sqrt(det));
      hit = b;
    }
  }
  return { x: q.x + dx * t, y: q.y + dy * t, hit };
}
export const emptyShot = (): Shot => ({
  first: 0,
  rails: new Set(),
  railAfter: false,
  sunk: [],
});
const speed = (b: Ball) => Math.hypot(b.vx, b.vy);
export class Table {
  balls: Ball[];
  shot = emptyShot();
  rolling = false;
  private follow = 0;
  private english = 0;
  private dx = 1;
  private dy = 0;
  constructor(
    seed: number,
    private signal: Signal = () => {},
  ) {
    this.balls = rack(seed);
  }
  fire(angle: number, power: number, side = 0, top = 0) {
    if (this.rolling) return;
    this.shot = emptyShot();
    const q = this.balls[0],
      v = 155 + clamp(power, 0, 1) * 1330;
    this.dx = Math.cos(angle);
    this.dy = Math.sin(angle);
    q.vx = this.dx * v;
    q.vy = this.dy * v;
    this.english = side;
    this.follow = top;
    this.signal("strike", v, q.x, q.y, q.id);
    this.rolling = true;
  }
  private sub(dt: number) {
    for (const b of this.balls) {
      if (b.down) continue;
      const v = speed(b);
      if (!v) continue;
      b.x += b.vx * dt;
      b.y += b.vy * dt;
      b.angle += ((b.vx + b.vy) * dt) / (R * 3);
      const f = Math.max(0, 1 - dt * (0.27 + 114 / v));
      b.vx *= f;
      b.vy *= f;
      if (
        b.x < 0 ||
        b.x > W ||
        b.y < 0 ||
        b.y > H ||
        ((b.y < drop || b.y > H - drop) &&
          pockets.some(
            (p) => (b.x - p.x) ** 2 + (b.y - p.y) ** 2 < drop * drop,
          ))
      ) {
        b.down = true;
        b.vx = b.vy = 0;
        this.shot.sunk.push(b.id);
        this.signal("sink", v, b.x, b.y, b.id);
        continue;
      }
      if (b.x > R && b.x < W - R && b.y > R && b.y < H - R) continue;
      for (const [x0, y0, x1, y1] of cushions) {
        const dx = b.x - clamp(b.x, x0, x1),
          dy = b.y - clamp(b.y, y0, y1),
          s = dx * dx + dy * dy;
        if (s >= R * R || s < 1e-10) continue;
        const d = Math.sqrt(s),
          nx = dx / d,
          ny = dy / d;
        b.x += nx * (R - d);
        b.y += ny * (R - d);
        const normal = b.vx * nx + b.vy * ny;
        if (normal >= 0) continue;
        const spin = !b.id ? this.english * Math.min(160, -normal * 0.25) : 0;
        b.vx -= 1.83 * normal * nx + ny * spin;
        b.vy -= 1.83 * normal * ny - nx * spin;
        if (!b.id) this.english *= 0.6;
        if (this.shot.first) this.shot.railAfter = true;
        if (b.id) this.shot.rails.add(b.id);
        this.signal("rail", -normal, b.x, b.y, b.id);
      }
    }
    for (let i = 0; i < this.balls.length - 1; i++) {
      const a = this.balls[i];
      if (a.down) continue;
      for (let j = i + 1; j < this.balls.length; j++) {
        const b = this.balls[j];
        if (b.down) continue;
        const dx = b.x - a.x,
          dy = b.y - a.y,
          s = dx * dx + dy * dy;
        if (s >= D * D || s < 1e-10) continue;
        const d = Math.sqrt(s),
          nx = dx / d,
          ny = dy / d,
          k = (D - d) * 0.5;
        a.x -= k * nx;
        a.y -= k * ny;
        b.x += k * nx;
        b.y += k * ny;
        const v = (a.vx - b.vx) * nx + (a.vy - b.vy) * ny;
        if (v <= 0) continue;
        const impulse = v * 0.982;
        b.vx += impulse * nx;
        b.vy += impulse * ny;
        a.vx -= impulse * nx;
        a.vy -= impulse * ny;
        if (!i && !this.shot.first) {
          this.shot.first = b.id;
          const spin = this.follow * 0.25 * v;
          a.vx += spin * this.dx;
          a.vy += spin * this.dy;
        }
        this.signal("clack", v, b.x, b.y, b.id);
      }
    }
    this.follow *= 1 - dt * 0.75;
    this.english *= 1 - dt * 0.46;
  }
  step(dt: number) {
    if (!this.rolling) return;
    const n = Math.ceil(240 * dt);
    for (let i = 0; i < n; i++) this.sub(dt / n);
    this.rolling = this.balls.some(
      (b) => !b.down && (b.vx !== 0 || b.vy !== 0),
    );
  }
}
