import type { Sound } from "../kit/sound";
const notes = [294, 370, 440, 554, 659, 740, 880];
export function instrument(a: Sound) {
  const active = () => a.volume && a.sfxVolume;
  function chord(tones: number[], gap: number) {
    if (!active()) return;
    tones.forEach((j, i) => {
      const pitch = notes[j];
      a.tone(pitch * 1.01, pitch, 0.26, 0.093, "sine", i * gap);
      a.tone(pitch * 0.48, pitch * 0.5, 0.14, 0.05, "triangle", i * gap);
    });
  }
  return {
    move(spin: boolean) {
      if (active())
        a.tone(
          spin ? 320 : 180,
          spin ? 540 : 130,
          spin ? 0.11 : 0.044,
          0.06,
          "triangle",
        );
    },
    pick: () => chord([3, 4], 0.07),
    no() {
      if (active()) a.tone(175, 102, 0.125, 0.065, "triangle");
    },
    set(lines: number) {
      if (!active()) return;
      a.noise(0.087, 0.093, 890);
      a.tone(164, 63, 0.158, 0.18, "sine");
      if (lines) chord([1, 2, 3, 4, 6].slice(0, 2 + lines), 0.073);
    },
    result: (won: boolean) =>
      chord(won ? [0, 2, 4, 3, 5, 6] : [3, 1, 0], 0.114),
  };
}
