import type { Sound } from "../kit/sound";
export type Cue =
  | "start"
  | "eat"
  | "giant"
  | "ready"
  | "pulse"
  | "appear"
  | "sun"
  | "warn"
  | "blast"
  | "hurt";
export function audioCues(audio: Sound) {
  const last = new Map<Cue, number>();
  const notes = [196, 247, 294, 330, 392, 494, 587, 659, 784];
  return (event: Cue, x: number, chain: number) => {
    const pan = (x - 180) / 200,
      now = audio.ctx?.currentTime ?? 0;
    if (now - (last.get(event) ?? -1) < 0.075) return;
    last.set(event, now);
    const note = notes[chain];
    switch (event) {
      case "start":
        audio.tone(147, 294, 0.23, 0.115, "triangle");
        break;
      case "eat":
        audio.tone(note * 0.58, note, 0.13, 0.085);
        audio.noise(0.061, 0.055, 1900, pan);
        break;
      case "giant":
        audio.tone(247, 65, 0.32, 0.145, "triangle");
        audio.noise(0.2, 0.14, 860, pan);
        break;
      case "ready":
        audio.tone(587, 587, 0.14, 0.065, "sine", 0.04);
        audio.tone(880, 880, 0.2, 0.06, "sine", 0.145);
        break;
      case "pulse":
        audio.tone(72, 510, 0.31, 0.125, "triangle");
        audio.noise(0.42, 0.17, 1870, pan);
        audio.tone(174, 48, 0.43, 0.16);
        break;
      case "appear":
        audio.tone(392, 392, 0.18, 0.07);
        audio.tone(659, 659, 0.2, 0.07, "sine", 0.11);
        break;
      case "sun":
        [330, 494, 659, 988].forEach((n, i) =>
          audio.tone(n, n * 1.004, 0.28, 0.084, "sine", i * 0.06),
        );
        break;
      case "warn":
        for (const delay of [0, 0.23])
          audio.tone(246, 196, 0.15, 0.115, "triangle", delay);
        break;
      case "blast":
        audio.noise(0.3, 0.16, 950, pan);
        audio.tone(130, 48, 0.34, 0.11);
        break;
      case "hurt":
        audio.tone(220, 54, 0.29, 0.155, "triangle");
        audio.noise(0.23, 0.21, 1470, pan);
    }
  };
}
