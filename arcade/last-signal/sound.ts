import type { Sound } from "../kit/sound";
export type Cue =
  | "socket"
  | "turn"
  | "fire"
  | "lock"
  | "edge"
  | "miss"
  | "next";
export function soundscape(audio: Sound) {
  let alternate = false;
  return (cue: Cue, x = 180) => {
    switch (cue) {
      case "socket": {
        const f = 293.66 * Math.pow(2, x / 12);
        audio.tone(f, f * 1.5, 0.14, 0.045, "sine");
        break;
      }
      case "turn": {
        alternate = !alternate;
        const pitch = alternate ? 640 : 720;
        audio.noise(0.062, 0.15, 3200, (x - 180) / 240);
        audio.tone(pitch, pitch * 0.47, 0.076, 0.092, "triangle");
        audio.tone(1360, 960, 0.095, 0.044, "sine", 0.13);
        break;
      }
      case "fire":
        audio.noise(0.24, 0.1, 870, -0.65);
        audio.tone(164, 740, 0.44, 0.094);
        break;
      case "lock":
        audio.noise(0.14, 0.085, 2800, 0.7);
        [440, 554, 659, 880].forEach((f, i) =>
          audio.tone(f, f, 0.49, 0.087, "sine", i * 0.09),
        );
        break;
      case "edge":
        audio.noise(0.095, 0.068, 1200);
        break;
      case "miss":
        audio.tone(160, 92, 0.115, 0.065, "triangle");
        break;
      case "next":
        audio.tone(330, 660, 0.13, 0.073);
        break;
    }
  };
}
