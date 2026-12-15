import type { GameContext } from "../kit/core";
import { flightRules, type Route } from "./routes";
import { Flight, type Gate, type Signal, paths } from "./sim";

type Context = Pick<GameContext, "seed" | "variant">;
const key = (ctx: Context, r?: Route) =>
  "ats.honey.1." + (ctx.variant ?? r?.id ?? "endless");
// Only the bounded simulation window is saved. A run's initial seed is
// distinct from the PRNG cursor used to generate subsequent endless gates.
const fields = [
  "x",
  "y",
  "time",
  "speed",
  "seed",
  "life",
  "power",
  "cool",
  "lift",
  "nectar",
  "points",
  "chain",
  "honey",
  "petals",
  "guards",
  "blooms",
  "perfect",
  "lights",
  "passed",
  "index",
  "pattern",
  "next",
] as const;
type Values = Pick<Flight, (typeof fields)[number]>;
type Snapshot = Values & { start: number; shield: boolean; gates: Gate[] };
function validGate(g: Gate) {
  return (
    g &&
    [
      g.index,
      g.x,
      g.base,
      g.half,
      g.petal,
      g.secret,
      g.sway,
      g.light ?? 0,
      g.shield ?? 0,
      g.pulse ?? 0,
    ].every(Number.isFinite) &&
    typeof g.passed === "boolean" &&
    Array.isArray(g.trail) &&
    g.trail.length === 3 &&
    g.trail.every(
      (d) =>
        Number.isFinite(d.x) &&
        Number.isFinite(d.y) &&
        typeof d.taken === "boolean",
    )
  );
}
function read(ctx: Context, r?: Route): Snapshot | undefined {
  try {
    const data: Snapshot = JSON.parse(
      localStorage.getItem(key(ctx, r)) ?? "null",
    );
    if (
      !data ||
      !Number.isSafeInteger(data.start) ||
      (ctx.variant && data.start !== ctx.seed) ||
      !fields.every((k) => Number.isFinite(data[k])) ||
      typeof data.shield !== "boolean" ||
      !Number.isInteger(data.life) ||
      data.life < 1 ||
      data.life > flightRules.lives ||
      data.x <= 0 ||
      data.y < 0 ||
      data.y > 720 ||
      !Number.isInteger(data.passed) ||
      data.passed < 0 ||
      data.passed > (r?.path.length ?? Infinity) ||
      !Number.isInteger(data.pattern) ||
      !paths[data.pattern] ||
      (data.next <= data.x && (!r || data.index !== r.path.length)) ||
      !Array.isArray(data.gates) ||
      !data.gates.length ||
      data.gates.length > 12 ||
      !data.gates.every(validGate)
    )
      return;
    return data;
  } catch {
    return;
  }
}
export function hangar(ctx: Context, signal: (s: Signal) => void) {
  const memory = new Map<string, Snapshot>();
  const load = (r?: Route) => memory.get(key(ctx, r)) ?? read(ctx, r);
  return {
    saved: (r?: Route) => !!load(r),
    restore(r?: Route) {
      const data = load(r);
      const run = new Flight(data?.start ?? ctx.seed, signal, undefined, r);
      if (data) {
        for (const field of fields) run[field] = data[field];
        run.gates = structuredClone(data.gates);
        run.shield = data.shield;
        run.active = true;
      }
      return run;
    },
    save(run: Flight) {
      if (!run.active || !run.life || run.won) return;
      const slot = key(ctx, run.route);
      const data = {
        start: run.startSeed,
        shield: run.shield,
        gates: structuredClone(run.gates),
      } as Snapshot;
      for (const field of fields) data[field] = run[field];
      memory.set(slot, data);
      try {
        localStorage.setItem(slot, JSON.stringify(data));
      } catch {}
    },
    clear(r?: Route) {
      const slot = key(ctx, r);
      memory.delete(slot);
      try {
        localStorage.removeItem(slot);
      } catch {}
    },
  };
}
