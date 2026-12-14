import { settle } from "../kit/feel/easing";
import { Board, action } from "../quick/series";
import { clamp, dirs, type Touch } from "../quick/model";
import { mount } from "../quick/runtime";
import type { Pen } from "../quick/art";
import type { GameContext } from "../kit/core";
import { grid, trace } from "./optics";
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
const quarter = Math.PI / 2;
const face = (d: number) => (d ? -quarter / 2 : quarter / 2);
export class Play extends Board {
  mirrors = new Map<number, number>();
  rotors = new Map<number, Rotor>();
  route!: ReturnType<typeof trace>;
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
  get level() {
    return signals[this.round - 1];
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
    return this.award
      ? clamp((this.elapsed - this.arrival) / timing.lock, 0, 1)
      : 0;
  }
  constructor(...args: ConstructorParameters<typeof Board>) {
    super(...args);
    Object.assign(this, grid);
    this.reset();
  }
  reset() {
    this.turns = this.award = this.elapsed = this.sounded = 0;
    this.clock = 0;
    this.ready = false;
    this.miss = this.hover = -1;
    this.history.length = 0;
    this.rotors.clear();
    this.mirrors.clear();
    this.level.nodes.forEach(([i, d], k) => {
      const dir = k % 3 === 1 ? d : 1 - d,
        angle = face(dir);
      this.mirrors.set(i, dir);
      this.rotors.set(i, { angle, from: angle, target: angle, age: 1 });
    });
    this.cursor = this.level.nodes[0][0];
    this.route = trace(this.level, this.mirrors);
    this.travel = this.route.length;
    this.updateHud();
  }
  private updateHud() {
    const t = this.t;
    this.status = t("Relay ", "Enlace ") + this.round + " / " + signals.length;
    this.hint = this.ready
      ? t("Signal received!", "¡Señal recibida!")
      : this.award
        ? t("Transmitting…", "Transmitiendo…")
        : this.miss >= 0
          ? t(
              "Only the silver mirrors rotate.",
              "Solo giran los espejos plateados.",
            )
          : !this.turns
            ? this.keyboard
              ? t(
                  "Arrows to move. Enter to turn a mirror.",
                  "Usa las flechas y pulsa Intro para girar.",
                )
              : t(
                  "Tap a mirror to guide the beam to the gold receiver.",
                  "Toca un espejo para dirigir el haz al receptor dorado.",
                )
            : t(
                "Beam off course. Each turn costs 10 points.",
                "Haz desviado. Cada giro cuesta 10 puntos.",
              );
    this.onChange();
  }
  private rotate(i: number, reverse = false) {
    this.play();
    this.turns += reverse ? -1 : 1;
    this.miss = -1;
    const rotor = this.rotors.get(i)!;
    const dir = 1 - this.mirrors.get(i)!;
    this.mirrors.set(i, dir);
    rotor.from = rotor.angle;
    // The two reflective faces are equivalent. Retarget from the visible pose.
    const base = face(dir);
    const turns = (rotor.angle - base) / Math.PI;
    rotor.target =
      base +
      Math.PI *
        (reverse ? Math.ceil(turns - 1e-6) - 1 : Math.floor(turns + 1e-6) + 1);
    rotor.age = 0;
    if (this.reduced) rotor.angle = rotor.target;
    this.cue("turn", this.center(i).x);
    const previous = this.route;
    this.route = trace(this.level, this.mirrors);
    const changed = previous.vertices.find((v) => v.cell === i);
    if (changed) this.travel = Math.min(this.travel, changed.distance);
    if (this.route.hit) {
      this.award = Math.max(80, 450 - 10 * this.turns);
      this.score += this.award;
      this.elapsed = 0;
      this.travel = Math.min(this.travel, this.route.vertices[1].distance);
    }
    if (this.reduced) this.travel = this.route.length;
    this.updateHud();
  }
  choose(i: number) {
    if (this.over || this.award) return;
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
    if (this.over) return;
    if (this.award) {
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
        if (this.next(signals.length)) {
          this.cue("next");
          this.reset();
        }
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
    if (this.award || this.over) return;
    const i = this.cell(x, y);
    if (type === "hover") this.hover = this.mirrors.has(i) ? i : -1;
    if (type === "start") {
      this.keyboard = false;
      this.hover = -1;
      super.pointer(type, x, y);
    }
  }
  step(dt: number) {
    this.clock += dt;
    if (this.miss >= 0 && (this.missAge += dt) > 0.95) {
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
    if (this.award) {
      if (this.ready) return;
      this.elapsed += dt;
      const start = timing.rotate + timing.charge;
      if (this.elapsed >= timing.rotate)
        this.travel =
          this.route.length * clamp((this.elapsed - start) / this.flight, 0, 1);
      if (this.reduced) this.travel = this.route.length;
      if (!this.sounded && this.elapsed >= timing.rotate) {
        this.sounded++;
        this.cue("fire");
      }
      if (this.sounded === 1 && this.elapsed >= this.arrival) {
        this.sounded++;
        this.cue("lock");
      }
      if (!this.ready && this.elapsed >= this.completion) {
        this.ready = true;
        this.updateHud();
        if (this.round === signals.length) {
          this.status =
            this.t("All relays online", "Todos los enlaces activos") +
            " · " +
            this.round +
            " / " +
            signals.length;
          this.over = this.won = true;
          this.onChange();
        }
      }
      return;
    }
    for (const v of this.route.vertices) {
      if (v.cell >= 0 && this.rotors.get(v.cell)!.age < timing.rotate) {
        limit = v.distance;
        break;
      }
    }
    const old = this.travel;
    this.travel = this.reduced
      ? this.route.length
      : Math.min(limit, old + dt * 1500);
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
  const game = mount(ctx, run);
  const root = ctx.hud.querySelector<HTMLElement>(".quick-play")!;
  root.classList.add("signal");
  root.querySelector("p")!.setAttribute("aria-live", "polite");
  const nav = document.createElement("nav");
  root.append(nav);
  const { t } = ctx;
  function button(id: string) {
    const el = document.createElement("button");
    el.dataset.signal = id;
    el.onkeydown = (e) => {
      if (e.key === " " || e.key === "Enter") e.stopPropagation();
      else if (
        e.key.startsWith("Arrow") ||
        ["KeyW", "KeyA", "KeyS", "KeyD"].includes(e.code)
      )
        el.blur();
    };
    el.onclick = () => {
      el.blur();
      if (ctx.input.playing && !run.over) run.key(id);
    };
    return el;
  }
  const undo = button("secondary"),
    reset = button("use"),
    advance = button("boost");
  undo.textContent = t("↶ Undo", "↶ Deshacer");
  reset.textContent = t("Restart relay", "Reiniciar enlace");
  run.onChange = () => {
    undo.disabled = !run.history.length;
    if (run.over) nav.replaceChildren();
    else if (run.award && nav.firstChild !== advance)
      nav.replaceChildren(advance);
    else if (!run.award && nav.firstChild !== undo)
      nav.replaceChildren(undo, reset);
    advance.textContent = run.ready
      ? t("Next relay  →", "Siguiente enlace  →")
      : t("Skip", "Omitir");
    root.classList.toggle("linked", run.ready);
  };
  run.onChange();
  return game;
}
