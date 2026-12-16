import { range, random } from "../table";
export const near = (i: number, j: number) =>
  Math.abs((i % 4) - (j % 4)) + Math.abs((i >> 2) - (j >> 2)) === 1;
export function mix(seed: number) {
  const rand = random(seed),
    b = range(16).map((i) => (i + 1) % 16),
    solution: number[] = [];
  let hole = 15,
    last = -1;
  for (
    let n = 0;
    n < 112 || (n === 112 && b.every((v, i) => v === (i + 1) % 16));
    n++
  ) {
    const options = range(16).filter((i) => i !== last && near(i, hole)),
      next = options[Math.floor(rand() * options.length)];
    solution.unshift(hole);
    b[hole] = b[next];
    b[next] = 0;
    last = hole;
    hole = next;
  }
  return { b, solution };
}
