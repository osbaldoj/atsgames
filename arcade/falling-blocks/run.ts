import { createDraw, originalMask, pieceColor, validMix } from "./pieces";
import { Round } from "../quick/model";
import type { Copy } from "../kit/core";
import { Grid, span } from "../quick/shapes";
import { width, height, turns, district, type Fit } from "./district";
export type Impact = {
  rows: number[];
  points: number;
  at: number[];
  wave: boolean;
};
export class Play extends Round {
  grid = new Grid(width, height);
  id = 2;
  x = 3;
  y = 0;
  angle = 0;
  next = -1;
  lines = 0;
  wait = 0;
  repeat = 0;
  wave = 0;
  index = 0;
  placed = 0;
  chain = 0;
  peak = 0;
  log: Fit[] = [];
  helped = false;
  undone = false;
  falling = false;
  impact?: Impact;
  readonly mission;
  readonly mix: number;
  readonly drawNext: () => number;
  get custom() {
    return this.mix !== originalMask;
  }
  get record() {
    return this.level
      ? "skyBest" + this.level
      : this.custom
        ? "skyMixBest" + this.mix
        : "best";
  }
  constructor(
    seed: number,
    t: Copy,
    accent: string,
    readonly level = 0,
    mix = originalMask,
  ) {
    super(seed, t, accent);
    this.mix = !level && validMix(mix) ? mix : originalMask;
    this.drawNext = createDraw(this.mix, (n) => this.pick(n));
    this.mission = level ? district(level, seed) : undefined;
    if (this.mission) this.beginBand();
    else if (this.custom) {
      this.spawn(this.drawNext());
      this.falling = false; // Like Classic, wait for the first move.
    } else this.next = this.drawNext();
  }
  get piece() {
    return turns[this.id][this.angle];
  }
  get color() {
    return this.placed || this.level || this.custom ? pieceColor(this.id) : 1;
  }
  get speed() {
    return this.mission?.interval ?? Math.max(0.15, 0.84 - this.lines * 0.026);
  }
  get grade() {
    return this.helped ? 1 : this.undone ? 2 : 3;
  }
  get band() {
    return this.mission?.waves[this.wave];
  }
  get remaining() {
    return this.band ? this.band.path.length - this.index : 0;
  }
  get route() {
    return this.mission?.waves.flatMap((w) => w.path) ?? [];
  }
  get suggestion() {
    const route = this.route;
    // Equivalent orientations of a bar or square share the same footprint.
    return this.log.every((m, i) => {
      const a = route[i];
      return (
        m.x === a.x &&
        turns[m.id][m.angle].every(([x, y]) =>
          turns[m.id][a.angle].some(([u, v]) => x === u && y === v),
        )
      );
    })
      ? route[this.log.length]
      : undefined;
  }
  beginBand() {
    const w = this.band!;
    this.grid.cells = w.cells.slice();
    this.index = 0;
    this.spawn(w.path[0].id);
  }
  spawn(id: number) {
    this.id = id;
    this.y = 0;
    this.angle = 0;
    this.x = Math.floor((width - span(this.piece)) / 2);
    this.wait = 0;
    this.falling = !this.level;
    this.next = this.level
      ? (this.band!.path[this.index + 1]?.id ?? -1)
      : this.drawNext();
    if (!this.grid.fits(this.piece, this.x, 0)) this.end();
  }
  bottom() {
    let y = this.y;
    while (this.grid.fits(this.piece, this.x, y + 1)) y++;
    return y;
  }
  move(d: number) {
    if (this.grid.fits(this.piece, this.x + d, this.y)) this.x += d;
  }
  turn() {
    const angle = (this.angle + 1) % 4;
    for (const offset of [0, 1, -1, 2, -2]) {
      if (!this.grid.fits(turns[this.id][angle], this.x + offset, this.y))
        continue;
      this.angle = angle;
      this.x += offset;
      return;
    }
  }
  land() {
    const { id, x, y, angle } = this;
    const at = this.piece.map(([u, v]) => (y + v) * width + x + u);
    this.grid.stamp(this.piece, x, y, this.color);
    const rows: number[] = [];
    for (let i = 0; i < height; i++)
      if (this.grid.cells.slice(i * width, (i + 1) * width).every(Boolean))
        rows.push(i);
    const n = this.grid.clear(true);
    this.lines += n;
    this.chain = n ? this.chain + 1 : 0;
    this.peak = Math.max(this.chain, this.peak);
    this.placed++;
    this.impact = { at, rows, points: 5 + 100 * n * n, wave: false };
    this.score += this.impact.points;
    if (!this.mission) {
      this.spawn(this.next);
      return;
    }
    this.log.push({ id, x, angle });
    this.index++;
    if (this.next >= 0) {
      this.spawn(this.next);
      return;
    }
    if (this.grid.cells.some(Boolean)) {
      this.end();
      return;
    }
    if (this.wave + 1 === this.mission.waves.length) {
      this.end(true);
      return;
    }
    this.wave++;
    this.impact.wave = true;
    this.beginBand();
  }
  fall() {
    if (this.grid.fits(this.piece, this.x, this.y + 1)) this.y++;
    else this.land();
    this.wait = 0;
  }
  key(a: string) {
    if (this.over) return;
    this.active = this.falling = true;
    if (a === "up" || a === "secondary") this.turn();
    if (a === "left" || a === "right") {
      this.move(a === "left" ? -1 : 1);
      this.repeat = 0.19;
    }
    if (a === "down") this.fall();
    if (a === "boost" || a === "ok") {
      this.y = this.bottom();
      this.land();
    }
  }
  step(dt: number, h: number, v: number) {
    if (!this.falling || this.over) return;
    if (h && (this.repeat -= dt) <= 0) {
      this.move(h);
      this.repeat = 0.095;
    }
    if ((this.wait += dt) > (v > 0 ? 0.055 : this.speed)) this.fall();
  }
  undo() {
    if (!this.level || !this.log.length) return this;
    const prev = new Play(this.seed, this.t, this.accent, this.level);
    for (const m of this.log.slice(0, -1)) prev.apply(m);
    prev.impact = undefined;
    prev.helped = this.helped;
    prev.undone = true;
    return prev;
  }
  apply(m: Fit) {
    if (
      this.over ||
      m.id !== this.id ||
      !Number.isInteger(m.angle) ||
      m.angle < 0 ||
      m.angle > 3 ||
      !Number.isInteger(m.x) ||
      !this.grid.fits(turns[m.id][m.angle], m.x, 0)
    )
      return false;
    this.angle = m.angle;
    this.x = m.x;
    this.key("boost");
    return true;
  }
  paint() {} // DOM renderer owns drawing.
  snapshot() {
    const {
      seed,
      id,
      level,
      x,
      y,
      angle,
      next,
      lines,
      score,
      placed,
      chain,
      peak,
      active,
      falling,
      log,
      undone,
      helped,
      wave,
      index,
    } = this;
    return {
      version: 1,
      ...(this.custom ? { mix: this.mix } : {}),
      seed,
      id,
      level,
      x,
      y,
      angle,
      next,
      lines,
      score,
      placed,
      chain,
      peak,
      active,
      falling,
      log,
      undone,
      helped,
      wave,
      index,
      cells: this.grid.cells,
    };
  }
}
export function restore(
  raw: string | null,
  level: number,
  seed: number,
  t: Copy,
  locked = false,
  selection = originalMask,
) {
  const mix =
    !level && !locked && validMix(selection) ? selection : originalMask;
  const fresh = () => new Play(seed, t, "", level, mix);
  if (!raw) return fresh();
  try {
    const s = JSON.parse(raw);
    if (
      s.version !== 1 ||
      s.level !== level ||
      (s.mix ?? originalMask) !== mix ||
      !Number.isSafeInteger(s.seed) ||
      ((level || locked) && s.seed !== seed)
    )
      return fresh();
    const r = new Play(s.seed, t, "", level, mix);
    if (level) {
      if (!Array.isArray(s.log) || s.log.length > r.route.length)
        return fresh();
      for (const move of s.log) if (!r.apply(move) || r.over) return fresh();
      if (r.grid.cells.join() !== s.cells.join()) return fresh();
      r.impact = undefined;
      r.helped = s.helped === true;
      r.undone = s.undone === true;
    } else {
      if (
        !Array.isArray(s.cells) ||
        s.cells.length !== width * height ||
        !s.cells.every((k: number) => Number.isInteger(k) && k >= 0 && k <= 7)
      )
        return fresh();
      for (const k of ["score", "lines", "chain", "peak", "placed"] as const) {
        if (!Number.isSafeInteger(s[k]) || s[k] < 0) return fresh();
        r[k] = s[k];
      }
      if (r.placed > 100000) return fresh();
      r.grid.cells = s.cells;
      for (let j = 0; j < r.placed; j++) {
        r.id = r.next;
        r.next = r.drawNext();
      }
    }
    if (
      s.id !== r.id ||
      s.next !== r.next ||
      ![s.x, s.y, s.angle].every(Number.isInteger) ||
      !r.grid.fits(turns[r.id][s.angle], s.x, s.y)
    )
      return fresh();
    r.angle = s.angle;
    r.x = s.x;
    r.y = s.y;
    r.active = !!s.active;
    r.falling = !!s.falling;
    return r;
  } catch {
    return fresh();
  }
}
