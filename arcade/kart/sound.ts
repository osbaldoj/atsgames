import type { GameContext } from "../kit/core";
import { driftBurst, type Driver } from "./sim";
export class Cues {
  private last?: Driver;
  private count = 4;
  private ambient = 0;
  private tire = 0;
  constructor(private audio: GameContext["audio"]) {}
  update(k: Driver, time: number, dt: number, track: number) {
    const p = this.last ?? { ...k },
      a = this.audio;
    a.engine(k.finish ? 0 : k.speed);
    const beat = Math.ceil(-time);
    if (beat >= 0 && beat < this.count) {
      this.count = beat;
      a.tone(
        beat ? 393 : 786,
        beat ? 360 : 926,
        beat ? 0.21 : 0.48,
        0.17,
        "triangle",
      );
      a.noise(0.16, 0.1, 2600);
    }
    this.ambient -= dt;
    this.tire -= dt;
    if (this.ambient <= 0) {
      a.noise(
        1.89,
        0.11,
        [1700, 870, 550, 465, 2400, 1470][track],
        Math.sin(time) * 0.45,
      );
      this.ambient = 1.12;
    }
    if (this.tire <= 0 && k.drift) {
      a.noise(0.33, 0.16, 2400 + k.drift * 2000, k.lean);
      this.tire = 0.12;
    }
    if (p.items < k.items) {
      a.tone(710, 960, 0.16, 0.13);
      a.tone(1100, 1480, 0.24, 0.12, "triangle", 0.07);
    }
    if (p.used < k.used) {
      a.tone(235, 420 + Math.max(p.item, 0) * 100, 0.24, 0.15, "triangle");
      a.noise(0.43, 0.1, 4200);
    }
    if (p.hits < k.hits || (!p.slow && k.slow)) {
      a.tone(186, 72, 0.31, 0.19, "triangle");
      a.noise(0.43, 0.25, 850);
    }
    if (k.drift >= driftBurst.charged && p.drift < driftBurst.charged) {
      a.tone(660, 880, 0.13, 0.08, "triangle");
      a.tone(988, 1320, 0.16, 0.075, "sine", 0.09);
    }
    if (k.jumps > p.jumps) a.tone(423, 779, 0.33, 0.1, "triangle");
    if (k.boosts > p.boosts) {
      a.noise(0.61, 0.21, 3150);
      a.tone(108, 290, 0.39, 0.12, "triangle");
    }
    if (k.lap > p.lap) {
      const motif = k.finish
        ? k.rank <= 3
          ? [393, 494, 588, 788, 986]
          : [392, 329, 294, 196]
        : [659, 988];
      motif.forEach((v, i) => a.tone(v, v, 0.43, 0.14, "triangle", i * 0.135));
    }
    this.last = Object.assign(p, k);
  }
}
