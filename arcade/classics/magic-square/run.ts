import {
  make,
  shortest,
  swap,
  sum,
  revision,
  daily,
  seedFor,
  type Puzzle,
  type Pair,
} from "./puzzle";

export const keyFor = (slot: number, suffix = "") =>
  "ats.classic.1.magic-square" +
  (suffix ? "." + suffix : slot ? "." + slot : "");
export const starKey = (slot: number) => "orbitStars" + slot;
export const bestKey = (slot: number) => "orbitMoves" + slot;

export class Run {
  readonly b: number[];
  pick = -1;
  helped = false;
  readonly log: number[] = [];
  readonly future: Pair[] = [];
  private readonly history: { at: number; pair: Pair }[] = [];
  private route?: Pair[];
  constructor(readonly level: Puzzle) {
    this.b = level.b.slice();
  }
  get steps() {
    return this.history.length;
  }
  get values() {
    return this.b.map(this.level.lift);
  }
  get sums() {
    const v = this.values;
    return this.level.lines.map((l) => sum(v, l));
  }
  get done() {
    return this.sums.every((v) => v === this.level.goal);
  }
  legal(i: number, j: number) {
    const g = this.level.groups;
    return (
      Number.isInteger(i) &&
      Number.isInteger(j) &&
      i !== j &&
      !!g[i] &&
      g[i] === g[j]
    );
  }
  change(i: number, j: number, redo = false) {
    if (!this.legal(i, j) || this.done) return false;
    if (!redo) this.future.length = 0;
    this.history.push({ at: this.log.length, pair: [i, j] });
    this.log.push(i, j);
    this.pick = -1;
    swap(this.b, i, j);
    this.route = undefined;
    return true;
  }
  undo() {
    if (this.pick >= 0) {
      this.pick = -1;
      return;
    }
    const last = this.history.pop();
    if (!last) return;
    this.log.length = last.at;
    this.future.push(last.pair);
    swap(this.b, ...last.pair);
    this.route = undefined;
    return last.pair;
  }
  redo() {
    const pair = this.future.pop();
    if (pair && this.change(...pair, true)) return pair;
  }
  suggest() {
    return (this.route ??= shortest(this.b, this.level.candidates))[0];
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
          committedMoves: run.steps,
          future: run.future,
          pick: run.pick,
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
      state.log.length > 8000 ||
      state.log.length % 2
    )
      return;
    const run = new Run(make(slot, state.seed));
    for (let k = 0; k < state.log.length; k += 2) {
      const i = state.log[k],
        j = state.log[k + 1];
      // Legacy tabletop logs can include a canceled selection before a swap.
      if (i === j && Number.isInteger(i) && run.level.groups[i]) {
        run.log.push(i, i);
        continue;
      }
      if (!run.change(i, j) || run.done) return;
    }
    if (
      Array.isArray(state.future) &&
      state.future.length <= 4000 &&
      state.future.every(
        (pair: unknown) =>
          Array.isArray(pair) &&
          pair.length === 2 &&
          run.legal(pair[0], pair[1]),
      )
    )
      run.future.push(...state.future);
    if (Number.isInteger(state.pick) && run.level.groups[state.pick])
      run.pick = state.pick;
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
    if (slot === daily && seed !== seedFor(slot)) return 0;
    return Array.isArray(log)
      ? log.reduce(
          (n: number, v: number, i: number) =>
            n + Number(i % 2 === 1 && v !== log[i - 1]),
          0,
        )
      : 0;
  } catch {
    return 0;
  }
}
