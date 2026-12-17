import { arrange, targetScore, type Variant } from "./variants";
import {
  Table,
  W,
  H,
  D,
  R,
  clamp,
  distance,
  trace,
  pockets,
  respot,
  fits,
  type Point,
  type Ball,
  type Signal,
} from "./physics";
export type Mode = "practice" | "local" | "cpu";
export const modes: Mode[] = ["cpu", "local", "practice"];
export type Side = 0 | 1;
export const group = (id: number) =>
  id === 0 || id === 8 ? -1 : id < 8 ? 0 : 1;
export const foulText = {
  scratch: ["Scratch", "Blanca embocada"],
  miss: ["No contact", "Sin contacto"],
  wrong: ["Wrong ball first", "Primer contacto incorrecto"],
  rail: ["No rail or pocket", "Sin banda ni bola embocada"],
  break: ["Weak break", "Saque insuficiente"],
} as const;
export type Fault = keyof typeof foulText;
export type RecordState = {
  mode: Mode;
  seed: number;
  skill: number;
  turn: Side;
  solids: number;
  hand: boolean;
  shots: number;
  balls: Ball[];
  variant?: Variant;
  scores?: number[];
  foul?: Fault;
};
export class Match {
  table: Table;
  scores = [0, 0];
  turn: Side = 0;
  solids = -1;
  hand = false;
  shots = 0;
  ended = false;
  winner = -1;
  foul?: Fault;
  targets: number[] = [];
  constructor(
    public seed: number,
    public mode: Mode,
    public skill: number,
    signal?: Signal,
    public variant: Variant = "eight",
  ) {
    this.table = new Table(seed, signal);
    if (variant !== "eight") this.table.balls = arrange(seed, variant);
  }
  get balls() {
    return this.table.balls;
  }
  get computer() {
    return this.mode === "cpu" && this.turn === 1;
  }
  get breaking() {
    return this.shots === 0;
  }
  suit(side = this.turn) {
    return this.solids === -1 ? -1 : this.solids === side ? 0 : 1;
  }
  remaining(side = this.turn) {
    if (this.variant !== "eight")
      return this.balls.filter((b) => !b.down && b.id);
    const suit = this.suit(side);
    return this.balls.filter(
      (b) =>
        !b.down &&
        b.id !== 0 &&
        b.id !== 8 &&
        (suit === -1 || group(b.id) === suit),
    );
  }
  legal() {
    if (this.mode === "practice")
      return this.balls.filter((b) => b.id && !b.down);
    const left = this.remaining();
    if (this.variant !== "eight")
      return left.sort((a, b) => a.id - b.id).slice(0, 1);
    return left.length ? left : this.balls.filter((b) => b.id === 8 && !b.down);
  }
  place(p: Point) {
    if (this.table.rolling || this.ended || !this.hand || !fits(this.balls, p))
      return false;
    Object.assign(this.balls[0], { x: p.x, y: p.y });
    return true;
  }
  shoot(angle: number, power: number, side = 0, top = 0) {
    if (this.ended || this.table.rolling) return false;
    this.hand = false;
    this.targets = this.legal().map((b) => b.id);
    this.foul = undefined;
    this.table.fire(angle, power, side, top);
    return true;
  }
  complete() {
    const opening = this.breaking;
    this.shots++;
    const s = this.table.shot,
      scratch = s.sunk.includes(0),
      eight = s.sunk.includes(8);
    if (scratch) respot(this.balls, 0);
    if (this.mode === "practice") {
      if (this.balls.every((b) => b.down || !b.id)) {
        this.ended = true;
        this.winner = 0;
      } else this.hand = true;
      return;
    }
    if (this.variant === "eight" && opening && eight) respot(this.balls, 8);
    const pots = s.sunk.filter((id) => id !== 0 && id !== 8);
    if (scratch) this.foul = "scratch";
    else if (!s.first) this.foul = "miss";
    else if (!this.targets.includes(s.first)) this.foul = "wrong";
    else if (opening && !s.sunk.length && s.rails.size < 4) this.foul = "break";
    else if (!s.sunk.length && !s.railAfter) this.foul = "rail";
    if (this.variant !== "eight") {
      const made = s.sunk.filter((id) => id !== 0);
      if (this.foul) {
        for (const id of made)
          if (this.variant === "rotation" || id === 9) respot(this.balls, id);
      } else if (this.variant === "rotation") {
        this.scores[this.turn] += made.reduce((a, b) => a + b, 0);
        if (this.scores[0] === 60 && this.scores[1] === 60)
          respot(this.balls, 15);
      }
      if (
        !this.foul &&
        (this.variant === "nine"
          ? made.includes(9)
          : this.scores[this.turn] >= targetScore)
      ) {
        this.winner = this.turn;
        this.ended = true;
        return;
      }
      this.hand = !!this.foul;
      if (this.hand && !fits(this.balls, this.balls[0])) respot(this.balls, 0);
      if (this.foul || !made.length) this.turn = this.turn ? 0 : 1;
      return;
    }
    if (eight && !opening) {
      this.winner =
        !this.foul && this.targets.includes(8) ? this.turn : 1 - this.turn;
      this.ended = true;
      return;
    }
    if (!opening && !this.foul && this.solids === -1 && pots.length)
      this.solids = group(pots[0]) === 0 ? this.turn : 1 - this.turn;
    this.hand = !!this.foul;
    if (
      this.foul ||
      (opening ? !s.sunk.length : !pots.some((id) => group(id) === this.suit()))
    )
      this.turn = this.turn === 0 ? 1 : 0;
  }
  step(dt: number) {
    if (!this.table.rolling) return false;
    this.table.step(dt);
    if (this.table.rolling) return false;
    this.complete();
    return true;
  }
  pack(): RecordState {
    if (this.table.rolling || this.ended) throw Error("Unsettled rack");
    return {
      mode: this.mode,
      ...(this.variant === "eight"
        ? {}
        : { variant: this.variant, scores: [...this.scores] }),
      foul: this.foul,
      seed: this.seed,
      skill: this.skill,
      turn: this.turn,
      solids: this.solids,
      shots: this.shots,
      hand: this.hand,
      balls: this.balls.map((b) => ({ ...b })),
    };
  }
  restore(s: RecordState) {
    if (
      !s ||
      s.mode !== this.mode ||
      s.skill !== this.skill ||
      s.seed !== this.seed ||
      !Number.isSafeInteger(s.shots) ||
      s.shots < 0 ||
      ![0, 1].includes(s.turn) ||
      ![-1, 0, 1].includes(s.solids) ||
      typeof s.hand !== "boolean" ||
      !Array.isArray(s.balls) ||
      (s.variant ?? "eight") !== this.variant ||
      s.balls.length !== this.balls.length ||
      (s.foul !== undefined && !Object.hasOwn(foulText, s.foul)) ||
      (this.variant === "rotation" &&
        this.mode !== "practice" &&
        (!Array.isArray(s.scores) ||
          s.scores.length !== 2 ||
          !s.scores.every(
            (n) => Number.isInteger(n) && n >= 0 && n < targetScore,
          ) ||
          s.scores[0] +
            s.scores[1] -
            (s.scores[0] === 60 && s.scores[1] === 60 ? 15 : 0) !==
            s.balls.reduce((sum, b) => sum + (b?.down ? b.id : 0), 0))) ||
      !s.balls.every(
        (b, i) =>
          b &&
          b.id === this.balls[i].id &&
          Number.isFinite(b.angle) &&
          b.vx === 0 &&
          b.vy === 0 &&
          typeof b.down === "boolean" &&
          Number.isFinite(b.x) &&
          Number.isFinite(b.y) &&
          (b.down ||
            (b.x >= 0 &&
              b.x <= W &&
              b.y >= 0 &&
              b.y <= H &&
              s.balls
                .slice(0, i)
                .every((a) => a.down || distance(a, b) > D - 0.5))),
      ) ||
      s.balls[0].down ||
      (s.mode !== "practice" &&
        this.variant !== "rotation" &&
        s.balls.some(
          (b) => b.id === (this.variant === "nine" ? 9 : 8) && b.down,
        ))
    )
      return false;
    this.foul = s.foul;
    if (this.variant === "rotation" && this.mode !== "practice")
      this.scores = [...s.scores!];
    this.turn = s.turn;
    this.solids = s.solids;
    this.shots = s.shots;
    this.hand = s.hand;
    this.table.balls = s.balls.map((b) => ({ ...b }));
    return true;
  }
}
function clearance(balls: Ball[], a: Point, b: Point, ignore: number) {
  const dx = b.x - a.x,
    dy = b.y - a.y,
    len = dx * dx + dy * dy;
  if (!len) return false;
  for (const p of balls) {
    if (!p.id || p.down || p.id === ignore) continue;
    const t = clamp(((p.x - a.x) * dx + (p.y - a.y) * dy) / len, 0, 1);
    if ((p.x - a.x - t * dx) ** 2 + (p.y - a.y - t * dy) ** 2 < (D + 0.3) ** 2)
      return false;
  }
  return true;
}
export const levels = [
  { en: "Easy", es: "Fácil", error: 0.032 },
  { en: "Medium", es: "Media", error: 0.016 },
  { en: "Expert", es: "Experto", error: 0.004 },
];
// Compute the cue-ball center one diameter behind each object ball.
export function plan(m: Match) {
  const q = m.balls[0],
    candidates = m.legal();
  const salt = (m.seed + Math.imul(2654435761, m.shots + 3)) >>> 0;
  const wobble = Math.sin(salt * 0.108) * levels[m.skill].error;
  if (m.breaking) return { angle: 0, power: 1, place: q };
  let cost = Infinity,
    angle = 0,
    power = 0.6,
    place: Point = q;
  for (const b of candidates) {
    for (const pocket of pockets) {
      const d = distance(b, pocket),
        vx = (pocket.x - b.x) / d,
        vy = (pocket.y - b.y) / d;
      const ghost = { x: b.x - vx * D, y: b.y - vy * D };
      if (
        ghost.x < R - 0.5 ||
        ghost.x > W - R + 0.5 ||
        ghost.y < R - 0.5 ||
        ghost.y > H - R + 0.5 ||
        !clearance(m.balls, b, pocket, b.id)
      )
        continue;
      const aligned = { x: ghost.x - vx * 118, y: ghost.y - vy * 118 };
      const origin = m.hand && fits(m.balls, aligned) ? aligned : q;
      const travel = distance(origin, ghost);
      const cut =
        ((ghost.x - origin.x) * vx + (ghost.y - origin.y) * vy) / travel;
      if (cut < 0.45 || !clearance(m.balls, origin, ghost, b.id)) continue;
      const price = d + 0.66 * travel + (1 - cut) * 670;
      if (price >= cost) continue;
      cost = price;
      place = origin;
      angle = Math.atan2(ghost.y - origin.y, ghost.x - origin.x);
      power = clamp(
        (Math.sqrt(300 * (travel + d / (cut * cut))) +
          210 +
          travel * 0.12 -
          155) /
          1330,
        0.24,
        0.87,
      );
    }
  }
  if (!Number.isFinite(cost)) {
    const line = (b: Ball) => Math.atan2(b.y - q.y, b.x - q.x);
    const sorted = candidates.sort((a, b) => distance(a, q) - distance(b, q));
    const choice =
      sorted.find((b) => trace(m.balls, line(b)).hit === b) ?? sorted[0];
    angle = line(choice);
    power = 0.47 + (0.23 * (salt % 19)) / 18;
  }
  return { angle: angle + wobble * clamp(390 / cost, 0.35, 1), power, place };
}
