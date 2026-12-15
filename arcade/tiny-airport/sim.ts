import { airlines, classic, gates, pricing, week, works } from "./data";
import { random } from "../quick/model";

export type Ledger = Record<string, number>;
export type Flight = {
  line: number;
  city: number;
  seats: number;
  pay: number;
  hours: number;
  special: number;
};
export type Job = Flight & {
  left: number;
  booked: number;
  slot: number;
  express: number;
};
export type Action =
  | { kind: "accept" | "cancel" | "rush" | "build" | "sign"; index: number }
  | { kind: "next" | "continue" | "retry" };
export type Receipt = {
  out: { gate: number; flight: Job }[];
  pay: number;
  seats: number;
  bonus: number;
};

const blank = (seed: number) => ({
  seed,
  day: 0,
  hour: 0,
  cash: pricing.cash,
  passengers: 0,
  total: 0,
  flights: 0,
  orders: 0,
  expenses: 0,
  income: 0,
  stars: 0,
  moves: 0,
  startCash: pricing.cash,
  startTotal: 0,
  startStars: 0,
  startBuilt: 0,
  built: 0,
  legacy: 0,
  deal: 0,
  q0: 0,
  q1: 1,
  q2: 2,
});
const jobDefaults: Job = {
  line: 0,
  city: 0,
  seats: 0,
  pay: 0,
  hours: 0,
  special: 0,
  left: 0,
  booked: 0,
  slot: 0,
  express: 0,
};
function read<T extends object>(template: T, saved: Ledger, prefix: string) {
  const data = { ...template };
  for (const k of Object.keys(template)) {
    const n = saved[prefix + k];
    if (!Number.isSafeInteger(n)) return;
    Object.assign(data, { [k]: n });
  }
  return data;
}
export class Airport {
  s: ReturnType<typeof blank>;
  jobs: (Job | null)[] = gates.map(() => null);
  constructor(
    seed: number,
    public challenge = false,
  ) {
    this.s = blank(seed);
  }
  get day() {
    return this.challenge ? classic : week[this.s.day];
  }
  get now() {
    return this.day.start + this.s.hour;
  }
  get remaining() {
    return this.day.hours - this.s.hour;
  }
  get rainy() {
    return this.day.rain.includes(this.s.hour);
  }
  get done() {
    return this.remaining <= 0;
  }
  get won() {
    return this.s.passengers >= this.day.goal;
  }
  get last() {
    return this.challenge || this.s.day === week.length - 1;
  }
  get complete() {
    return this.done && this.won && this.last;
  }
  get score() {
    return this.s.total + this.s.passengers;
  }
  get planning() {
    return this.s.deal === -1;
  }
  get reward() {
    return this.s.deal === 1
      ? 0
      : this.s.day > 0
        ? pricing.partnerBonus
        : pricing.bonus;
  }
  get contract() {
    return this.s.orders >= this.day.contract[1];
  }
  get grade() {
    return !this.won
      ? 0
      : 1 +
          Number(this.contract) +
          Number(this.s.passengers >= Math.ceil(this.day.goal * 1.15));
  }
  get tutorial() {
    return !this.challenge && this.s.day === 0 && this.s.hour === 0;
  }
  get capacity() {
    return 1 + Number(this.has("b")) + Number(this.has("c"));
  }
  get free() {
    return this.jobs.findIndex((j, i) => !j && i < this.capacity);
  }
  get working() {
    return this.jobs.some(Boolean);
  }
  get prefix() {
    return this.challenge ? "taR" : "taW";
  }
  has(id: string) {
    return !!(this.s.built & (1 << works.findIndex((w) => w.id === id)));
  }
  available(i: number) {
    const w = works[i];
    return !!w && !this.has(w.id) && (w.id !== "c" || this.has("b"));
  }
  offer(slot: number): Flight {
    const s = this.s;
    const line = s.legacy ? [s.q0, s.q1, s.q2][slot] : slot;
    const info = airlines[line];
    // A roster is a function of the calendar, never of menu taps or purchases.
    const serial = s.day * 100 + s.hour,
      roll = random(s.seed + Math.imul(serial, 2654435761));
    const special = Number(
      (this.challenge || s.day >= 3) &&
        Math.floor(roll() * airlines.length) === line,
    );
    const city = this.tutorial
      ? 0
      : (serial + line * 2 + Math.abs(s.seed % info.cities.length)) %
        info.cities.length;
    const traffic = this.tutorial ? 0 : (city + serial + line * 2) % 5;
    const seats =
      info.seats +
      (s.deal === 1 && line === this.day.contract[0] ? pricing.groups : 0) +
      traffic * 2 +
      (this.has("lounge") ? pricing.bonusSeats : 0);
    const pay =
      info.fare +
      (4 - traffic) * 4 +
      (this.has("cafe") ? pricing.coffee : 0) +
      special * pricing.premium;
    const hours =
      info.hours -
      Number(line === 2 && this.has("crew")) +
      Number(line !== 0 && this.rainy && !this.has("roof"));
    return { line, city, seats, pay, hours, special };
  }
  assigned(slot: number) {
    return this.jobs.findIndex(
      (j) => j && j.booked === this.s.hour && j.slot === slot,
    );
  }
  canAccept(i: number) {
    return (
      !this.done &&
      !this.planning &&
      this.free >= 0 &&
      i >= 0 &&
      i < airlines.length &&
      (!this.tutorial || i === 0) &&
      this.assigned(i) < 0 &&
      this.offer(i).hours <= this.remaining
    );
  }
  act(a: Action): Receipt | true | false {
    const s = this.s;
    if (this.done && a.kind !== "retry" && a.kind !== "continue") return false;
    let result: Receipt | true = true;
    if (this.planning && a.kind !== "sign" && a.kind !== "retry") return false;
    if (a.kind === "sign") {
      if (!this.planning || ![0, 1].includes(a.index)) return false;
      s.deal = a.index;
    } else if (a.kind === "accept") {
      if (!this.canAccept(a.index)) return false;
      const f = this.offer(a.index);
      this.jobs[this.free] = {
        ...f,
        left: f.hours,
        booked: s.hour,
        slot: a.index,
        express: 0,
      };
    } else if (a.kind === "cancel" || a.kind === "rush") {
      const job = this.jobs[a.index];
      if (!job) return false;
      if (a.kind === "cancel") {
        if (job.booked !== s.hour) return false;
        s.cash += job.express;
        s.expenses -= job.express;
        this.jobs[a.index] = null;
      } else {
        if (job.left <= 1 || job.express || s.cash < pricing.rush) return false;
        s.cash -= pricing.rush;
        s.expenses += pricing.rush;
        job.express = pricing.rush;
        job.left--;
      }
    } else if (a.kind === "build") {
      const w = works[a.index];
      if (!this.available(a.index) || s.cash < w.price) return false;
      s.cash -= w.price;
      s.expenses += w.price;
      s.built |= 1 << a.index;
    } else if (a.kind === "next") {
      if (!this.working) return false;
      result = this.advance();
    } else if (a.kind === "continue") {
      if (!this.done || !this.won || this.last) return false;
      s.total += s.passengers;
      s.stars += this.grade;
      s.day++;
      s.startCash = s.cash;
      s.startTotal = s.total;
      s.startBuilt = s.built;
      s.startStars = s.stars;
      this.resetDay();
    } else if (a.kind === "retry") this.resetDay();
    else return false;
    s.moves++;
    return result;
  }
  private resetDay() {
    const s = this.s;
    s.deal = s.day === 0 ? 0 : -1;
    s.cash = s.startCash;
    s.built = s.startBuilt;
    s.total = s.startTotal;
    s.stars = s.startStars;
    s.hour =
      s.passengers =
      s.flights =
      s.orders =
      s.income =
      s.expenses =
      s.legacy =
        0;
    this.jobs.fill(null);
  }
  private advance(): Receipt {
    const s = this.s;
    const receipt: Receipt = { out: [], pay: 0, seats: 0, bonus: 0 };
    const settled = this.contract;
    for (let i = 0; i < gates.length; i++) {
      const j = this.jobs[i];
      if (!j || --j.left > 0) continue;
      receipt.out.push({ gate: i, flight: j });
      receipt.seats += j.seats;
      receipt.pay += j.pay;
      if (j.line === this.day.contract[0]) s.orders++;
      this.jobs[i] = null;
    }
    if (!settled && this.contract) {
      receipt.bonus = this.reward;
      receipt.pay += receipt.bonus;
    }
    s.cash += receipt.pay;
    s.income += receipt.pay;
    s.passengers += receipt.seats;
    s.flights += receipt.out.length;
    s.hour++;
    s.legacy = 0;
    return receipt;
  }
  save(): Ledger {
    const v: Ledger = {
      taVersion: 2,
      taMode: Number(this.challenge),
      decisions: this.complete ? 0 : Math.max(1, this.s.moves),
    };
    for (const [k, n] of Object.entries(this.s)) v[this.prefix + k] = n;
    this.jobs.forEach((job, i) => {
      for (const [k, n] of Object.entries(job ?? jobDefaults))
        v[this.prefix + i + k] = n;
    });
    return v;
  }
  static restore(
    saved: Ledger,
    seed: number,
    mode = saved.taMode === 1 || (!saved.taVersion && saved.campaign === 1),
  ) {
    const g = new Airport(seed, mode);
    const v = read(g.s, saved, g.prefix);
    if (
      v &&
      v.day >= 0 &&
      v.day < (mode ? 1 : week.length) &&
      v.hour >= 0 &&
      v.hour <= (mode ? classic : week[v.day]).hours &&
      v.cash >= 0 &&
      [-1, 0, 1].includes(v.deal) &&
      v.built >= 0 &&
      v.built < 1 << works.length &&
      [v.q0, v.q1, v.q2].every((q) => q >= 0 && q < airlines.length)
    ) {
      g.s = v;
      for (let i = 0; i < gates.length; i++) {
        const j = read(jobDefaults, saved, g.prefix + i);
        if (!j || !j.left) continue;
        if (
          !airlines[j.line]?.cities[j.city] ||
          j.left < 0 ||
          j.left > 4 ||
          i >= g.capacity ||
          j.seats < 0 ||
          j.pay < 0 ||
          !airlines[j.slot]
        )
          return new Airport(seed, mode);
        g.jobs[i] = j;
      }
      return g;
    }
    if (
      mode &&
      saved.campaign === 1 &&
      saved.hour >= 0 &&
      saved.hour < classic.hours &&
      saved.cash >= 0 &&
      saved.passengers >= 0 &&
      [saved.q0, saved.q1, saved.q2].every((q) => !!airlines[q])
    ) {
      // Import the 1.0 shift into its own slot, leaving the weekly career untouched.
      const s = g.s;
      Object.assign(s, {
        hour: saved.hour,
        cash: saved.cash,
        passengers: saved.passengers,
        legacy: 1,
        q0: saved.q0,
        q1: saved.q1,
        q2: saved.q2,
      });
      // A late legacy queue may contain only flights that can no longer depart.
      if ([0, 1, 2].every((i) => g.offer(i).hours > g.remaining)) s.q0 = 0;
      for (const [i, w] of works.entries())
        if (
          (w.id === "b" && saved.open >= 2) ||
          (w.id === "c" && saved.open >= 3) ||
          (w.id === "crew" && saved.crew)
        )
          s.built |= 1 << i;
      for (let i = 0; i < g.capacity; i++) {
        const line = saved["dock" + i],
          left = saved["busy" + i];
        if (left > 0 && left <= 3 && airlines[line]) {
          const seats = [30, 55, 85][line];
          g.jobs[i] = {
            line,
            city: 0,
            seats,
            pay: seats,
            hours: left,
            left,
            booked: -1,
            slot: i,
            express: 0,
            special: 0,
          };
        }
      }
    }
    return g;
  }
}
