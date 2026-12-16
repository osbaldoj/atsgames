import type { Sound } from "../kit/sound";
import type { Stack } from "./sim";
const notes = [293.66, 369.99, 440, 493.88, 587.33, 739.99, 880];
export function release(a: Sound) {
  a.noise(0.065, 0.11, 3100);
  a.tone(905, 540, 0.058, 0.079, "triangle");
  a.tone(315, 103, 0.26, 0.053, "sine", 0.05);
}
export function impact(a: Sound, s: Stack) {
  const weight = s.top.mass,
    root = 116 / Math.sqrt(weight);
  a.noise(0.091, 0.12, 1280 / weight);
  a.tone(root * 1.72, root * 0.52, 0.21, 0.19, "sine");
  if (s.failed) {
    a.noise(0.74, 0.21, 670);
    for (let i = 0; i < 4; i++)
      a.tone(178 - i * 27, 44, 0.19, 0.073, "triangle", 0.12 * i);
  } else if (s.perfect) {
    const hz = notes[(s.combo - 1) % notes.length];
    a.tone(hz * 1.012, hz, 0.21, 0.093, "sine", 0.028);
    a.tone(hz * 1.5, hz * 1.498, 0.16, 0.045, "triangle", 0.087);
  } else a.tone(275, 204, 0.115, 0.048, "triangle", 0.046);
}
export function finishSound(a: Sound, won: boolean) {
  const chord = won ? [369.99, 440, 587.33, 739.99] : [246.94, 196, 146.83];
  chord.forEach((hz, i) =>
    a.tone(hz * 1.009, hz, 0.27, 0.089, "sine", i * 0.091),
  );
}
