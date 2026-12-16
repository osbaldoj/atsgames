import type { Sound } from "../../kit/sound";
const scale = [392, 440, 523.25, 587.33, 659.25, 784, 880];
export function cue(
  a: Sound,
  action: "flip" | "match" | "miss" | "undo" | "hint" | "win",
  value = 0,
) {
  if (!a.volume || !a.sfxVolume) return;
  if (action === "flip" || action === "undo") {
    a.noise(0.067, 0.052, action === "flip" ? 2350 : 1100);
    const f = action === "undo" ? 260 : scale[value % scale.length];
    a.tone(f * 1.1, f * 0.67, 0.103, 0.103, "triangle");
    return;
  }
  if (action === "miss") {
    a.tone(315, 209, 0.17, 0.085, "sine");
    return;
  }
  const notes =
    action === "win"
      ? [0, 2, 3, 5, 6]
      : action === "hint"
        ? [5, 2]
        : [value % 4, (value % 4) + 2];
  notes.forEach((n, i) => {
    const f = scale[n],
      start = 0.088 * i;
    a.tone(f * 0.98, f, 0.34, 0.117, "sine", start);
    a.tone(f * 2, f * 2, 0.12, 0.027, "triangle", start + 0.015);
  });
}
