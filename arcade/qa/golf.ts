import "../golf/progress-check";
import "../golf/guide-check";
import { courses } from "../golf/tours";
import assert from "node:assert/strict";
import { advance, ball, hit, type Ball } from "../golf/sim";
let bounces = 0,
  water = 0;
for (const [id, h] of courses.entries()) {
  let success = 0;
  let starts: Ball[] = [ball(h.start)];
  for (let stroke = 1; stroke <= h.par && !success; stroke++) {
    const next = new Map<string, Ball>();
    for (const pos of starts) {
      for (let n = -32; n <= 32; n++)
        for (let p = 3; p <= 15; p++) {
          const b = { ...pos };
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
              next.set(Math.round(b.x) + "," + Math.round(b.z) + b.lit, b);
              break;
            }
          }
        }
      if (success) break;
    }
    starts = [...next.values()]
      .sort((a, b) => (+b.lit - +a.lit) * 20 + a.z - b.z)
      .slice(0, 12);
  }
  console.log("hole", id + 1, "solved in", success);
  assert(success > 0);
}
assert(water > 0 && bounces > 0);
