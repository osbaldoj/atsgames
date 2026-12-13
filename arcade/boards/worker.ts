import { decide as chess } from "./chess/engine";
import { decide as gammon } from "./backgammon";
import { decide as search } from "./search";
declare const __QA__: boolean;
self.onmessage = (event) => {
  const { id, position, level, seed, ms, serial } = event.data;
  const start = performance.now();
  try {
    const decision = choose(id, position, level, seed, ms);
    if (!decision?.moves.length) throw Error("No legal move");
    const elapsed = Math.round(performance.now() - start);
    if (__QA__)
      console.debug(
        "ATS CPU",
        id,
        level,
        decision.depth,
        decision.nodes,
        elapsed,
      );
    self.postMessage({ serial, ...decision, elapsed });
  } catch {
    self.postMessage({ serial, error: true });
  }
};
function choose(id: string, s: any, level: number, seed: number, ms: number) {
  if (id === "chess") return chess(s, level, seed, ms);
  return id === "backgammon"
    ? gammon(s, level, seed, ms)
    : search(id, s, level, seed, ms);
}
