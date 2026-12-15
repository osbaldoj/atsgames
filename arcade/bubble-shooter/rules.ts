import { Round, clamp, random, type Touch } from "../quick/model";
import type { Pen } from "../quick/art";
import {
  chargeGoal,
  cols,
  count,
  generate,
  trace,
  pos,
  near,
  flood,
  maxAngle,
  pearl,
  stages,
  reef,
  origin,
} from "./board";
import { paint, tones } from "./view";

export class Play extends Round {
  level = 0;
  grid = generate(this.seed, 0);
  offset = 0;
  angle = 0;
  current = 1;
  next = 2;
  misses = 0;
  failures = 0;
  combo = 0;
  shots = 0;
  charge = 0;
  locked = false;
  reduced = false;
  warning = 0;
  celebrate = 0;
  dropped = 0;
  flight = 0;
  debris: {
    x: number;
    y: number;
    color: number;
    age: number;
    fall: boolean;
  }[] = [];
  private aim?: ReturnType<typeof trace>;
  private bearing = NaN;
  controls: [string, string][] = [
    ["left", "←"],
    ["boost", this.t("Shoot", "Lanzar")],
    ["right", "→"],
    ["secondary", this.t("Swap", "Cambiar")],
  ];
  get zone() {
    const [a, b] = reef(this.level).name;
    return this.t(a, b);
  }
  get record() {
    return this.level ? "reefBest" : "best";
  }
  get limit() {
    return this.level ? stages[this.level - 1][3] : 5;
  }
  get goal() {
    return this.level ? stages[this.level - 1][2].length : 0;
  }
  get left() {
    const pearls = this.goal;
    let remaining = 0;
    for (const x of this.grid) if (pearls ? x === pearl : x > 0) remaining++;
    return remaining;
  }
  get stars() {
    return this.won
      ? this.failures === 0
        ? 3
        : this.failures < this.limit
          ? 2
          : 1
      : 0;
  }
  get charged() {
    return this.level > 0 && this.charge >= chargeGoal;
  }
  get guide() {
    if (!this.aim || this.bearing !== this.angle) {
      this.bearing = this.angle;
      this.aim = trace(this.grid, this.offset, this.angle);
    }
    return this.aim;
  }
  stage(level: number) {
    this.level = level;
    this.grid = generate(this.seed, level);
    this.aim = undefined;
    if (level) this.refill(true);
    if (level === 1) {
      this.current = this.grid[34];
      this.next =
        this.grid.find((v) => v && v !== this.current) || this.current;
    }
  }
  private randomAt(n: number) {
    return random(
      this.seed ^
        Math.imul(n + 1, 0x9e3779b1) ^
        Math.imul(this.shots + 1, 0x85ebca6b),
    )();
  }
  private refill(first = false) {
    const pool = [...new Set(this.grid.filter((v) => v && v !== pearl))];
    const exposed = [
      ...new Set(
        this.grid.filter(
          (v, i) =>
            v &&
            v !== pearl &&
            near(i, this.offset).some((j) => j > i && !this.grid[j]),
        ),
      ),
    ];
    const sample = (n: number) => {
      const choices = this.level && exposed.length ? exposed : pool;
      return choices[Math.floor(this.randomAt(n) * choices.length)] || 1;
    };
    this.current = first || !pool.includes(this.next) ? sample(1) : this.next;
    this.next = sample(2);
    if (this.level && this.next === this.current)
      this.next =
        exposed.find((v) => v !== this.current) ??
        pool.find((v) => v !== this.current) ??
        this.next;
  }
  private pop(i: number, fall: boolean) {
    if (!this.reduced && this.debris.length < 90)
      this.debris.push({
        ...pos(i, this.offset),
        color: this.grid[i],
        age: 0,
        fall,
      });
    this.grid[i] = 0;
  }
  connect(index: number) {
    this.aim = undefined;
    this.flight = 0;
    if (this.over) return;
    if (index < 0 || index >= count || this.grid[index]) {
      this.end();
      return;
    }
    this.shots++;
    this.grid[index] = this.current;
    const { x, y } = pos(index, this.offset),
      blast = this.charged;
    const match = blast
      ? new Set([
          index,
          ...near(index, this.offset).filter(
            (i) => this.grid[i] && this.grid[i] !== pearl,
          ),
        ])
      : flood(this.grid, this.offset, [index], this.current);
    if (blast || match.size >= 3) {
      for (const i of match) this.pop(i, false);
      const supported = flood(
        this.grid,
        this.offset,
        this.grid.slice(0, cols).flatMap((v, i) => (v ? [i] : [])),
      );
      this.dropped = 0;
      this.grid.forEach((v, i) => {
        if (v && !supported.has(i)) {
          this.pop(i, true);
          this.dropped++;
        }
      });
      this.charge = blast
        ? 0
        : Math.min(chargeGoal, this.charge + match.size - 1 + this.dropped);
      this.hit(
        (match.size + 2 * this.dropped) * 10 * Math.min(4, ++this.combo),
        x,
        y,
        tones[this.current - 1],
      );
      this.celebrate = 0.7;
      if (this.dropped || blast) this.sound(blast ? 145 : 795);
    } else {
      this.combo = 0;
      this.sound(240);
      this.failures++;
      if (++this.misses === this.limit) {
        if (this.grid.slice(count - cols * 2).some(Boolean)) {
          this.end();
          return;
        }
        this.offset = 1 - this.offset;
        this.misses = 0;
        this.grid.splice(count - cols, cols);
        this.grid.unshift(
          ...Array.from(
            { length: cols },
            (_, i) =>
              1 +
              Math.floor(
                this.randomAt(10 + i) *
                  (this.level ? stages[this.level - 1][1] : 4),
              ),
          ),
        );
        this.warning = 0.55;
        this.sound(175);
      }
    }
    if (!this.left) {
      this.end(true);
      return;
    }
    if (this.grid.slice(count - cols).some(Boolean)) {
      this.end();
      return;
    }
    this.refill();
  }
  key(a: string) {
    if (this.locked || this.flight || this.over) return;
    if (a === "left" || a === "right")
      this.angle = clamp(
        this.angle + (a === "left" ? -0.021 : 0.021),
        -maxAngle,
        maxAngle,
      );
    if (a === "secondary" || a === "down" || a === "use") {
      if (!this.charged) {
        [this.current, this.next] = [this.next, this.current];
        this.sound(565);
        this.active = true;
      }
    }
    if (a === "boost" || a === "ok") {
      this.active = true;
      this.flight = 0.001;
      this.sound(455);
    }
  }
  pointer(kind: Touch, x: number, y: number) {
    if (this.locked || this.over || this.flight || kind === "cancel") return;
    if (kind === "alt") {
      this.key("secondary");
      return;
    }
    if (y > 315 && x > 245 && x < 340) {
      if (kind === "end") this.key("secondary");
      return;
    }
    if (y >= origin.y || x < 0 || x > 360 || y < 0) return;
    this.angle = clamp(
      Math.atan2(x - origin.x, origin.y - y),
      -maxAngle,
      maxAngle,
    );
    if (kind === "end") this.key("boost");
  }
  animate(dt: number) {
    this.warning = Math.max(0, this.warning - dt);
    this.celebrate = Math.max(0, this.celebrate - dt);
    for (let i = this.debris.length - 1; i >= 0; i--)
      if ((this.debris[i].age += dt) > 0.65) this.debris.splice(i, 1);
  }
  step(dt: number, h: number) {
    this.animate(dt);
    if (!this.flight) {
      this.angle = clamp(this.angle + h * dt * 1.18, -maxAngle, maxAngle);
      return;
    }
    this.flight += dt * 670;
    if (this.flight >= this.guide.length) this.connect(this.guide.index);
  }
  paint(c: Pen) {
    paint(c, this);
  }
  snapshot() {
    return {
      level: this.level,
      grid: this.grid,
      angle: this.angle,
      flight: !!this.flight,
      shots: this.shots,
      menu: this.locked,
      current: this.current,
      next: this.next,
      offset: this.offset,
      target: this.guide.index,
      misses: this.misses,
      charge: this.charge,
      goal: this.goal,
      left: this.left,
    };
  }
}
