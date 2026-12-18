import type { Copy } from "../kit/core";
import { random, type Touch } from "../quick/model";
import { hit, slots, center, place, step, rock } from "./forge";
import { mission, type Puzzle } from "./missions";
export class Play {
  cells = slots.map(() => 0);
  cursor = center;
  score = 0;
  time = 0;
  turn = 0;
  over = false;
  won = false;
  helped = false;
  undone = false;
  log: number[] = [];
  puzzle?: Puzzle;
  private random: () => number;
  hand = [2];
  constructor(
    public seed: number,
    _t: Copy,
    _accent: string,
    public level = 0,
  ) {
    this.random = random(seed);
    if (level) {
      this.puzzle = mission(level, seed);
      this.cells = this.puzzle.cells.slice();
      this.hand = this.puzzle.queue.slice();
      this.cursor = this.puzzle.path[0];
    } else this.refill();
  }
  refill() {
    while (this.hand.length < 3) this.hand.push(this.random() < 0.64 ? 2 : 4);
  }
  get value() {
    return this.hand[0];
  }
  get grade() {
    return this.helped ? 1 : this.undone ? 2 : 3;
  }
  get active() {
    return this.turn > 0;
  }
  snapshot() {
    return {
      version: 2,
      level: this.level,
      seed: this.seed,
      cells: this.cells,
      score: this.score,
      turn: this.turn,
      cursor: this.cursor,
      hand: this.hand,
      helped: this.helped,
      undone: this.undone,
      log: this.log,
    };
  }
  step() {} // No timer, the replay clock cannot change the board.
  key(a: string) {
    if (a === "boost" || a === "ok") this.choose(this.cursor);
    else this.cursor = step(this.cursor, a);
  }
  pointer(k: Touch, x: number, y: number) {
    if (k === "start") this.choose(hit(x - 20, y - 44));
  }
  choose(i: number) {
    if (this.over || this.cells[i] !== 0) return;
    const result = place(this.cells, i, this.value);
    this.cells = result.cells;
    this.cursor = i;
    this.score += result.points;
    this.turn++;
    this.hand.shift();
    if (this.puzzle) {
      this.log.push(i);
      this.won = this.cells[this.puzzle.socket] >= this.puzzle.target;
    } else this.refill();
    this.over = this.won || !this.hand.length || this.cells.every(Boolean);
    return result;
  }
  undo(t: Copy) {
    if (!this.level || !this.log.length) return this;
    const r = new Play(this.seed, t, "", this.level);
    for (const i of this.log.slice(0, -1)) r.choose(i);
    r.undone = true;
    r.helped = this.helped;
    r.cursor = this.log.at(-1)!;
    return r;
  }
  hint() {
    if (!this.puzzle) {
      let best = -1,
        points = 0;
      for (const [i, v] of this.cells.entries())
        if (!v) {
          const result = place(this.cells, i, this.value);
          if (result.points > points) {
            points = result.points;
            best = i;
          }
        }
      return points > 2 ? best : -1;
    }
    // Search from the current position, trying the constructed move first.
    // A finite budget keeps an off-route search from delaying the next input.
    const { socket, target, path } = this.puzzle;
    let budget = 2600;
    const solve = (board: number[], offset: number): number => {
      if (offset >= this.hand.length) return -1;
      const preferred = path[this.turn + offset];
      for (let k = -1; k < board.length; k++) {
        if (k === preferred) continue;
        const i = k === -1 ? preferred : k;
        if (board[i]) continue;
        if (--budget < 0) return -1;
        if (offset === this.hand.length - 1 && i !== socket) continue;
        const { cells } = place(board, i, this.hand[offset]);
        if (cells[socket] >= target || solve(cells, offset + 1) >= 0) return i;
      }
      return -1;
    };
    return solve(this.cells, 0);
  }
}
export function restore(
  raw: string | null,
  n: number,
  seed: number,
  t: Copy,
  variant: boolean,
) {
  const fresh = () => new Play(seed, t, "", n);
  if (!raw) return fresh();
  try {
    const d = JSON.parse(raw);
    if (
      d.version !== 2 ||
      d.level !== n ||
      ((n || variant) && d.seed !== seed) ||
      !Number.isSafeInteger(d.seed) ||
      !Number.isInteger(d.cursor) ||
      !slots[d.cursor] ||
      !Number.isInteger(d.turn) ||
      d.turn < 0 ||
      d.turn > 1000000 ||
      !Array.isArray(d.log)
    )
      return fresh();
    const r = new Play(d.seed, t, "", n);
    if (n) {
      if (d.log.length !== d.turn || d.turn >= r.hand.length) return fresh();
      for (const i of d.log)
        if (!Number.isInteger(i) || !r.choose(i) || r.over) return fresh();
    } else {
      if (
        !Array.isArray(d.cells) ||
        d.cells.length !== slots.length ||
        d.cells.every(Boolean) ||
        d.cells.some(
          (v: number) =>
            v !== 0 &&
            (!Number.isSafeInteger(v) ||
              v < 2 ||
              !Number.isInteger(Math.log2(v))),
        ) ||
        !Number.isSafeInteger(d.score) ||
        d.score < 0
      )
        return fresh();
      r.cells = d.cells;
      r.score = d.score;
      // Advance the same small preview window as a continuously played run.
      while (r.turn < d.turn) {
        r.hand.shift();
        r.refill();
        r.turn++;
      }
    }
    r.cursor = d.cursor;
    r.helped = !!d.helped;
    r.undone = !!d.undone;
    return r;
  } catch {
    return fresh();
  }
}
