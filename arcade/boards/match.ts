import { moveLabel } from "./labels";
import type { Rules, State } from "../classics/table";
import type { Copy } from "../kit/core";
import {
  sideIndex,
  store,
  read,
  saveKey,
  settings,
  catalog,
  legacyKey,
  type Options,
} from "./config";
import { fen, fromFen, san } from "./chess/notation";
import type { S } from "../classics/rules/chess";

export type Position = State & { b: number[]; [key: string]: any };
export type Rule = Rules<any>;
export type Entry = {
  seed: number;
  options: Options;
  side: number;
  turns: number[][];
  times: number[][];
  remaining: number[];
  seconds: number;
  dailyDay?: number;
  origin?: string;
  classic?: boolean;
  usedHint?: boolean;
  undoCount?: number;
  round?: number;
  score?: number[];
};
export type Report = Entry & { victor: number; date: number; reason: string };
export type Line = {
  who: number;
  text: string;
  taps: number[];
  state: Position;
};
export function initialData(
  o: Options,
  seed: number,
  side = o.side || (crypto.getRandomValues(new Uint32Array(1))[0] % 2 ? 1 : -1),
): Entry {
  const time = o.mode === "study" ? 0 : o.minutes * 60000;
  return {
    seed,
    options: o,
    side,
    turns: [],
    remaining: [time, time],
    times: [],
    seconds: 0,
  };
}
export function record(id: string, data: Report) {
  const key = saveKey(id) + ".log";
  const history = matches(id);
  for (const limit of [60, 20, 5])
    if (store(key, [data, ...history].slice(0, limit))) return true;
  return false;
}
export function matches(id: string) {
  const list = read<Report[]>(saveKey(id) + ".log", []);
  return Array.isArray(list)
    ? list
        .filter(
          (item) =>
            item &&
            item.options &&
            Array.isArray(item.turns) &&
            Number.isFinite(item.seconds) &&
            Number.isFinite(item.date) &&
            [-1, 0, 1].includes(item.victor),
        )
        .map((m) => ({ ...m, options: settings(catalog[id], m.options) }))
    : [];
}
export function load(id: string, key = saveKey(id)) {
  const raw = read<Entry | null>(key, null);
  if (
    !raw ||
    !Array.isArray(raw.turns) ||
    raw.turns.length > 2000 ||
    !Number.isSafeInteger(raw.seed) ||
    ![-1, 1].includes(raw.side)
  )
    return;
  const o = settings(catalog[id], raw.options);
  const valid = (v: number[]) =>
    Array.isArray(v) &&
    v.length === 2 &&
    v.every((t) => Number.isFinite(t) && t >= 0 && t < 2e8);
  if (
    !valid(raw.remaining) ||
    !Array.isArray(raw.times) ||
    !raw.times.every(valid) ||
    !Number.isFinite(raw.seconds)
  )
    return;
  if (raw.score && !valid(raw.score)) return;
  return { ...raw, options: o };
}
export class Match {
  position: Position;
  lines: Line[] = [];
  pending: number[] = [];
  readonly start: Position;
  elapsedAt = 0;
  running = false;
  constructor(
    public id: string,
    public rules: Rule,
    public data: Entry,
    public t: Copy,
    init: (seed: number) => Position = rules.init,
  ) {
    this.start =
      id === "chess" && data.origin ? fromFen(data.origin) : init(data.seed);
    this.position = this.start;
    this.rebuild();
  }
  get clocks() {
    return this.data.options.mode !== "study" && this.data.options.minutes > 0;
  }
  get ai() {
    return (
      this.data.options.mode === "cpu" && this.position.turn !== this.data.side
    );
  }
  get state() {
    return this.lines.at(-1)?.state ?? this.start;
  }
  resetSelection() {
    this.position = this.state;
    this.pending = [];
  }
  // Only committed taps are saved. During a selection the previous frame stays immutable.
  tap(i: number, restore = false) {
    if (!Number.isInteger(i) || i < 0 || i > 10000 || this.position.end)
      return -1;
    const next = structuredClone(this.position);
    const result = this.rules.play(next, i, this.t);
    if (result < 0) return -1;
    this.pending.push(i);
    if (result === 0) {
      this.position = next;
      if (next.pick < 0 && this.pending.length > 120) this.resetSelection();
      return 0;
    }
    const prev = this.state;
    const taps =
      this.id === "chess"
        ? [...next.last, ...(this.position.promote >= 0 ? [i] : [])]
        : this.pending;
    const text =
      this.id === "chess"
        ? san(prev as S, taps)
        : moveLabel(this.id, taps.slice(-3), this.t);
    next.steps = prev.steps + 1;
    this.lines.push({ state: next, who: prev.turn, text, taps });
    this.position = next;
    this.pending = [];
    if (!restore) {
      this.data.turns.push(taps);
      if (this.clocks && prev.turn !== next.turn)
        this.data.remaining[sideIndex(prev.turn)] +=
          this.data.options.extra * 1000;
      this.data.times.push([...this.data.remaining]);
    }
    return 1;
  }
  rebuild() {
    this.position = this.start;
    this.lines = [];
    this.pending = [];
    for (const seq of this.data.turns) {
      if (!Array.isArray(seq) || !seq.length || seq.length > 512)
        throw Error("Invalid turn");
      for (const [j, v] of seq.entries())
        if (this.tap(v, true) !== Number(j === seq.length - 1))
          throw Error("Invalid move");
    }
  }
  legacy() {
    const old = read<{ seed: number; log: number[] } | null>(
      legacyKey(this.id),
      null,
    );
    if (
      !old ||
      !Number.isSafeInteger(old.seed) ||
      !Array.isArray(old.log) ||
      old.log.length > 8000 ||
      !old.log.length
    )
      return;
    const data = initialData(
      settings(catalog[this.id], { mode: "local" }),
      old.seed,
    );
    data.classic = true;
    const m = new Match(this.id, this.rules, data, this.t);
    for (const i of old.log) if (m.tap(i) < 0 || m.position.end) return;
    return m.lines.length ? data : undefined;
  }
  tick(now = performance.now()) {
    if (!this.running) return false;
    const delta = Math.max(0, now - this.elapsedAt);
    this.elapsedAt = now;
    this.data.seconds += delta / 1000;
    if (!this.clocks) return false;
    const seat = sideIndex(this.position.turn);
    this.data.remaining[seat] = Math.max(0, this.data.remaining[seat] - delta);
    return !this.data.remaining[seat];
  }
  play() {
    this.elapsedAt = performance.now();
    this.running = true;
  }
  stop() {
    this.running = false;
  }
  rewind(count: number) {
    this.lines.length = count;
    this.resetSelection();
    this.data.turns.length = this.data.times.length = count;
    const time = this.data.options.minutes * 60000;
    this.data.remaining = this.data.times[count - 1]?.slice() ?? [time, time];
  }
  fork(index: number) {
    const data = initialData(
      { ...this.data.options, mode: "study" },
      this.data.seed,
      this.data.side,
    );
    data.origin = fen((this.lines[index - 1]?.state ?? this.start) as S);
    return data;
  }
}
