import type { Sound } from "../kit/sound";
import type { Impact } from "./forge";
const tones = [294, 370, 440, 494, 587, 740, 880, 988];
export function instrument(a: Sound) {
  function ring(note: number, delay: number) {
    const f = tones[note % tones.length];
    a.tone(f * 1.006, f, 0.34, 0.12, "sine", delay);
    a.tone(f * 2.72, f * 2.68, 0.085, 0.036, "sine", delay);
  }
  return {
    drop({ i, waves, value }: Impact) {
      if (!a.volume || !a.sfxVolume) return;
      a.noise(0.043, 0.072, 1820, (i - 9) / 22);
      a.tone(305 + i * 3, 148, 0.085, 0.101, "triangle");
      waves.forEach((_, k) => ring(Math.log2(value) + k, 0.12 + k * 0.155));
    },
    miss: () => a.tone(152, 94, 0.11, 0.063, "triangle"),
    back: () => a.tone(587, 293, 0.19, 0.056, "sine"),
    result: (won: boolean) => {
      (won ? [0, 2, 4, 6] : [2, 1, 0]).forEach((n, k) => ring(n, k * 0.115));
    },
  };
}
