import type { Copy } from "../kit/core";
type Pair = [string, string];
export const trains = {
  E: { name: ["Express", "Expreso"], color: "#ff8861", length: 1, pay: 65 },
  R: { name: ["Local", "Regional"], color: "#63d7fc", length: 2, pay: 45 },
  F: { name: ["Freight", "Carga"], color: "#ffda65", length: 3, pay: 85 },
  C: { name: ["Timber", "Madera"], color: "#d7a3ff", length: 2, pay: 130 },
} satisfies Record<
  string,
  { name: Pair; color: string; length: number; pay: number }
>;
export type Side = 0 | 1;
type Train = keyof typeof trains;
type Timetable = [Exclude<Train, "C">, number][];
interface Shift {
  name: Pair;
  start: number;
  goal: number;
  lanes: [Timetable, Timetable];
  tokens: number;
  offers: number[];
}
// Each lane queues trains in order. Deadlines are measured in five-minute blocks.
// An optional timber order is offered after the specified number of scheduled arrivals.
export const shifts: Shift[] = [
  {
    name: ["First crossing", "Primer cruce"],
    start: 8,
    goal: 4,
    tokens: 0,
    offers: [2, 5],
    lanes: [
      [
        ["F", 4],
        ["R", 9],
        ["E", 10],
      ],
      [
        ["E", 1],
        ["E", 5],
        ["R", 13],
      ],
    ],
  },
  {
    name: ["The passing loop", "El desvío"],
    start: 9,
    goal: 5,
    tokens: 1,
    offers: [1, 4],
    lanes: [
      [
        ["R", 3],
        ["E", 5],
        ["F", 12],
      ],
      [
        ["F", 3],
        ["E", 5],
        ["R", 10],
      ],
    ],
  },
  {
    name: ["Post train", "El correo"],
    start: 11,
    goal: 6,
    tokens: 1,
    offers: [0, 4],
    lanes: [
      [
        ["E", 4],
        ["F", 8],
        ["R", 13],
        ["E", 14],
      ],
      [
        ["R", 2],
        ["E", 3],
        ["F", 12],
      ],
    ],
  },
  {
    name: ["Port rush", "Hora punta"],
    start: 14,
    goal: 7,
    tokens: 1,
    offers: [2, 5],
    lanes: [
      [
        ["F", 5],
        ["E", 7],
        ["F", 13],
        ["E", 16],
      ],
      [
        ["R", 2],
        ["E", 4],
        ["R", 10],
        ["F", 17],
      ],
    ],
  },
  {
    name: ["Golden hour", "Últimos rayos"],
    start: 18,
    goal: 8,
    tokens: 2,
    offers: [1, 6],
    lanes: [
      [
        ["R", 3],
        ["F", 7],
        ["E", 9],
        ["R", 14],
        ["E", 16],
      ],
      [
        ["E", 2],
        ["R", 6],
        ["F", 11],
        ["F", 17],
      ],
    ],
  },
  {
    name: ["Night mail", "Correo nocturno"],
    start: 21,
    goal: 9,
    tokens: 2,
    offers: [0, 5, 8],
    lanes: [
      [
        ["F", 4],
        ["R", 8],
        ["E", 11],
        ["F", 15],
        ["E", 18],
      ],
      [
        ["E", 1],
        ["F", 6],
        ["R", 10],
        ["E", 12],
        ["F", 18],
      ],
    ],
  },
];
export const minutes = 5;
export const station = (side: Side, t: Copy) =>
  side === 0 ? t("Pines", "Pinos") : t("Port", "Puerto");
export const other = (side: Side): Side => (side === 0 ? 1 : 0);
export const actions = ["west", "east", "loop", "cargo"] as const;
export type Order = (typeof actions)[number];
export type Run = {
  side: Side;
  type: Train;
  due: number;
  arrival: number;
  pay: number;
  late: boolean;
};
export const sides = [0, 1] as const;
export const clock = (shift: Shift, n: number) =>
  String(shift.start + Math.floor((n * minutes) / 60)).padStart(2, "0") +
  ":" +
  String((n * minutes) % 60).padStart(2, "0");
// Slack is measured at arrival, not departure. A freight train may have
// the earliest last departure even when the express has an earlier deadline.
export const margin = (run: Run) => (run.due - run.arrival) * minutes;
export const priority = (run: Run) =>
  run.late ? "late" : margin(run) === 0 ? "now" : "wait";
