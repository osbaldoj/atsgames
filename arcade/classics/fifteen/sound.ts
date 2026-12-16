import type { Sound } from "../../kit/sound";
const notes = [329.63, 392, 440, 523.25, 587.33, 659.25, 783.99];
export type Signal = "glide" | "lock" | "miss" | "hint" | "undo" | "win";
export function cue(audio: Sound, s: Signal, value = 0) {
  if (!audio.volume || !audio.sfxVolume) return;
  const note = notes[value % notes.length];
  if (s === "win") {
    [0, 1, 3, 5, 6].forEach((i, k) =>
      audio.tone(notes[i] * 0.94, notes[i], 0.31, 0.1, "sine", k * 0.084),
    );
  } else if (s === "miss") audio.tone(149, 83, 0.09, 0.085, "triangle");
  else if (s === "hint") {
    audio.tone(420, 806, 0.11, 0.088, "sine");
    audio.tone(540, 988, 0.1, 0.069, "sine", 0.082);
  } else if (s === "undo") audio.tone(586, 280, 0.114, 0.084, "sine");
  else {
    audio.noise(0.052, 0.074, 1700 + value * 35);
    audio.tone(272 + value * 4, 120, 0.066, 0.11, "triangle", 0.024);
    if (s === "lock") {
      audio.tone(note * 0.84, note, 0.23, 0.116, "sine", 0.043);
      audio.tone(note * 1.96, note * 2, 0.135, 0.04, "sine", 0.081);
    }
  }
}
