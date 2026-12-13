import assert from "node:assert/strict";
import { Ride, tuning } from "./sim";
export function ride(route: number, cfg = tuning, style = 1, offset = 0) {
  const g = new Ride(route, 0, undefined, cfg);
  let peak = 0;
  for (let frame = 0; frame < 5400 && !g.done; frame++) {
    const next = g.track.items.find((o) => o.x >= g.x);
    const dt = next ? (next.x - g.x) / g.speed : 5;
    const ramp =
      g.surface?.kind === "ramp" && g.x > g.surface.x + g.surface.w - 0.46;
    const jump =
      style &&
      g.on &&
      !g.grind &&
      (ramp ||
        ((next?.kind === "cone" || next?.kind === "box") &&
          dt < 0.32 + offset) ||
        (next?.kind === "rail" && dt < 0.25 + offset));
    const flip = style && !g.on && g.vel > 1 && g.flips === 0;
    const rail = g.track.items.some(
      (o) =>
        (o.kind === "rail" || o.kind === "high") &&
        o.x <= g.x &&
        g.x <= o.x + o.w,
    );
    const press =
      style === 2 ? g.vel < 0 && (rail || g.y < 0.55) : !!style && g.vel < 0;
    g.step(!!jump, !!style, !!flip, press);
    peak = Math.max(peak, g.y);
    assert(Number.isFinite(g.speed) && g.y >= 0);
  }
  assert(g.done);
  return {
    route,
    style,
    life: g.hearts,
    time: +g.time.toFixed(1),
    peak: +peak.toFixed(2),
    rail: Math.floor(g.railMeters),
    goals: g.goals.filter(Boolean).length,
    best: g.best,
    score: g.score,
    high: g.used.size,
  };
}
for (const cfg of [
  tuning,
  { ...tuning, gravity: 20, jump: 7, cruise: 10, grace: 0.11 },
  { ...tuning, gravity: 14, jump: 7.6, cruise: 8, grace: 0.18 },
])
  console.table([0, 1, 2, 3].map((i) => ride(i, cfg)));
console.table([0, 1, 2, 3].map((i) => ride(i, tuning, 0)));

for (let i = 0; i < 4; i++) {
  const perfect = ride(i, tuning, 2);
  console.log("All goals", perfect.route, perfect.goals, perfect.score);
  assert.equal(perfect.goals, 3);
  assert.equal(ride(i, tuning, 0).life, 0);
  for (let j = -4; j <= 4; j++) assert(ride(i, tuning, 1, j * 0.02).life > 0);
}
const late = new Ride();
late.step(true, true);
while (late.vel >= 0 || late.y > 0.5) late.step(false, true);
late.step(false, true, true);
while (!late.on) late.step();
assert.equal(late.hearts, 2);
for (const route of [0, 1, 2, 3]) {
  const g = new Ride(route);
  let warnings = 0,
    landings = 0;
  for (let f = 0; f < 4600 && !g.done; f++) {
    const predict = g.forecast;
    const cue = g.approaching?.ready;
    if (cue) warnings++;
    const jump =
      !!cue || !!(g.surface && g.on && g.surface.x + g.surface.w - g.x < 0.45);
    if (predict?.ready && !g.grindHeld) landings++;
    g.step(jump, true, false, !!predict?.ready);
  }
  console.log("Cue pilot", route, warnings, landings, g.clean, g.hearts);
  assert(g.won && g.clean >= 4);
}

// Two flips fit in a full jump. A third risks losing the landing.
const double = new Ride();
double.step(true, true, true);
while (double.spin > 0) double.step(false, true);
double.step(false, true, true);
while (!double.on) double.step(false, true);
assert.equal(double.bestAir, 2);
assert.equal(double.hearts, 3);
