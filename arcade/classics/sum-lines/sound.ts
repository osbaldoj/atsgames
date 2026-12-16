import type { Sound } from "../../kit/sound";
const notes = [293.66, 329.63, 440, 493.88, 587.33, 659.25, 880];
export function cue(
  a: Sound,
  action: "ink" | "restore" | "pin" | "miss" | "lock" | "undo" | "hint" | "win",
  value = 0,
) {
  if (!a.volume || !a.sfxVolume) return;
  const f = notes[value % notes.length];
  if (action === "ink" || action === "lock") {
    a.noise(0.084, 0.091, 1850 + (value % 4) * 210);
    a.tone(f * 0.63, f * 0.41, 0.086, 0.105, "triangle");
  }
  if (action === "pin") a.tone(1140, f * 1.26, 0.082, 0.081, "sine");
  if (action === "restore" || action === "undo") {
    a.noise(0.103, 0.059, 970);
    a.tone(247, 370, 0.106, 0.085, "sine");
  }
  if (action === "miss") a.tone(173, 119, 0.138, 0.086, "triangle");
  if (action === "hint") {
    a.tone(330, 440, 0.24, 0.081, "sine");
    a.tone(494, 659, 0.22, 0.079, "sine", 0.105);
  }
  if (action === "lock" || action === "win") {
    const melody =
      action === "win" ? [2, 3, 5, 4, 6] : value === 2 ? [1, 3, 5] : [2, 4];
    melody.forEach((j, i) => {
      const tone = notes[j];
      a.tone(tone * 1.023, tone, 0.36, 0.115, "sine", 0.045 + i * 0.095);
    });
  }
}
