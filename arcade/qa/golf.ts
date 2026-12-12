import assert from "node:assert/strict";
import { advance, ball, hit, holes, type Point } from "../golf/sim";
let bounces = 0,
  water = 0;
for (const [id, h] of holes.entries()) {
  let success = 0;
  let starts: Point[] = [h.start];
  for (let stroke = 1; stroke <= h.par && !success; stroke++) {
    const next = new Map<string, Point>();
    for (const pos of starts) {
      for (let n = -32; n <= 32; n++)
        for (let p = 3; p <= 15; p++) {
          const b = ball(pos);
          hit(b, (n * Math.PI) / 32, p);
          for (let i = 0; i < 480; i++) {
            const result = advance(h, b, (stroke - 1) * 9 + i / 60);
            assert(Number.isFinite(b.x + b.z));
            if (result === "cup") {
              success = stroke;
              break;
            }
            if (result === "bounce") bounces++;
            if (result === "water") {
              water++;
              break;
            }
            if (result === "rest") {
              next.set(Math.round(b.x) + "," + Math.round(b.z), [b.x, b.z]);
              break;
            }
          }
        }
      if (success) break;
    }
    starts = [...next.values()].sort((a, b) => a[1] - b[1]).slice(0, 12);
  }
  console.log("hole", id + 1, "solved in", success);
  assert(success > 0);
}
assert(water > 0 && bounces > 0);
