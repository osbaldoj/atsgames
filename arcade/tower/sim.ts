import { blueprint, zones, grade } from "./plans";
export { zones as districts };
export type Piece = { x: number; width: number; mass: number; kind: number };
export const height = 1.28,
  baseline = 4.2;
const clearance = 0.01,
  range = 3.8,
  travel = 0.34,
  brakeRate = 0.44;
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
    const centre = moment / load;
    const room = Math.min(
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
// Intersect the admissible positions at every joint once per landing.
// A joint carries the new mass as well as the floors already above it.
export function supports(tower: Piece[], mass: number) {
  const top = tower[tower.length - 1];
  let left = top.x - top.width / 2 + clearance,
    right = top.x + top.width / 2 - clearance;
  let load = mass,
    moment = 0;
  for (let i = tower.length - 1; i > 0; i--) {
    const a = tower[i],
      b = tower[i - 1];
    load += a.mass;
    moment += a.mass * a.x;
    const min = Math.max(a.x - a.width / 2, b.x - b.width / 2) + clearance;
    const max = Math.min(a.x + a.width / 2, b.x + b.width / 2) - clearance;
    left = Math.max(left, (min * load - moment) / mass);
    right = Math.min(right, (max * load - moment) / mass);
  }
  return { left, right };
}
export class Stack {
  pieces: Piece[] = [{ x: 0, width: 4.8, mass: 1, kind: 0 }];
  readonly plan?: ReturnType<typeof blueprint>;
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
  hits = 0;
  charges = 1;
  slow = false;
  brakes = 0;
  streak = 0;
  // The release coordinates are sufficient for deterministic reconstruction.
  history: number[] = [];
  safe: { left: number; right: number };
  constructor(
    public seed = 1,
    public stage = 0,
  ) {
    if (stage) this.plan = blueprint(stage, seed);
    this.safe = supports(this.pieces, this.mass);
  }
  get count() {
    return this.pieces.length - 1;
  }
  get built() {
    return this.count - Number(!!this.failed);
  }
  get level() {
    return Math.min(3, Math.floor(this.count / 8));
  }
  get district() {
    return this.plan?.district ?? Math.floor(this.count / 8) % zones.length;
  }
  get top() {
    return this.pieces[this.count];
  }
  get kind() {
    return (
      this.plan?.kinds[this.count] ??
      ((this.count + 1) % 6 === 0 ? 1 : (this.count + 1) % 5 === 0 ? 2 : 0)
    );
  }
  get mass() {
    return this.kind === 2 ? 0.55 : this.kind === 1 ? 1.5 : 1;
  }
  get gust() {
    return (
      this.plan?.wind[this.count] ??
      (this.count >= 3
        ? Math.sin(this.count * 7.04 + (this.seed % 53)) *
          zones[this.district].wind
        : 0)
    );
  }
  get width() {
    return this.kind === 1 ? 4.8 : this.kind === 2 ? 3.3 : baseline;
  }
  get x() {
    return Math.sin(this.phase) * range;
  }
  get predicted() {
    return (this.flight < 0 ? this.x : this.dropX) + this.gust;
  }
  get target() {
    return this.plan?.markers[this.count] ?? this.top.x;
  }
  get tolerance() {
    return this.plan?.window ?? 0.3 + this.level * 0.04;
  }
  get aligned() {
    return Math.abs(this.predicted - this.target) < this.tolerance;
  }
  get landing() {
    return this.aligned ? this.target : this.predicted;
  }
  get stable() {
    return this.landing >= this.safe.left && this.landing <= this.safe.right;
  }
  get ready() {
    return !this.done && this.flight < 0 && this.cool <= 0;
  }
  get done() {
    return !!this.failed || this.plan?.floors === this.count;
  }
  get stars() {
    return this.done && !this.failed && this.plan
      ? grade(this.hits, this.plan, this.brakes)
      : 0;
  }
  get speed() {
    return this.plan
      ? this.plan.speed + this.count * 0.037
      : 1.11 + Math.min(1.64, this.count * 0.085);
  }
  brake() {
    if (this.done || this.flight >= 0 || this.slow || !this.charges)
      return false;
    this.slow = true;
    this.charges--;
    this.brakes++;
    return true;
  }
  drop() {
    if (!this.ready) return false;
    this.dropX = this.x;
    this.flight = 0;
    return true;
  }
  step(dt: number) {
    if (this.done) return false;
    this.cool = Math.max(0, this.cool - dt);
    this.velocity += (-70 * this.lean - 9 * this.velocity) * dt;
    this.lean += this.velocity * dt;
    if (this.flight < 0) {
      this.phase += dt * this.speed * (this.slow ? brakeRate : 1);
      return false;
    }
    this.flight += dt / travel;
    if (this.flight < 1) return false;
    const dx = this.landing - this.top.x;
    this.perfect = this.aligned;
    const next = {
      x: this.landing,
      width: this.width,
      mass: this.mass,
      kind: this.kind,
    };
    this.pieces.push(next);
    const { worst, hinge } = margin(this.pieces);
    this.velocity = dx * 0.32;
    if (worst < clearance) this.failed = hinge;
    else {
      this.history.push(this.dropX);
      this.combo = this.perfect ? this.combo + 1 : 0;
      this.hits += Number(this.perfect);
      this.streak = Math.max(this.streak, this.combo);
      this.score += 100 + this.combo * 50 + (next.kind ? 50 : 0);
      if (this.combo && this.combo % 3 === 0)
        this.charges = Math.min(2, this.charges + 1);
      this.safe = supports(this.pieces, this.mass);
    }
    this.slow = false;
    this.cool = 0.15;
    this.flight = -1;
    this.phase = (this.count % 2 === 0 ? -1 : 1) * 1.46;
    return true;
  }
}
