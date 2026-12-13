import { range } from "./table";
// Each bit describes one cell. Row choices are pruned as soon as any column
// prefix cannot match a legal full column. Stop at two to test uniqueness.
export const bit = (pattern: number, index: number) => (pattern >> index) & 1;
export function arrangements(
  rows: number[][],
  columns: number[][],
  distinct = false,
  limit = 2,
) {
  const n = rows.length,
    positions = range(n),
    chosen: number[] = [],
    matches: number[][] = [];
  const prefixes = columns.map((list) =>
    positions.map((i) => new Set(list.map((p) => p & ((2 << i) - 1)))),
  );
  function visit(cols: number[]) {
    const depth = chosen.length;
    if (depth === n) {
      if (!distinct || new Set(cols).size === n) matches.push(chosen.slice());
      return;
    }
    for (const pattern of rows[depth]) {
      if (distinct && chosen.includes(pattern)) continue;
      const next = cols.map((p, c) => p | (bit(pattern, c) << depth));
      if (next.some((p, c) => !prefixes[c][depth].has(p))) continue;
      chosen.push(pattern);
      visit(next);
      chosen.pop();
      if (matches.length >= limit) return;
    }
  }
  visit(positions.map(() => 0));
  return matches;
}
export function lines(n: number) {
  const indices = range(n);
  return [
    ...indices.map((r) => indices.map((c) => r * n + c)),
    ...indices.map((c) => indices.map((r) => r * n + c)),
  ];
}
