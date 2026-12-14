// Numeric mode IDs, the first five rulesets and the Classic PRNG are part of the save format.
export const size = 17,
  cells = size * size,
  version = 1,
  maxReplay = 32768;
export const directions = ["right", "down", "left", "up"];
export const dx = [1, 0, -1, 0],
  dy = [0, 1, 0, -1];
export const index = (x: number, y: number) => x + size * y;
const start = [143, 142, 141, 140, 139],
  first = 148;
export const portals = [52, 236];
const maze = [
  72, 73, 74, 75, 79, 80, 81, 82, 206, 207, 208, 209, 213, 214, 215, 216,
];
export const modes = [
  {
    id: "classic",
    en: "Classic",
    es: "Clásico",
    hint: [
      "Eat apples. Avoid the edges and your tail.",
      "Come manzanas. Evita los bordes y tu cola.",
    ],
  },
  {
    id: "wrap",
    en: "Wrap",
    es: "Infinito",
    hint: [
      "Cross any edge to appear opposite.",
      "Cruza un borde y sal por el opuesto.",
    ],
  },
  {
    id: "maze",
    en: "Maze",
    es: "Laberinto",
    hint: ["Thread the gaps between the rocks.", "Pasa entre las rocas."],
  },
  {
    id: "blitz",
    en: "Blitz",
    es: "Blitz",
    hint: [
      "Gather as many apples as you can in 60 s.",
      "Recoge todas las manzanas que puedas en 60 s.",
    ],
  },
  {
    id: "cosmic",
    en: "Cosmic",
    es: "Cósmico",
    hint: [
      "Violet portals lead to each other.",
      "Los dos portales violetas están conectados.",
    ],
  },
  {
    id: "grove",
    en: "Orchard",
    es: "Huerto",
    hint: [
      "Find six apples among the hedges.",
      "Busca seis manzanas entre los setos.",
    ],
  },
  {
    id: "reef",
    en: "Coral Bay",
    es: "Bahía Coral",
    hint: [
      "Catch nine apples. The sides connect.",
      "Atrapa nueve manzanas. Los lados se conectan.",
    ],
  },
] as const;
export const recordKey = (mode: number) =>
  mode === 0 ? "best" : "best_" + modes[mode].id;
