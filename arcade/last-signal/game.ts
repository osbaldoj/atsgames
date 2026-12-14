import { settle } from "../kit/feel/easing";
import { Board, action } from "../quick/series";
import { clamp, dirs, type Touch } from "../quick/model";
import { mount } from "../quick/runtime";
import type { Pen } from "../quick/art";
import type { GameContext } from "../kit/core";
import {
  type Kind,
  compile,
  layout,
  simulate,
  type Puzzle,
  type Circuit,
} from "./optics";
import { Journey, stars, names, type Mode } from "./session";
import { closest } from "./solver";
import { chapters, total, explain } from "./chapters";
import { attach } from "./ui";
import { signals } from "./levels";
import { ConsoleArt } from "./render";
import { soundscape, type Cue } from "./sound";
export { signals };

export const timing = {
  rotate: 0.215,
  charge: 0.135,
  flight: 0.74,
  lock: 0.34,
  count: 0.46,
  settle: 0.18,
};
type Rotor = { angle: number; from: number; target: number; age: number };
const notes: Record<Kind, number> = {
  fixed: 0,
  split: 7,
  prism: 12,
  mix: 9,
  portal: 14,
  filter: 4,
  flip: 5,
  battery: 16,
  amp: 19,
  stop: -7,
  switch: 2,
  gate: 7,
  diode: 2,
  sync: 12,
};
const quarter = Math.PI / 2;
const face = (d: number) => (d ? -quarter / 2 : quarter / 2);
export class Play extends Board {
  mirrors = new Map<number, number>();
  rotors = new Map<number, Rotor>();
  route!: ReturnType<typeof simulate>;
  board!: Puzzle;
  circuit!: Circuit;
  mask = 0;
  hints = 0;
  assist = 0;
  prompt = -1;
  seconds = 0;
  solved = false;
  journey: Journey;
  get chapter() {
    return chapters[this.board.theme];
  }
  get perfectMiss() {
    return (
      this.journey.mode === "perfect" &&
      this.solved &&
      this.turns !== this.board.par
    );
  }
  get levelStars() {
    return stars(this.turns, this.board.par);
  }
  get fast() {
    return this.journey.timed;
  }
  onLoad = () => {};

  turns = 0;
  history: number[] = [];
  clock = 0;
  elapsed = 0;
  travel = 0;
  reduced = false;
  hover = -1;
  keyboard = false;
  miss = -1;
  missAge = 1;
  award = 0;
  ready = false;
  private sounded = 0;
  private art = new ConsoleArt();
  cue: (name: Cue, value?: number) => void = () => {};
  onChange = () => {};
  get countProgress() {
    return this.reduced
      ? 1
      : clamp((this.elapsed - this.arrival - timing.lock) / timing.count, 0, 1);
  }
  get counted() {
    return Math.round(this.award * settle(this.countProgress));
  }
  get displayedScore() {
    return this.score - this.award + this.counted;
  }

