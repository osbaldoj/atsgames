// Build-time enumeration, independent of the game generator. Use the
// final row and column sums to force the remaining entries, then check diagonals.
import { writeFileSync } from "node:fs";
import { resolve } from "node:path";
export function enumerate() {
  const rows: { v: number[]; bits: number }[] = [];
  function visit(v: number[], bits: number, sum: number) {
    if (v.length === 3) {
      const z = 34 - sum;
      if (z >= 1 && z <= 16 && !(bits & (1 << z)))
        rows.push({ v: [...v, z], bits: bits | (1 << z) });
      return;
    }
    for (let i = 1; i <= 16; i++)
      if (!(bits & (1 << i))) visit([...v, i], bits | (1 << i), sum + i);
  }
  visit([], 0, 0);
  const squares: string[] = [];
  for (const { v: a, bits: top } of rows) {
    for (const { v: b, bits: second } of rows) {
      if (top & second) continue;
      const used = top | second;
      // For row three choose x, force y from the falling diagonal,
      // z from the rising diagonal, then w from the row.
      for (let x = 1; x <= 16; x++) {
        if (used & (1 << x)) continue;
        const y = a[0] + b[0] + x - a[3] - b[2];
        const w = (34 - x - y - (a[3] + b[3] - a[0] - b[1])) / 2;
        if (!Number.isInteger(w)) continue;
        const z = 34 - x - y - w;
        const c = [x, y, z, w],
          d = a.map((v, i) => 34 - v - b[i] - c[i]);
        let mask = used;
        for (const n of [...c, ...d]) {
          if (n < 1 || n > 16 || mask & (1 << n)) break;
          mask |= 1 << n;
        }
        if (mask !== 0x1fffe) continue;
        // Store the orientation with the smallest corner at top left and
        // the smaller of the two possible top neighbors on the right.
        if (a[0] > Math.min(a[3], d[0], d[3]) || a[1] > b[0]) continue;
        squares.push(
          [...a, ...b, ...c, ...d].map((v) => (v - 1).toString(16)).join(""),
        );
      }
    }
  }
  if (new Set(squares).size !== 880 || squares.length !== 880)
    throw Error("Incomplete 4x4 catalogue");
  return squares;
}
if (
  process.argv[1] &&
  resolve(process.argv[1]) ===
    resolve("arcade/classics/magic-square/catalogue.ts")
) {
  writeFileSync(
    "arcade/classics/magic-square/squares.json",
    JSON.stringify(enumerate()) + "\n",
  );
}
