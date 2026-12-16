import type { Copy } from "../kit/core";
import { Stage, action } from "../quick/series";
import {
  beats,
  core,
  outer,
  hz,
  phrase,
  tracks,
  trackSeed,
  type Note,
} from "./sequence";
import { paint } from "./art";
import type { Cue } from "./sound";

export type Incoming = Note & { r: number; a: number; due: number };
export const tuning = {
  hull: 3,
  charge: 3,
  first: 88,
  rest: 22,
  multiplier: 5,
};
export class Play extends Stage {
  polarity = 0;
  health = tuning.hull;
  combo = 0;
  maxCombo = 0;
  absorbed = 0;
  misses = 0;
  perfect = 0;
  charge = 0;
  armor = false;
  elapsed = 0;
  remaining = tuning.first;
  switches = 0;
  sinceSwitch = 0;
  last:
    | "match"
    | "miss"
    | "perfect"
    | "shield"
    | "repair"
    | "mirror"
    | "save"
    | "start" = "start";
  expected = 1;
  flash = 0;
  points = 0;
  wrong = false;
  lowMotion = false;
  particles: Incoming[] = [];
  cue = (event: Cue, n: number) => {};
  private cached = new Map<number, Note[]>();
  constructor(
    seed: number,
    t: Copy,
    color: string,
    readonly level = 0,
  ) {
    super(level ? trackSeed(level) : seed, t, color);
    this.rebuild();
  }
  get done() {
    return this.absorbed + this.misses;
  }
  get sector() {
    return (
      this.level ||
      1 + Math.min(tracks.length - 1, Math.floor(this.done / beats))
    );
  }
  get track() {
    return tracks[this.sector - 1];
  }
  get target() {
    return this.level ? this.track.bars * beats : 0;
  }
  get stars() {
    return this.won
      ? 1 + Number(!this.misses) + Number(this.perfect >= this.track.precision)
      : 0;
  }
  get current() {
    return this.particles[0];
  }
  get inRing() {
    return this.remaining <= this.current.window;
  }
  get chapter() {
    return Math.floor((this.sector - 1) / 3);
  }
  get wave() {
    return Math.floor(this.done / beats) + 1;
  }
  get name() {
    return this.t(...this.track.name);
  }
  private note(index: number) {
    const bar = Math.floor(index / beats);
    if (!this.cached.has(bar)) {
      this.cached.delete(bar - 2);
      this.cached.set(bar, phrase(this.seed, this.level, bar));
    }
    return this.cached.get(bar)![index % beats];
  }
  rebuild() {
    this.particles.length = 0;
    let due = this.remaining;
    for (
      let i = this.done;
      i < this.done + 3 && (!this.target || i < this.target);
      i++
    ) {
      const note = this.note(i);
      if (i > this.done) due += note.gap + (i % beats === 0 ? tuning.rest : 0);
      this.particles.push({ ...note, r: outer, a: note.angle, due });
    }
    this.position();
  }
  private position() {
    for (const p of this.particles) {
      const f = Math.min(1, p.due / p.lead);
      p.r = core + (outer - core) * f;
      p.a = p.angle + (this.lowMotion ? 0 : (1 - f) * 0.38);
    }
  }
  key(a: string) {
    if (this.over || !action(a)) return;
    this.play();
    this.switches++;
    this.sinceSwitch = 0;
    this.polarity = 1 - this.polarity;
    this.cue("switch", this.polarity);
  }
  private resolve() {
    const note = this.current;
    this.expected = note.k;
    this.flash = 0.44;
    this.points = 0;
    this.wrong = this.polarity !== note.k;
    if (this.wrong) {
      this.combo = 0;
      if (this.armor) {
        this.armor = false;
        this.last = "save";
        this.cue("save", 0);
      } else {
        this.health--;
        this.last = "miss";
        this.cue("miss", 0);
      }
      this.misses++;
    } else {
      const exact = this.switches === 1 && this.sinceSwitch <= note.window;
      this.absorbed++;
      this.combo++;
      this.maxCombo = Math.max(this.maxCombo, this.combo);
      this.last = note.flip ? "mirror" : exact ? "perfect" : "match";
      this.points =
        25 * Math.min(tuning.multiplier, this.combo) +
        (exact ? 60 : 0) +
        (note.flip ? 25 : 0);
      if (exact) {
        this.perfect++;
        if (++this.charge >= tuning.charge) {
          this.charge = 0;
          if (this.health < tuning.hull) {
            this.health++;
            this.last = "repair";
          } else if (!this.armor) {
            this.armor = true;
            this.last = "shield";
          } else this.points += 125;
        }
      }
      this.score += this.points;
      this.cue(this.last, this.combo);
      if (note.flip) this.polarity = 1 - this.polarity;
    }
    this.switches = 0;
    if (!this.health || this.done === this.target) {
      this.end(this.health > 0);
      return;
    }
    if (this.done % beats === 0) this.cue("bar", this.wave);
    this.remaining =
      this.note(this.done).gap + (this.done % beats === 0 ? tuning.rest : 0);
    this.rebuild();
  }
  step(dt: number) {
    this.flash = Math.max(0, this.flash - dt);
    if (!this.active || this.over) return;
    // Arcade supplies fixed 60 Hz updates. Use integer ticks to restore exact boundaries.
    this.elapsed++;
    this.sinceSwitch++;
    this.remaining--;
    for (const p of this.particles) p.due--;
    if (this.remaining === 0) this.resolve();
    else this.position();
  }
  paint(c: CanvasRenderingContext2D) {
    paint(c, this);
  }
  snapshot() {
    return {
      ...super.snapshot(),
      level: this.level,
      polarity: this.polarity,
      health: this.health,
      armor: this.armor,
      charge: this.charge,
      combo: this.combo,
      perfect: this.perfect,
      wave: this.wave,
      done: this.done,
      target: this.target,
      next: this.current.k,
      remaining: this.remaining,
      seconds: this.elapsed / hz,
      window: this.current.window,
      mirror: this.current.flip,
      stars: this.stars,
      last: this.last,
    };
  }
}
