import { bit } from "../line-patterns";
import { make, total, revision, daily, seedFor, type Puzzle } from "./puzzle";

export const keyFor = (slot: number, suffix = "") =>
  "ats.classic.1.sum-lines" + (suffix ? "." + suffix : slot ? "." + slot : "");
export const starKey = (slot: number) => "gardenStars" + slot;
export const bestKey = (slot: number) => "gardenMoves" + slot;

export class Run {
  readonly active: boolean[];
  readonly pins = new Set<number>();
  readonly log: number[] = [];
  readonly future: number[] = [];
  helped = false;
  constructor(readonly level: Puzzle) {
    this.active = level.values.map(() => true);
  }
  get steps() {
    return this.log.length;
  }
  get done() {
    return this.active.every((v, i) => v === this.level.solution[i]);
  }
  get sums() {
    return this.level.groups.map((g) =>
      total(this.level.values, this.active, g),
    );
  }
  matches(k: number, sum: number) {
    const { targets, counts, groups } = this.level;
    return (
      sum === targets[k] &&
      (!counts[k] ||
        counts[k] === groups[k].filter((i) => this.active[i]).length)
    );
  }
  get matched() {
    return this.sums.map((s, k) => this.matches(k, s));
  }
  valid(i: number) {
    return Number.isInteger(i) && i >= 0 && i < this.active.length;
  }
  change(i: number, redo = false) {
    if (!this.valid(i) || this.pins.has(i) || this.done) return false;
    if (!redo) this.future.length = 0;
    this.active[i] = !this.active[i];
    this.log.push(i);
    return true;
  }
  pin(i: number) {
    if (!this.valid(i) || !this.active[i]) return;
    if (this.pins.has(i)) this.pins.delete(i);
    else this.pins.add(i);
  }
  undo() {
    const last = this.log.pop();
    if (last === undefined) return;
    this.pins.delete(last);
    this.active[last] = !this.active[last];
    this.future.push(last);
    return last;
  }
  redo() {
    const i = this.future.pop();
    if (i === undefined) return;
    this.pins.delete(i);
    if (this.change(i, true)) return i;
  }
  options(k: number) {
    const { groups, choices } = this.level;
    return choices[k].filter((mask) =>
      groups[k].every((i, j) =>
        bit(mask, j) ? this.active[i] : !this.pins.has(i),
      ),
    );
  }
  hint() {
    const { solution, groups, n } = this.level;
    // Correct a conflicting assumption before drawing a deduction.
    const wrong = this.active.findIndex((v, i) => !v && solution[i]);
    if (wrong >= 0)
      return { i: wrong, k: Math.floor(wrong / n), reason: "restore" } as const;
    for (const i of this.pins)
      if (!solution[i]) return { i, k: (i % n) + n, reason: "unpin" } as const;
    for (const [k, g] of groups.entries()) {
      const options = this.options(k);
      const i = g.find(
        (i, j) => this.active[i] && options.every((mask) => !bit(mask, j)),
      );
      if (i !== undefined) return { i, k, reason: "line" } as const;
    }
    const i = this.active.findIndex((v, i) => v && !solution[i]);
    return { i, k: Math.floor(i / n), reason: "intersection" } as const;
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
          pins: [...run.pins],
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
    const run = new Run(make(slot, state.seed));
    for (const i of state.log) if (!run.change(i) || run.done) return;
    if (Array.isArray(state.pins))
      for (const i of state.pins)
        if (run.valid(i) && run.active[i]) run.pins.add(i);
    if (
      Array.isArray(state.future) &&
      state.future.length <= 8000 &&
      state.future.every((i: number) => run.valid(i))
    )
      run.future.push(...state.future);
    run.helped = state.helped === true;
    return run;
  } catch {
    return;
  }
}
export function storedCount(slot: number) {
  try {
    const { seed, log, pins } = JSON.parse(
      localStorage.getItem(keyFor(slot)) || "{}",
    );
    if (slot === daily && seed !== seedFor(slot)) return 0;
    return Array.isArray(log)
      ? log.length || (Array.isArray(pins) && pins.length ? "★" : 0)
      : 0;
  } catch {
    return 0;
  }
}
