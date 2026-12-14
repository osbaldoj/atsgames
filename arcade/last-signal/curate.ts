import { writeFileSync } from "node:fs";
import { signals } from "./levels";
import { recipe } from "./campaign";
import { generate } from "./generator";
import { span, total } from "./chapters";
import { compile, simulate } from "./optics";
// Authored move targets for each chapter. Choose structurally distinct candidates
// with a verified witness that exercises every required piece of equipment.
const arcs = [
  [1, 3, 3, 4, 4, 3, 3, 4, 4, 4],
  [2, 3, 3, 4, 4, 4, 5, 5, 5, 6],
  [3, 4, 4, 5, 5, 5, 6, 6, 7, 7],
  [3, 4, 4, 4, 5, 5, 6, 6, 7, 7],
  [3, 4, 4, 5, 5, 5, 6, 6, 7, 7],
  [4, 4, 5, 5, 6, 6, 7, 7, 8, 8],
  [4, 4, 5, 5, 6, 6, 7, 7, 8, 8],
  [4, 4, 5, 5, 6, 6, 7, 7, 8, 8],
  [4, 5, 5, 6, 6, 7, 7, 8, 8, 9],
  [4, 5, 5, 6, 6, 7, 7, 8, 8, 9],
  [4, 5, 5, 6, 6, 7, 7, 8, 8, 9],
  [5, 5, 6, 6, 7, 7, 8, 8, 9, 10],
];
const chosen: number[] = [];
const shapes = new Set<string>();
for (let i = signals.length; i < total; i++) {
  const options = [];
  for (let j = 1; j <= 70; j++) {
    const seed = 1009 * (i + 1) + j;
    const p = generate(recipe(i, seed));
    if (!p) continue;
    const r = simulate(compile(p), 0);
    const shape = JSON.stringify(p.nodes.map(([a]) => a));
    if (
      !r.hit ||
      shapes.has(shape) ||
      p.parts.some((a) => a.kind !== "stop" && !r.lit.has(a.cell))
    )
      continue;
    const score =
      Math.abs(p.par - arcs[p.theme][i % span]) * 40 +
      Math.abs(p.nodes.length - p.par - 3) * 2 +
      p.solutions.length -
      r.length / 400;
    options.push({ shape, score, seed, p });
  }
  const best = options.sort((a, b) => a.score - b.score)[0];
  if (!best) throw Error("No level " + i);
  const { p, seed, shape } = best;
  shapes.add(shape);
  chosen.push(seed);
  console.log(
    i + 1,
    p.n,
    p.par,
    p.rating,
    p.nodes.length,
    p.parts.map((x) => x.kind).join(","),
  );
}
writeFileSync(
  "arcade/last-signal/campaign-seeds.json",
  JSON.stringify(chosen) + "\n",
);
