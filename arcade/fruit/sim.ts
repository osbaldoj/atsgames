// World units are independent of CSS pixels and pixel density. The host steps at 60 Hz.
export const orchard = {
  width: 390,
  floor: 492,
  limit: 90,
  release: 39,
  gravity: 1270,
  restitution: 0.17,
  substeps: 2,
  passes: 4,
  cooldown: 0.43,
  grace: 2.25,
  chainWindow: 0.46,
  maxCombo: 5,
  sunCost: 5,
  dailyDrops: 30,
  dailyGoal: 1500,
  maxTierAtDrop: 3,
  ripenLimit: 5,
  radii: [17, 21, 25, 30, 36, 43, 50, 58, 67, 78, 89],
  points: [10, 22, 38, 62, 96, 150, 245, 400, 650, 1050, 1800],
  unlock: [0, 8, 32],
} as const;
const O = orchard;
export const dailySeed = (date: number) => Math.imul(date, 0x9e3779b1) >>> 0;
export type Fruit = {
  id: number;
  tier: number;
  x: number;
  y: number;
  r: number;
  vx: number;
  vy: number;
  spin: number;
  angle: number;
  age: number;
  bounce: number;
  landed: boolean;
};
export type Effect = {
  type: "merge" | "drop" | "bounce" | "sun" | "warning";
  x: number;
  y: number;
  tier: number;
  points: number;
  combo: number;
};
export class Basket {
  fruits: Fruit[] = [];
  private randomState: number;
  private serial = 0;
  private lastImpact = -1;
  private rest = 0;
  private finishTime = 0;
  private next: number[] = [];
  score = 0;
  combo = 0;
  maxCombo = 0;
  sunlight = 0;
  merges = 0;
  drops = 0;
  cooldown = 0;
  danger = 0;
  time = 0;
  active = 0;
  highest = 0;
  clock = 0;
  finished = false;
  victory = false;
  aim: number = O.width / 2;
  get queued() {
    return this.next;
  }
  get ready() {
    return (
      !this.finished &&
      this.cooldown <= 0 &&
      (!this.daily || this.drops < O.dailyDrops)
    );
  }
  get canRipen() {
    return (
      !this.finished &&
      this.sunlight >= O.sunCost &&
      this.active < O.ripenLimit &&
      (!this.daily || this.drops < O.dailyDrops)
    );
  }
  constructor(
    seed: number,
    readonly daily = false,
    private emit: (e: Effect) => void = () => {},
  ) {
    this.randomState = seed >>> 0;
    // A complete starter row presents the first six types and a predictable first match.
    const row = [4, 1, 3, 2, 5, 0];
    const gap =
      (O.width - row.reduce((sum, i) => sum + 2 * O.radii[i], 0)) /
      (row.length + 1);
    let x = 0;
    for (const tier of row) {
      const r = O.radii[tier];
      x += gap + r;
      const f = this.spawn(tier, x, O.floor - r);
      f.landed = true;
      f.age = 2;
      f.bounce = 0;
      f.angle = ((tier % 3) - 1) * 0.18;
      if (tier === 2) this.aim = x;
      x += r;
    }
    this.active = 2;
    this.next = [1, 0, this.sample()];
  }
  snapshot() {
    const {
      fruits,
      randomState,
      serial,
      lastImpact,
      rest,
      finishTime,
      next,
      score,
      combo,
      maxCombo,
      sunlight,
      merges,
      drops,
      cooldown,
      danger,
      time,
      active,
      highest,
      clock,
      finished,
      victory,
      aim,
      daily,
    } = this;
    return {
      fruits: fruits.map((f) => ({ ...f })),
      randomState,
      serial,
      lastImpact,
      rest,
      finishTime,
      next: [...next],
      score,
      combo,
      maxCombo,
      sunlight,
      merges,
      drops,
      cooldown,
      danger,
      time,
      active,
      highest,
      clock,
      finished,
      victory,
      aim,
      daily,
    };
  }
  static restore(
    data: ReturnType<Basket["snapshot"]>,
    emit?: (e: Effect) => void,
  ): Basket {
    if (
      !data ||
      data.next?.length !== 3 ||
      !Array.isArray(data.fruits) ||
      !Number.isInteger(data.randomState) ||
      !Number.isFinite(data.score) ||
      data.fruits.some(
        (f) =>
          O.radii[f.tier] !== f.r || !Number.isFinite(f.x + f.y + f.vx + f.vy),
      ) ||
      [data.active, ...data.next].some((t) => !O.radii[t])
    )
      throw Error("Invalid board");
    const board = new Basket(0, data.daily, emit);
    const values = board.snapshot();
    for (const key of Object.keys(values)) {
      if (!Object.hasOwn(data, key)) throw Error("Incomplete board");
      Object.assign(board, { [key]: data[key as keyof typeof data] });
    }
    board.fruits = data.fruits.map((f) => ({ ...f }));
    board.next = [...data.next];
    return board;
  }
  private sample() {
    this.randomState =
      (Math.imul(this.randomState, 1664525) + 1013904223) >>> 0;
    return Math.floor((this.randomState / 4294967296) * (O.maxTierAtDrop + 1));
  }
  private spawn(tier: number, x: number, y: number) {
    const f: Fruit = {
      id: ++this.serial,
      x,
      y,
      r: O.radii[tier],
      tier,
      vx: 0,
      vy: 0,
      spin: 0,
      angle: 0,
      age: 0,
      bounce: 1,
      landed: false,
    };
    this.fruits.push(f);
    return f;
  }
  point(x: number) {
    const r = O.radii[this.active];
    this.aim = Math.max(r, Math.min(O.width - r, x));
  }
  release() {
    if (!this.ready) return false;
    const fruit = this.spawn(this.active, this.aim, O.release);
    fruit.vy = 45;
    this.emit({
      type: "drop",
      x: fruit.x,
      y: fruit.y,
      tier: fruit.tier,
      points: 0,
      combo: 0,
    });
    this.active = this.next.shift()!;
    this.next.push(this.sample());
    this.point(this.aim);
    this.cooldown = O.cooldown;
    this.drops++;
    return true;
  }
  ripen() {
    if (!this.canRipen) return false;
    this.active++;
    this.sunlight = 0;
    this.point(this.aim);
    this.emit({
      type: "sun",
      tier: this.active,
      x: this.aim,
      y: O.release,
      points: 0,
      combo: 0,
    });
    return true;
  }
  // Predict the first contact without modifying the board. Later rolls depend on the other bodies.
  landing(x = this.aim) {
    const r = O.radii[this.active];
    let y = O.floor - r;
    for (const f of this.fruits) {
      const dx = f.x - x;
      if (Math.abs(dx) < f.r + r)
        y = Math.min(y, f.y - Math.sqrt((f.r + r) ** 2 - dx * dx));
    }
    return Math.max(O.release, y);
  }
  private impact(f: Fruit, v: number) {
    if (v < 100) return;
    f.bounce = Math.min(0.85, v / 780);
    if (this.time - this.lastImpact > 0.09) {
      this.emit({
        type: "bounce",
        x: f.x,
        y: f.y,
        tier: f.tier,
        points: 0,
        combo: 0,
      });
      this.lastImpact = this.time;
    }
  }
  private walls(f: Fruit) {
    if (f.x < f.r) {
      f.x = f.r;
      f.vx = Math.abs(f.vx) * O.restitution;
    }
    if (f.x > O.width - f.r) {
      f.x = O.width - f.r;
      f.vx = -Math.abs(f.vx) * O.restitution;
    }
    if (f.y > O.floor - f.r) {
      f.y = O.floor - f.r;
      this.impact(f, f.vy);
      f.vy = f.vy > 80 ? -f.vy * O.restitution : Math.min(f.vy, 0);
      f.vx *= 0.955;
      f.landed = true;
    }
  }
  private combine(i: number, j: number) {
    const a = this.fruits[i],
      b = this.fruits[j];
    const x = (a.x + b.x) * 0.5,
      y = (a.y + b.y) * 0.5;
    this.fruits.splice(j, 1);
    this.fruits.splice(i, 1);
    this.combo = this.clock > 0 ? Math.min(O.maxCombo, this.combo + 1) : 1;
    this.clock = O.chainWindow;
    this.maxCombo = Math.max(this.maxCombo, this.combo);
    this.merges++;
    this.sunlight = Math.min(O.sunCost, this.sunlight + 1);
    const points = O.points[a.tier] * this.combo;
    this.score += points;
    this.rest = 0;
    const tier = a.tier + 1;
    if (tier < O.radii.length) {
      this.highest = Math.max(this.highest, tier);
      const f = this.spawn(tier, x, y);
      f.vx = (a.vx + b.vx) * 0.28;
      f.vy = Math.min(0, (a.vy + b.vy) * 0.28) - 85;
      f.landed = true;
      this.walls(f);
    }
    this.emit({
      type: "merge",
      x,
      y,
      tier: Math.min(tier, O.radii.length - 1),
      points,
      combo: this.combo,
    });
  }
  private resolve() {
    const all = this.fruits;
    for (let i = 0; i < all.length; i++) {
      const a = all[i];
      for (let j = i + 1; j < all.length; j++) {
        const b = all[j],
          dx = b.x - a.x,
          dy = b.y - a.y,
          r = a.r + b.r;
        if (Math.abs(dx) > r || Math.abs(dy) > r) continue;
        const d2 = dx * dx + dy * dy;
        if (d2 > r * r) continue;
        if (a.tier === b.tier) {
          this.combine(i, j);
          i--;
          break;
        }
        const d = Math.sqrt(d2),
          nx = d ? dx / d : 1,
          ny = d ? dy / d : 0;
        const ma = a.r * a.r,
          mb = b.r * b.r,
          pa = mb / (ma + mb),
          pb = 1 - pa;
        // Project overlap in inverse proportion to fruit area. Only closing pairs receive an impulse.
        const push = r - d;
        a.x -= nx * push * pa;
        a.y -= ny * push * pa;
        b.x += nx * push * pb;
        b.y += ny * push * pb;
        const dvx = a.vx - b.vx,
          dvy = a.vy - b.vy;
        const impact = nx * dvx + ny * dvy;
        if (impact > 0) {
          const normal = impact * (impact > 100 ? 1 + O.restitution : 1);
          const drag = Math.max(
            -impact * 0.26,
            Math.min(impact * 0.26, (-ny * dvx + nx * dvy) * 0.09),
          );
          const ix = nx * normal - ny * drag,
            iy = ny * normal + nx * drag;
          a.vx -= ix * pa;
          a.vy -= iy * pa;
          b.vx += ix * pb;
          b.vy += iy * pb;
          this.impact(a.landed ? b : a, impact);
        }
        if (a.landed || b.landed) a.landed = b.landed = true;
      }
    }
    for (const f of all) this.walls(f);
  }
  step(dt: number) {
    if (this.finished || !this.drops) return;
    this.time += dt;
    this.clock = Math.max(0, this.clock - dt);
    this.cooldown = Math.max(0, this.cooldown - dt);
    const h = dt / O.substeps;
    for (let k = 0; k < O.substeps; k++) {
      for (const f of this.fruits) {
        f.vy += O.gravity * h;
        f.vx *= 0.998;
        f.x += f.vx * h;
        f.y += f.vy * h;
        this.walls(f);
      }
      for (let n = 0; n < O.passes; n++) this.resolve();
    }
    let risk = false,
      quiet = true;
    for (const f of this.fruits) {
      f.age += dt;
      f.bounce = Math.max(0, f.bounce - 4 * dt);
      f.spin = f.spin * 0.9 + ((0.15 * f.vx) / f.r - f.angle) * 0.22;
      f.angle = Math.max(-0.58, Math.min(0.58, f.angle + f.spin * dt));
      if (f.landed && f.y - f.r < O.limit) risk = true;
      if (!f.landed || Math.abs(f.vx) > 20 || Math.abs(f.vy) > 30)
        quiet = false;
    }
    if (risk && !this.danger)
      this.emit({
        type: "warning",
        x: this.aim,
        y: O.limit,
        tier: this.active,
        points: 0,
        combo: 0,
      });
    this.danger = risk ? this.danger + dt : 0;
    if (this.danger >= O.grace) this.finished = true;
    if (this.daily && this.drops >= O.dailyDrops && !this.finished) {
      this.finishTime += dt;
      this.rest = quiet && !risk ? this.rest + dt : 0;
      if (this.rest > 0.65 || this.finishTime > 5) {
        this.finished = true;
        this.victory = !risk && this.score >= O.dailyGoal;
      }
    }
  }
}
