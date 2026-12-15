// The mode id and disc count form a stable key for saves and invitations.
export const modes = [
  {
    id: 1,
    name: ["Classic", "Clásico"],
    description: [
      "Move between any two posts.",
      "Mueve los discos entre cualquier par de postes.",
    ],
    path: ["Any direction", "Cualquier dirección"],
    counts: [3, 4, 5, 6, 7],
    links: [
      [1, 2],
      [0, 2],
      [0, 1],
    ],
  },
  {
    id: 2,
    name: ["Bridge", "Puente"],
    description: [
      "Every move must pass through B. No jumps between A and C.",
      "Cada jugada debe pasar por B. No puedes saltar entre A y C.",
    ],
    path: ["A ↔ B ↔ C", "A ↔ B ↔ C"],
    counts: [2, 3, 4, 5],
    links: [[1], [0, 2], [1]],
  },
  {
    id: 3,
    name: ["One way", "Circuito"],
    description: [
      "Follow the arrows. From A go to B, from B to C, and from C back to A.",
      "Sigue las flechas. De A a B, de B a C y de C de vuelta a A.",
    ],
    path: ["A → B → C → A", "A → B → C → A"],
    counts: [2, 3, 4, 5],
    links: [[1], [2], [0]],
  },
];
export type Mode = (typeof modes)[number];
export const stages = modes.flatMap((mode) =>
  mode.counts.map((count) => ({ mode, count, id: mode.id * 10 + count })),
);
export type Stage = (typeof stages)[number];
export const standard = stages.find((s) => s.mode.id === 1 && s.count === 4)!;
export const stageById = (id?: number) =>
  stages.find((s) => s.id === id) ?? standard;
export const posts = ["A", "B", "C"];
export const goal = posts.length - 1;
export type Position = number[][];
export const opening = (stage: Stage): Position =>
  posts.map((_, i) =>
    i ? [] : Array.from({ length: stage.count }, (_, j) => stage.count - j),
  );
export function allowed(mode: Mode, pegs: Position, from: number, to: number) {
  const disc = pegs[from]?.at(-1);
  return (
    !!disc &&
    mode.links[from].includes(to) &&
    disc < (pegs[to].at(-1) ?? Infinity)
  );
}

// Each disc's post is one base-three digit. In each post the disc order is
// implicit. Breadth-first search from the goal follows reversed edges, which
// matters for one-way circuits. Cache the small distance table per challenge.
function encode(pegs: Position) {
  let code = 0;
  for (let post = 1; post < posts.length; post++)
    for (const disc of pegs[post]) code += post * 3 ** (disc - 1);
  return code;
}
export function decode(count: number, code: number) {
  const pegs: Position = [[], [], []];
  for (let disc = count; disc; disc--)
    pegs[Math.floor(code / 3 ** (disc - 1)) % 3].push(disc);
  return pegs;
}
const distances = new Map<number, Int16Array>();
function search(stage: Stage) {
  const known = distances.get(stage.id);
  if (known) return known;
  const size = 3 ** stage.count;
  const queue = new Uint16Array(size),
    cost = new Int16Array(size).fill(-1);
  let head = 0,
    tail = 0;
  const target = size - 1;
  cost[target] = 0;
  queue[tail++] = target;
  const tops = new Uint8Array(posts.length);
  while (head < tail) {
    const code = queue[head++];
    tops.fill(0);
    let digits = code;
    for (let disc = 1; disc <= stage.count; disc++) {
      const p = digits % 3;
      if (!tops[p]) tops[p] = disc;
      digits = Math.floor(digits / 3);
    }
    for (let from = 0; from < posts.length; from++)
      for (const to of stage.mode.links[from]) {
        const d = tops[to];
        if (!d || (tops[from] && tops[from] < d)) continue;
        const prev = code + (from - to) * 3 ** (d - 1);
        if (cost[prev] !== -1) continue;
        cost[prev] = cost[code] + 1;
        queue[tail++] = prev;
      }
  }
  distances.set(stage.id, cost);
  return cost;
}
export function minimum(stage: Stage) {
  return search(stage)[0];
}
export function distance(stage: Stage, pegs: Position) {
  return search(stage)[encode(pegs)];
}
export function advice(stage: Stage, pegs: Position) {
  const code = encode(pegs),
    cost = search(stage);
  for (let from = 0; from < pegs.length; from++)
    for (const to of stage.mode.links[from]) {
      if (!allowed(stage.mode, pegs, from, to)) continue;
      const disc = pegs[from].at(-1)!;
      if (cost[code + (to - from) * 3 ** (disc - 1)] === cost[code] - 1)
        return { disc, from, to };
    }
}
