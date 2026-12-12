import type { GameRoom } from "../kit/core";
import { clamp } from "../drift/circuit";
import { Race, neutral, type Control, type Driver } from "./sim";
import { laps, powers } from "./content";
const fields = [
  "pos",
  "offset",
  "speed",
  "alt",
  "lean",
  "boost",
  "drift",
  "jump",
  "slow",
  "shield",
  "magnet",
  "item",
  "items",
  "used",
  "boosts",
  "jumps",
  "hits",
  "cuts",
  "rank",
  "lap",
  "lapStart",
  "best",
  "finish",
  "active",
] as const;
const visual = ["pos", "offset", "alt", "lean"] as const;
const valid = (x: unknown): x is number =>
  typeof x === "number" && Number.isFinite(x) && Math.abs(x) < 10000;
type Packet = Record<string, unknown>;
export class RaceLink {
  private tick = 0;
  private remote = neutral();
  private use = false;
  private gap = 1;
  private pending: Driver[] = [];
  private alpha = 0;
  private frame = -1;
  private off: () => void;
  constructor(
    readonly room: GameRoom,
    readonly race: Race,
  ) {
    this.pending = race.drivers.map((k) => ({ ...k }));
    this.off = room.on((d) => this.receive(d));
  }
  private receive(d: Packet) {
    if (!this.room.seat && d.type === "input" && d.seat === 1) {
      if (!valid(d.steer) || !valid(d.gas) || !valid(d.brake)) return;
      this.gap = 0;
      this.remote = {
        steer: clamp(d.steer, -1, 1),
        gas: clamp(d.gas, 0, 1),
        brake: clamp(d.brake, 0, 1),
        drift: d.drift === true,
        use: d.use === true || this.remote.use,
      };
      return;
    }
    if (
      !this.room.seat ||
      d.seat !== 0 ||
      d.type !== "state" ||
      !d.state ||
      typeof d.state !== "object"
    )
      return;
    const { elapsed, rows, frame } = d.state as Packet;
    const { race } = this;
    if (
      !valid(elapsed) ||
      !Number.isSafeInteger(frame) ||
      Number(frame) <= this.frame ||
      !Array.isArray(rows) ||
      rows.length !== race.drivers.length
    )
      return;
    for (const row of rows) {
      if (
        !Array.isArray(row) ||
        row.length !== fields.length + 1 ||
        !row.every(valid)
      )
        return;
      const item = row[fields.indexOf("item")],
        rank = row[fields.indexOf("rank")];
      if (
        !Number.isInteger(item) ||
        item < -1 ||
        item >= powers.length ||
        !Number.isInteger(rank) ||
        rank < 1 ||
        rank > 8
      )
        return;
      if (
        row[0] < -20 ||
        row[0] > race.road.length * laps + 0.1 ||
        Math.abs(row[1]) > race.course.width
      )
        return;
    }
    this.frame = Number(frame);
    race.elapsed = elapsed;
    for (const k of race.drivers) {
      const row = rows[k.id],
        target = this.pending[k.id];
      fields.forEach((f, i) => {
        target[f] = row[i];
        if (!visual.some((v) => v === f) || target.finish) k[f] = row[i];
      });
      k.inside = !!row[fields.length];
    }
    this.alpha = 5;
  }
  step(control: Control, dt: number) {
    this.tick++;
    if (this.room.seat === 1) {
      this.use ||= control.use;
      if (this.tick % 5 === 1) {
        this.room.send({ type: "input", ...control, use: this.use });
        this.use = false;
      }
      if (this.alpha > 0) {
        for (const k of this.race.drivers)
          for (const key of visual)
            k[key] += (this.pending[k.id][key] - k[key]) / this.alpha;
        this.alpha--;
      }
    } else {
      this.gap += dt;
      this.race.step([control, this.gap < 0.6 ? this.remote : neutral()], dt);
      this.remote.use = false;
      if (this.tick % 5 === 1 || this.race.ended) this.publish();
    }
  }
  publish() {
    if (this.room.seat) return;
    const rows = this.race.drivers.map((k) => [
      ...fields.map((f) =>
        f === "finish" ? k[f] : Math.round(k[f] * 1000) * 0.001,
      ),
      +k.inside,
    ]);
    this.room.send({
      type: "state",
      state: { frame: this.tick, rows, elapsed: this.race.elapsed },
    });
  }
  destroy() {
    this.off();
  }
}
