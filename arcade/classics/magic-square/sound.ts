import type { Sound } from "../../kit/sound";
const chimes = [329.63, 415.3, 493.88, 554.37, 659.25, 830.61, 987.77];
export function cue(
  a: Sound,
  action: "select" | "swap" | "miss" | "hint" | "lock" | "undo" | "win",
  val = 0,
) {
  if (!a.volume || !a.sfxVolume) return;
  const n = chimes[val % chimes.length];
  if (action === "select") a.tone(n * 0.94, n, 0.123, 0.087, "sine");
  if (action === "swap" || action === "lock") {
    a.noise(0.088, 0.068, 1360);
    a.tone(259, 157, 0.079, 0.085, "triangle", 0.05);
    if (action === "lock")
      for (let k = 0; k < Math.min(val + 1, 4); k++)
        a.tone(
          chimes[k + 1],
          chimes[k + 1] * 1.007,
          0.26,
          0.082,
          "sine",
          0.074 + k * 0.057,
        );
  }
  if (action === "miss") a.tone(215, 103, 0.11, 0.071, "triangle");
  if (action === "hint") {
    a.tone(482, 662, 0.13, 0.065, "sine");
    a.tone(794, 831, 0.21, 0.068, "sine", 0.1);
  }
  if (action === "undo") a.tone(586, 311, 0.107, 0.075, "triangle");
  if (action === "win")
    for (const [k, i] of [0, 2, 3, 4, 6, 5, 6].entries())
      a.tone(chimes[i] * 0.985, chimes[i], 0.34, 0.1, "sine", k * 0.097);
}
