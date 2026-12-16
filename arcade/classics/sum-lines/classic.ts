import { arrangements, bit, lines } from "../line-patterns";
import { range, shuffle, random } from "../table";
const n = 5,
  indices = range(n),
  cells = range(n * n),
  groups = lines(n),
  patterns = range(1 << n);
const totals = (values: number[], active: boolean[]) =>
  groups.map((line) =>
    line.reduce((acc, i) => acc + (active[i] ? values[i] : 0), 0),
  );
export function solutions(values: number[], targets: number[]) {
  const choices = groups.map((line, j) =>
    patterns.filter(
      (p) =>
        line.reduce((acc, i, k) => acc + bit(p, k) * values[i], 0) ===
        targets[j],
    ),
  );
  return arrangements(choices.slice(0, n), choices.slice(n)).length;
}
export function build(seed: number) {
  const rand = random(seed);
  const mixed = patterns.filter((p) => {
    const count = indices.reduce((s, i) => s + bit(p, i), 0);
    return count === 2 || count === 3;
  });
  for (let trial = 0; trial < 48; trial++) {
    const solution = indices.flatMap(() => {
      const p = mixed[Math.floor(rand() * mixed.length)];
      return indices.map((i) => !!bit(p, i));
    });
    if (
      groups
        .slice(n)
        .some(
          (line) =>
            line.every((i) => solution[i]) || line.every((i) => !solution[i]),
        )
    )
      continue;
    const values = cells.map(() => 1 + Math.floor(rand() * 9)),
      targets = totals(values, solution);
    if (solutions(values, targets) === 1) return { values, targets, solution };
  }
  // Guaranteed unique fallback: only two small entries per line can contribute.
  const order = shuffle(indices.slice(), rand);
  const solution = cells.map((i) => (order[i % n] + Math.floor(i / n)) % n < 2);
  const values = solution.map((keep) =>
    keep ? 1 + Math.floor(rand() * 2) : 5 + Math.floor(rand() * 5),
  );
  return { values, targets: totals(values, solution), solution };
}
