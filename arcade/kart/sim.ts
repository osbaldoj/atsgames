import { Circuit, clamp, wrap } from "../drift/circuit";
import { tracks, pilots, powers, laps } from "./content";
export type Control = {
  steer: number;
  gas: number;
  brake: number;
  drift: boolean;
  use: boolean;
};
export const driftBurst = { min: 0.35, charged: 1.22, extra: 0.35 };
export const neutral = (): Control => ({
  steer: 0,
  gas: 0,
  brake: 0,
  drift: false,
  use: false,
});
export function driver(id: number, pilot: number) {
  return {
    id,
    pilot,
    pos: -(3 - Math.floor(id / 2)) * 3.9,
    offset: id % 2 ? 2 : -2,
    side: 0,
    speed: 0,
    boost: 0,
    drift: 0,
    lean: 0,
    alt: 0,
    jump: 0,
    slow: 0,
    shield: 0,
    magnet: 0,
    item: -1,
    items: 0,
    used: 0,
    active: 0,
    boosts: 0,
    jumps: 0,
    hits: 0,
    cuts: 0,
    inside: false,
    rank: 8 - id,
    lap: 0,
    lapStart: 0,
    best: 0,
    finish: 0,
  };
}
export type Driver = ReturnType<typeof driver>;
type Gate = {
  pos: number;
  offset: number;
  width: number;
  type: "pad" | "jump" | "item";
};
export class Race {
  course: (typeof tracks)[number];
  road: Circuit;
  drivers: Driver[] = [];
  gates: Gate[] = [];
  elapsed = -2.35;
  players = 1;
  cutSide: number;
  constructor(
    public track: number,
    public level: number,
    public seed: number,
    pilot = 0,
    multi = false,
  ) {
    this.course = tracks[track];
    this.road = new Circuit(this.course);
    this.players = multi ? 2 : 1;
    for (let i = 0; i < pilots.length; i++)
      this.drivers.push(driver(i, i === 0 ? pilot : i === pilot ? 0 : i));
    const { length: n } = this.road,
      c = this.course;
    this.cutSide =
      -Math.sign(
        this.road.turn(c.shortcut[0] * n, (c.shortcut[1] - c.shortcut[0]) * n),
      ) || 1;
    for (const [fractions, type] of [
      [c.pads, "pad"],
      [c.jumps, "jump"],
      [c.items, "item"],
    ] as const)
      fractions.forEach((f, i) => {
        const s = (i + track) % 2 ? 1 : -1;
        if (type === "item") {
          for (const offset of [-4.15, 0, 4.15])
            this.gates.push({ type, pos: f * n, offset, width: 1.56 });
        } else
          this.gates.push({
            type,
            pos: f * n,
            offset: s * (type === "pad" ? 3.1 : 1.45),
            width: type === "pad" ? 2.3 : 4,
          });
      });
  }
  // The inner route rejoins at a tangent. Kart positions and road edges use the same displacement.
  lane(s: number) {
    const [start, end] = this.course.shortcut,
      f = wrap(s, this.road.length) / this.road.length;
    return (
      Math.sin(Math.PI * clamp((f - start) / (end - start), 0, 1)) ** 2 * 3.32
    );
  }
  lateral(k: Driver) {
    return k.offset + (k.inside ? this.lane(k.pos) * this.cutSide : 0);
  }
  elevation(k: Driver) {
    for (const g of this.gates) {
      if (g.type !== "jump" || Math.abs(g.offset - k.offset) > g.width)
        continue;
      const d = wrap(g.pos - k.pos, this.road.length);
      if (d < 4) return 0.48 * (1 - d / 4);
    }
    return 0;
  }
  get human() {
    return this.drivers[0];
  }
  get ended() {
    if (!this.drivers[0].finish && !this.drivers[1].finish) return false;
    if (this.players === 1) return this.human.finish > 0;
    const a = this.drivers[0].finish,
      b = this.drivers[1].finish;
    return !!(a && b) || this.elapsed - Math.max(a, b) > 15;
  }
  private speed(k: Driver, seconds: number) {
    k.boost = Math.max(k.boost, seconds);
    k.boosts++;
  }
  private jump(k: Driver, duration: number) {
    k.jump = duration;
    k.jumps++;
  }
  private use(k: Driver) {
    if (k.item < 0) return;
    switch (k.item) {
      case 0:
        this.speed(k, 2.55);
        break;
      case 1:
        k.shield = 6;
        break;
      case 2:
        for (const d of this.drivers)
          if (
            d !== k &&
            d.pos - k.pos < 45 &&
            d.pos > k.pos + 2 &&
            !d.shield &&
            !d.finish
          )
            d.slow = 0.89;
        break;
      case 3:
        this.jump(k, 1.1);
        k.shield = 1.8;
        break;
      case 4:
        k.magnet = 6;
        break;
      case 5:
        k.pos += 18;
        k.offset = 0;
        k.side = 0;
        break;
    }
    k.item = -1;
    k.used++;
  }
  private bot(k: Driver): Control {
    const n = this.road.length;
    const target = Math.sin(k.pos * 0.029 + k.id * 4 + this.seed) * 3.7;
    const turn = this.road.turn(k.pos, 13);
    const f = wrap(k.pos, n) / n,
      [a, b] = this.course.shortcut;
    const shortcut = this.level === 2 && k.id % 2 && f > a - 0.057 && f < b;
    const aim = shortcut ? this.cutSide * 4.5 : target - turn * 2;
    return {
      steer: clamp((aim - k.offset) * 0.44 - k.side * 0.065, -1, 1),
      gas: 1,
      brake: 0,
      drift: this.level > 0 && Math.abs(turn) > 0.33,
      use: k.item >= 0,
    };
  }
  private drive(k: Driver, c: Control, dt: number) {
    if (k.finish) return;
    const course = this.course,
      n = this.road.length,
      p = pilots[k.pilot],
      bot = k.id >= this.players,
      edge = course.width - 0.93;
    const last = k.pos,
      turn = this.road.turn(k.pos, 12);
    if (c.use) this.use(k);
    if (Math.abs(c.steer) > 0.14 || c.gas || c.brake || c.use) k.active += dt;
    for (const f of ["shield", "slow", "magnet", "boost"] as const)
      k[f] = Math.max(0, k[f] - dt);
    if (k.jump > 0) {
      k.jump = Math.max(0, k.jump - dt);
      if (!k.jump) this.speed(k, 1.21);
    }
    k.alt = 4.8 * k.jump * (1.21 - k.jump);
    const drifting =
      c.drift && Math.abs(c.steer) > 0.16 && k.speed > 12 && !k.jump;
    if (drifting) k.drift += dt;
    else if (c.drift && k.drift && !k.jump)
      k.drift = Math.max(0, k.drift - dt * 0.34);
    else if (k.drift > 0) {
      if (k.drift > driftBurst.min) {
        const bonus = k.drift >= driftBurst.charged ? driftBurst.extra : 0;
        this.speed(k, Math.min(1.55, k.drift + 0.28) + bonus);
      }
      k.drift = 0;
    }
    const speed = bot
      ? [0.75, 0.964, 1.013][this.level] *
        (1 + 0.023 * Math.sin(k.id * 3 + this.seed))
      : 0.77 + c.gas * 0.23;
    const max =
      course.speed *
      p.speed *
      (speed + (k.boost ? 0.32 : 0)) *
      (1 - c.brake * 0.8) *
      (k.slow ? 0.5 : 1);
    k.speed += clamp((max - k.speed) * 2.9, -27, 19) * dt;
    const strength = course.grip * p.grip;
    const steer = clamp(c.steer, -1, 1);
    const desired = steer * (drifting ? 11 : 9.6) + turn * k.speed * 0.245;
    k.side +=
      (desired - k.side) * (1 - Math.exp(-dt * strength * (drifting ? 5 : 8)));
    k.lean +=
      ((drifting ? steer * 0.61 : steer * 0.25) - k.lean) *
      (1 - Math.exp(-dt * 8));
    k.offset += k.side * dt;
    if (Math.abs(k.offset) > edge) {
      k.offset = Math.sign(k.offset) * (edge - 0.16);
      k.side *= -0.48;
      if (!k.shield && !k.slow) {
        k.hits++;
        k.speed *= 0.72;
        k.slow = 0.39;
        k.drift = 0;
      }
    }
    const f = wrap(k.pos, n) / n,
      [a, b] = course.shortcut;
    if (f >= a && f < b) {
      if (!k.inside && f < a + 0.01 && k.offset * this.cutSide > 2.4) {
        k.inside = true;
        k.cuts++;
      }
      if (k.inside)
        k.offset = this.cutSide * Math.max(3.4, k.offset * this.cutSide);
      else if (this.lane(k.pos) > 1.3 && k.offset * this.cutSide > 1.73) {
        k.offset = this.cutSide * 1.73;
        k.side = 0;
      }
    } else k.inside = false;
    k.pos += k.speed * dt * (k.inside ? 1.35 : 1);
    for (const g of this.gates) {
      if (wrap(g.pos - last, n) > k.pos - last) continue;
      if (Math.abs(k.offset - g.offset) > g.width + (k.magnet ? 6 : 0))
        continue;
      if (g.type === "item" && k.item < 0) {
        k.item = wrap(
          Math.floor(this.seed) + k.id * 19 + k.items * 5 + k.lap * 7,
          powers.length,
        );
        k.items++;
      }
      if (g.type === "pad") this.speed(k, 1.26);
      if (g.type === "jump") this.jump(k, 0.91);
    }
    const lap = Math.floor(k.pos / n);
    if (lap > k.lap) {
      const t = this.elapsed - k.lapStart;
      k.best = k.best ? Math.min(k.best, t) : t;
      k.lapStart = this.elapsed;
      k.lap = lap;
      if (lap === laps) {
        k.finish = this.elapsed;
        k.pos = n * laps;
      }
    }
  }
  step(inputs: Control[], dt: number) {
    this.elapsed += dt;
    if (this.elapsed < 0) return;
    for (const k of this.drivers)
      this.drive(k, inputs[k.id] ?? this.bot(k), dt);
    for (const a of this.drivers) {
      for (const b of this.drivers) {
        if (
          a.id >= b.id ||
          a.finish ||
          b.finish ||
          Math.abs(a.alt - b.alt) > 1 ||
          Math.abs(a.pos - b.pos) > 2.2 ||
          Math.abs(this.lateral(a) - this.lateral(b)) > 1.58
        )
          continue;
        const push =
          (a.offset > b.offset ? 1 : -1) *
          Math.min(dt * 14, (1.76 - Math.abs(a.offset - b.offset)) * 0.48);
        a.offset += push;
        b.offset -= push;
      }
    }
    this.drivers
      .slice()
      .sort((a, b) => b.pos - a.pos || a.finish - b.finish || a.id - b.id)
      .forEach((k, i) => (k.rank = i + 1));
  }
}
