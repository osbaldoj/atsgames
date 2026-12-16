import type { Sound } from "../kit/sound";
export type Cue =
  | "bolt"
  | "chip"
  | "rock"
  | "armor"
  | "damage"
  | "miss"
  | "pulse"
  | "alert"
  | "return"
  | "wave"
  | "gem"
  | "rapid"
  | "repair"
  | "start";
const motifs = {
  alert: [440, 330],
  return: [392, 587, 784, 1175],
  gem: [784, 1175],
  start: [196, 294, 392],
  wave: [330, 494, 660],
  repair: [523, 659, 784],
  rapid: [440, 880, 1320],
};
export function synthesizer(audio: Sound) {
  let last = -1;
  return (event: Cue, x: number) => {
    const pan = (x - 180) / 320;
    switch (event) {
      case "bolt":
        audio.tone(730, 230, 0.092, 0.04, "triangle");
        break;
      case "chip":
      case "rock": {
        const now = audio.ctx?.currentTime ?? 0;
        if (now - last < 0.04) return;
        last = now;
        const large = event === "rock";
        audio.noise(
          large ? 0.23 : 0.11,
          large ? 0.21 : 0.13,
          large ? 980 : 2500,
          pan,
        );
        audio.tone(large ? 138 : 275, large ? 43 : 113, 0.14, 0.09, "triangle");
        break;
      }
      case "armor":
        audio.tone(660, 440, 0.145, 0.09, "triangle");
        audio.tone(995, 880, 0.09, 0.05);
        break;
      case "damage":
        audio.noise(0.36, 0.28, 760, pan);
        audio.tone(185, 43, 0.36, 0.17, "sawtooth");
        break;
      case "miss":
        audio.noise(0.21, 0.18, 440, pan);
        break;
      case "pulse":
        audio.tone(91, 534, 0.32, 0.15);
        audio.tone(312, 86, 0.36, 0.16, "triangle");
        audio.noise(0.21, 0.1, 1800, pan);
        break;
      default:
        motifs[event].forEach((n, i) =>
          audio.tone(
            n,
            n * 1.004,
            0.23,
            0.105,
            event === "alert" ? "triangle" : "sine",
            i * (event === "alert" ? 0.19 : 0.073),
          ),
        );
    }
  };
}
