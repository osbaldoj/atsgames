export const minerals = [
  { color: 0x43f4ff, value: 4 },
  { color: 0xfba936, value: 8 },
  { color: 0xe692ff, value: 14 },
  { color: 0xf5ffe3, value: 32 },
];
// A second ore type rewards piloting between deposits before selling.
export const survey = { types: 2, rewardPerSector: 6 };
export const sectors = [
  { name: ["Azure Belt", "Cinturón azul"], target: 55, size: 17, storms: 2 },
  { name: ["Amber Drift", "Deriva ámbar"], target: 110, size: 21, storms: 4 },
  { name: ["Orchid Void", "Vacío violeta"], target: 175, size: 24, storms: 6 },
];
export const ships = [
  { name: "Kite", speed: 6.4, slots: 6, price: 0, color: 0xff652a },
  { name: "Atlas", speed: 5.8, slots: 11, price: 42, color: 0xffd43b },
  { name: "Vega", speed: 8.6, slots: 9, price: 90, color: 0x66fcce },
];
export function random(seed: number) {
  return () =>
    (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export type Rock = {
  x: number;
  z: number;
  kind: number;
  ore: number;
  rest: number;
  size: number;
};
export const start = {
  bank: 0,
  hull: 0,
  hold: 0,
  laser: 0,
  motor: 0,
  sector: 0,
  earned: 0,
  ruins: 0,
  finds: 0,
  delivered: 0,
};
export type Save = typeof start;
export type Effect =
  | "cache"
  | "sell"
  | "hit"
  | "ore"
  | "advance"
  | "end"
  | "lost"
  | "purchase";
export type Upgrade = "hold" | "laser" | "motor" | "hull";
export const upgrades: Upgrade[] = ["hold", "laser", "motor", "hull"];
export type Vector = { x: number; z: number };
const distance = (a: Vector, b: Vector) => Math.hypot(a.x - b.x, a.z - b.z);
export class Flight {
  grip = 10;
  x = 0;
  z = 0;
  vx = 0;
  vz = 0;
  timer = 0;
  cooldown = 0;
  hp = 3;
  value = 0;
  cargo = 0;
  private manifest = new Set<number>();
  get surveyBonus() {
    return this.manifest.size >= survey.types
      ? (this.saved.sector + 1) * survey.rewardPerSector
      : 0;
  }
  get payout() {
    return this.value + this.surveyBonus;
  }
  score = 0;
  home = false;
  saved: Save;
  rocks: Rock[] = [];
  storms: Vector[] = [];
  target = -1;
  cut = 0;
  cursor = 0;
  ended = false;
  vault = { x: 0, z: 0 };
  get signal() {
    return this.saved.ruins & (1 << this.saved.sector)
      ? Infinity
      : distance(this, this.vault);
  }
  get ship() {
    return ships[this.saved.hull];
  }
  get capacity() {
    return this.ship.slots + this.saved.hold * 2;
  }
  get docked() {
    return Math.hypot(this.x, this.z) < 1.75;
  }
  get map() {
    return sectors[this.saved.sector];
  }
  constructor(
    private seed: number,
    data: Record<string, number>,
    private effect: (event: Effect, value: number) => void = () => {},
  ) {
    this.saved = { ...start };
    for (const k of Object.keys(start) as (keyof Save)[])
      if (Number.isFinite(data[k]))
        this.saved[k] = Math.max(0, Math.floor(data[k]));
    this.saved.sector %= sectors.length;
    this.saved.hull %= ships.length;
    this.field();
  }
  field() {
    const roll = random(this.seed + this.saved.sector * 659);
    this.rocks = [];
    this.storms = [];
    for (let i = 0; i < 30; i++) {
      // Radial stagger leaves navigable corridors and a known safe first approach.
      const row = Math.floor((i - 1) / 10),
        a = i === 0 ? 0 : i * 0.62832 + 0.29 * row + 0.065 * (roll() - 0.5),
        r =
          i === 0
            ? 4.8
            : 7.45 + row * ((this.map.size - 8) * 0.5) + roll() * 0.55;
      this.rocks.push({
        x: Math.sin(a) * r,
        z: -Math.cos(a) * r,
        kind:
          i === 29
            ? 3
            : i === 0
              ? this.saved.sector === 2
                ? 2
                : 1
              : Math.floor(roll() * (2 + Math.min(1, this.saved.sector))),
        ore: 4 + Math.floor(roll() * 4),
        rest: 0,
        size: 0.79 + roll() * 0.37,
      });
    }
    const heading = ((Math.floor(10 * roll()) + 0.5) * Math.PI) / 5 + 0.58;
    this.vault = {
      x: Math.sin(heading) * this.map.size,
      z: -Math.cos(heading) * this.map.size,
    };
    for (let j = 0; j < this.map.storms; j++) this.storms.push({ x: 12, z: 0 });
  }
  price(k: Upgrade) {
    const v = this.saved[k];
    if (k === "hull") return ships[v + 1]?.price ?? Infinity;
    return v >= 3 ? Infinity : [16, 35, 60][v];
  }
  purchase(k: Upgrade) {
    const n = this.price(k);
    if (!this.docked || n > this.saved.bank) return false;
    this.saved.bank -= n;
    this.saved[k]++;
    this.effect("purchase", n);
    return true;
  }
  update(dx: number, dz: number, dt = 1 / 60) {
    if (this.ended) return;
    this.timer += dt;
    this.cooldown -= dt;
    const dist = Math.hypot(this.x, this.z);
    if (dx || dz) this.home = false;
    if (this.home && dist > 0) {
      dx = -this.x / dist;
      dz = -this.z / dist;
    }
    const speed =
      (this.ship.speed + this.saved.motor * 0.85) /
      Math.max(1, Math.hypot(dx, dz));
    const blend = 1 - Math.exp(-dt * this.grip);
    this.vx += (dx * speed - this.vx) * blend;
    this.vz += (dz * speed - this.vz) * blend;
    this.x += this.vx * dt;
    this.z += this.vz * dt;
    // Keep a hull-width between the cockpit and the target, except during auto-return.
    if (!this.home)
      for (const obj of this.rocks) {
        if (obj.rest > 0) continue;
        const d = distance(this, obj),
          min = obj.size + 0.54;
        if (d >= min || d < 0.001) continue;
        const nx = (this.x - obj.x) / d,
          nz = (this.z - obj.z) / d;
        const closing = Math.min(0, nx * this.vx + nz * this.vz);
        this.vx -= nx * closing;
        this.vz -= nz * closing;
        this.x += nx * (min - d);
        this.z += nz * (min - d);
      }

    const bound = Math.max(Math.hypot(this.x, this.z) / this.map.size, 1);
    this.x /= bound;
    this.z /= bound;
    if (this.signal < 1.43) {
      this.saved.ruins |= 1 << this.saved.sector;
      this.saved.bank += 36;
      this.effect("cache", 36);
    }
    if (this.docked) {
      this.home = false;
      this.hp = 3;
      if (this.cargo) {
        const amount = this.payout;
        this.saved.bank += amount;
        this.saved.earned += amount;
        this.saved.delivered += this.cargo;
        this.score += amount;
        this.manifest.clear();
        this.cargo = this.value = 0;
        this.effect("sell", amount);
        if (this.saved.earned >= this.map.target) {
          this.saved.earned = 0;
          if (this.saved.sector === sectors.length - 1) {
            this.saved.sector = 0;
            this.ended = true;
            this.effect("end", this.score);
            return;
          }
          this.saved.sector++;
          this.field();
          this.effect("advance", this.saved.sector);
        }
      }
    }
    for (const [j, f] of this.storms.entries()) {
      const a = j * 2.23 + this.timer * (j % 2 === 0 ? 0.45 : -0.36),
        r =
          7 +
          j * 2 +
          (this.saved.sector === 1 ? Math.sin(this.timer * 1.32 + j) * 2.1 : 0);
      f.x = Math.sin(a) * r;
      f.z = Math.cos(a) * r;
      if (this.cooldown <= 0 && distance(f, this) < 1.35) {
        this.hp--;
        this.cooldown = 1.7;
        this.effect("hit", this.hp);
        if (this.hp === 0) {
          this.ended = true;
          this.effect("lost", this.score);
          return;
        }
      }
    }
    let closest = -1,
      range = 2.75;
    for (let n = 0; n < this.rocks.length; n++) {
      const rock = this.rocks[n];
      if (rock.rest > 0) {
        rock.rest -= dt;
        if (rock.rest <= 0) rock.ore = 5;
        continue;
      }
      const diff = distance(this, rock);
      if (
        diff < range &&
        this.cargo < this.capacity &&
        !this.docked &&
        !this.home
      ) {
        range = diff;
        closest = n;
      }
    }
    if (closest !== this.target) {
      this.target = closest;
      this.cut = 0;
    }
    if (closest < 0) return;
    const rock = this.rocks[closest];
    this.cut +=
      dt *
      (1 + this.saved.laser * 0.44) *
      (this.saved.sector === 2 && this.timer % 5 < 2 ? 1.65 : 1);
    if (this.cut >= 0.37) {
      this.cut = 0;
      this.manifest.add(rock.kind);
      this.cargo++;
      this.value += minerals[rock.kind].value;
      if (rock.kind === 3) this.saved.finds++;
      if (!--rock.ore) rock.rest = 14;
      this.effect("ore", rock.kind);
    }
  }
}
