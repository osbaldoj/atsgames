import escapes from "./escape.json";
import { dirs, dx, dy, random } from "../quick/model";
import type { Copy } from "../kit/core";

export const N = 9,
  cells = N * N,
  duration = 3;
export const chapterSize = 8;
const chapters = [
  { loops: 13, gems: 5, rhythms: [2], portal: false },
  { loops: 10, gems: 7, rhythms: [3], portal: true },
  { loops: 11, gems: 8, rhythms: [3, 2], portal: true },
];
export const stages = chapters.length * chapterSize,
  daily = stages + 1,
  shuffle = daily + 1;
// Keep 1..24, daily and shuffle stable for saves and shared 2.0 challenges.
export const firstEscape = shuffle + 1,
  lastEscape = shuffle + escapes.length;
export const escapeLevel = (id: number) =>
  id >= firstEscape && id <= lastEscape;
export const numberOf = (id: number) => (escapeLevel(id) ? id - shuffle : id);
export const hasNext = (id: number) =>
  escapeLevel(id) ? id < lastEscape : id >= 1 && id < stages;
export const column = (p: number) => p % N,
  row = (p: number) => Math.floor(p / N);
export const offset = (p: number, d: number) => p + dx[d] + dy[d] * N;
const indices = Array.from({ length: cells }, (_, i) => i);
export function chapter(level: number, seed: number) {
  level = numberOf(level);
  return level > stages
    ? seed % chapters.length
    : Math.max(0, Math.floor((level - 1) / chapterSize));
}
function routes(walls: Set<number>) {
  const edges = indices.map((p) =>
    dirs
      .map((_, d) => offset(p, d))
      .filter(
        (n) =>
          n >= 0 &&
          n < cells &&
          Math.abs(column(n) - column(p)) <= 1 &&
          !walls.has(n),
      ),
  );
  // A tree rooted at each possible target. Tie order is the classic R,D,L,U.
  const next = indices.map((target) => {
    const q = [target],
      parent = new Int8Array(cells).fill(-1);
    parent[target] = target;
    for (const p of q)
      for (const n of edges[p])
        if (parent[n] === -1) {
          parent[n] = p;
          q.push(n);
        }
    return parent;
  });
  return { walls, edges, next };
}
function carve(rng: () => number, loops: number) {
  const walls = new Set(indices),
    sets = indices.slice(),
    links: number[][] = [];
  for (let p of indices)
    if (!(column(p) % 2 || row(p) % 2)) {
      walls.delete(p);
      for (const step of [1, N])
        if (step === 1 ? column(p) < N - 1 : row(p) < N - 1)
          links.push([p, p + step, p + 2 * step]);
    }
  while (links.length) {
    const [a, mid, b] = links.splice(Math.floor(rng() * links.length), 1)[0];
    if (sets[a] !== sets[b]) {
      const group = sets[b];
      for (const i of indices) if (sets[i] === group) sets[i] = sets[a];
    } else if (loops <= 0) continue;
    else loops--;
    walls.delete(mid);
  }
  return routes(walls);
}
function classic() {
  return {
    ...routes(
      new Set([
        10, 12, 14, 16, 20, 21, 25, 28, 31, 33, 37, 38, 42, 43, 47, 49, 52, 55,
        59, 60, 64, 66, 68, 70,
      ]),
    ),
    rhythms: [3],
    gates: [] as number[],
    crystals: [2, 8, 18, 24, 40, 56, 72, 78],
    path: "RRLLDDDDDDDDRRRRRRLLLLUURUURRUURUURR"
      .split("")
      .map((x) => "RDLU".indexOf(x)),
  };
}
type Maze = ReturnType<typeof classic> & { mission?: (typeof escapes)[number] };
type Position = { at: number; hunters: number[]; turns: number; ice: number };
function initial(m: Maze): Position {
  return {
    at: 0,
    hunters: m.mission?.spawns ?? [cells - 1, N - 1].slice(0, m.rhythms.length),
    turns: 0,
    ice: 0,
  };
}
export function awake(m: Maze, p: Position, i: number) {
  return !p.ice && (p.turns + 1) % m.rhythms[i] !== 0;
}
function move(m: Maze, p: Position, d: number, last = -1) {
  const entry = offset(p.at, d);
  if (!m.edges[p.at].includes(entry)) return;
  const gate = m.gates.indexOf(entry),
    at = gate < 0 ? entry : m.gates[1 - gate];
  const contact = p.hunters.includes(entry) || p.hunters.includes(at);
  const win = !contact && at === last;
  const hunters = p.hunters.map((h, i) =>
    contact || win || !awake(m, p, i) ? h : m.next[at][h],
  );
  return {
    at,
    entry,
    hunters,
    turns: p.turns + 1,
    ice: Math.max(0, p.ice - 1),
    caught: contact || hunters.includes(at),
    win,
  };
}
// Place crystals along a verified walk. Generation never needs a player hint,
// a retry roll during play or a different set of hunter rules.
function build(seed: number, level: number): Maze {
  if (level === 0) return classic();
  if (escapeLevel(level)) {
    const mission = escapes[level - firstEscape];
    const { walls, rhythms, crystals, gates } = mission;
    return {
      ...routes(new Set(walls)),
      rhythms,
      crystals,
      gates,
      path: [],
      mission,
    };
  }
  const world = chapter(level, seed),
    config = chapters[world],
    rank = level <= stages ? (level - 1) % chapterSize : 4;
  const rng = random(Math.imul(seed ^ 0x2762ab, 0x45d9f3b));
  const count = config.gems + Math.floor(rank / 4);
  for (let attempt = 0; attempt < 32; attempt++) {
    const lanes = carve(rng, config.loops - Math.floor(rank / 3));
    if (level === 1 && lanes.edges[0].length !== 2) continue;
    const gates = config.portal
      ? [2 + 2 * Math.floor(rng() * 3), cells - 3 - 2 * Math.floor(rng() * 3)]
      : [];
    const m: Maze = {
      ...lanes,
      rhythms: config.rhythms,
      gates,
      crystals: [],
      path: [],
    };
    let p = initial(m),
      gap = level === 1 ? 2 : 3;
    const spawns = p.hunters;
    const visits = new Uint8Array(cells);
    visits[0]++;
    while (m.path.length < 64) {
      const options = [];
      for (let d = 0; d < dirs.length; d++) {
        const next = move(m, p, d);
        if (!next || next.caught) continue;
        const fresh = visits[next.at] === 0;
        options.push({
          next,
          d,
          weight: rng() - (fresh ? 0 : visits[next.at] * 0.82),
        });
      }
      if (!options.length) break;
      const { next, d } = options.sort((a, b) => b.weight - a.weight)[0];
      p = next;
      m.path.push(d);
      if (
        --gap <= 0 &&
        !visits[p.at] &&
        !gates.includes(p.at) &&
        !spawns.includes(p.at)
      ) {
        m.crystals.push(p.at);
        if (m.crystals.length === count) return m;
        gap = 3 + Math.floor(rng() * (rank < 3 ? 2 : 4));
      }
      visits[p.at]++;
    }
  }
  return classic();
}
export class Play {
  readonly board: Maze;
  readonly gems: Set<number>;
  pos: Position;
  readonly fallen = new Set<number>();
  unlocked = false;
  expired = false;
  spent = false;
  won = false;
  over = false;
  score = 0;
  constructor(
    readonly seed: number,
    _t: Copy,
    _accent: string,
    readonly level = 0,
  ) {
    this.board = build(seed, level);
    this.gems = new Set(this.board.crystals);
    this.pos = initial(this.board);
    this.unlocked = (this.board.mission?.key ?? -1) < 0;
  }
  // The arcade replay driver also sends idle ticks between key presses.
  // Only a legal move advances the chase, irrespective of time or stick drift.
  time = 0;
  get active() {
    return !this.over && this.pos.turns > 0;
  }
  step(_dt: number, _horizontal: number, _vertical: number) {}
  get par() {
    return this.board.mission?.par ?? this.board.path.length;
  }
  get stepLimit() {
    return this.par + (this.board.mission?.grace ?? 0);
  }
  get left() {
    return this.stepLimit - this.pos.turns;
  }
  get ready() {
    return this.unlocked && !this.gems.size;
  }
  obstruction(d: number) {
    const target = offset(this.pos.at, d);
    if (!this.board.edges[this.pos.at].includes(target)) return "blocked";
    if (this.fallen.has(target)) return "broken";
    if (!this.unlocked && this.board.mission?.locks.includes(target))
      return "locked";
  }
  get stars() {
    return this.won
      ? 1 + Number(this.pos.turns <= this.par) + Number(!this.spent)
      : 0;
  }
  preview(d: number) {
    if (this.obstruction(d)) return;
    const m = this.board.mission;
    if (m) return move(this.board, this.pos, d, this.ready ? m.exit : -1);
    return move(
      this.board,
      this.pos,
      d,
      this.gems.size === 1 ? this.gems.values().next().value : -1,
    );
  }
  key(a: string) {
    if (this.over) return;
    if (a === "boost" && !this.spent) {
      this.spent = true;
      this.pos = { ...this.pos, ice: duration };
      return "freeze";
    }
    const d = dirs.indexOf(a);
    if (d < 0) return;
    const step = this.preview(d);
    if (!step) return this.obstruction(d);
    const m = this.board.mission;
    const collapse = m?.bridges.includes(this.pos.at);
    if (collapse) this.fallen.add(this.pos.at);
    const opened = !this.unlocked && step.at === m?.key;
    if (opened) this.unlocked = true;
    this.pos = step;
    this.won = step.win;
    this.expired = !!m && !this.won && !step.caught && this.left <= 0;
    this.over = this.won || step.caught || this.expired;
    const pickup = !step.caught && this.gems.delete(step.at);
    if (pickup) this.score += 100;
    if (this.won && this.level)
      this.score +=
        Math.max(0, this.par + 10 - step.turns) * 5 + (this.spent ? 0 : 50);
    return step.caught
      ? "lost"
      : this.expired
        ? "expired"
        : this.won
          ? "won"
          : opened
            ? "unlock"
            : this.ready && pickup
              ? "exit"
              : collapse && !pickup
                ? "collapse"
                : pickup
                  ? "gem"
                  : step.at !== step.entry
                    ? "gate"
                    : "step";
  }
}
