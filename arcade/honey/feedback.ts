import { flightRules } from "./routes";
import {
  center,
  opening,
  secretReach,
  type Flight,
  type Gate,
  type Signal,
} from "./sim";

// Times use the flight clock. Pause, focus loss and the resume countdown
// suspend the effects. Only the simulation decides whether a hit occurred.
export const cues = {
  warning: 0.72,
  flash: 0.42,
  hurt: 0.61,
  pickup: 0.52,
  impact: 0.96,
  message: 1.32,
} as const;
export type Reaction = Extract<
  Signal,
  "hit" | "block" | "phase" | "shield" | "power" | "secret" | "light" | "petal"
>;
export const effects = {
  hit: { color: "#ff3649", rim: "#9c1434", priority: 3 },
  phase: { color: "#ffde38", rim: "#b75a12", priority: 3 },
  block: { color: "#77faff", rim: "#12579a", priority: 3 },
  shield: { color: "#68eaff", rim: "#1463a3", priority: 2 },
  power: { color: "#fff780", rim: "#ac4718", priority: 2 },
  secret: { color: "#ffb0dc", rim: "#99265c", priority: 2 },
  light: { color: "#baff8e", rim: "#275f43", priority: 1 },
  petal: { color: "#d7a9ff", rim: "#57298a", priority: 1 },
} satisfies Record<Reaction, { color: string; rim: string; priority: number }>;
export function isReaction(signal: Signal): signal is Reaction {
  return signal in effects;
}
export function impact(kind: Reaction) {
  return kind === "hit" || kind === "block" || kind === "phase";
}

// Mark the nearest hazardous edge at the current height. A safe alternate
// passage must suppress the marker, including the smaller endless shortcuts.
export function warningEdge(run: Flight, gate: Gate) {
  if (
    !run.active ||
    gate.passed ||
    run.power ||
    run.cool ||
    !run.life ||
    gate.x < run.x ||
    gate.x - run.x > run.pace * cues.warning
  )
    return;
  const middle = center(gate, run.time),
    half = opening(gate, run.time);
  if (Math.abs(run.y - middle) <= half - flightRules.beeRadius) return;
  let target = middle,
    radius = half;
  if (gate.secret) {
    if (
      Math.abs(run.y - gate.secret) < secretReach(gate, run.time, !!run.route)
    )
      return;
    if (Math.abs(run.y - gate.secret) < Math.abs(run.y - middle)) {
      target = gate.secret;
      radius = gate.shield ? half : 55;
    }
  }
  // The centre of the bee can already be unsafe on the inner side of
  // the thorns. Choose the escape direction from the target, not its edge.
  const side = Math.sign(run.y - target);
  return { edge: target + side * radius, climb: side > 0 };
}

export class FlightFeedback {
  current?: { kind: Reaction; time: number; x: number; y: number };
  reset() {
    this.current = undefined;
  }
  show(kind: Reaction, run: Flight) {
    const prev = this.current;
    if (
      prev &&
      run.time - prev.time < cues.impact &&
      effects[prev.kind].priority > effects[kind].priority
    )
      return false;
    this.current = { kind, time: run.time, x: run.x, y: run.y };
    return true;
  }
  active(time: number) {
    const fx = this.current;
    if (fx && time - fx.time < (impact(fx.kind) ? cues.impact : cues.pickup))
      return fx;
  }
}