export class Dispatch {
  index = 0;
  bank = 0;
  medals = 0;
  history: Order[] = [];
  deliveries: boolean[] = [];
  launched = false;
  slots = 0;
  earned = 0;
  punctual = 0;
  freight = 0;
  used = 0;
  count: [number, number] = [0, 0];
  last: Run[] = [];
  get shift() {
    return shifts[this.index];
  }
  get served() {
    return this.count[0] + this.count[1];
  }
  get total() {
    return this.shift.lanes[0].length + this.shift.lanes[1].length;
  }
  get finished() {
    return this.served === this.total;
  }
  get won() {
    return this.finished && this.punctual >= this.shift.goal;
  }
  get score() {
    return this.bank + this.earned;
  }
  get stars() {
    return this.won
      ? 1 + Number(this.punctual === this.total) + Number(this.freight > 0)
      : 0;
  }
  get available() {
    return this.shift.tokens - this.used;
  }
  get contract() {
    return (
      !this.finished &&
      this.shift.offers.includes(this.served) &&
      this.history.at(-1) !== "cargo"
    );
  }
  get tutorialStep() {
    return this.index !== 0
      ? -1
      : !this.launched
        ? 0
        : this.served === 0
          ? 1
          : this.served === 1 && this.count[1] === 1
            ? 2
            : this.served === 2 &&
                this.punctual === 2 &&
                this.count[0] === 1 &&
                !this.freight
              ? 3
              : -1;
  }
  head(side: Side, offset = 0) {
    const service = this.shift.lanes[side][this.count[side] + offset];
    if (!service) return;
    const [type, due] = service;
    return this.run(side, type, due);
  }
  private run(side: Side, type: Train, due: number): Run {
    const train = trains[type],
      arrival = this.slots + train.length;
    const late = arrival > due;
    return { side, type, due, arrival, pay: late ? 0 : train.pay, late };
  }
  preview(order: Order) {
    if (order === "cargo")
      return this.contract ? [this.run(0, "C", Infinity)] : [];
    if (order === "loop") {
      const l = this.head(0),
        r = this.head(1);
      return l && r && this.available ? [l, r] : [];
    }
    const single = this.head(order === "west" ? 0 : 1);
    return single ? [single] : [];
  }
  // Show newly missed deadlines, including trains queued behind the visible pair.
  risk(order: Order) {
    return this.delays(order).length;
  }
  delays(order: Order) {
    const losses: Run[] = [];
    if (!this.launched) return losses;
    const runs = this.preview(order);
    if (!runs.length) return losses;
    const elapsed = Math.max(...runs.map((r) => r.arrival)) - this.slots;

    for (const side of sides) {
      let delay = 0;
      const sent = runs.find((r) => r.side === side && r.type !== "C");
      for (
        let i = sent ? 1 : 0;
        i < this.shift.lanes[side].length - this.count[side];
        i++
      ) {
        const r = this.head(side, i)!;
        const earliest = r.arrival + delay;
        if (
          earliest + (sent ? trains[sent.type].length : 0) <= r.due &&
          earliest + elapsed > r.due
        )
          losses.push({
            ...r,
            arrival: earliest + elapsed,
            late: true,
            pay: 0,
          });
        delay += trains[r.type].length;
      }
    }
    return losses;
  }
  act(order: Order) {
    if (!this.launched) {
      if (order !== "west") return false;
      this.launched = true;
      this.history.push(order);
      return true;
    }
    const runs = this.preview(order);
    if (!runs.length) return false;
    for (const r of runs) {
      if (r.type === "C") this.freight++;
      else {
        this.deliveries.push(!r.late);
        this.count[r.side]++;
        if (!r.late) this.punctual++;
      }
      this.earned += r.pay;
      this.slots = Math.max(this.slots, r.arrival);
    }
    if (order === "loop") this.used++;
    this.history.push(order);
    this.last = runs;
    return true;
  }
  restart() {
    const d = new Dispatch();
    d.bank = this.bank;
    d.medals = this.medals;
    d.index = this.index;
    d.launched = d.index > 0;
    return d;
  }
  undo() {
    const d = this.restart();
    for (const order of this.history.slice(0, -1)) d.act(order);
    return d;
  }
  next() {
    if (!this.won || this.index + 1 >= shifts.length) return this;
    const d = new Dispatch();
    d.index = this.index + 1;
    d.launched = true;
    d.bank = this.score;
    d.medals = this.medals + this.stars;
    return d;
  }
  save() {
    // Replayable, bounded move list. Only completed actions are persisted.
    return {
      rmVersion: 1,
      rmIndex: this.index,
      rmBank: this.bank,
      rmMedals: this.medals,
      rmMoves: this.history.reduce(
        (v, a) => v * (actions.length + 1) + actions.indexOf(a) + 1,
        0,
      ),
      rmTurn: this.history.length,
    };
  }
  static restore(data: Record<string, number>) {
    const d = new Dispatch();
    if (
      data.rmVersion !== 1 ||
      ![
        data.rmIndex,
        data.rmBank,
        data.rmMedals,
        data.rmMoves,
        data.rmTurn,
      ].every((x) => Number.isSafeInteger(x) && x >= 0) ||
      !shifts[data.rmIndex] ||
      data.rmTurn > 24
    )
      return d;
    d.index = data.rmIndex;
    d.bank = data.rmBank;
    d.medals = data.rmMedals;
    d.launched = d.index > 0;
    const seq: Order[] = [];
    let value = data.rmMoves;
    while (value > 0) {
      const a = actions[(value % (actions.length + 1)) - 1];
      if (!a) return new Dispatch();
      seq.unshift(a);
      value = Math.floor(value / (actions.length + 1));
    }
    if (seq.length !== data.rmTurn || !seq.every((a) => d.act(a)))
      return new Dispatch();
    return d;
  }
}