  get flight() {
    return timing.flight + Math.min(0.38, this.route.length / 2600);
  }
  get arrival() {
    return timing.rotate + timing.charge + this.flight;
  }
  get completion() {
    return this.arrival + timing.lock + timing.count + timing.settle;
  }
  get charge() {
    return this.solved
      ? clamp((this.elapsed - this.arrival) / timing.lock, 0, 1)
      : 0;
  }
  constructor(...args: ConstructorParameters<typeof Board>) {
    super(...args);
    this.journey = new Journey(this.seed);
    this.startMode("campaign");
  }
  startMode(mode: Mode, index = 0, resume = false) {
    this.score = 0;
    this.over = this.won = false;
    this.active = false;
    this.journey.begin(mode, index);
    this.load(resume);
  }
  load(resume = false) {
    this.board = this.journey.puzzle();
    this.round = this.journey.index + 1;
    this.circuit = compile(this.board);
    Object.assign(this, layout(this.board.n));
    this.reset(resume);
    this.onLoad();
  }
  reset(resume = false) {
    const saved = resume ? this.journey.restore(this.board) : undefined;
    this.award = this.elapsed = this.sounded = this.assist = this.clock = 0;
    this.turns = saved?.turns || 0;
    this.seconds = saved?.time || 0;
    this.hints = saved?.hints || 0;
    this.ready = this.solved = false;
    this.prompt = this.miss = this.hover = -1;
    this.history.length = 0;
    if (saved) this.history.push(...saved.history);
    this.rotors.clear();
    this.mirrors.clear();
    this.mask = saved?.mask ?? this.board.initial;
    for (const [i, d] of this.board.nodes) {
      const dir = d ^ Number(!!(this.mask & this.circuit.bits.get(i)!)),
        angle = face(dir);
      this.mirrors.set(i, dir);
      this.rotors.set(i, { angle, from: angle, target: angle, age: 1 });
    }
    this.cursor = this.board.nodes[0][0];
    this.route = simulate(this.circuit, this.mask);
    this.travel = this.route.length;
    this.checkpoint();
    this.updateHud();
  }
  checkpoint() {
    if (!this.solved)
      this.journey.checkpoint(
        this.board,
        this.mask,
        this.turns,
        this.seconds,
        this.hints,
        this.history,
      );
  }
  help() {
    if (this.solved || this.fast) return;
    const { changes } = closest(this.board.solutions, this.mask);
    const choices = [...this.circuit.bits].filter(([, bit]) => bit & changes);
    this.prompt =
      (choices.find(([i]) => this.route.lit.has(i)) ?? choices[0])?.[0] ?? -1;
    if (this.prompt < 0) return;
    this.hints++;
    this.assist++;
    this.cursor = this.prompt;
    this.cue("next");
    if (this.assist >= 3) this.choose(this.prompt);
    else {
      this.updateHud();
      this.checkpoint();
    }
  }
  updateHud() {
    const t = this.t,
      j = this.journey,
      p = this.board;
    const name = t(...names[j.mode]);
    const part = this.circuit.parts.get(this.miss);
    this.status =
      j.mode === "campaign"
        ? t("Relay ", "Enlace ") + this.round + " / " + total
        : j.timed
          ? Math.ceil(j.left) + " s · ×" + j.combo
          : name;
    this.hint = this.perfectMiss
      ? t(
          "Too many turns. Retry for a perfect route.",
          "Sobran giros. Intenta la ruta perfecta.",
        )
      : this.ready
        ? (j.mode === "campaign"
            ? "★".repeat(this.levelStars) +
              "☆".repeat(3 - this.levelStars) +
              " · "
            : "") + t("Signal received!", "¡Señal recibida!")
        : this.solved
          ? t("Transmitting…", "Transmitiendo…")
          : this.assist === 1
            ? t(
                "Try the marked mirror. Hint again for direction.",
                "Prueba el espejo marcado. Pide otra pista para ver el giro.",
              )
            : this.assist === 2
              ? t(
                  "Rotate it clockwise. Hint again to do it.",
                  "Gíralo a la derecha. Otra pista hará el giro.",
                )
              : part
                ? t(...explain[part.kind])
                : this.miss >= 0
                  ? t(
                      "Only the silver mirrors rotate.",
                      "Solo giran los espejos plateados.",
                    )
                  : this.keyboard &&
                      !this.turns &&
                      this.round === 1 &&
                      p.theme === 0
                    ? t(
                        "Arrows to move. Enter to turn a mirror.",
                        "Usa las flechas y pulsa Intro para girar.",
                      )
                    : t(this.chapter[2], this.chapter[3]);
    this.onChange();
  }
  advance() {
    const j = this.journey;
    if (this.perfectMiss) {
      this.reset();
      return;
    }
    if (j.mode === "custom") {
      this.reset();
      return;
    }
    j.previousTheme = this.board.theme;
    j.index++;
    this.cue("next");
    this.load();
  }
  private complete() {
    const j = this.journey;
    this.ready = true;
    if (j.mode === "campaign" && this.round === total) {
      this.score = j.data.signalPoints;
      this.award = 0;
    }
    if (
      j.mode === "daily" ||
      (j.mode === "friend" && this.round === signals.length) ||
      (j.mode === "campaign" && this.round === total)
    ) {
      this.over = this.won = true;
    }
    this.updateHud();
    if (this.over)
      this.status =
        j.mode === "daily"
          ? this.t("Daily Signal", "Señal diaria") +
            " · " +
            this.turns +
            " / " +
            this.board.par
          : this.t("All relays online", "Todos los enlaces activos") +
            " · " +
            this.round;
    else if (this.fast) this.advance();
  }
  private rotate(i: number, reverse = false) {
    this.play();
    this.turns += reverse ? -1 : 1;
    this.miss = -1;
    this.assist = 0;
    this.prompt = -1;
    const bit = this.circuit.bits.get(i)!;
    this.mask ^= bit;
    let cutoff = this.route.length;
    for (const [idx, group] of this.circuit.bits) {
      if (bit !== group) continue;
      const rotor = this.rotors.get(idx)!;
      const dir = 1 - this.mirrors.get(idx)!;
      this.mirrors.set(idx, dir);
      rotor.from = rotor.angle;
      const base = face(dir),
        turns = (rotor.angle - base) / Math.PI;
      rotor.target =
        base +
        Math.PI *
          (reverse
            ? Math.ceil(turns - 1e-6) - 1
            : Math.floor(turns + 1e-6) + 1);
      rotor.age = 0;
      if (this.reduced) rotor.angle = rotor.target;
      cutoff = Math.min(cutoff, this.route.lit.get(idx) ?? Infinity);
    }
    this.cue("turn", this.center(i).x);
    const prior = this.route;
    this.route = simulate(this.circuit, this.mask);
    this.travel = Math.min(this.travel, cutoff);
    if (prior.received.size > this.route.received.size) this.cue("edge");
    if (this.route.hit) {
      this.solved = true;
      this.award = this.journey.solved(
        this.board,
        this.turns,
        this.seconds,
        this.hints,
      );
      this.score += this.award;
      const j = this.journey;
      if (
        (j.mode === "infinite" || j.mode === "perfect") &&
        this.score > (j.data[j.recordKey] ?? 0)
      )
        j.write({ [j.recordKey]: this.score });
      this.elapsed = 0;
    } else this.checkpoint();
    if (this.reduced) this.travel = this.route.length;
    this.updateHud();
  }
  choose(i: number) {
    if (this.over || this.solved || this.journey.paused) return;
    if (!this.mirrors.has(i)) {
      this.miss = i;
      this.missAge = 0;
      this.cue("miss");
      this.updateHud();
      return;
    }
    if (this.history.length >= 64) this.history.shift();
    this.history.push(i);
    this.rotate(i);
  }
  key(a: string) {
    if (this.over || this.journey.paused) return;
    if (this.solved) {
      if (a === "use" && this.perfectMiss) {
        this.reset();
        return;
      }
      if (action(a)) {
        if (!this.ready) {
          this.elapsed = this.completion;
          this.sounded = Math.max(1, this.sounded);
          for (const r of this.rotors.values()) {
            r.age = 1;
            r.angle = r.target;
          }
          this.step(0);
          return;
        }
        this.advance();
      }
      return;
    }
    if (a === "secondary") {
      const i = this.history.pop();
      if (i !== undefined) {
        this.cursor = i;
        this.rotate(i, true);
      }
      return;
    }
    if (a === "use") {
      this.cue("next");
      this.reset();
      return;
    }
    if (dirs.includes(a) || action(a)) {
      this.keyboard = true;
      this.hover = -1;
      super.key(a);
      if (!this.turns) this.updateHud();
    }
  }
  pointer(type: Touch, x: number, y: number) {
    if (type === "cancel") {
      this.hover = -1;
      return;
    }
    if (this.solved || this.over || this.journey.paused) return;
    const i = this.cell(x, y);
    if (type === "hover") this.hover = this.mirrors.has(i) ? i : -1;
    if (type === "start") {
      this.keyboard = false;
      this.hover = -1;
      super.pointer(type, x, y);
    }
  }
  private soundParts(from: number) {
    if (this.travel <= from) return;
    for (const part of this.board.parts) {
      const d = this.route.lit.get(part.cell);
      if (d !== undefined && from < d && d <= this.travel) {
        this.cue("socket", notes[part.kind]);
        break;
      }
    }
  }
  step(dt: number) {
    if (this.journey.paused || this.over) return;
    this.clock += dt;
    if (!this.solved) this.seconds += dt;
    if (this.fast) {
      const j = this.journey,
        prev = Math.ceil(j.left);
      j.left = Math.max(0, j.left - dt);
      if (!j.left) {
        this.over = true;
        this.won = j.chain > 0;
        this.status =
          this.t("Time up · ", "Tiempo agotado · ") +
          j.chain +
          this.t(" links", " enlaces");
        return;
      }
      if (prev !== Math.ceil(j.left)) this.updateHud();
    }
    if (
      this.miss >= 0 &&
      (this.missAge += dt) > (this.circuit.parts.has(this.miss) ? 3 : 0.95)
    ) {
      this.miss = -1;
      this.updateHud();
    }
    let limit = this.route.length;
    for (const r of this.rotors.values()) {
      if (r.age >= timing.rotate) continue;
      r.age += dt;
      const progress = r.age / timing.rotate;
      r.angle =
        this.reduced || progress >= 1
          ? r.target
          : r.from + (r.target - r.from) * settle(progress, 0.78);
    }
    const old = this.travel;
    if (this.solved) {
      if (this.ready) return;
      this.elapsed += dt * (this.fast ? 4 : 1);
      const start = timing.rotate + timing.charge;
      if (this.elapsed >= timing.rotate)
        this.travel =
          this.route.length * clamp((this.elapsed - start) / this.flight, 0, 1);
      if (this.reduced) this.travel = this.route.length;
      this.soundParts(old);
      if (!this.sounded && this.elapsed >= timing.rotate) {
        this.sounded++;
        this.cue("fire");
      }
      if (this.sounded === 1 && this.elapsed >= this.arrival) {
        this.sounded++;
        this.cue("lock");
      }
      if (this.elapsed >= this.completion) this.complete();
      return;
    }
    for (const [cell, distance] of this.route.lit) {
      const rotor = this.rotors.get(cell);
      if (rotor && rotor.age < timing.rotate) limit = Math.min(limit, distance);
    }

    this.travel = this.reduced
      ? this.route.length
      : Math.min(limit, old + dt * 1500);
    this.soundParts(old);
    if (old < this.route.length && this.travel === this.route.length)
      this.cue("edge");
  }
  paint(c: Pen) {
    this.art.draw(c, this);
  }
  snapshot() {
    return {
      ...super.snapshot(),
      turns: this.turns,
      mode: this.journey.mode,
      par: this.board.par,
      mask: this.mask,
      size: this.board.n,
      seed: this.board.seed,
      ready: this.ready,
      award: this.award,
      travel: this.travel,
      charge: this.charge,
      rotors: [...this.rotors.values()].map((r) => r.angle),
    };
  }
}

export async function create(ctx: GameContext) {
  const run = new Play(ctx.seed, ctx.t, "#52f6eb");
  run.reduced = ctx.reducedMotion;
  run.cue = soundscape(ctx.audio);
  const game = mount(
    ctx,
    run,
    () =>
      ctx.saved[run.journey.recordKey] ??
      (run.journey.mode === "campaign" ? ctx.saved.best || 0 : 0),
  );
  return attach(ctx, run, game);
}
