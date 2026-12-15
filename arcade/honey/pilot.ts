// Simulation fixture: ordinary on/off lift sampled every few frames.
import { Flight, center } from "./sim";
import type { Route } from "./routes";
export function fly(route: Route, lag = 6) {
  const events: string[] = [];
  const f = new Flight(1234, (s) => events.push(s), undefined, route);
  let hold = false;
  const keys: boolean[] = [];
  for (let frame = 0; frame < 3600 && f.life && !f.won; frame++) {
    const g = f.gates.find((g) => !g.passed);
    const previous = hold;
    if (frame % lag === 0) {
      const target = g
        ? g.secret && route.goal === "blooms"
          ? g.secret
          : center(g, f.time + 0.1) + g.petal + (g.light || 0)
        : 360;
      hold = f.y + f.speed * 0.09 > target + 17;
    }
    keys.push(hold);
    f.step(hold, !frame || (hold && !previous));
  }
  return { f, keys, events };
}
