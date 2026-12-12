// Fixed steps keep conveyors deterministic during capped offline catch-up.
export const step = 0.2,
  awayLimit = 4 * 3600;
export const lanes = [
  {
    name: ["Copper", "Cobre"],
    price: 6,
    load: [1, 1, 1],
    cost: 0,
    paint: 0xf38132,
    ore: 0xf97835,
  },
  {
    name: ["Steel", "Acero"],
    price: 17,
    load: [1.65, 1, 1],
    cost: 220,
    paint: 0x21b6c5,
    ore: 0x60a1c2,
  },
  {
    name: ["Gold", "Oro"],
    price: 48,
    load: [1, 1.1, 1.6],
    cost: 1200,
    paint: 0xf4b82a,
    ore: 0xffbf18,
  },
];
export const plans = [
  { name: ["Drill", "Taladro"], speed: 8, price: 28 },
  { name: ["Furnace", "Horno"], speed: 12, price: 36 },
  { name: ["Packer", "Empaque"], speed: 9, price: 31 },
];
export const targets = [
  { orders: 8, amount: 22 },
  { orders: 35, amount: 64 },
  { orders: 110, amount: 180 },
  { orders: 260, amount: 520 },
];
export const stages = plans.length,
  beltSize = 6,
  levelMax = 6;
const capacity = (1 << beltSize) - 1,
  edge = 1 << (beltSize - 1);
export class Plant {
  lines = 1;
  power = -1;
  cash = 44;
  shipments = 0;
  prestige = 0;
  last = 0;
  phase = 0;
  machines = Array.from({ length: lanes.length * stages }, () => ({
    level: 1,
    belt: 0,
    work: 0,
    waiting: false,
  }));
  constructor() {
    // A loaded tray makes the first shipping cycle visible without a cold start.
    this.machines[0].belt = 2;
    this.machines[1].belt = 8;
  }
  get count() {
    return this.lines * stages;
  }
  get goal() {
    return 3800 * (1 + this.prestige);
  }
  get expansion() {
    return lanes[this.lines]?.cost ?? this.goal;
  }
  get multiplier() {
    return 1 + this.prestige * 0.5;
  }
  cost(i: number) {
    return Math.round(
      plans[i % stages].price *
        (1 + Math.floor(i / stages)) *
        1.76 ** (this.machines[i].level - 1),
    );
  }
  speed(i: number) {
    const level = this.machines[i].level;
    return (1 + (level - 1) * 0.56) * (this.power === i ? 1.5 : 1);
  }
  load(i: number) {
    return (
      plans[i % stages].speed * lanes[Math.floor(i / stages)].load[i % stages]
    );
  }
  rate(i: number) {
    return 1 / Math.ceil(this.load(i) / this.speed(i)) / step;
  }
  bottleneck(line: number) {
    let best = line * stages;
    for (let j = best + 1; j < (line + 1) * stages; j++)
      if (this.rate(j) < this.rate(best)) best = j;
    return best;
  }
  get income() {
    let units = 0;
    for (let l = 0; l < this.lines; l++)
      units +=
        this.rate(this.bottleneck(l)) *
        Math.round(lanes[l].price * this.multiplier);
    return units;
  }
  improve(i: number) {
    if (
      i < 0 ||
      i >= this.count ||
      this.machines[i].level >= levelMax ||
      this.cash < this.cost(i)
    )
      return false;
    this.cash -= this.cost(i);
    this.machines[i].level++;
    return true;
  }
  route(i: number) {
    if (i >= 0 && i < this.count) this.power = i;
  }
  expand() {
    if (this.cash < this.expansion) return false;
    if (this.lines < lanes.length) {
      this.cash -= this.expansion;
      this.lines++;
    } else {
      const rank = this.prestige + 1,
        last = this.last;
      Object.assign(this, new Plant());
      this.prestige = rank;
      this.last = last;
    }
    return true;
  }
  // Move downstream first. Accumulation at a closed gate backs up only adjacent slots.
  tick() {
    for (let i = this.count - 1; i >= 0; i--) {
      const m = this.machines[i],
        j = i % stages;
      const prev = this.machines[i - 1];
      if (j === stages - 1 && m.belt & edge) {
        this.shipments++;
        this.cash += Math.round(
          lanes[Math.floor(i / stages)].price * this.multiplier,
        );
        const target = targets.find((t) => t.orders === this.shipments);
        if (target) this.cash += target.amount;
        m.belt ^= edge;
      }
      for (let k = edge; k > 1; k >>= 1)
        if (!(m.belt & k) && m.belt & (k >> 1)) m.belt ^= k | (k >> 1);
      m.waiting = m.work === 0 && j !== 0 && !(prev.belt & edge);
      if (m.waiting) continue;
      if (!m.work && j !== 0) prev.belt ^= edge;
      m.work = Math.min(this.load(i), m.work + this.speed(i));
      if (m.work >= this.load(i) && !(m.belt & 1)) {
        m.belt |= 1;
        m.work = 0;
      }
    }
  }
  advance(seconds: number) {
    this.phase += Math.min(awayLimit, Math.max(0, seconds)) / step;
    while (this.phase >= 1) {
      this.tick();
      this.phase--;
    }
  }
  pack(now: number) {
    const data: Record<string, number> = {
      lines: this.lines,
      power: this.power,
      cash: this.cash,
      shipments: this.shipments,
      prestige: this.prestige,
      last: Math.max(now, this.last),
      phase: this.phase,
    };
    this.machines.forEach((m, i) => {
      data["level" + i] = m.level;
      data["belt" + i] = m.belt;
      data["work" + i] = m.work;
    });
    return data;
  }
  static restore(data: Record<string, number>, now: number) {
    const p = new Plant();
    const value = (k: string, defaultValue: number, max = 1e12, min = 0) =>
      Number.isFinite(data[k])
        ? Math.max(min, Math.min(data[k], max))
        : defaultValue;
    p.lines = Math.floor(value("lines", 1, lanes.length, 1));
    p.power = Math.floor(value("power", -1, p.count - 1, -1));
    p.cash = value("cash", p.cash);
    p.shipments = value("shipments", 0);
    p.prestige = Math.floor(value("prestige", 0, 1e6));
    p.phase = value("phase", 0, 1);
    p.machines.forEach((m, i) => {
      m.level = Math.floor(value("level" + i, 1, levelMax, 1));
      m.belt = Math.floor(value("belt" + i, m.belt, capacity));
      m.work = value("work" + i, 0);
    });
    const last = value("last", now, Number.MAX_SAFE_INTEGER);
    p.last = Math.max(now, last);
    const before = p.cash;
    p.advance((now - last) / 1000);
    return { p, bonus: p.cash - before };
  }
}
