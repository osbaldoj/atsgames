import { gardens, type Layout } from "./layouts";
export type Pair = [number, number];
export type Face = number;
export type Save = {
  seed: number;
  layout: number;
  tiles: Face[];
  solution: Pair[];
  penalty: number;
  elapsed: number;
  history: [number, number, number][];
};
export type Mode = "relax" | "daily" | "timed";
export const empty = -1;
export const timeBudget = (n: number) => 30 + n * 3;
export const dayKey = (t: number) => Math.floor(t / 86400000);
export const daily = (t: number) => ({
  seed: dayKey(t),
  layout: dayKey(t) % gardens.length,
});
function random(seed: number) {
  let v = seed >>> 0;
  return (n: number) => {
    v = (Math.imul(v, 1664525) + 1013904223) >>> 0;
    return Math.floor((v / 4294967296) * n);
  };
}
function shuffle<T>(a: T[], pick: (n: number) => number) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = pick(i + 1);
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function free(layout: Layout, tiles: Face[], i: number) {
  const s = layout.slots[i];
  const open = (n: number) => n < 0 || tiles[n] === empty;
  return Boolean(
    s && tiles[i] >= 0 && open(s.above) && (open(s.left) || open(s.right)),
  );
}
function exposed(layout: Layout, tiles: Face[]) {
  const result: number[] = [];
  for (let i = 0; i < tiles.length; i++)
    if (free(layout, tiles, i)) result.push(i);
  return result;
}
// Preselect a legal removal path, then lay matching symbols on it. The final
// symmetric pass is guaranteed on a fresh board even for three-storey stacks.
function removal(
  layout: Layout,
  initial: Face[],
  pick: (n: number) => number,
  symmetric = false,
) {
  const left = initial.slice(),
    path: Pair[] = [];
  let remaining = left.filter((i) => i !== empty).length;
  while (remaining) {
    const options = exposed(layout, left);
    if (options.length < 2) return null;
    const a = options.splice(pick(options.length), 1)[0];
    const b = symmetric
      ? layout.slots[a].mirror
      : options[pick(options.length)];
    if (!options.includes(b)) return null;
    path.push([a, b]);
    left[a] = left[b] = empty;
    remaining -= 2;
  }
  return path;
}
function deal(layout: Layout, seed: number, faces: Face[], shape?: Face[]) {
  const pick = random(seed),
    whole = layout.slots.map(() => 0);
  let path = null;
  for (let i = 0; i < 12 && !path; i++)
    path = removal(layout, shape ?? whole, pick);
  // A player can leave two stacked tiles with no valid removal order.
  // Rebuild just the remaining pairs from the base of a certified board.
  if (!path) path = removal(layout, whole, pick, true)!.slice(-faces.length);
  const tiles = whole.fill(empty);
  shuffle(faces, pick);
  path.forEach(([a, b], i) => (tiles[a] = tiles[b] = faces[i]));
  return { tiles, solution: path };
}
export class Board {
  readonly garden: Layout;
  state: Save;
  private previous?: Save;
  constructor(layout: number, seed: number, faceCount: number) {
    this.garden = gardens[layout];
    const pick = random(seed ^ 0x987abc);
    const symbols = shuffle(
      Array.from({ length: faceCount }, (_, i) => i),
      pick,
    );
    const pairCount = this.garden.slots.length / 2;
    const types = Math.min(faceCount, Math.ceil(pairCount * 0.75));
    const pairs = Array.from(
      { length: pairCount },
      (_, i) => symbols[i % types],
    );
    this.state = {
      layout,
      seed,
      ...deal(this.garden, seed, pairs),
      penalty: 0,
      elapsed: 0,
      history: [],
    };
  }
  get remaining() {
    return this.state.tiles.filter((v) => v !== empty).length;
  }
  get score() {
    return Math.max(
      this.remaining ? 0 : 1,
      (this.garden.slots.length - this.remaining) * 50 - this.state.penalty,
    );
  }
  get available() {
    return exposed(this.garden, this.state.tiles);
  }
  canSelect(i: number) {
    return free(this.garden, this.state.tiles, i);
  }
  legal(a: number, b: number) {
    return (
      a !== b &&
      this.canSelect(a) &&
      this.canSelect(b) &&
      this.state.tiles[a] === this.state.tiles[b]
    );
  }
  find(): Pair | undefined {
    const certified = this.state.solution.find(([a, b]) => this.legal(a, b));
    if (certified) return certified;
    const seen = new Map<number, number>();
    for (const i of this.available) {
      const f = this.state.tiles[i];
      if (seen.has(f)) return [seen.get(f)!, i];
      seen.set(f, i);
    }
  }
  hint() {
    const pair = this.find();
    if (pair) this.state.penalty += 25;
    return pair;
  }
  take(a: number, b: number) {
    if (!this.legal(a, b)) return false;
    const s = this.state;
    s.history.push([a, b, s.tiles[a]]);
    s.tiles[a] = s.tiles[b] = empty;
    return true;
  }
  // Validate every saved pair against the current geometry before resuming.
  restore(raw: Save, faceCount: number) {
    try {
      const n = this.garden.slots.length;
      if (
        raw.layout !== this.state.layout ||
        raw.seed !== this.state.seed ||
        !Number.isFinite(raw.elapsed) ||
        raw.elapsed < 0 ||
        !Number.isSafeInteger(raw.penalty) ||
        raw.penalty < 0 ||
        !Array.isArray(raw.tiles) ||
        raw.tiles.length !== n ||
        !Array.isArray(raw.solution) ||
        raw.solution.length > n / 2 ||
        !Array.isArray(raw.history) ||
        raw.history.length > n / 2
      )
        return false;
      const valid = (v: number) =>
        Number.isInteger(v) && v >= 0 && v < faceCount;
      const slots = raw.tiles.slice();
      if (!slots.some(valid) || slots.some((v) => v !== empty && !valid(v)))
        return false;
      for (const [a, b, f] of raw.history.slice().reverse()) {
        if (
          !Number.isInteger(a) ||
          !Number.isInteger(b) ||
          !valid(f) ||
          a === b ||
          slots[a] !== empty ||
          slots[b] !== empty
        )
          return false;
        slots[a] = slots[b] = f;
        if (!free(this.garden, slots, a) || !free(this.garden, slots, b))
          return false;
      }
      if (
        slots.some(
          (v, i) => v === empty && slots[this.garden.slots[i].above] >= 0,
        )
      )
        return false;
      for (const [a, b] of raw.solution) {
        if (
          !Number.isInteger(a) ||
          !Number.isInteger(b) ||
          a === b ||
          slots[a] !== slots[b] ||
          !free(this.garden, slots, a) ||
          !free(this.garden, slots, b)
        )
          return false;
        slots[a] = slots[b] = empty;
      }
      if (slots.some((v) => v !== empty)) return false;
      this.state = raw;
      this.previous = undefined;
      return true;
    } catch {
      return false;
    }
  }
  undo() {
    const s = this.state;
    const pair = s.history.pop();
    if (pair) {
      const [a, b, f] = pair;
      s.tiles[a] = s.tiles[b] = f;
      return true;
    }
    if (!this.previous) return false;
    const { elapsed, penalty } = s;
    this.state = { ...this.previous, elapsed, penalty };
    this.previous = undefined;
    return true;
  }

  get canUndo() {
    return Boolean(this.state.history.length || this.previous);
  }
  mix() {
    if (!this.remaining) return;
    const s = this.state;
    this.previous = s;

    const faces = s.tiles
      .filter((x) => x !== empty)
      .sort((a, b) => a - b)
      .filter((_, i) => i % 2 === 0);
    this.state = {
      ...s,
      ...deal(this.garden, s.seed + s.penalty + 1, faces, s.tiles),
      history: [],
      penalty: s.penalty + 50,
    };
  }
}
