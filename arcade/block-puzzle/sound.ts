import type { Sound } from "../kit/sound";
export function instrument(audio: Sound) {
  let note = 0;
  const chime = (hz: number, at = 0, volume = 0.09) => {
    audio.tone(hz * 1.014, hz, 0.245, volume, "sine", at);
    audio.tone(hz * 2.01, hz * 2, 0.093, volume * 0.42, "sine", at);
  };
  return {
    pick() {
      chime([494, 554, 659][note++ % 3], 0, 0.042);
    },
    no() {
      audio.tone(153, 87, 0.103, 0.085, "triangle");
      audio.noise(0.045, 0.058, 760);
    },
    set(at: number, lines: number, chain: number) {
      const f = [330, 370, 415, 494, 554, 659, 740, 830][at % 8];
      audio.noise(0.048, 0.09, 1730, (at % 8) / 5 - 0.7);
      audio.tone(f * 0.57, f * 0.5, 0.088, 0.094, "triangle");
      if (!lines) chime(f, 0, 0.068);
      else
        [1, 1.25, 1.5, 2, 2.5, 3]
          .slice(0, Math.min(6, 2 + lines + Math.floor(chain / 2)))
          .forEach((n, i) => chime(330 * n, i * 0.047));
    },
    result(won: boolean) {
      (won ? [392, 494, 587, 784, 988] : [370, 311, 220]).forEach((n, i) =>
        chime(n, i * 0.09, 0.11),
      );
    },
  };
}
