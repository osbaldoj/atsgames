import { W, type Touch } from "../quick/model";
import type { Copy } from "../kit/core";
import { layout, distance, rounds } from "./routes";
export type Move =
  | "step"
  | "erase"
  | "blocked"
  | "gate"
  | "joined"
  | "next"
  | "win"
  | "idle";
type State = { routes: number[][]; selected: number; cursor: number };
export class Play {
  round = 1;
  get score() {
    return this.level
      ? this.won
        ? 500
        : Math.floor((400 * this.connected) / this.routes.length)
      : 500 * (this.round - 1 + Number(this.won));
  }
  selected = -1;
  cursor = 0;
  over = false;
  won = false;
  helped = false;
  undone = false;
  side = 0;
  zone = 0;
  solution: number[][] = [];
  gates: number[] = [];
  routes: number[][] = [];
  log: State[] = [];
  constructor(
    public seed: number,
    _t: Copy,
    _accent: string,
    public level = 0,
  ) {
    this.reset();
  }
  // The shared replay runner supplies points in the original 360 × 408 frame.
  time = 0;
  step() {} // Turn based. A clock tick never changes a route.
  pointer(kind: Touch, x: number, y: number) {
    if (kind !== "start" && kind !== "move") return;
    const size = (W - 25) / this.side,
      col = Math.floor((x - 12) / size),
      row = Math.floor((y - 36) / size);
    if (col < 0 || row < 0 || col >= this.side || row >= this.side) return;
    const cell = col + row * this.side;
    if (kind === "start") this.choose(cell);
    else
      this.extend(cell, (i) => {
        this.choose(i, false);
      });
  }
  key(a: string) {
    if (this.over) return;
    if (a === "boost" || a === "ok") return this.choose(this.cursor);
    if (a === "secondary") {
      this.undo();
      return;
    }
    const d: Record<string, number> = {
      left: -1,
      right: 1,
      up: -this.side,
      down: this.side,
    };
    const i = this.cursor + d[a];
    if (
      i >= 0 &&
      i < this.side ** 2 &&
      distance(i, this.cursor, this.side) === 1
    )
      this.cursor = i;
  }
  // Interpolate missing points on straight drags. Stop at turns and obstacles.
  extend(target: number, visit: (i: number) => void) {
    if (target < 0 || this.selected < 0) return;
    const w = this.side,
      from = this.routes[this.selected].at(-1)!;
    if (
      target === from ||
      (target % w !== from % w &&
        Math.floor(target / w) !== Math.floor(from / w))
    )
      return;
    const step = Math.sign(target - from) * (from % w === target % w ? w : 1);
    for (let i = from; i !== target && this.selected >= 0; ) {
      i += step;
      visit(i);
      if (this.cursor !== i) break;
    }
  }
  reset() {
    const { side, solution, gates, zone } = layout(
      this.level,
      this.seed,
      this.round,
    );
    Object.assign(this, { side, solution, gates, zone });
    this.selected = -1;
    this.cursor = solution[0][0];
    this.routes = solution.map(() => []);
    this.log = [];
  }
  get active() {
    return this.round > 1 || this.routes.some((p) => p.length);
  }
  get grade() {
    return this.helped ? 1 : this.undone ? 2 : 3;
  }
  get coverage() {
    return this.routes.reduce((sum, p) => sum + p.length, 0);
  }
  pair(i: number) {
    return this.solution.findIndex((p) => p[0] === i || p.at(-1) === i);
  }
  owner(i: number) {
    return this.routes.findIndex((p) => p.includes(i));
  }
  gate(j: number) {
    return this.gates.find((i) => this.solution[j].includes(i));
  }
  done(j: number) {
    const p = this.routes[j];
    return p.length > 1 && this.pair(p.at(-1)!) === j;
  }
  get connected() {
    return this.routes.reduce((v, _, i) => v + Number(this.done(i)), 0);
  }
  get hint() {
    const j =
      this.selected >= 0
        ? this.selected
        : this.routes.findIndex((_, i) => !this.done(i));
    const idx =
      j < 0
        ? this.routes.findIndex((p, i) => p.length !== this.solution[i].length)
        : j;
    if (idx < 0) return [];
    const route = this.solution[idx].slice();
    return this.routes[idx][0] === route.at(-1) ? route.reverse() : route;
  }
  state() {
    return {
      routes: this.routes.map((p) => p.slice()),
      selected: this.selected,
      cursor: this.cursor,
    };
  }
  snapshot() {
    return {
      ...this.state(),
      level: this.level,
      seed: this.seed,
      round: this.round,
      score: this.score,
      helped: this.helped,
      undone: this.undone,
      log: this.log,
    };
  }
  undo() {
    const previous = this.log.pop();
    if (previous) {
      Object.assign(this, previous);
      this.undone = true;
    }
  }
  choose(i: number, start = true): Move {
    if (this.over || !Number.isInteger(i) || i < 0 || i >= this.side ** 2)
      return "idle";
    const j = this.selected,
      p = this.routes[j],
      pair = this.pair(i),
      owner = this.owner(i);
    const previous = this.state();
    const push = () => {
      this.cursor = i;
      this.log.push(previous);
      if (this.log.length > 64) this.log.shift();
    };
    if (p && distance(p.at(-1)!, i, this.side) === 1) {
      if (owner === j) {
        push();
        p.splice(p.indexOf(i) + 1);
        return "erase";
      }
      if (pair === j) {
        const mark = this.gate(j);
        if (mark !== undefined && !p.includes(mark)) return "gate";
        push();
        p.push(i);
        this.selected = -1;
        if (
          this.connected !== this.routes.length ||
          this.coverage !== this.side ** 2
        )
          return "joined";
        if (!this.level) {
          if (this.round < rounds) {
            this.round++;
            this.reset();
            return "next";
          }
        }

        this.over = this.won = true;
        return "win";
      }
      if (owner < 0 && pair < 0) {
        if (this.gates.includes(i) && this.gate(j) !== i) return "gate";
        push();
        p.push(i);
        return "step";
      }
    }
    if (!start) return "blocked";
    if (pair >= 0 || owner >= 0) {
      push();
      this.selected = pair >= 0 ? pair : owner;
      if (pair >= 0) this.routes[pair] = [i];
      else this.routes[owner].splice(this.routes[owner].indexOf(i) + 1);
      return owner >= 0 ? "erase" : "step";
    }
    return "blocked";
  }
  valid(state: State) {
    if (
      !Number.isInteger(state.cursor) ||
      state.cursor < 0 ||
      state.cursor >= this.side ** 2 ||
      !Number.isInteger(state.selected) ||
      state.selected < -1 ||
      state.selected >= this.solution.length ||
      state.routes.length !== this.solution.length
    )
      return false;
    const seen = new Set<number>();
    let complete = true;
    for (const [j, p] of state.routes.entries()) {
      if (!Array.isArray(p) || p.length > this.side ** 2) return false;
      if (!p.length || this.pair(p.at(-1)!) !== j || p.length === 1)
        complete = false;
      else if (
        state.selected === j ||
        (this.gate(j) !== undefined && !p.includes(this.gate(j)!))
      )
        return false;
      if (!p.length && state.selected === j) return false;
      for (const [k, i] of p.entries()) {
        if (
          !Number.isInteger(i) ||
          i < 0 ||
          i >= this.side ** 2 ||
          seen.has(i) ||
          (this.gates.includes(i) && this.gate(j) !== i)
        )
          return false;
        const pair = this.pair(i);
        if (
          k === 0
            ? pair !== j
            : distance(i, p[k - 1], this.side) !== 1 ||
              (pair !== -1 && (pair !== j || k !== p.length - 1))
        )
          return false;
        seen.add(i);
      }
    }
    return !complete || seen.size !== this.side ** 2;
  }
}
export function restore(
  raw: string | null,
  n: number,
  seed: number,
  t: Copy,
  variant: boolean,
) {
  const r = new Play(seed, t, "", n);
  if (!raw) return r;
  try {
    const data = JSON.parse(raw);
    if (
      data.level !== n ||
      ((n || variant) && seed !== data.seed) ||
      !Number.isInteger(data.seed) ||
      !Number.isInteger(data.round) ||
      data.round < 1 ||
      data.round > (n ? 1 : rounds) ||
      !Array.isArray(data.log) ||
      data.log.length > 64
    )
      return r;
    const v = new Play(data.seed, t, "", n);
    if (data.round > 1) {
      v.round = data.round;
      v.reset();
    }
    if (!v.valid(data) || !data.log.every((s: State) => v.valid(s))) return r;
    const copy = (s: State) => ({
      cursor: s.cursor,
      selected: s.selected,
      routes: s.routes,
    });
    return Object.assign(v, copy(data), {
      helped: !!data.helped,
      undone: !!data.undone,
      log: data.log.map(copy),
    });
  } catch {
    return r;
  }
}
