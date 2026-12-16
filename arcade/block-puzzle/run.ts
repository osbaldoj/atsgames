import type { Copy } from "../kit/core";
import { random, clamp, dirs, dx, dy } from "../quick/model";
import { shapes, span } from "../quick/shapes";
import {
  complete,
  firstFit,
  fits,
  hand,
  make,
  placements,
  size,
  stamp,
  type Glass,
  type Move,
} from "./mosaic";
export type Action = {
  put: number[];
  clear: number[][];
  points: number;
  lit: number;
};
export class Play {
  glass: Glass;
  cells: number[];
  stars: number[];
  rack: number[];
  slot = 0;
  at = 27;
  log: Move[] = [];
  score = 0;
  lines = 0;
  chain = 0;
  peak = 0;
  time = 0;
  over = false;
  won = false;
  helped = false;
  revised = false;
  pick: () => number;
  constructor(
    public seed: number,
    public t: Copy,
    accent: string,
    level = 0,
    glass = make(level, seed),
  ) {
    this.glass = glass;
    this.cells = glass.cells.slice();
    this.stars = glass.stars.slice();
    this.rack = glass.bags[0]?.slice() ?? [2, 1, 3];
    this.pick = random(seed);
    this.choose(0);
  }
  get level() {
    return this.glass.level;
  }
  get active() {
    return !!this.log.length;
  }
  get left() {
    return this.glass.path.length - this.log.length;
  }
  get grade() {
    return this.helped ? 1 : this.revised ? 2 : 3;
  }
  get shape() {
    return this.rack[this.slot];
  }
  get legal() {
    return fits(this.cells, this.shape, this.at);
  }
  get lit() {
    return this.glass.stars.length - this.stars.length;
  }
  get ghost() {
    return placements[this.shape]?.[this.at] ?? [];
  }
  get preview() {
    return this.legal ? complete(this.cells, this.ghost) : [];
  }
  aim(x: number, y: number) {
    const p = shapes[this.shape];
    if (!p) return;
    this.at =
      clamp(x, 0, size - span(p)) + size * clamp(y, 0, size - span(p, 1));
  }
  choose(i: number) {
    if (!(this.rack[i] >= 0)) return;
    this.slot = i;
    this.aim(this.at % size, Math.floor(this.at / size));
  }
  key(a: string) {
    if (this.over) return;
    const d = dirs.indexOf(a);
    if (d >= 0)
      this.aim((this.at % size) + dx[d], Math.floor(this.at / size) + dy[d]);
    if (a === "secondary")
      for (let j = 1; j <= hand; j++) {
        const i = (this.slot + j) % hand;
        if (this.rack[i] >= 0) {
          this.choose(i);
          break;
        }
      }
    if (a === "boost" || a === "ok") return this.place();
  }
  step(_dt: number, _x: number, _y: number) {}
  place(): Action | undefined {
    if (this.over || !this.legal) return;
    const put = this.ghost,
      clear = stamp(this.cells, put, 1 + (this.shape % 7)),
      n = clear.length;
    const before = this.stars.length;
    this.stars = this.stars.filter((i) => this.cells[i]);
    this.lines += n;
    this.chain = n ? this.chain + 1 : 0;
    this.peak = Math.max(this.peak, this.chain);
    const points = put.length * 5 + n * n * 80 * this.chain;
    this.score += points;
    this.log.push({ at: this.at, id: this.slot });
    this.rack[this.slot] = -1;
    this.won = !!this.level && !this.stars.length;
    if (this.rack.every((k) => k < 0)) {
      const next = this.glass.bags[this.log.length / hand];
      if (next) this.rack = next.slice();
      else if (!this.level)
        this.rack = this.rack.map(() =>
          Math.floor(this.pick() * shapes.length),
        );
    }
    const available = this.rack.findIndex((k) => firstFit(this.cells, k) >= 0);
    this.over = this.won || available < 0;
    if (!this.over) this.choose(available);
    return { put, clear, points, lit: before - this.stars.length };
  }
  replay(log: Move[]) {
    for (const m of log) {
      if (
        !m ||
        !Number.isInteger(m.id) ||
        !Number.isInteger(m.at) ||
        !(this.rack[m.id] >= 0)
      )
        return false;
      this.slot = m.id;
      this.at = m.at;
      if (!this.place()) return false;
    }
    return true;
  }
  undo() {
    if (!this.level || !this.log.length) return this;
    const r = new Play(this.seed, this.t, "", this.level, this.glass);
    r.replay(this.log.slice(0, -1));
    r.revised = true;
    r.helped = this.helped;
    const m = this.log.at(-1)!;
    r.choose(m.id);
    r.at = m.at;
    return r;
  }
  hint() {
    this.helped = true;
    // Orders within a hand are interchangeable. Check the actual occupied
    // sockets rather than requiring that players follow a single order.
    const path = this.glass.path,
      base = Math.floor(this.log.length / hand) * hand;
    for (let j = 0; j < this.log.length; j++) {
      const start = Math.floor(j / hand) * hand,
        a = this.log[j];
      if (
        !path
          .slice(start, start + hand)
          .some((b) => a.id === b.id && a.at === b.at)
      )
        return;
    }
    const m = path
      .slice(base, base + hand)
      .find((m) => fits(this.cells, this.rack[m.id], m.at));
    if (m) {
      this.choose(m.id);
      this.at = m.at;
      return m;
    }
  }
  snapshot() {
    return {
      seed: this.seed,
      level: this.level,
      log: this.log,
      cells: this.cells,
      rack: this.rack,
      slot: this.slot,
      at: this.at,
      score: this.score,
      stars: this.stars,
      lines: this.lines,
      chain: this.chain,
      helped: this.helped,
      revised: this.revised,
    };
  }
}
export function restore(
  raw: string | null,
  level: number,
  seed: number,
  t: Copy,
) {
  if (raw)
    try {
      const d = JSON.parse(raw);
      if (
        d?.level === level &&
        Number.isInteger(d.seed) &&
        d.seed >= 0 &&
        d.seed <= 0xffffffff &&
        (!level || seed === d.seed) &&
        Array.isArray(d.log) &&
        d.log.length <= 10000
      ) {
        const run = new Play(d.seed, t, "", level);
        if (
          run.replay(d.log) &&
          !run.over &&
          run.score === d.score &&
          run.cells.every((v, i) => v === d.cells[i])
        ) {
          run.helped = !!d.helped;
          run.revised = !!d.revised;
          if (Number.isInteger(d.slot)) run.choose(d.slot);
          if (placements[run.shape]?.[d.at]?.length && Number.isInteger(d.at))
            run.at = d.at;
          return run;
        }
      }
    } catch {}
  return new Play(seed, t, "", level);
}
