// Growth uses elapsed seconds. Production jobs reserve ingredients on start.
// Orders and upgrades use stable numeric keys to preserve local saves.
export type Pair = [string, string];
export type Crop = {
  name: Pair;
  seconds: number;
  price: number;
  unlock: number;
  paint: number;
};
export const crops: Crop[] = [
  {
    name: ["Wheat", "Trigo"],
    seconds: 9,
    price: 2,
    unlock: 0,
    paint: 0xffca3d,
  },
  {
    name: ["Carrot", "Zanahoria"],
    seconds: 14,
    price: 4,
    unlock: 0,
    paint: 0xff7028,
  },
  {
    name: ["Pumpkin", "Calabaza"],
    seconds: 20,
    price: 7,
    unlock: 1,
    paint: 0xff942c,
  },
  {
    name: ["Berry", "Fresa"],
    seconds: 28,
    price: 11,
    unlock: 3,
    paint: 0xf53756,
  },
];
export const grid = { columns: 3, rows: 3, initial: 3 };
export type Bed = { crop: number; wet: boolean; growth: number };
export const egg = 4,
  loaf = 5;
export const products = [
  ...crops,
  { name: ["Egg", "Huevo"] as Pair, price: 9 },
  { name: ["Bread", "Pan"] as Pair, price: 24 },
];
export type Ingredient = [number, number];
export const jobs = [
  {
    name: ["Feed hens", "Alimentar"] as Pair,
    need: [[0, 1]] as Ingredient[],
    seconds: 16,
    makes: egg,
  },
  {
    name: ["Bake", "Hornear"] as Pair,
    need: [
      [0, 2],
      [egg, 1],
    ] as Ingredient[],
    seconds: 20,
    makes: loaf,
  },
];
export const plans = [
  {
    name: ["East beds", "Más parcelas"] as Pair,
    cost: 18,
    unlock: ["6 beds and pumpkin seeds", "6 parcelas y calabaza"] as Pair,
  },
  {
    name: ["Henhouse", "Gallinero"] as Pair,
    cost: 32,
    unlock: ["Feed wheat to collect eggs", "Da trigo y obtén huevos"] as Pair,
  },
  {
    name: ["Orchard", "Huerto"] as Pair,
    cost: 52,
    unlock: ["9 beds and berry seeds", "9 parcelas y fresas"] as Pair,
  },
  {
    name: ["Bakery", "Panadería"] as Pair,
    cost: 80,
    unlock: [
      "Turn grain and eggs into bread",
      "Convierte trigo y huevo en pan",
    ] as Pair,
  },
  {
    name: ["Water wheel", "Noria"] as Pair,
    cost: 135,
    unlock: ["Auto-water on planting", "Riega al sembrar"] as Pair,
  },
  {
    name: ["Flower cart", "Carro de flores"] as Pair,
    cost: 175,
    unlock: [
      "Choose your flower palette",
      "Elige el color de las flores",
    ] as Pair,
  },
];
export const flowers = [0xffce35, 0xff6999, 0xae83ff];
const orderBook: Ingredient[][][] = [
  [
    [[0, 3]],
    [[1, 2]],
    [
      [0, 4],
      [1, 2],
    ],
  ],
  [
    [[2, 3]],
    [
      [2, 2],
      [1, 3],
    ],
  ],
  [
    [
      [egg, 1],
      [1, 2],
    ],
    [
      [0, 4],
      [egg, 1],
    ],
  ],
  [
    [[3, 3]],
    [
      [2, 3],
      [3, 2],
    ],
  ],
  [
    [
      [loaf, 1],
      [3, 2],
    ],
    [
      [loaf, 1],
      [2, 3],
    ],
    [[loaf, 2]],
  ],
];
export const awayLimit = 4 * 3600;
const count = grid.columns * grid.rows;
const empty = (): Bed => ({ crop: -1, wet: false, growth: 0 });
export type Action = "harvest" | "water" | "plant" | "wait";
export class Farm {
  coins = 0;
  seed = 0;
  tier = 0;
  orders = 0;
  stage = 0;
  decor = 0;
  total = 0;
  time = 0;
  last = 0;
  away = 0;
  beds = Array.from({ length: count }, empty);
  stock = products.map(() => 0);
  timers = jobs.map(() => 0);
  get size() {
    return this.stage >= 3
      ? count
      : this.stage >= 1
        ? 2 * grid.columns
        : grid.initial;
  }
  get unlocked() {
    return crops.filter((c) => c.unlock <= this.stage).length;
  }
  get plan() {
    return plans[this.stage];
  }
  get order() {
    const orders = orderBook[this.tier];
    return orders[this.orders % orders.length];
  }
  get reward() {
    return (
      4 +
      this.order.reduce((sum, [id, n]) => sum + n * products[id].price * 2, 0)
    );
  }
  get surplus() {
    return this.stock.reduce(
      (s, q, i) => s + this.extras(i) * products[i].price,
      0,
    );
  }
  extras(i: number) {
    return Math.max(
      0,
      this.stock[i] - (this.order.find(([id]) => id === i)?.[1] || 0),
    );
  }
  constructor(data: Record<string, number>, now: number) {
    const value = (key: string, max = 1e9, initial = 0) =>
      Number.isFinite(data[key])
        ? Math.min(max, Math.max(0, data[key]))
        : initial;
    const whole = (key: string, max?: number) => Math.floor(value(key, max));
    this.last = Math.max(value("last", Number.MAX_SAFE_INTEGER), now);
    if (!data.farmVersion) {
      for (let i = 0; i < grid.initial; i++)
        this.beds[i] = { crop: 0, wet: true, growth: 1 };
      return;
    }
    this.stage = whole("stage", plans.length);
    this.seed = whole("seed", this.unlocked - 1);
    this.coins = whole("coins");
    this.total = whole("harvests");
    this.orders = whole("orders");
    const tier = Math.min(
      this.stage,
      orderBook.length - 1,
      Math.floor(this.orders / 2),
    );
    this.tier = Math.floor(value("tier", tier, tier));
    this.time = value("elapsed");
    this.decor = whole("decor", flowers.length - 1);
    for (let i = 0; i < this.size; i++) {
      const crop = whole("crop" + i, this.unlocked) - 1;
      if (crop >= 0)
        this.beds[i] = {
          crop,
          growth: value("growth" + i, 1),
          wet: !!whole("wet" + i, 1),
        };
    }
    this.stock = this.stock.map((_, i) => whole("stock" + i));
    this.timers = jobs.map((job, i) =>
      this.canProcess(i) ? value("job" + i, job.seconds) : 0,
    );
    this.away = Math.min(
      awayLimit,
      Math.max(0, (now - value("last", Number.MAX_SAFE_INTEGER, now)) / 1000),
    );
    this.tick(this.away);
  }
  pack(now: number) {
    this.last = Math.max(this.last, now);
    const data: Record<string, number> = {
      farmVersion: 1,
      last: this.last,
      stage: this.stage,
      seed: this.seed,
      coins: this.coins,
      orders: this.orders,
      tier: this.tier,
      harvests: this.total,
      elapsed: this.time,
      decor: this.decor,
    };
    this.beds.forEach((bed, i) => {
      data["crop" + i] = bed.crop + 1;
      data["growth" + i] = bed.growth;
      data["wet" + i] = Number(bed.wet);
    });
    this.stock.forEach((n, i) => (data["stock" + i] = n));
    this.timers.forEach((n, i) => (data["job" + i] = n));
    return data;
  }
  tick(dt: number) {
    if (!(dt > 0)) return;
    const seconds = Math.min(awayLimit, dt);
    this.time += seconds;
    for (const bed of this.beds)
      if (bed.crop >= 0 && bed.growth < 1)
        bed.growth = Math.min(
          1,
          bed.growth + (seconds * (bed.wet ? 2 : 1)) / crops[bed.crop].seconds,
        );
    this.timers.forEach((left, i) => {
      if (left <= 0) return;
      this.timers[i] = Math.max(0, left - seconds);
      if (!this.timers[i]) this.stock[jobs[i].makes]++;
    });
  }
  canProcess(i: number) {
    return i === 0 ? this.stage >= 2 : i === 1 && this.stage >= 4;
  }
  has(items: Ingredient[]) {
    return items.every(([id, n]) => this.stock[id] >= n);
  }
  private consume(items: Ingredient[]) {
    for (const [id, n] of items) this.stock[id] -= n;
  }
  process(i: number) {
    const job = jobs[i];
    if (!this.canProcess(i) || this.timers[i] || !this.has(job.need))
      return false;
    this.consume(job.need);
    this.timers[i] = job.seconds;
    return true;
  }
  action(i: number): Action {
    if (i < 0 || i >= this.size) return "wait";
    const bed = this.beds[i];
    return bed.crop < 0
      ? "plant"
      : bed.growth >= 1
        ? "harvest"
        : bed.wet
          ? "wait"
          : "water";
  }
  next(): Action {
    for (const act of ["harvest", "plant", "water"] as const)
      for (let i = 0; i < this.size; i++)
        if (this.action(i) === act) return act;
    return "wait";
  }
  remaining(index?: number) {
    let wait = Infinity;
    for (const bed of index == null ? this.beds : [this.beds[index]])
      if (bed.crop >= 0)
        wait = Math.min(
          wait,
          ((1 - bed.growth) * crops[bed.crop].seconds) / (bed.wet ? 2 : 1),
        );
    return Math.ceil(wait);
  }
  tend(i: number) {
    const act = this.action(i);
    if (act === "wait") return act;
    const b = this.beds[i];
    if (act === "plant") {
      b.crop = this.seed;
      b.growth = 0;
      b.wet = this.stage >= 5;
    }
    if (act === "water") {
      b.wet = true;
      b.growth = Math.min(1, b.growth + 0.22);
    }
    if (act === "harvest") {
      this.stock[b.crop]++;
      this.total++;
      this.beds[i] = empty();
    }
    return act;
  }
  deliver() {
    if (!this.has(this.order)) return false;
    this.coins += this.reward;
    this.consume(this.order);
    this.orders++;
    this.tier = Math.min(
      this.stage,
      orderBook.length - 1,
      Math.floor(this.orders / 2),
    );
    return true;
  }
  sell() {
    const income = this.surplus;
    if (!income) return false;
    this.stock.forEach((_, i) => (this.stock[i] -= this.extras(i)));
    this.coins += income;
    return true;
  }
  improve() {
    if (!this.plan || this.plan.cost > this.coins) return false;
    this.coins -= this.plan.cost;
    this.stage++;
    return true;
  }
}
