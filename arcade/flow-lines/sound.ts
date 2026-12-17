import type { Sound } from "../kit/sound";
import type { Move } from "./run";
const scale = [294, 330, 370, 440, 494, 587, 660];
export function instrument(a: Sound) {
  let last = 0;
  function glass(i: number, duration: number, delay = 0) {
    const f = scale[i % scale.length];
    a.tone(f * 1.024, f, duration, 0.09, "sine", delay);
    a.tone(f * 2.01, f * 2, duration * 0.38, 0.028, "sine", delay);
  }
  return {
    play(move: Move, i: number) {
      if (!a.volume || !a.sfxVolume) return;
      const now = performance.now();
      if (move === "step" && now - last < 62) return;
      last = now;
      if (move === "gate" || move === "blocked")
        a.tone(156, 107, 0.12, 0.058, "triangle");
      else if (move === "erase") a.tone(475, 260, 0.084, 0.05, "sine");
      else if (move === "step") glass(i, 0.106);
      else {
        glass(i, 0.28);
        glass(i + 2, 0.39, 0.09);
        a.tone(184, 370, 0.24, 0.046, "sine");
      }
    },
    result() {
      if (a.volume && a.sfxVolume)
        [0, 2, 3, 5, 6].forEach((n, j) => glass(n, 0.48, j * 0.096));
    },
  };
}
