import type { Sound } from "../kit/sound";
export type Cue =
  | "switch"
  | "match"
  | "miss"
  | "perfect"
  | "mirror"
  | "repair"
  | "shield"
  | "save"
  | "bar";
const scale = [261.63, 293.66, 329.63, 392, 440, 523.25, 587.33, 659.25];
const melody = {
  repair: [392, 523, 784],
  shield: [330, 494, 659],
  bar: [262, 392, 523],
  mirror: [659, 330, 494],
};
export function audioCues(audio: Sound) {
  let last = -1;
  return (event: Cue, n: number) => {
    const now = audio.ctx?.currentTime ?? 0;
    const pitch = scale[Math.max(n - 1, 0) % scale.length];
    switch (event) {
      case "switch":
        if (now - last < 0.045) return;
        last = now;
        audio.tone(n ? 235 : 385, n ? 470 : 192, 0.115, 0.092, "triangle");
        audio.noise(0.057, 0.055, n ? 3600 : 1600, n ? 0.23 : -0.23);
        break;
      case "match":
      case "perfect":
        audio.tone(pitch * 1.015, pitch, 0.21, 0.12);
        audio.tone(pitch * 2, pitch * 2, 0.115, 0.055, "triangle");
        if (event === "perfect")
          audio.tone(pitch * 1.5, pitch * 1.5, 0.27, 0.09, "sine", 0.072);
        break;
      case "miss":
      case "save":
        audio.noise(0.26, 0.23, event === "miss" ? 690 : 2900);
        audio.tone(
          event === "miss" ? 188 : 400,
          event === "miss" ? 46 : 178,
          0.32,
          0.135,
          "triangle",
        );
        break;
      default:
        melody[event].forEach((f, i) =>
          audio.tone(f * 1.01, f, 0.19, 0.1, "sine", i * 0.066),
        );
    }
  };
}
