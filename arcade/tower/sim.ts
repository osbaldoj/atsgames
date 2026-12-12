export type Piece = { x: number; width: number; mass: number; kind: number };
export const districts = [
  {
    sky: 0x8bcaef,
    roof: 0xe3552a,
    paint: 0xffe2a3,
    glass: 0x266798,
    far: 0x6f9dbc,
    wind: 0.18,
    name: ["Harbor", "Puerto"],
  },
  {
    sky: 0xffae77,
    roof: 0x154d65,
    paint: 0xe06b3e,
    glass: 0x214250,
    far: 0xa8606c,
    wind: 0.33,
    name: ["Mesa", "Meseta"],
  },
  {
    sky: 0x373968,
    roof: 0x087376,
    paint: 0x206078,
    glass: 0xffc651,
    far: 0x493870,
    wind: 0.48,
    name: ["Night market", "Mercado nocturno"],
  },
];
export const height = 1.28,
  baseline = 4.2;
export function margin(tower: Piece[]) {
  let load = 0,
    moment = 0,
    worst = Infinity,
    hinge = 0;
  for (let i = tower.length - 1; i >= 1; i--) {
    const top = tower[i],
      bottom = tower[i - 1];
    load += top.mass;
    moment += top.x * top.mass;
    const centre = moment / load,
      room = Math.min(
        bottom.width / 2 - Math.abs(centre - bottom.x),
        top.width / 2 - Math.abs(centre - top.x),
      );
    if (room < worst) {
      worst = room;
      hinge = i;
    }
  }
  return { worst, hinge };
}
export class Stack {
  pieces: Piece[] = [{ x: 0, width: 4.8, mass: 1, kind: 0 }];
  constructor(public seed = 1) {}
  get level() {
    return Math.min(3, Math.floor(this.count / 8));
  }
  phase = -1.18;
  flight = -1;
  dropX = 0;
  combo = 0;
  score = 0;
  failed = 0;
  lean = 0;
  velocity = 0;
  perfect = false;
  cool = 0;
  get count() {
    return this.pieces.length - 1;
  }
  get district() {
    return Math.floor(this.count / 8) % districts.length;
  }
  get top() {
    return this.pieces[this.count];
  }
  get kind() {
    return (this.count + 1) % 6 === 0 ? 1 : (this.count + 1) % 5 === 0 ? 2 : 0;
  }
  get gust() {
    return this.count >= 3
      ? Math.sin(this.count * 7.04 + (this.seed % 53)) *
          districts[this.district].wind
      : 0;
  }
  get width() {
    return this.kind === 1 ? 4.8 : this.kind === 2 ? 3.3 : baseline;
  }
  get x() {
    return Math.sin(this.phase) * 3.8;
  }
  get predicted() {
    return this.x + this.gust;
  }
  get tolerance() {
    return 0.3 + this.level * 0.04;
  }
  drop() {
    if (this.failed || this.flight >= 0 || this.cool > 0) return false;
    this.dropX = this.x;
    this.flight = 0;
    return true;
  }
  step(dt: number) {
    if (this.failed) return false;
    this.cool = Math.max(0, this.cool - dt);
    this.velocity += (-70 * this.lean - 9 * this.velocity) * dt;
    this.lean += this.velocity * dt;
    if (this.flight < 0) {
      this.phase += dt * (1.11 + Math.min(1.64, this.count * 0.085));
      return false;
    }
    this.flight += dt / 0.34;
    if (this.flight < 1) return false;
    const x = this.dropX + this.gust,
      dx = x - this.top.x;
    this.perfect = Math.abs(dx) < this.tolerance;
    const next = {
      x: this.perfect ? this.top.x : x,
      width: this.width,
      mass: this.kind === 2 ? 0.55 : this.kind === 1 ? 1.5 : 1,
      kind: this.kind,
    };
    this.pieces.push(next);
    const { worst, hinge } = margin(this.pieces);
    this.velocity = dx * 0.32;
    if (worst < 0.01) this.failed = hinge;
    else {
      this.combo = this.perfect ? this.combo + 1 : 0;
      this.score += 100 + this.combo * 50 + (next.kind ? 50 : 0);
    }
    this.cool = 0.15;
    this.flight = -1;
    this.phase = (this.count % 2 === 0 ? -1 : 1) * 1.46;
    return true;
  }
}
