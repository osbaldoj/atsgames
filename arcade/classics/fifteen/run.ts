import { advice } from "./guide";
import {
  type Dive,
  dive,
  seedFor,
  tide,
  swap,
  solved,
  distance,
  revision,
} from "./levels";
export const keyFor = (slot: number, suffix = "") =>
  "ats.classic.1.fifteen" + (suffix ? "." + suffix : slot ? "." + slot : "");
export const starKey = (slot: number) => "diveStars" + slot;
export const bestKey = (slot: number) => "diveMoves" + slot;
export class Run {
  b: number[];
  log: number[] = [];
  future: number[] = [];
  helped = false;
  path: number[] = [];
  constructor(readonly level: Dive) {
    this.b = level.b.slice();
    if (level.par) this.path = level.solution.slice();
  }
  get space() {
    return this.b.indexOf(0);
  }
  get done() {
    return solved(this.b, this.level.goal);
  }
  get placed() {
    return this.b.filter((v, i) => v && v === this.level.goal[i]).length;
  }
  legal(i: number) {
    return !!this.b[i] && distance(i, this.space, this.level.size) === 1;
  }
  move(i: number, redo = false) {
    if (!this.legal(i) || this.done) return false;
    if (!redo) this.future.length = 0;
    if (this.path[0] === i) this.path.shift();
    else this.path.length = 0;
    swap(this.b, i, this.space);
    this.log.push(i);
    return true;
  }
  undo() {
    if (!this.log.length) return;
    const from = this.log.pop()!;
    const to = this.log.at(-1) ?? this.level.b.indexOf(0);
    this.future.push(from);
    swap(this.b, from, to);
    this.path.length = 0;
    return to;
  }
  redo() {
    const i = this.future.pop();
    return i !== undefined && this.move(i, true) ? i : undefined;
  }
  suggest() {
    if (!this.path.length) this.path = advice(this.level, this.b);
    return this.path[0];
  }
}
export function persist(run: Run, key: string) {
  try {
    const { seed, slot } = run.level;
    if (run.done) localStorage.removeItem(key);
    else
      localStorage.setItem(
        key,
        JSON.stringify({
          seed,
          log: run.log,
          future: run.future,
          helped: run.helped,
          ...(slot ? { revision } : {}),
        }),
      );
  } catch {}
}
export function read(key: string, slot: number, seed: number) {
  try {
    const state = JSON.parse(localStorage.getItem(key) || "null");
    if (
      !state ||
      !Number.isSafeInteger(state.seed) ||
      ((slot !== 0 || key !== keyFor(0)) && seed !== state.seed) ||
      (slot && state.revision !== revision) ||
      !Array.isArray(state.log) ||
      state.log.length > 8000
    )
      return;
    const run = new Run(dive(slot, state.seed));
    for (const i of state.log)
      if (!Number.isInteger(i) || !run.move(i) || run.done) return;
    if (
      Array.isArray(state.future) &&
      state.future.length <= 8000 &&
      state.future.every((i: unknown) => Number.isInteger(i))
    )
      run.future = state.future;
    run.helped = state.helped === true;
    return run;
  } catch {
    return;
  }
}
export function storedCount(slot: number) {
  try {
    const { seed, log } = JSON.parse(
      localStorage.getItem(keyFor(slot)) || "{}",
    );
    if (slot === tide && seed !== seedFor(slot)) return 0;
    return Array.isArray(log) ? log.length : 0;
  } catch {
    return 0;
  }
}