export type Level = { walls: Set<number>; fruit: number[]; route: number[] };
const cycle = (v: number) => (v + size) % size;
function adjacent(p: number, d: number, mode: number) {
  const x = (p % size) + dx[d],
    y = Math.floor(p / size) + dy[d];
  if (
    (mode !== 1 && mode !== 6 && (x < 0 || x >= size)) ||
    (mode !== 1 && (y < 0 || y >= size))
  )
    return -1;
  return index(cycle(x), cycle(y));
}
// Reserve a complete playable path, including the starting tail, before placing scenery.
// The reef solution crosses the coasts. The orchard winds around staggered hedges.
const trails = [
  [
    [0, 7],
    [3, 6],
    [2, 12],
    [1, 3],
    [0, 3],
    [1, 8],
    [0, 9],
    [1, 2],
    [2, 12],
  ],
  [
    [0, 12],
    [3, 5],
    [2, 8],
    [3, 2],
    [0, 12],
    [1, 5],
    [2, 2],
    [1, 6],
    [0, 10],
    [1, 3],
    [0, 9],
  ],
];
function random(n: number) {
  return (Math.imul(1664525, n) + 1013904223) >>> 0;
}
export function level(mode: number, seed: number): Level {
  if (mode < 5)
    return { walls: new Set(mode === 2 ? maze : []), fruit: [], route: [] };
  const reef = mode === 6,
    route: number[] = [],
    path: number[] = [];
  let pos = start[0];
  for (const [dir, steps] of trails[mode - 5])
    for (let i = 0; i < steps; i++) {
      pos = adjacent(pos, dir, mode);
      route.push(dir);
      path.push(pos);
    }
  const reserved = new Set([
    ...start,
    ...path,
    start[0] - size,
    start[0] + size,
  ]);
  const fruit = [first],
    goal = reef ? 9 : 6;
  const pick = (limit: number) =>
    Math.floor(((seed = random(seed)) / 4294967296) * limit);
  for (let n = 1; n < goal; n++) {
    const span = Math.floor((path.length - 9) / (goal - 1));
    fruit.push(path[8 + (n - 1) * span + pick(span)]);
  }
  // Keep every open tile reachable and exclude forced dead ends.
  function safe(walls: Set<number>) {
    const seen = new Set([start[0]]);
    for (const p of seen) {
      let exits = 0;
      for (let d = 0; d < 4; d++) {
        const cell = adjacent(p, d, mode);
        if (cell < 0 || walls.has(cell)) continue;
        exits++;
        seen.add(cell);
      }
      if (exits < 2) return false;
    }
    return seen.size + walls.size === cells;
  }
  const walls = new Set<number>();
  const shapes = reef
    ? [
        [0, 1, size, size + 1],
        [0, size, 1],
        [0, 1, size + 1],
      ]
    : [
        [0, 1, 2, 3],
        [0, size, 2 * size, 3 * size],
      ];
  const count = reef ? 9 : 7;
  for (let i = 0, placed = 0; i < 90 && placed < count; i++) {
    const shape = shapes[pick(shapes.length)],
      origin = index(1 + pick(reef ? 14 : 12), 1 + pick(reef ? 14 : 12));
    const group = shape.map((v) => v + origin);
    if (group.some((v) => reserved.has(v) || walls.has(v))) continue;
    for (const v of group) walls.add(v);
    if (safe(walls)) placed++;
    else for (const v of group) walls.delete(v);
  }
  // A reserved corridor is always viable, even if every candidate was rejected.
  if (!walls.size) {
    const fallback = index(8, 10);
    if (!reserved.has(fallback)) walls.add(fallback);
  }
  return {
    walls,
    fruit,
    route: route.slice(0, path.lastIndexOf(fruit.at(-1)!) + 1),
  };
}
export type Cause = "edge" | "rock" | "tail" | "time" | "clear" | "";
export class Play {
  seed: number;
  roll: number;
  board: Level;
  body = start.slice();
  food = first;
  dir = 0;
  queue: number[] = [];
  score = 0;
  mode = 0;
  timer = 0;
  period = 0;
  time = 0;
  active = false;
  over = false;
  won = false;
  cause: Cause = "";
  crash = -1;
  locked = false;
  moves = "";
  steps = 0;
  previous: number[] = [];
  constructor(seed: number, mode = 0) {
    this.seed = this.roll = seed >>> 0;
    this.mode = mode;
    this.board = level(mode, this.seed);
  }
  select(mode: number) {
    if (this.active || this.locked || !modes[mode]) return;
    this.mode = mode;
    this.board = level(mode, this.seed);
  }
  key(action: string) {
    if (this.over) return;
    if (action === "secondary")
      return this.select((this.mode + 1) % modes.length);
    const d = directions.indexOf(action),
      last = this.queue.at(-1) ?? this.dir;
    if (
      (d < 0 && action !== "boost" && action !== "ok") ||
      d === (last + 2) % 4
    )
      return;
    this.active = true;
    if (d >= 0 && d !== last && this.queue.length < 2) this.queue.push(d);
  }
  end(cause: Cause, p = -1) {
    this.over = true;
    this.cause = cause;
    this.crash = p;
    this.won = cause === "time" || cause === "clear";
  }
  step(dt: number) {
    if (!this.active || this.over) return;
    if (this.mode === 3 && this.time >= 60 - 1e-8) {
      this.end("time");
      return;
    }
    this.timer -= dt;
    if (this.timer > 0) return;
    this.move(this.queue.shift() ?? this.dir);
  }
  move(d: number) {
    this.period = Math.max(
      0.081,
      (this.mode === 3 ? 0.146 : 0.207) - this.score * 0.00028,
    );
    this.timer += this.period;
    this.steps++;
    if (this.steps <= maxReplay) this.moves += d;
    this.dir = d;
    let p = adjacent(this.body[0], d, this.mode);
    if (p < 0) return this.end("edge");
    if (this.mode === 4 && portals.includes(p))
      p = portals[1 - portals.indexOf(p)];
    const eats = p === this.food;
    if (this.board.walls.has(p)) return this.end("rock", p);
    const hit = this.body.indexOf(p);
    if (hit >= 0 && (eats || hit < this.body.length - 1))
      return this.end("tail", p);
    this.previous = this.body.slice();
    if (!eats) this.body.pop();
    this.body.unshift(p);
    if (!eats) return;
    this.score += 10;
    const fruits = this.board.fruit;
    if (fruits.length) {
      const next = fruits[this.body.length - start.length];
      if (next === undefined) {
        this.score += Math.max(0, 200 - this.steps);
        return this.end("clear");
      }
      // If a future apple is under the current tail, move it to accessible open ground.
      if (!this.body.includes(next)) {
        this.food = next;
        return;
      }
    }
    const taken = new Set(this.body);
    const free: number[] = [];
    for (let i = 0; i < cells; i++)
      if (
        !taken.has(i) &&
        !this.board.walls.has(i) &&
        !(this.mode === 4 && portals.includes(i))
      )
        free.push(i);
    if (!free.length) return this.end("clear");
    this.roll = random(this.roll);
    this.food = free[Math.floor((this.roll / 4294967296) * free.length)];
  }
  snapshot() {
    return {
      body: this.body,
      food: this.food,
      mode: this.mode,
      score: this.score,
      over: this.over,
      time: this.time,
      active: this.active,
      steps: this.steps,
      cause: this.cause,
      seed: this.seed,
      walls: [...this.board.walls],
    };
  }
}
export type Replay = {
  v: number;
  mode: number;
  seed: number;
  moves: string;
  score: number;
};
export function pack(g: Play): Replay {
  return {
    v: version,
    mode: g.mode,
    seed: g.seed,
    moves: g.moves,
    score: g.score,
  };
}
// A direction per simulation step is enough to reconstruct a run. No client clock or score is trusted.
export function replay(r: Replay, finished: boolean) {
  if (
    !r ||
    r.v !== version ||
    !Number.isInteger(r.mode) ||
    !modes[r.mode] ||
    !Number.isInteger(r.seed) ||
    r.seed >>> 0 !== r.seed ||
    typeof r.moves !== "string" ||
    r.moves.length > maxReplay ||
    !/^[0-3]+$/.test(r.moves)
  )
    return;
  const g = new Play(r.seed, r.mode);
  g.active = true;
  for (const ch of r.moves) {
    const d = Number(ch);
    if (g.over || d === (g.dir + 2) % 4) return;
    if (g.mode !== 3) g.move(d);
    else {
      // Use the same fixed-step clock as the arcade, even at the last frame.
      const before = g.steps;
      g.queue.push(d);
      while (g.steps === before && !g.over) {
        g.time += 1 / 60;
        g.step(1 / 60);
      }
      if (g.steps === before) return;
    }
  }
  if (finished && !g.over && g.mode === 3) {
    const steps = g.steps;
    while (!g.over && steps === g.steps) {
      g.time += 1 / 60;
      g.step(1 / 60);
    }
    if (steps !== g.steps) return;
  }
  if (g.over !== finished || g.score !== r.score) return;
  return g;
}
