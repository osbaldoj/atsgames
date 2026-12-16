import { make, revision, daily, seedFor, reveal, type Puzzle } from "./puzzle";
export const keyFor = (slot: number, suffix = "") =>
  "ats.classic.1.pairs" + (suffix ? "." + suffix : slot ? "." + slot : "");
export const starKey = (slot: number) => "forestStars" + slot;
export const bestKey = (slot: number) => "forestTries" + slot;
export class Run {
  b: number[];
  open: number[] = [];
  cleared: number[] = [];
  log: number[] = [];
  future: number[][] = [];
  helped = false;
  undone = false;
  chain = 0;
  constructor(readonly level: Puzzle) {
    this.b = level.cards.slice();
  }
  get steps() {
    return Math.floor(this.log.length / this.level.size);
  }
  get done() {
    return this.cleared.length === this.b.length;
  }
  get missed() {
    return this.open.length === this.level.size;
  }
  get hidden() {
    return this.b.map((_, i) => i).filter((i) => !this.cleared.includes(i));
  }
  family(i: number) {
    return this.b[i] % this.level.groups;
  }
  hint() {
    const group = this.family(this.open[0] ?? this.hidden[0]);
    return this.hidden.filter((i) => this.family(i) === group);
  }
  change(i: number, replay = false) {
    const { size, groups, wind } = this.level;
    const result = reveal(this, i, size, groups);
    if (result < 0) return false;
    if (!replay) this.future = [];
    this.log.push(i);
    if (result) {
      this.chain = this.missed ? 0 : this.chain + 1;
      if (wind && !this.missed && !this.done) {
        const path = this.hidden,
          prev = path.map((k) => this.b[k]);
        path.forEach(
          (k, j) => (this.b[k] = prev[(j + prev.length - 1) % prev.length]),
        );
      }
    }
    return true;
  }
  undo() {
    if (!this.log.length) return;
    const size = this.level.size;
    this.future.push(this.log.splice(-(this.log.length % size || size)));
    const moves = this.log;
    this.log = [];
    this.cleared = [];
    this.open = [];
    this.chain = 0;
    this.b = this.level.cards.slice();
    for (const i of moves) this.change(i, true);
    this.undone = true;
  }
  redo() {
    for (const i of this.future.pop() || []) this.change(i, true);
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
          undone: run.undone,
          ...(slot ? { revision } : {}),
        }),
      );
  } catch {}
}
export function read(key: string, slot: number, seed: number) {
  try {
    const s = JSON.parse(localStorage.getItem(key) || "null");
    if (
      !s ||
      !Number.isSafeInteger(s.seed) ||
      (key !== keyFor(0) && seed !== s.seed) ||
      (slot && s.revision !== revision) ||
      !Array.isArray(s.log) ||
      s.log.length > 12000
    )
      return;
    const run = new Run(make(slot, s.seed));
    for (const i of s.log) if (!run.change(i, true) || run.done) return;
    if (
      Array.isArray(s.future) &&
      s.future.length <= 6000 &&
      s.future.every(
        (g: unknown) =>
          Array.isArray(g) &&
          g.length <= run.level.size &&
          g.every((i) => Number.isInteger(i) && run.b[i] !== undefined),
      )
    )
      run.future = s.future;
    run.helped = s.helped === true;
    run.undone = s.undone === true;
    return run;
  } catch {
    return;
  }
}
export function storedCount(slot: number) {
  try {
    const { seed, log, future } = JSON.parse(
      localStorage.getItem(keyFor(slot)) || "{}",
    );
    if (slot === daily && seed !== seedFor(slot)) return 0;
    return Array.isArray(log) ? log.length || future?.length || 0 : 0;
  } catch {
    return 0;
  }
}
