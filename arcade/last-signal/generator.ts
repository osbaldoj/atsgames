import { random } from "../quick/model";
import { signals } from "./levels";
import { span } from "./chapters";
import { controlsOf, type BoardData, type Kind, type Puzzle } from "./optics";
import { certify } from "./solver";

export const generation = 1;
export type Recipe = {
  seed: number;
  size: number;
  theme: number;
  difficulty: number;
  step: number;
};
const pick = <T>(a: T[], rng: () => number) => a[Math.floor(a.length * rng())];
const sequence = (n: number) => Array.from({ length: n }, (_, i) => i);
function shuffled(a: number[], rng: () => number) {
  for (let i = a.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [a[i], a[j]] = [a[j], a[i]];
  }
  return a;
}
export function intro(index: number) {
  const s = signals[index];
  const board: BoardData = {
    theme: 0,
    n: 5,
    nodes: s.nodes,
    parts: [],
    sources: [{ row: s.start / 5, color: 0 }],
    targets: [{ row: Math.floor(s.exit / 5), color: 0 }],
    links: [],
    initial: s.nodes.reduce((m, _, i) => (i % 3 === 1 ? m : m | (1 << i)), 0),
  };
  return certify(board, index + 1)!;
}
export const profiles = [
  [1, 2, 2, 2, 3, 3, 3, 3, 4, 4],
  [2, 3, 3, 4, 4, 4, 5, 5, 5, 6],
  [3, 4, 4, 5, 5, 5, 6, 6, 7, 7],
  [4, 4, 5, 5, 6, 6, 7, 7, 8, 8],
  [4, 5, 5, 6, 6, 7, 7, 8, 8, 9],
  [5, 5, 6, 6, 7, 7, 8, 8, 9, 10],
];
const themesByDifficulty = [
  [0, 1],
  [0, 1, 2, 3],
  [2, 3, 4, 5, 6],
  [4, 5, 6, 7, 8],
  [6, 7, 8, 9, 10],
  [8, 9, 10, 11],
];
export function procedural(
  seed: number,
  difficulty: number,
  size = 0,
  theme = -1,
  avoid = -1,
) {
  const rng = random((seed ^ 0x59a72c3) >>> 0);
  // The step must not depend on whether the caller specifies a theme.
  const step = Math.floor(rng() * span);
  const kind =
    theme < 0
      ? pick(
          themesByDifficulty[difficulty].filter((t) => t !== avoid),
          rng,
        )
      : theme;
  const spec = {
    seed,
    difficulty,
    theme: kind,
    step,
    size: size || [5, 5, 6, 6, 7, 7][difficulty],
  };
  return generate(spec) ?? generate({ ...spec, seed: 17, step: 2 }) ?? intro(2);
}
function construct(r: Recipe, rng: () => number) {
  const { theme: t, size: n, step: k, difficulty: d } = r;
  const b: BoardData = {
    n,
    theme: t,
    sources: [],
    targets: [],
    nodes: [],
    links: [],
    parts: [],
    initial: 0,
  };
  const mixed = t === 5 || t === 9 || t === 11;
  const fork =
    t === 3 ||
    (t === 5 && k % 2 === 0) ||
    (t === 11 && k % 4 === 0 && k % 3 !== 2);
  const join = mixed && !fork;
  const twin =
    !fork &&
    !join &&
    ([2, 4, 8].includes(t) ||
      (t === 6 && k >= 5) ||
      (t === 7 && k >= 4) ||
      (t === 10 && k >= 6));
  const dual = fork || join || twin;
  const portal = t === 6 || (t === 11 && k % 3 === 0);
  const gate = t === 8 || (t === 11 && k % 3 === 1);
  const energy = t === 10 || (t === 11 && k % 3 === 2);
  const colored = t === 4 || mixed || t === 7;
  const rowFlip = rng() < 0.5;
  const cut = 2 + Math.floor(rng() * (n - 3));
  const bands = dual
    ? [sequence(cut), sequence(n - cut).map((i) => i + cut)]
    : [sequence(n)];
  if (rowFlip)
    for (const band of bands)
      for (let i = 0; i < band.length; i++) band[i] = n - 1 - band[i];
  const occupied = new Set<number>();
  const at = (x: number, y: number) => x + n * y;
  function part(cell: number, kind: Kind, value = 0) {
    b.parts.push({ cell, kind, value });
    occupied.add(cell);
  }
  function mirror(cell: number, face: number) {
    b.nodes.push([cell, face]);
    occupied.add(cell);
  }
  const cross = t === 4 && k >= 2;
  const sync = t === 9;
  const junction = sync
    ? n - 2
    : fork
      ? Math.floor(rng() * (n - 3))
      : join
        ? n - 1 - Math.floor(rng() * (n - 3))
        : -1;
  const seam = portal
    ? pick(
        sequence(n).filter((x) => x !== junction),
        rng,
      )
    : -1;
  const limit = profiles[d][k];
  const target =
    t === 0 && d === 0
      ? Math.ceil(limit / 2)
      : Math.min(
          n * (dual ? 2 : 1),
          Math.ceil((limit + 1 + Math.floor(rng() * 3)) / 2),
        );
  const lanes = [0, ...(dual ? [1] : [])];
  const slots = lanes.flatMap((l) =>
    sequence(n)
      .filter(
        (x) =>
          (!cross || x >= 3) &&
          (!sync || x < n - 1) &&
          x !== junction &&
          !(x === seam && !l) &&
          !(l && (fork ? x < junction : join && x > junction)),
      )
      .map((x) => x + l * n),
  );
  const turns = shuffled(slots, rng).slice(0, target);
  // Keep room for mandatory optics even on a small custom board.
  const reserve = t === 7 ? 2 : energy || gate ? 1 : 0;
  for (const l of lanes) {
    const lane = slots.filter((x) => Math.floor(x / n) === l);
    let need =
      (l && !gate ? 0 : reserve) -
      lane.filter((x) => !turns.includes(x)).length;
    for (const x of lane)
      if (need > 0 && turns.includes(x)) {
        turns.splice(turns.indexOf(x), 1);
        need--;
      }
  }
  // Turn back across the previous column through an empty middle row.
  const dogleg =
    t > 0 && !dual && !portal && n >= 5 && k >= 3 && rng() < 0.65
      ? 1 + Math.floor(rng() * (n - 3))
      : -1;
  const paths: number[][] = [[], []],
    open: number[][] = [[], []];
  let hub = 0;
  // Weave a crossover through a clear central row, then exchange lanes.
  const top = pick(bands[0].slice(0, -1), rng),
    bottom = cross ? pick(bands[1], rng) : 0;
  const mid = top + Math.sign(bottom - top);
  for (const l of lanes) {
    const band = bands[cross ? 1 - l : l];
    let y = cross ? (l ? bottom : top) : pick(band, rng);
    const from = l && fork ? junction : 0,
      to = l && join ? junction : n - 1;
    let color = colored ? (l ? 2 : 1) : 0;
    if (!l && fork && mixed) color = 3;
    if (!l && t === 4 && k % 2) color = 2;
    if (l && t === 4 && k % 2) color = 1;
    if (!l || !fork) b.sources.push({ row: y, color });
    for (let x = from; x <= to; x++) {
      const cell = at(x, y);
      paths[l].push(cell);
      if (cross && x < 3) {
        if (l ? x !== 1 : x === 1) {
          const z = l ? (x === 0 ? mid : top) : bottom;
          mirror(cell, Number(z < y));
          mirror(at(x, z), Number(z < y));
          for (let j = y + Math.sign(z - y); ; j += Math.sign(z - y)) {
            paths[l].push(at(x, j));
            if (j === z) break;
          }
          y = z;
        }
      } else if (sync && x === n - 1) {
        const z = pick(bands[1], rng);
        part(cell, "split", rowFlip ? 3 : 1);
        mirror(at(x, z), Number(rowFlip));
        for (let j = y + Math.sign(z - y); ; j += Math.sign(z - y)) {
          paths[l].push(at(x, j));
          if (j === z) break;
        }
        b.targets.push({ row: z, color });
      } else if (x === junction) {
        if (!l) {
          hub = y;
          if (fork) {
            part(cell, mixed ? "prism" : "split", rowFlip ? 3 : 1);
            if (mixed) color = 1;
          } else {
            part(cell, t === 9 ? "sync" : "mix");
            color = 3;
          }
        } else {
          const dir = hub > y ? 1 : 3;
          mirror(cell, fork ? Number(rowFlip) : Number(dir === 3));
          for (
            let j = y + Math.sign(hub - y);
            j !== hub;
            j += Math.sign(hub - y)
          )
            paths[l].push(at(x, j));
        }
      } else if (!l && x === seam) {
        const z = pick(
          band.filter((a) => a !== y),
          rng,
        );
        part(cell, "portal", at(x, z));
        part(at(x, z), "portal", cell);
        y = z;
      } else if (x === dogleg) {
        const ys = band.filter((z) => Math.abs(z - y) >= 2);
        if (!ys.length) return;
        const end = pick(ys, rng),
          sign = Math.sign(end - y),
          mid = y + sign;
        const f = Number(sign < 0);
        paths[l].push(at(x + 1, y), at(x + 1, mid), at(x, mid));
        mirror(at(x + 1, y), f);
        mirror(at(x + 1, mid), 1 - f);
        mirror(at(x, mid), 1 - f);
        mirror(at(x, end), f);
        for (let z = mid + sign; z !== end; z += sign) paths[l].push(at(x, z));
        paths[l].push(at(x, end), at(x + 1, end));
        y = end;
        x++;
      } else if (turns.includes(x + l * n)) {
        const z = pick(
          band.filter((a) => a !== y),
          rng,
        );
        const face = Number(z < y);
        mirror(cell, face);
        mirror(at(x, z), face);
        for (let j = y + Math.sign(z - y); ; j += Math.sign(z - y)) {
          paths[l].push(at(x, j));
          if (j === z) break;
        }
        y = z;
      } else open[l].push(cell);
    }
    if (!l || !join) b.targets.push({ row: y, color });
  }
  // Allocate non-turning sockets only on actual optical paths.
  const take = (l: number, kind: Kind, value = 0) => {
    const pool = open[l].filter((i) => !occupied.has(i));
    if (!pool.length) return -1;
    const cell = pick(pool, rng);
    part(cell, kind, value);
    return cell;
  };
  if (gate) {
    const control = fork ? 1 : 0;
    if (take(control, "switch") < 0 || take(1 - control, "gate") < 0) return;
    if (fork && b.parts.find((p) => p.kind === "gate")!.cell % n < junction)
      return;
  }
  if (t === 7) {
    if (take(0, "flip") < 0) return;
    b.targets[0].color = 2;
    const cell = take(0, "filter");
    if (cell < 0) return;
    b.parts.at(-1)!.value =
      cell % n < b.parts.find((p) => p.kind === "flip")!.cell % n ? 1 : 2;
  }
  if (energy) {
    const path = paths[0],
      pool = path.slice(1, -1).filter((i) => !occupied.has(i));
    if (!pool.length || fork) return;
    const cell = pick(pool, rng),
      index = path.indexOf(cell) + 1;
    const power = Math.ceil((path.length + index) / 2);
    if (power >= path.length) return;
    b.sources[0].power = power;
    if (k % 2 === 0) part(cell, "battery", path.length - power + 1);
    else part(cell, "amp");
  }
  const free = sequence(n * n).filter(
    (i) => !paths[0].includes(i) && !paths[1].includes(i) && !occupied.has(i),
  );
  if (t > 0 && k > 2 && free.length) part(pick(free, rng), "stop");
  if ((t === 1 || t === 4 || t === 11) && k >= 3) take(0, "diode", 0);
  if (!b.nodes.length) return;
  const linked = (t === 1 && k >= 3) || (t >= 4 && k > 5) || t === 11;
  const fixed = t === 1 || (t >= 2 && k > 1);
  const candidates = shuffled(
    b.nodes.map(([i]) => i),
    rng,
  );
  if (linked && candidates.length >= 4)
    b.links.push([candidates.pop()!, candidates.pop()!]);
  const lock = fixed ? b.nodes.length - b.links.length : 0;
  let groups = b.nodes.length - b.links.length;
  while (
    groups > Math.max(2, Math.min(limit + 2, 10)) ||
    (groups === lock && groups > 2)
  ) {
    const i = candidates.pop()!;
    const j = b.nodes.findIndex(([cell]) => cell === i);
    const [[cell, face]] = b.nodes.splice(j, 1);
    part(cell, "fixed", face);
    groups--;
  }
  if (!groups) return;
  if (free.length && k >= 5 && groups < 10) {
    const pool = free.filter((i) => !occupied.has(i));
    if (pool.length) mirror(pick(pool, rng), Number(rng() > 0.5));
  }
  const controls = controlsOf(b);
  const relevant = [
    ...new Set(
      b.nodes.filter(([i]) => !free.includes(i)).map(([i]) => controls.get(i)!),
    ),
  ];
  if (relevant.length < Math.min(2, limit)) return;
  for (const bit of shuffled(relevant, rng).slice(0, limit)) b.initial |= bit;
  return b;
}
export function generate(recipe: Recipe) {
  const rng = random(
    (recipe.seed ^ Math.imul(recipe.theme + 1, 0x9e3779b1)) >>> 0,
  );
  let best: Puzzle | undefined;
  for (let trial = 0; trial < 48; trial++) {
    const board = construct(recipe, rng);
    if (!board) continue;
    const result = certify(board, recipe.seed);
    if (
      !result ||
      result.par < Math.min(2, profiles[recipe.difficulty][recipe.step])
    )
      continue;
    if (!best || result.par > best.par) best = result;
    if (result.par >= profiles[recipe.difficulty][recipe.step] - 1)
      return result;
  }
  if (best) return best;
  return undefined;
}
