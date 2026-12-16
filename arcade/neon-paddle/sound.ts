import type { Sound } from "../kit/sound";
export type Cue =
  | "paddle"
  | "serve"
  | "wall"
  | "bump"
  | "arm"
  | "smash"
  | "point"
  | "miss"
  | "fade"
  | "heat";
export function audioCues(audio: Sound) {
  const last = new Map<Cue, number>();
  return (event: Cue, x: number, rally: number) => {
    const pan = (x - 180) / 225,
      now = audio.ctx?.currentTime ?? 0;
    if (now - (last.get(event) ?? -1) < 0.05) return;
    last.set(event, now);
    const pitch = 224 + Math.min(12, rally) * 11;
    switch (event) {
      case "paddle":
        audio.noise(0.076, 0.18, 2400, pan);
        audio.tone(pitch * 1.8, pitch, 0.112, 0.13, "triangle");
        audio.tone(pitch * 0.6, 80, 0.128, 0.1);
        break;
      case "serve":
        audio.tone(285, 570, 0.17, 0.13, "triangle");
        audio.noise(0.08, 0.1, 2950, pan);
        break;
      case "wall":
        audio.noise(0.08, 0.13, 3560, pan);
        audio.tone(792, 612, 0.081, 0.055);
        break;
      case "bump":
        audio.tone(540, 292, 0.18, 0.115);
        audio.tone(891, 487, 0.23, 0.063, "sine", 0.026);
        break;
      case "arm":
        audio.tone(292, 978, 0.2, 0.105, "triangle");
        break;
      case "smash":
        audio.noise(0.22, 0.24, 1890, pan);
        audio.tone(293, 53, 0.265, 0.19);
        audio.tone(728, 240, 0.135, 0.13, "triangle");
        break;
      case "heat":
        audio.tone(110, 330, 0.24, 0.099, "triangle");
        break;
      case "fade":
        audio.tone(246, 180, 0.13, 0.062);
        break;
      case "point":
        [392, 494, 587, 784].forEach((f, i) =>
          audio.tone(f, f * 1.005, 0.22, 0.112, "sine", i * 0.064),
        );
        break;
      case "miss":
        audio.tone(293, 196, 0.24, 0.124, "triangle");
        audio.tone(174, 87, 0.29, 0.11, "sine", 0.1);
    }
  };
}
